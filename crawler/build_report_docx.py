"""Build ``docs/report/Kelompok_4.docx`` (USK FMIPA layout) via GenOffice.

The DOCX shares its Markdown sources with ``crawler/build_report_pdf`` but
takes a different rendering path: restricted HTML with native Word equations
through ``<formula>`` tags, a fresh ``genoffice create --from`` document, and
page setup / styles / section breaks / headers-footers applied as GenOffice
ops so both OnlyOffice and Word open the file cleanly.

Build phases (see ``build_docx``):

1. assemble restricted HTML (cover, abstracts, static daftar, chapters);
2. ``genoffice create --type docx --from``;
3. define + apply named paragraph styles;
4. page breaks inside the front-matter section;
5. section breaks (cover | front | one per chapter) + page setup + headers;
6. figures and the cover logo (insert image, caption, Sumber line);
7. table formatting (Times New Roman, single spacing, column widths);
8. lxml patch for header/footer alignment and page-number fonts;
9. convert to PDF, measure body page numbers, rebuild the daftar, repeat
   until the static daftar numbers stop moving.
"""

from __future__ import annotations

import base64
import json
import re
import shutil
import struct
import subprocess
import sys
import tempfile
import zipfile
from pathlib import Path
from typing import Dict, List, Optional, Tuple

from markdown_it import MarkdownIt

from crawler.build_report_pdf import (
    ABSTRACT_FILE,
    CHAPTER_FILES,
    CHAPTER_LABELS,
    CONTENT_HEIGHT_PT,
    LOGO_FILE,
    PAGE_BOTTOM_PT,
    REPORT_DIR,
    TEXT_WIDTH_PT,
    _page_ink_bottom_pt,
    _parse_identity,
    _plan_figure_split,
    _roman,
    _slice_image,
    _table_captions,
)

OUTPUT_DOCX = REPORT_DIR / "Kelompok_4.docx"
# Scratch space for the generated HTML, ops batches and the measurement PDF;
# only the finished DOCX lands in the repository.
WORK_DIR = Path(tempfile.gettempdir()) / "gadget-report-docx"

# A4 21 cm minus the 4 cm left and 3 cm right margins.
TEXT_WIDTH_TWIPS = 7937
# Figure display box: full text width (14 cm) and a safe page height.
FIG_MAX_WIDTH_PX = 529
FIG_MAX_HEIGHT_PX = 680
# Full text width at 96 dpi; DOCX renderers round coarser than Chromium,
# so sliced parts carry a wider safety guard.
TEXT_WIDTH_DISPLAY_PX = 529
SPLIT_SAFETY_DOCX_PT = 26.0
SPLIT_MIN_FIRST_DOCX_PT = 100.0
# Cover logo width: the template's 3.5 cm at 96 dpi.
LOGO_WIDTH_PX = 132

SUMBER_DATA = "Sumber: Hasil pengolahan data penelitian tim Kelompok 4 (2026)"
SUMBER_DOC = "Sumber: Dokumentasi tim Kelompok 4 (2026)"

FRONT_HEADINGS = ("ABSTRAK", "ABSTRACT", "DAFTAR ISI", "DAFTAR TABEL", "DAFTAR GAMBAR")
BODY_FIRST_LABELS = tuple(label[0] for label in CHAPTER_LABELS.values())

md = MarkdownIt("commonmark", {"html": True}).enable("table")


# ---------------------------------------------------------------------------
# Markdown -> restricted HTML helpers
# ---------------------------------------------------------------------------

def _fix_latex(expr: str) -> str:
    """Adjust the report's LaTeX subset for the GenOffice formula parser.

    ``\\|`` is not supported while ``\\left\\|``/``\\right\\|`` is, and
    decimal commas written as ``{,}`` render with a stray brace.
    """
    text = expr.replace("{,}", ",")

    def norm_sub(match: re.Match) -> str:
        return f"\\left\\|{match.group(1)}\\right\\|{match.group(2) or ''}"

    return re.sub(r"\\\|([^|]+)\\\|(_\d+)?", norm_sub, text)


def _formulaize(text: str) -> str:
    """Turn ``$...$`` / ``$$...$$`` math into native ``<formula>`` tags."""

    def block_sub(match: re.Match) -> str:
        return f"\n<formula>{_fix_latex(match.group(1))}</formula>\n"

    def inline_sub(match: re.Match) -> str:
        return f"<formula>{_fix_latex(match.group(1))}</formula>"

    text = re.sub(r"\$\$(.+?)\$\$", block_sub, text, flags=re.DOTALL)
    text = re.sub(r"(?<!\$)\$([^$\n]+?)\$(?!\$)", inline_sub, text)
    return text


def _prepare_text(text: str) -> str:
    """Strip inline code markers (they would render as monospace runs)."""
    return re.sub(r"`([^`]*)`", r"\1", text)


def _flatten_ordered_lists(html_text: str) -> str:
    """Replace ``<ol>`` blocks with literal-numbered paragraphs.

    GenOffice shares one numbering definition across every ordered list in
    the document, so counters never restart between chapters; literal
    numbers render identically in Word, OnlyOffice and LibreOffice.
    """

    def repl(match: re.Match) -> str:
        attrs, body = match.group(1), match.group(2)
        start_match = re.search(r'start="(\d+)"', attrs)
        first = int(start_match.group(1)) if start_match else 1
        items = re.findall(r"<li>(.*?)</li>", body, flags=re.DOTALL)
        return "".join(
            f"<p>{first + index}. {item.strip()}</p>"
            for index, item in enumerate(items)
        )

    return re.sub(r"<ol([^>]*)>(.*?)</ol>", repl, html_text, flags=re.DOTALL)


def _png_size(path: Path) -> Optional[Tuple[int, int]]:
    """Return the pixel size of a PNG file without extra dependencies."""
    try:
        with open(path, "rb") as handle:
            head = handle.read(33)
    except OSError:
        return None
    if head[:8] != b"\x89PNG\r\n\x1a\n":
        return None
    width, height = struct.unpack(">II", head[16:24])
    return width, height


def _figure_display_size(src: str) -> Tuple[int, int]:
    """Scale an image to fit both the text width and the page height."""
    size = _png_size(REPORT_DIR / src) or _png_size(Path(src))
    if not size:
        return FIG_MAX_WIDTH_PX, 0
    width, height = size
    scale = min(FIG_MAX_WIDTH_PX / width, FIG_MAX_HEIGHT_PX / height, 1.0)
    return round(width * scale), round(height * scale)


# ---------------------------------------------------------------------------
# Content assembly
# ---------------------------------------------------------------------------

def _abstract_sections() -> List[Tuple[str, str]]:
    """Return ``(ABSTRAK, text)`` and ``(ABSTRACT, text)`` source blocks."""
    raw = ABSTRACT_FILE.read_text(encoding="utf-8")
    raw = re.sub(r"^#\s+Abstrak dan Abstract\s*$", "", raw, flags=re.MULTILINE)
    parts = re.split(r"^##\s+Abstrak Bahasa Indonesia.*$", raw, flags=re.MULTILINE)
    rest = parts[1] if len(parts) > 1 else raw
    sub_parts = re.split(r"^##\s+Abstract English.*$", rest, flags=re.MULTILINE)
    sections = [("ABSTRAK", sub_parts[0].strip())]
    if len(sub_parts) > 1:
        sections.append(("ABSTRACT", sub_parts[1].strip()))
    return sections


def _cover_html(identity: Dict[str, object]) -> str:
    """Render the cover page following template Lampiran 7."""
    title = f"{identity['subtitle']} {identity['subtitle2']}".upper()
    parts = [f"<p>{title}</p>", "<p>LAPORAN PROYEK AKHIR</p>"]
    parts.append(
        "<p>Diajukan untuk melengkapi tugas-tugas dan memenuhi syarat-syarat "
        "guna menyelesaikan mata kuliah Penelusuran Informasi</p>"
    )
    parts.append("<p>Oleh:</p>")
    for name, npm in identity["members"]:
        parts.append(f"<p>{name.upper()}</p>")
        parts.append(f"<p>NPM {npm}</p>")
    parts.append("<p>LOGOMARK</p>")
    for line in (
        "PROGRAM STUDI INFORMATIKA",
        "DEPARTEMEN INFORMATIKA",
        "FAKULTAS MATEMATIKA DAN ILMU",
        "PENGETAHUAN ALAM",
        "UNIVERSITAS SYIAH KUALA, BANDA ACEH",
        "DESEMBER, 2026",
    ):
        parts.append(f"<p>{line}</p>")
    return "".join(parts)


def _abstract_html() -> str:
    parts: List[str] = []
    for heading, text in _abstract_sections():
        text = _prepare_text(text)
        text = re.sub(r"\s*Kata kunci:", " <em>Kata kunci:</em>", text, count=1)
        text = re.sub(r"\s*Keywords:", " <em>Keywords:</em>", text, count=1)
        parts.append(f"<h1>{heading}</h1>")
        parts.append(md.render(_formulaize(text)).strip())
    return "".join(parts)


def _daftar_html(
    title: str, entries: List[Tuple[str, str, int]], page_header: bool = False
) -> Tuple[str, List[Tuple[str, int]]]:
    """Render one static daftar page; returns HTML plus the styled labels."""
    rows: List[str] = []
    styled: List[Tuple[str, int]] = []
    for label, page, level in entries:
        rows.append(f"<p>{label}<span data-tab></span>{page}</p>")
        styled.append((label, level))
    head = "<p><span data-tab></span>Halaman</p>" if page_header else ""
    return f"<h1>{title}</h1>{head}" + "".join(rows), styled


def _chapter_html(path: Path, chapter_number: Optional[int]) -> Tuple[str, dict]:
    """Render one body chapter; returns HTML and its daftar metadata."""
    raw = path.read_text(encoding="utf-8")
    label_main, label_sub = CHAPTER_LABELS[path.name]

    tables = _table_captions(raw)
    raw = re.sub(r"^#\s+.*$", "", raw, count=1, flags=re.MULTILINE)
    raw = _prepare_text(raw)
    raw = re.sub(
        r"^\*\*(Tabel \d+\.\d+)\*\*\s*(.+)$", r"\1 \2", raw, flags=re.MULTILINE
    )

    figures: List[Tuple[str, str]] = []

    def figure_sub(match: re.Match) -> str:
        marker = len(figures)
        figures.append((match.group(1), match.group(2)))
        return f"\nIMGMARK{marker}\n"

    raw = re.sub(
        r"^!\[([^\]]*)\]\(([^)]+)\)\s*$", figure_sub, raw, flags=re.MULTILINE
    )
    html_body = md.render(_formulaize(raw).strip())
    html_body = _flatten_ordered_lists(html_body)

    figure_entries: List[Tuple[str, str]] = []
    for index, (alt, src) in enumerate(figures):
        label = (
            f"Gambar {chapter_number}.{index + 1}" if chapter_number else f"Gambar {index + 1}"
        )
        figure_entries.append((label, src, alt))

    headings: List[str] = re.findall(r"^##\s+(\d+\.\d+.+)$", raw, flags=re.MULTILINE)

    heading = label_main if not label_sub else f"{label_main} {label_sub}"
    return f"<h1>{heading}</h1>" + html_body.strip(), {
        "label": label_main,
        "sub": label_sub,
        "headings": headings,
        "tables": tables,
        "figures": figure_entries,
        "path": path,
    }


def _collect_chapters() -> List[Tuple[str, dict]]:
    """Render every body chapter; BAB files get sequential numbers."""
    chapters: List[Tuple[str, dict]] = []
    number = 0
    for path in CHAPTER_FILES:
        if path.name.startswith("BAB_"):
            number += 1
        html_body, info = _chapter_html(path, number if path.name.startswith("BAB_") else None)
        chapters.append((html_body, info))
    return chapters


def _daftar_entries(
    measurement: Optional[dict],
    part_counts: Optional[Dict[str, int]] = None,
) -> Dict[str, list]:
    """Build the daftar isi/tabel/gambar entry lists for the HTML."""
    chapter_infos = [info for _, info in _collect_chapters()]
    if measurement is None:
        return {
            "isi": [
                ("Halaman Judul", "i", 0),
                ("Abstrak", "-", 0),
                ("Abstract", "-", 0),
                ("Daftar Isi", "-", 0),
                ("Daftar Tabel", "-", 0),
                ("Daftar Gambar", "-", 0),
            ],
            "bab": [
                (info["label"], "-", 2) for info in chapter_infos
            ],
            "tabel": [
                (f"{label} {title}", "-", 0)
                for info in chapter_infos
                for label, title in info["tables"]
            ],
            "gambar": [
                (f"{label} {alt}", "-", 0)
                for info in chapter_infos
                for label, _, alt in info["figures"]
            ],
        }

    front = measurement["front_count"]
    starts = measurement["chapter_starts"]

    def body_page(pdf_page: Optional[int]) -> str:
        return str(pdf_page - front) if pdf_page else "-"

    isi = [
        ("Halaman Judul", "i", 0),
        ("Abstrak", _roman_or_dash(measurement["front_pages"].get("ABSTRAK")), 0),
        ("Abstract", _roman_or_dash(measurement["front_pages"].get("ABSTRACT")), 0),
        ("Daftar Isi", _roman_or_dash(measurement["front_pages"].get("DAFTAR ISI")), 0),
        ("Daftar Tabel", _roman_or_dash(measurement["front_pages"].get("DAFTAR TABEL")), 0),
        ("Daftar Gambar", _roman_or_dash(measurement["front_pages"].get("DAFTAR GAMBAR")), 0),
    ]
    bab: List[Tuple[str, str, int]] = []
    for info in chapter_infos:
        bab.append((info["label"], body_page(starts.get(info["label"])), 2))
        if info["label"].startswith("BAB"):
            for heading in info["headings"]:
                number = heading.split()[0]
                page = measurement["heading_pages"].get(number)
                bab.append((heading, body_page(page), 1))

    tabel = [
        (f"{label} {title}", body_page(measurement["table_pages"].get(label)), 0)
        for info in chapter_infos
        for label, title in info["tables"]
    ]
    counts = part_counts or {}
    gambar = []
    for info in chapter_infos:
        for label, _, alt in info["figures"]:
            page = measurement["figure_pages"].get(label)
            if page:
                # The caption sits under the LAST slice; the daftar points
                # to the page where the figure starts.
                page = page - max(counts.get(label, 1) - 1, 0)
            gambar.append((f"{label} {alt}", body_page(page), 0))
    return {"isi": isi, "bab": bab, "tabel": tabel, "gambar": gambar}


def _roman_or_dash(page: Optional[int]) -> str:
    return _roman(page) if page else "-"


def _assemble_html(
    measurement: Optional[dict],
    part_counts: Optional[Dict[str, int]] = None,
) -> Tuple[str, Dict[str, list]]:
    """Assemble the full restricted-HTML document for ``genoffice create``."""
    identity = _parse_identity()
    entries = _daftar_entries(measurement, part_counts)

    isi_html, isi_styled = _daftar_html(
        "DAFTAR ISI", entries["isi"] + entries["bab"], page_header=True
    )
    tabel_html, tabel_styled = _daftar_html("DAFTAR TABEL", entries["tabel"])
    gambar_html, gambar_styled = _daftar_html("DAFTAR GAMBAR", entries["gambar"])

    parts = [
        _cover_html(identity),
        _abstract_html(),
        isi_html,
        tabel_html,
        gambar_html,
    ]
    chapters = _collect_chapters()
    parts.extend(html_body for html_body, _ in chapters)

    styled = {
        "isi": isi_styled,
        "bab": entries["bab"],
        "tabel": tabel_styled,
        "gambar": gambar_styled,
    }
    return "".join(parts), styled


# ---------------------------------------------------------------------------
# Page measurement (static daftar page numbers)
# ---------------------------------------------------------------------------

def _page_lines(pdf_path: Path) -> List[List[str]]:
    """Return the stripped text lines of every page of ``pdf_path``."""
    info = subprocess.run(
        ["pdfinfo", str(pdf_path)], capture_output=True, text=True, check=True
    ).stdout
    total = int(re.search(r"Pages:\s+(\d+)", info).group(1))
    pages: List[List[str]] = []
    for page in range(1, total + 1):
        text = subprocess.run(
            ["pdftotext", "-f", str(page), "-l", str(page), str(pdf_path), "-"],
            capture_output=True, text=True, check=True,
        ).stdout
        pages.append([line.strip() for line in text.splitlines()])
    return pages


def _measure_docx(docx_path: Path) -> dict:
    """Locate every daftar target in the rendered DOCX PDF."""
    pdf_path = WORK_DIR / "measure.pdf"
    _convert(docx_path, pdf_path)
    pages = _page_lines(pdf_path)

    front_end = max(
        index for index, lines in enumerate(pages, start=1) if "DAFTAR GAMBAR" in lines
    )
    body_first = None
    for index, lines in enumerate(pages[front_end:], start=front_end + 1):
        if any(line == "BAB I PENDAHULUAN" for line in lines):
            body_first = index
            break
    if body_first is None:
        raise RuntimeError("BAB I start page not found in the rendered DOCX")
    front_count = body_first - 1

    front_pages: Dict[str, int] = {}
    for index, lines in enumerate(pages[1:body_first], start=2):
        for line in lines:
            if line in FRONT_HEADINGS:
                front_pages.setdefault(line, index)

    chapter_starts: Dict[str, int] = {}
    for index, lines in enumerate(pages[body_first - 1 :], start=body_first):
        for line in lines:
            for label in BODY_FIRST_LABELS:
                if re.match(rf"^{re.escape(label)}(?:\s|$)", line):
                    chapter_starts.setdefault(label, index)
                    break

    chapter_infos = [info for _, info in _collect_chapters()]
    caption_prefixes: Dict[str, str] = {}
    for info in chapter_infos:
        for label, title in info["tables"]:
            caption_prefixes[label] = " ".join(title.split())[:24]
        for label, _, alt in info["figures"]:
            caption_prefixes[label] = " ".join(alt.split())[:24]

    heading_pages: Dict[str, int] = {}
    table_pages: Dict[str, int] = {}
    figure_pages: Dict[str, int] = {}
    for index, lines in enumerate(pages[body_first - 1 :], start=body_first):
        for line in lines:
            heading_match = re.match(r"^(\d+\.\d+)\s+\S", line)
            if heading_match and heading_match.group(1) not in heading_pages:
                heading_pages[heading_match.group(1)] = index
            caption_match = re.match(
                r"^(Tabel\s+\d+\.\d+|Gambar\s+\d+\.\d+)\s+(.*)$", line
            )
            if not caption_match:
                continue
            label = caption_match.group(1)
            rest = " ".join(caption_match.group(2).split())
            prefix = caption_prefixes.get(label)
            if not prefix or not rest.startswith(prefix):
                continue
            if label.startswith("Tabel"):
                table_pages.setdefault(label, index)
            else:
                figure_pages.setdefault(label, index)

    return {
        "front_count": front_count,
        "front_pages": front_pages,
        "chapter_starts": chapter_starts,
        "heading_pages": heading_pages,
        "table_pages": table_pages,
        "figure_pages": figure_pages,
        "total": len(pages),
        "chapter_infos": chapter_infos,
    }


# ---------------------------------------------------------------------------
# GenOffice driver
# ---------------------------------------------------------------------------

def _run(args: List[str]) -> subprocess.CompletedProcess:
    result = subprocess.run(args, capture_output=True, text=True, check=False)
    if result.returncode != 0:
        raise RuntimeError(
            f"command failed ({result.returncode}): {' '.join(args)}\n"
            f"{result.stdout[-1500:]}\n{result.stderr[-1500:]}"
        )
    return result


def _convert(docx_path: Path, pdf_path: Path) -> None:
    _run(
        ["genoffice", "convert", str(docx_path), "--to", "pdf",
         "--out", str(pdf_path), "--force"]
    )


def _create(html_path: Path, docx_path: Path) -> None:
    _run(
        ["genoffice", "create", "--type", "docx", "--from", str(html_path),
         "--out", str(docx_path), "--force"]
    )


def _read_items(docx_path: Path) -> List[dict]:
    out = _run(["genoffice", "docs", "read", str(docx_path), "--json"]).stdout
    return json.loads(out)["detail"]["items"]


def _apply(ops: List[dict], docx_path: Path, tag: str) -> None:
    if not ops:
        print(f"[apply:{tag}] no ops")
        return
    ops_path = WORK_DIR / f"ops-{tag}.json"
    ops_path.write_text(json.dumps(ops), encoding="utf-8")
    _run(
        ["genoffice", "docs", "apply", "--ops", str(ops_path), str(docx_path), "--force"]
    )
    print(f"[apply:{tag}] {len(ops)} ops")


# ---------------------------------------------------------------------------
# Styles
# ---------------------------------------------------------------------------

STYLE_DEFS = [
    {
        "styleId": "CoverJudul", "type": "paragraph", "basedOn": "Normal",
        "paragraph": {"align": "center", "lineSpacing": 1.3, "spaceBefore": "28pt"},
        "run": {"bold": True, "fontSize": 18, "fontFamily": "Times New Roman"},
    },
    {
        "styleId": "CoverJenis", "type": "paragraph", "basedOn": "Normal",
        "paragraph": {"align": "center", "spaceBefore": "14pt"},
        "run": {"bold": True, "fontSize": 16, "fontFamily": "Times New Roman"},
    },
    {
        "styleId": "CoverTujuan", "type": "paragraph", "basedOn": "Normal",
        "paragraph": {"align": "center", "spaceBefore": "12pt", "lineSpacing": 1.3},
        "run": {"fontSize": 12, "fontFamily": "Times New Roman"},
    },
    {
        "styleId": "CoverOleh", "type": "paragraph", "basedOn": "Normal",
        "paragraph": {"align": "center", "spaceBefore": "12pt"},
        "run": {"fontSize": 14, "fontFamily": "Times New Roman"},
    },
    {
        "styleId": "CoverNama", "type": "paragraph", "basedOn": "Normal",
        "paragraph": {"align": "center", "spaceBefore": "4pt"},
        "run": {"bold": True, "underline": True, "fontSize": 14,
                "fontFamily": "Times New Roman"},
    },
    {
        "styleId": "CoverNpm", "type": "paragraph", "basedOn": "Normal",
        "paragraph": {"align": "center", "spaceBefore": "0pt"},
        "run": {"bold": True, "fontSize": 14, "fontFamily": "Times New Roman"},
    },
    {
        "styleId": "CoverInst", "type": "paragraph", "basedOn": "Normal",
        "paragraph": {"align": "center", "spaceBefore": "8pt", "lineSpacing": 1.15},
        "run": {"bold": True, "fontSize": 14, "fontFamily": "Times New Roman"},
    },
    {
        "styleId": "CoverInstLine", "type": "paragraph", "basedOn": "Normal",
        "paragraph": {"align": "center", "spaceBefore": "0pt", "lineSpacing": 1.15},
        "run": {"bold": True, "fontSize": 14, "fontFamily": "Times New Roman"},
    },
    {
        "styleId": "AbstrakIsi", "type": "paragraph", "basedOn": "Normal",
        "paragraph": {"align": "justify", "lineSpacing": 1.0,
                      "firstLineIndent": "1cm", "spaceBefore": "0pt",
                      "spaceAfter": "0pt"},
        "run": {"fontSize": 12, "fontFamily": "Times New Roman"},
    },
    {
        # Lampiran 11: the keyword line and the whole English abstract are
        # set in italics.
        "styleId": "AbstrakItalic", "type": "paragraph", "basedOn": "Normal",
        "paragraph": {"align": "justify", "lineSpacing": 1.0,
                      "firstLineIndent": "1cm", "spaceBefore": "0pt",
                      "spaceAfter": "0pt"},
        "run": {"italic": True, "fontSize": 12, "fontFamily": "Times New Roman"},
    },
    {
        "styleId": "JudulFront", "type": "paragraph", "basedOn": "Normal",
        "paragraph": {"align": "center", "spaceBefore": "0pt", "spaceAfter": "18pt",
                      "keepNext": True, "firstLineIndent": "0cm"},
        "run": {"bold": True, "fontSize": 12, "fontFamily": "Times New Roman"},
    },
    {
        "styleId": "JudulBab", "type": "paragraph", "basedOn": "Normal",
        "paragraph": {"align": "center", "spaceBefore": "0pt", "spaceAfter": "24pt",
                      "keepNext": True, "outlineLevel": 1, "lineSpacing": 1.5,
                      "firstLineIndent": "0cm"},
        "run": {"bold": True, "fontSize": 12, "fontFamily": "Times New Roman"},
    },
    {
        "styleId": "SubBab", "type": "paragraph", "basedOn": "Normal",
        "paragraph": {"align": "left", "spaceBefore": "12pt", "spaceAfter": "6pt",
                      "keepNext": True, "outlineLevel": 2, "lineSpacing": 1.5,
                      "firstLineIndent": "0cm"},
        "run": {"bold": True, "fontSize": 12, "fontFamily": "Times New Roman"},
    },
    {
        "styleId": "IsiParagraf", "type": "paragraph", "basedOn": "Normal",
        "paragraph": {"align": "justify", "lineSpacing": 1.5,
                      "firstLineIndent": "1cm", "spaceBefore": "0pt",
                      "spaceAfter": "0pt"},
        "run": {"fontSize": 12, "fontFamily": "Times New Roman"},
    },
    {
        "styleId": "ButirList", "type": "paragraph", "basedOn": "Normal",
        "paragraph": {"align": "justify", "lineSpacing": 1.5,
                      "firstLineIndent": "0cm"},
        "run": {"fontSize": 12, "fontFamily": "Times New Roman"},
    },
    {
        "styleId": "ListAngka", "type": "paragraph", "basedOn": "Normal",
        "paragraph": {"align": "justify", "lineSpacing": 1.5,
                      "indentLeft": "0.75cm", "firstLineIndent": "-0.75cm"},
        "run": {"fontSize": 12, "fontFamily": "Times New Roman"},
    },
    {
        "styleId": "Persamaan", "type": "paragraph", "basedOn": "Normal",
        "paragraph": {"align": "center", "firstLineIndent": "0cm",
                      "spaceBefore": "6pt", "spaceAfter": "6pt"},
        "run": {"fontSize": 12, "fontFamily": "Times New Roman"},
    },
    {
        "styleId": "TocJudul", "type": "paragraph", "basedOn": "Normal",
        "paragraph": {"firstLineIndent": "0cm", "spaceAfter": "6pt",
                      "tabs": [{"pos": TEXT_WIDTH_TWIPS, "align": "right"}]},
        "run": {"fontSize": 12, "fontFamily": "Times New Roman"},
    },
    {
        "styleId": "TocFront", "type": "paragraph", "basedOn": "Normal",
        "paragraph": {"firstLineIndent": "0cm", "lineSpacing": 1.15,
                      "tabs": [{"pos": TEXT_WIDTH_TWIPS, "align": "right",
                                "leader": "dot"}]},
        "run": {"fontSize": 12, "fontFamily": "Times New Roman"},
    },
    {
        "styleId": "TocBab", "type": "paragraph", "basedOn": "Normal",
        "paragraph": {"firstLineIndent": "0cm", "lineSpacing": 1.15,
                      "spaceBefore": "6pt",
                      "tabs": [{"pos": TEXT_WIDTH_TWIPS, "align": "right",
                                "leader": "dot"}]},
        "run": {"bold": True, "fontSize": 12, "fontFamily": "Times New Roman"},
    },
    {
        "styleId": "TocSub", "type": "paragraph", "basedOn": "Normal",
        "paragraph": {"firstLineIndent": "0cm", "lineSpacing": 1.15,
                      "indentLeft": "0.75cm",
                      "tabs": [{"pos": TEXT_WIDTH_TWIPS, "align": "right",
                                "leader": "dot"}]},
        "run": {"fontSize": 12, "fontFamily": "Times New Roman"},
    },
    {
        "styleId": "JudulTabel", "type": "paragraph", "basedOn": "Normal",
        "paragraph": {"align": "center", "firstLineIndent": "0cm",
                      "spaceBefore": "12pt", "spaceAfter": "6pt", "keepNext": True},
        "run": {"fontSize": 12, "fontFamily": "Times New Roman"},
    },
    {
        "styleId": "JudulGambar", "type": "paragraph", "basedOn": "Normal",
        "paragraph": {"align": "center", "firstLineIndent": "0cm",
                      "spaceBefore": "6pt", "spaceAfter": "0pt"},
        "run": {"fontSize": 12, "fontFamily": "Times New Roman"},
    },
    {
        "styleId": "SumberTabel", "type": "paragraph", "basedOn": "Normal",
        "paragraph": {"align": "left", "firstLineIndent": "0cm",
                      "spaceBefore": "3pt", "spaceAfter": "12pt"},
        "run": {"fontSize": 10, "fontFamily": "Times New Roman"},
    },
    {
        "styleId": "Pustaka", "type": "paragraph", "basedOn": "Normal",
        "paragraph": {"align": "justify", "lineSpacing": 1.0,
                      "firstLineIndent": "-1cm", "indentLeft": "1cm",
                      "spaceAfter": "6pt"},
        "run": {"fontSize": 12, "fontFamily": "Times New Roman"},
    },
]

COVER_STYLE_SEQUENCE = [
    "CoverJudul", "CoverJenis", "CoverTujuan", "CoverOleh",
    "CoverNama", "CoverNpm", "CoverNama", "CoverNpm", "CoverNama", "CoverNpm",
    "CoverInst", "CoverInstLine", "CoverInstLine", "CoverInstLine",
    "CoverInstLine", "CoverInstLine",
]


def _style_op(index: int, style_id: str) -> dict:
    return {"op": "applyStyle", "target": {"blockIndexes": [index]},
            "styleId": style_id}


def _classify_blocks(items: List[dict], styled: Dict[str, list]) -> List[dict]:
    """Map every block to its paragraph style (applyStyle + page breaks)."""
    toc_lookup: Dict[str, str] = {}
    for label, _level in styled["isi"]:
        toc_lookup[label] = "TocFront"
    for label, _page, level in styled["bab"]:
        toc_lookup[label] = "TocBab" if level == 2 else "TocSub"
    for label, _page in styled["tabel"]:
        toc_lookup[label] = "TocFront"
    for label, _page in styled["gambar"]:
        toc_lookup[label] = "TocFront"
    # Exact caption labels separate real captions from prose sentences that
    # merely open with the same label ("Tabel 4.1 menunjukkan ...").
    caption_labels = {
        label: ("JudulGambar" if label.startswith("Gambar") else "JudulTabel")
        for label in toc_lookup
        if label.startswith(("Tabel ", "Gambar "))
    }

    ops: List[dict] = []
    cover_seen = 0
    front_seen = 0
    in_body = False
    in_pustaka = False
    for block in items:
        index = block["index"]
        text = (block.get("text") or "").strip()
        kind = block["type"]
        if kind == "table" or text.startswith("IMGMARK") or text == "LOGOMARK":
            continue
        toc_key = text.split("\t")[0].strip()

        if not in_body:
            if text in FRONT_HEADINGS and kind in ("heading", "paragraph"):
                front_seen += 1
                ops.append(_style_op(index, "JudulFront"))
                if front_seen > 1:
                    ops.append({
                        "op": "setParagraphFormat",
                        "target": {"blockIndexes": [index]},
                        "pageBreakBefore": True,
                    })
                continue
            if kind == "heading" and re.match(r"^BAB\s+[IVX]+\b", text):
                in_body = True  # fall through to the body handling below
            elif text == "Halaman":
                ops.append(_style_op(index, "TocJudul"))
                continue
            elif toc_key in toc_lookup:
                ops.append(_style_op(index, toc_lookup[toc_key]))
                continue
            elif front_seen in (1, 2):
                # Abstract prose: single-spaced; the keyword line and the
                # whole English abstract are italic (Lampiran 11).
                italic = text.startswith(("Kata kunci:", "Keywords:")) or front_seen == 2
                ops.append(_style_op(index, "AbstrakItalic" if italic else "AbstrakIsi"))
                continue
            elif cover_seen < len(COVER_STYLE_SEQUENCE):
                style_id = COVER_STYLE_SEQUENCE[cover_seen]
                cover_seen += 1
                if style_id:
                    ops.append(_style_op(index, style_id))
                continue
            else:
                ops.append(_style_op(index, "IsiParagraf"))
                continue

        # Body chapters.
        if kind == "heading" or _heading_like(text):
            if re.match(r"^(BAB\s+[IVX]+\b|DAFTAR PUSTAKA|LAMPIRAN)", text):
                in_pustaka = text.startswith("DAFTAR PUSTAKA")
                ops.append(_style_op(index, "JudulBab"))
            else:
                ops.append(_style_op(index, "SubBab"))
            continue
        if text in caption_labels:
            ops.append(_style_op(index, caption_labels[text]))
            continue
        if text.startswith("Sumber:"):
            ops.append(_style_op(index, "SumberTabel"))
            continue
        if kind == "listitem":
            ops.append(_style_op(index, "ButirList"))
            continue
        if re.match(r"^\d+\.\s", text):
            ops.append(_style_op(index, "ListAngka"))
            continue
        if kind == "protected":
            ops.append(_style_op(index, "Persamaan"))
            continue
        if in_pustaka:
            ops.append(_style_op(index, "Pustaka"))
            continue
        ops.append(_style_op(index, "IsiParagraf"))
    return ops


def _heading_like(text: str) -> bool:
    return bool(
        re.match(r"^BAB\s+[IVX]+\b", text)
        or text in ("ABSTRAK", "ABSTRACT", "DAFTAR ISI", "DAFTAR TABEL",
                    "DAFTAR GAMBAR", "DAFTAR PUSTAKA", "LAMPIRAN")
    )


# ---------------------------------------------------------------------------
# Build phases
# ---------------------------------------------------------------------------

def _phase_styles(docx_path: Path, styled: Dict[str, list]) -> None:
    _apply([{"op": "define_style", **definition} for definition in STYLE_DEFS],
           docx_path, "define-styles")
    items = _read_items(docx_path)
    _apply(_classify_blocks(items, styled), docx_path, "apply-styles")


def _plan_figure_parts(
    width_px: int, height_px: int, remaining_pt: float
) -> Optional[Tuple[str, object]]:
    """Plan how to place a DOCX figure that does not fit the remaining
    space: ("rows", boundaries) slices the source PNG so part 1 fills the
    remaining space and the rest fill whole pages; ("fit", fraction)
    scales the whole picture down when it is only barely over.
    """
    return _plan_figure_split(width_px, height_px, remaining_pt, SPLIT_SAFETY_DOCX_PT)


def _phase_sections(docx_path: Path) -> None:
    items = _read_items(docx_path)
    abstrak_idx = next(
        block["index"] for block in items
        if (block.get("text") or "").strip() == "ABSTRAK"
    )
    body_headings = [
        block["index"] for block in items
        if block["type"] == "heading"
        and re.match(r"^(BAB\s+[IVX]+\b|DAFTAR PUSTAKA|LAMPIRAN)",
                     (block.get("text") or "").strip())
    ]
    if not body_headings:
        raise RuntimeError("body chapter headings not found")
    break_after = [abstrak_idx - 1] + [index - 1 for index in body_headings]
    ops = [
        {"op": "insert_section_break", "afterBlockIndex": index, "type": "nextPage"}
        for index in sorted(break_after, reverse=True)
    ]
    _apply(ops, docx_path, "section-breaks")

    sections = json.loads(
        _run(["genoffice", "docs", "read", str(docx_path), "--sections", "--json"]).stdout
    )["detail"]["sections"]
    print(f"[sections] {len(sections)} sections")
    ops = []
    for section in range(len(sections)):
        setup = {
            "op": "set_page_setup", "section": section, "paper": "A4",
            "margins": {"top": "3cm", "right": "3cm", "bottom": "3cm", "left": "4cm"},
        }
        if section == 0:
            setup["titlePg"] = True
            setup["pageNumberFormat"] = "lowerRoman"
            setup["pageNumberStart"] = 1
        elif section == 1:
            setup["pageNumberFormat"] = "lowerRoman"
        else:
            setup["titlePg"] = True
            setup["pageNumberFormat"] = "decimal"
            if section == 2:
                setup["pageNumberStart"] = 1
        ops.append(setup)
    _apply(ops, docx_path, "page-setup")

    def header_footer(kind: str, text: str, section: int, view: str = "default") -> dict:
        entry = {"op": "set_header_footer", "kind": kind, "text": text,
                 "section": section}
        if view != "default":
            entry["view"] = view
        return entry

    ops = []
    for section in range(len(sections)):
        if section == 0:
            ops += [
                header_footer("header", "", section),
                header_footer("footer", "", section),
                header_footer("header", "", section, "first"),
                header_footer("footer", "", section, "first"),
            ]
        elif section == 1:
            ops += [
                header_footer("header", "", section),
                header_footer("footer", "{PAGE}", section),
            ]
        else:
            # Course-owner decision: Arabic numbers bottom centre on every
            # body page (the PEDOMAN top-right default is overridden).
            ops += [
                header_footer("header", "", section),
                header_footer("footer", "{PAGE}", section),
                header_footer("header", "", section, "first"),
                header_footer("footer", "{PAGE}", section, "first"),
            ]
    _apply(ops, docx_path, "headers-footers")


def _figure_assets() -> Dict[Tuple[str, int], Tuple[str, str, str]]:
    """Map ``(chapter label, marker index)`` to (figure label, alt, src)."""
    assets: Dict[Tuple[str, int], Tuple[str, str, str]] = {}
    for html_body, info in _collect_chapters():
        for marker, (label, src, alt) in enumerate(info["figures"]):
            assets[(info["label"], marker)] = (label, src, alt)
    return assets


def _anchor_remaining_pt(
    measure_pdf: Path, caption_page: int, label: str
) -> Optional[float]:
    """Space left on the page where a figure's anchor text ends, in points.

    Locates the caption line (the last "Gambar <label>" occurrence on the
    caption page), then measures the lowest text above it on that page; a
    caption that sits at the very top of its page means the picture was
    pushed and the anchor text lives on the previous page. The picture
    itself contributes no text, so this measures the prose position
    without the self-reference an ink scan would suffer.
    """
    out = subprocess.run(
        ["pdftotext", "-bbox", str(measure_pdf), "-"],
        capture_output=True, text=True, check=True,
    ).stdout
    pages: Dict[int, List[Tuple[float, float, str]]] = {}
    page_no = 0
    token = re.compile(
        r'<word xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" '
        r'yMax="([\d.]+)">([^<]*)</word>|<page'
    )
    for match in token.finditer(out):
        if match.group(1) is None:
            page_no += 1
            continue
        pages.setdefault(page_no, []).append(
            (float(match.group(2)), float(match.group(4)), match.group(5))
        )
    # Only content-area words count: the footer page number sits below
    # the bottom margin and would poison the anchor measurement.
    content_bottom = 841.89 - PAGE_BOTTOM_PT

    def content_words(page: int) -> List[Tuple[float, float, str]]:
        return [
            (ymin, ymax, word)
            for ymin, ymax, word in pages.get(page, [])
            if ymax <= content_bottom + 2
        ]

    words = content_words(caption_page)
    label_head, label_tail = label.split()[0], label.split()[1]
    caption_top = None
    for index in range(len(words) - 1, -1, -1):
        ymin, _ymax, word = words[index]
        if word == label_head and index + 1 < len(words) and words[index + 1][2] == label_tail:
            caption_top = ymin
            break
    if caption_top is None:
        return None
    anchor_bottom = max(
        (ymax for ymin, ymax, _word in words if ymax < caption_top - 1),
        default=0.0,
    )
    if anchor_bottom <= 1.0:
        # The caption opens its page: the picture was pushed and the
        # anchor text ends on the previous page.
        previous = content_words(caption_page - 1)
        anchor_bottom = max((ymax for _ymin, ymax, _w in previous), default=0.0)
    return content_bottom - anchor_bottom


def _decide_figure_plan(
    label: str,
    src: str,
    parts: int,
    measurement: Optional[dict],
    current_plans: Dict[str, Tuple[str, object]],
) -> Optional[Tuple[str, object]]:
    """Decide the placement plan for one figure from the previous render.

    Returns ``("rows", boundaries)`` to slice the source PNG (part 1
    fills the anchor page, the rest fill whole pages), ``("fit",
    fraction)`` to scale the whole picture down, or ``None`` for the
    default capped single picture. Only figures taller than one content
    page are ever planned, and only once a measurement exists. The plan
    is idempotent: the anchor text position does not depend on the
    figure's own slices.
    """
    resolved = REPORT_DIR / src
    size = _png_size(resolved)
    if not size:
        return None
    width_px, height_px = size
    scaled_pt = TEXT_WIDTH_PT * height_px / width_px
    if scaled_pt <= CONTENT_HEIGHT_PT:
        return None
    if measurement is None:
        return None
    measure_pdf = WORK_DIR / "measure.pdf"
    if not measure_pdf.is_file():
        return None
    caption_page = measurement["figure_pages"].get(label)
    if not caption_page:
        return None
    remaining = _anchor_remaining_pt(measure_pdf, caption_page, label)
    if remaining is None:
        return current_plans.get(label)
    return _plan_figure_split(width_px, height_px, remaining, SPLIT_SAFETY_DOCX_PT)


def _phase_figures(
    docx_path: Path,
    measurement: Optional[dict] = None,
    plans: Optional[Dict[str, Tuple[str, object]]] = None,
    part_counts: Optional[Dict[str, int]] = None,
) -> Dict[str, int]:
    """Insert every figure, returning the per-figure part counts that the
    next build attempt must reuse for its static daftar offsets."""
    plans = dict(plans or {})
    part_counts = dict(part_counts or {})
    items = _read_items(docx_path)
    assets = _figure_assets()

    current: Optional[str] = None
    chapter_of: Dict[int, str] = {}
    marker_of: Dict[int, int] = {}
    for block in items:
        text = (block.get("text") or "").strip()
        if block["type"] == "heading" and re.match(r"^(BAB\s+[IVX]+\b|DAFTAR PUSTAKA|LAMPIRAN)", text):
            current = " ".join(text.split()[:2]) if text.startswith("BAB") else text
        match = re.fullmatch(r"IMGMARK(\d+)", text)
        if match:
            chapter_of[block["index"]] = current or ""
            marker_of[block["index"]] = int(match.group(1))

    new_counts: Dict[str, int] = {}
    ops: List[dict] = []
    for index in sorted(marker_of, reverse=True):
        key = (chapter_of[index], marker_of[index])
        if key not in assets:
            raise RuntimeError(f"figure marker {key} has no asset mapping")
        label, src, alt = assets[key]
        resolved = (REPORT_DIR / src).resolve()
        sumber = SUMBER_DOC if "/screenshots/" in src else SUMBER_DATA
        size = _png_size(resolved) or (FIG_MAX_WIDTH_PX, FIG_MAX_HEIGHT_PX)
        width_src, height_src = size
        plan = _decide_figure_plan(
            label, src, part_counts.get(label, 0), measurement, plans
        )
        picture_ops: List[dict] = []
        cursor = index
        if plan and plan[0] == "rows":
            boundaries = plan[1]
            parts = _slice_image(resolved, boundaries)
            edges = [0, *boundaries, height_src]
            for part_index, part in enumerate(parts):
                span_px = edges[part_index + 1] - edges[part_index]
                display_h_px = round(span_px * (TEXT_WIDTH_PT / width_src) * 4 / 3)
                cursor += 1
                picture_ops.append({
                    "op": "insert_picture",
                    "url": "data:image/png;base64,"
                           + base64.b64encode(part).decode("ascii"),
                    "width": f"{TEXT_WIDTH_DISPLAY_PX}px",
                    "height": f"{display_h_px}px",
                    "afterBlockIndex": cursor - 1,
                })
            new_counts[label] = len(parts)
        elif plan and plan[0] == "fit":
            fraction = plan[1]
            display_w = round(TEXT_WIDTH_DISPLAY_PX * fraction)
            display_h = round(height_src * (display_w / width_src))
            cursor += 1
            picture_ops.append({
                "op": "insert_picture",
                "url": str(resolved),
                "width": f"{display_w}px", "height": f"{display_h}px",
                "afterBlockIndex": cursor - 1,
            })
            new_counts[label] = 1
        else:
            width, height = _figure_display_size(src)
            cursor += 1
            if height:
                picture_ops.append({
                    "op": "insert_picture", "url": str(resolved),
                    "width": f"{width}px", "height": f"{height}px",
                    "afterBlockIndex": cursor - 1,
                })
            else:
                picture_ops.append({
                    "op": "insert_image", "url": str(resolved),
                    "maxWidthPx": FIG_MAX_WIDTH_PX,
                    "afterBlockIndex": cursor - 1,
                })
            new_counts[label] = 1
        ops += picture_ops
        ops.append({
            "op": "insert_content", "afterBlockIndex": cursor,
            "html": f"<p>{label} {alt}</p><p>{sumber}</p>",
        })
        ops.append({"op": "deleteBlocks", "target": {"blockIndexes": [index]}})

    logo_idx = next(
        (block["index"] for block in items
         if (block.get("text") or "").strip() == "LOGOMARK"), None
    )
    if logo_idx is not None:
        size = _png_size(LOGO_FILE) or (350, 350)
        logo_height = round(size[1] * LOGO_WIDTH_PX / size[0])
        ops += [
            {"op": "insert_picture", "url": str(LOGO_FILE.resolve()),
             "width": f"{LOGO_WIDTH_PX}px", "height": f"{logo_height}px",
             "afterBlockIndex": logo_idx},
            {"op": "deleteBlocks", "target": {"blockIndexes": [logo_idx]}},
        ]
    _apply(ops, docx_path, "figures")

    # Center every picture (cover logo included) and style the freshly
    # inserted caption / Sumber paragraphs. Match on the exact inserted
    # strings so the static daftar gambar rows (which start with the same
    # label but carry a tab and page number) keep their TocFront style.
    known_captions = {
        f"{label} {alt}"
        for _html_body, info in _collect_chapters()
        for label, _src, alt in info["figures"]
    }
    known_sumber = {SUMBER_DATA, SUMBER_DOC}
    items = _read_items(docx_path)
    ops = [
        {"op": "setImageProperties", "target": {"nodeType": "image"}, "align": "center"}
    ]
    for block in items:
        text = (block.get("text") or "").strip()
        if text in known_captions:
            ops.append(_style_op(block["index"], "JudulGambar"))
        elif text in known_sumber:
            ops.append(_style_op(block["index"], "SumberTabel"))
    _apply(ops, docx_path, "image-align")
    return new_counts


def _table_specs() -> List[dict]:
    """Column widths per table, in document order, from the Markdown source."""
    specs: List[dict] = []
    for path in CHAPTER_FILES:
        raw = path.read_text(encoding="utf-8")
        for match in re.finditer(r"((?:^\|.*\|\s*$\n?)+)", raw, flags=re.MULTILINE):
            rows: List[List[str]] = []
            for line in match.group(1).strip().splitlines():
                if re.match(r"^\|[\s:|-]+\|$", line.strip()):
                    continue
                cells = [cell.strip() for cell in line.strip().strip("|").split("|")]
                rows.append(cells)
            if len(rows) < 2:
                continue
            ncols = len(rows[0])
            specs.append({
                "header": rows[0][0],
                "ncols": ncols,
                "widths": _column_widths(rows, ncols),
            })
    return specs


def _column_widths(rows: List[List[str]], ncols: int) -> List[int]:
    """Proportional widths by longest cell text, minimum 620 twips."""
    lens = []
    for col in range(ncols):
        longest = max(
            (len(re.sub(r"`", "", row[col])) for row in rows if col < len(row)),
            default=6,
        )
        lens.append(max(longest, 6))
    widths = [TEXT_WIDTH_TWIPS * value / sum(lens) for value in lens]
    minimum = 620
    for _ in range(4):
        deficit = sum(max(minimum - width, 0) for width in widths)
        if deficit == 0:
            break
        widths = [max(width, minimum) for width in widths]
        free = [width - minimum for width in widths]
        free_total = sum(free) or 1
        widths = [
            minimum + free[index] - deficit * free[index] / free_total
            for index in range(ncols)
        ]
    widths = [int(width) for width in widths]
    widths[-1] += TEXT_WIDTH_TWIPS - sum(widths)
    return widths


def _phase_tables(docx_path: Path) -> None:
    # Batch A: the Sumber line below every table, bottom-up.
    items = _read_items(docx_path)
    text_of = {block["index"]: (block.get("text") or "").strip() for block in items}
    sumber_targets = [
        block["index"] for block in items
        if block["type"] == "table"
        and not text_of.get(block["index"] + 1, "").startswith("Sumber:")
    ]
    _apply(
        [{"op": "insert_content", "afterBlockIndex": index, "html": f"<p>{SUMBER_DATA}</p>"}
         for index in sorted(sumber_targets, reverse=True)],
        docx_path, "table-sumber",
    )

    # Batch B: fonts, spacing and column widths (fresh read).
    items = _read_items(docx_path)
    tables = [
        (block["index"], block.get("text") or "")
        for block in items if block["type"] == "table"
    ]
    specs = _table_specs()
    if len(tables) != len(specs):
        raise RuntimeError(
            f"table count mismatch: document {len(tables)} vs source {len(specs)}"
        )
    ops: List[dict] = []
    sumber_indexes = [
        block["index"] for block in items
        if (block.get("text") or "").strip().startswith("Sumber:")
    ]
    for index in sumber_indexes:
        ops += [
            _style_op(index, "SumberTabel"),
            {"op": "setParagraphFormat", "target": {"blockIndexes": [index]},
             "align": "left", "indentFirstLine": 0},
        ]
    for (index, text), spec in zip(tables, specs):
        ops += [
            {"op": "setParagraphFormat", "target": {"blockIndexes": [index]},
             "lineSpacing": 1.0, "indentFirstLine": 0, "spaceBefore": 0,
             "spaceAfter": 0},
        ]
        for col, width in enumerate(spec["widths"]):
            ops.append({
                "op": "setTableCellFormat", "target": {"blockIndexes": [index]},
                "range": {"row": 0, "col": col}, "width": width,
            })
    _apply(ops, docx_path, "tables")


# ---------------------------------------------------------------------------
# Direct XML patch (after every GenOffice op)
# ---------------------------------------------------------------------------

def _patch_document(docx_path: Path) -> None:
    """Right-align page headers, centre footers, Times the page numbers.

    GenOffice ``set_header_footer`` cannot align, so the header/footer parts
    are patched with lxml (keeping the original nsmap; ElementTree would
    corrupt the MCE namespaces OnlyOffice relies on). The document pass also
    sets explicit Times New Roman on table cell runs (GenOffice ``setFont``
    does not fan out into table cells), direct ``keepNext`` on heading and
    caption paragraphs, ``widowControl`` everywhere, and a direct left
    alignment on the Sumber lines (the audit checks direct properties).
    """
    from lxml import etree

    with zipfile.ZipFile(docx_path) as archive:
        entries = {info.filename: archive.read(info.filename)
                   for info in archive.infolist()}

    word_ns = "http://schemas.openxmlformats.org/wordprocessingml/2006/main"
    patched: Dict[str, bytes] = {}

    # Style-level bold/italic toggles need an explicit w:val for consumers
    # that read the attribute (GenOffice writes bare <w:b/>).
    styles_root = etree.fromstring(entries["word/styles.xml"])
    for element in styles_root.iter():
        tag = element.tag.split("}", 1)[-1]
        if tag in ("b", "bCs", "i", "iCs") and element.get(f"{{{word_ns}}}val") is None:
            element.set(f"{{{word_ns}}}val", "1")
        elif tag == "u" and element.get(f"{{{word_ns}}}val") is None:
            element.set(f"{{{word_ns}}}val", "single")
    patched["word/styles.xml"] = etree.tostring(
        styles_root, xml_declaration=True, encoding="UTF-8", standalone=True
    )
    for name in sorted(entries):
        if not re.match(r"word/(header|footer)\d*\.xml$", name):
            continue
        root = etree.fromstring(entries[name])
        has_page = any(
            "PAGE" in (node.text or "")
            for node in root.iter(f"{{{word_ns}}}instrText")
        )
        align = "right" if "header" in name else "center"
        for paragraph in root.iter(f"{{{word_ns}}}p"):
            if not has_page and not "".join(paragraph.itertext()).strip():
                continue
            ppr = paragraph.find(f"{{{word_ns}}}pPr")
            if ppr is None:
                ppr = paragraph.makeelement(f"{{{word_ns}}}pPr", {})
                paragraph.insert(0, ppr)
            jc = ppr.find(f"{{{word_ns}}}jc")
            if jc is None:
                jc = ppr.makeelement(f"{{{word_ns}}}jc", {})
                anchor = None
                for tag in ("rPr", "sectPr"):
                    anchor = ppr.find(f"{{{word_ns}}}{tag}")
                    if anchor is not None:
                        break
                if anchor is not None:
                    anchor.addprevious(jc)
                else:
                    ppr.append(jc)
            jc.set(f"{{{word_ns}}}val", align)
        for run in root.iter(f"{{{word_ns}}}r"):
            rpr = run.find(f"{{{word_ns}}}rPr")
            if rpr is None:
                rpr = run.makeelement(f"{{{word_ns}}}rPr", {})
                run.insert(0, rpr)
            for tag, attr in (("rFonts", None), ("sz", None)):
                node = rpr.find(f"{{{word_ns}}}{tag}")
                if node is None:
                    node = rpr.makeelement(f"{{{word_ns}}}{tag}", {})
                    rpr.append(node)
                if tag == "rFonts":
                    for slot in ("ascii", "hAnsi", "cs"):
                        node.set(f"{{{word_ns}}}{slot}", "Times New Roman")
                else:
                    node.set(f"{{{word_ns}}}val", "24")
        patched[name] = etree.tostring(root, xml_declaration=True,
                                       encoding="UTF-8", standalone=True)

    # Document-level audit prerequisites.
    body = etree.fromstring(entries["word/document.xml"])
    keep_styles = {
        "JudulFront", "JudulBab", "SubBab", "JudulTabel", "JudulGambar",
    }
    ppr_order = [
        "pStyle", "keepNext", "keepLines", "pageBreakBefore", "framePr",
        "widowControl", "numPr", "suppressLineNumbers", "pBdr", "shd", "tabs",
        "suppressAutoHyphens", "kinsoku", "wordWrap", "overflowPunct",
        "topLinePunct", "autoSpaceDE", "autoSpaceDN", "bidi",
        "adjustRightInd", "snapToGrid", "spacing", "ind", "contextualSpacing",
        "mirrorIndents", "suppressOverlap", "jc", "textDirection",
        "textAlignment", "textboxTightWrap", "outlineLvl", "divId", "cnfStyle",
        "rPr", "sectPr", "pPrChange",
    ]

    def sort_ppr(ppr) -> None:
        def key(element) -> int:
            tag = element.tag.split("}", 1)[-1]
            return ppr_order.index(tag) if tag in ppr_order else len(ppr_order)

        children = sorted(list(ppr), key=key)
        for child in children:
            ppr.remove(child)
        for child in children:
            ppr.append(child)

    for paragraph in body.iter(f"{{{word_ns}}}p"):
        ppr = paragraph.find(f"{{{word_ns}}}pPr")
        if ppr is None:
            ppr = paragraph.makeelement(f"{{{word_ns}}}pPr", {})
            paragraph.insert(0, ppr)
        style = ppr.find(f"{{{word_ns}}}pStyle")
        style_id = style.get(f"{{{word_ns}}}val") if style is not None else ""

        def ensure(tag: str, attrs: Optional[Dict[str, str]] = None) -> None:
            node = ppr.find(f"{{{word_ns}}}{tag}")
            if node is None:
                node = ppr.makeelement(f"{{{word_ns}}}{tag}", {})
                ppr.append(node)
            for key, value in (attrs or {}).items():
                node.set(f"{{{word_ns}}}{key}", value)

        text = "".join(paragraph.itertext()).strip()
        if style_id in keep_styles or re.match(r"^(Tabel|Gambar|Kutipan)\s+\d+", text):
            ensure("keepNext")
        if not text:
            continue
        ensure("widowControl", {"val": "1"})
        if style_id == "SumberTabel" or text.startswith("Sumber:"):
            ensure("jc", {"val": "left"})
        sort_ppr(ppr)

    # Table cell runs: explicit Times New Roman (A1) — setFont does not
    # reach inside tables.
    for table in body.iter(f"{{{word_ns}}}tbl"):
        first_row = table.find(f"{{{word_ns}}}tr")
        if first_row is not None:
            trpr = first_row.find(f"{{{word_ns}}}trPr")
            if trpr is None:
                trpr = first_row.makeelement(f"{{{word_ns}}}trPr", {})
                first_row.insert(0, trpr)
            if trpr.find(f"{{{word_ns}}}tblHeader") is None:
                trpr.append(trpr.makeelement(f"{{{word_ns}}}tblHeader", {}))
        # Explicit cell margins (A21): Word defaults to zero vertical
        # padding while LibreOffice/OnlyOffice pad on their own, so declare
        # the standard (left/right 108, top/bottom 57 twips) on every table.
        tblpr = table.find(f"{{{word_ns}}}tblPr")
        if tblpr is not None:
            margins = tblpr.find(f"{{{word_ns}}}tblCellMar")
            if margins is None:
                margins = tblpr.makeelement(f"{{{word_ns}}}tblCellMar", {})
                anchor = None
                for tag in ("tblLook", "tblCaption", "tblDescription"):
                    anchor = tblpr.find(f"{{{word_ns}}}{tag}")
                    if anchor is not None:
                        break
                if anchor is not None:
                    anchor.addprevious(margins)
                else:
                    tblpr.append(margins)
            for side, width in (
                ("top", "57"), ("left", "108"), ("bottom", "57"), ("right", "108"),
            ):
                node = margins.find(f"{{{word_ns}}}{side}")
                if node is None:
                    node = margins.makeelement(f"{{{word_ns}}}{side}", {})
                    margins.append(node)
                node.set(f"{{{word_ns}}}w", width)
                node.set(f"{{{word_ns}}}type", "dxa")
        for run in table.iter(f"{{{word_ns}}}r"):
            rpr = run.find(f"{{{word_ns}}}rPr")
            if rpr is None:
                rpr = run.makeelement(f"{{{word_ns}}}rPr", {})
                run.insert(0, rpr)
            fonts = rpr.find(f"{{{word_ns}}}rFonts")
            if fonts is None:
                fonts = rpr.makeelement(f"{{{word_ns}}}rFonts", {})
                rpr.insert(0, fonts)
            for slot in ("ascii", "hAnsi", "cs"):
                fonts.set(f"{{{word_ns}}}{slot}", "Times New Roman")
            size = rpr.find(f"{{{word_ns}}}sz")
            if size is None:
                size = rpr.makeelement(f"{{{word_ns}}}sz", {})
                rpr.append(size)
            size.set(f"{{{word_ns}}}val", "22")
    patched["word/document.xml"] = etree.tostring(
        body, xml_declaration=True, encoding="UTF-8", standalone=True
    )

    entries.update(patched)
    with zipfile.ZipFile(docx_path, "w", zipfile.ZIP_DEFLATED) as archive:
        for name, data in entries.items():
            archive.writestr(name, data)
    print(f"[patch] headers/footers aligned, tables repeat header ({len(patched)} parts)")


def _phase_wrap_daftar(docx_path: Path) -> None:
    """Wrap the static daftar entries in block content controls.

    Mirrors the Word TOC gallery: the entry rows live inside a ``w:sdt`` the
    way the previous build shipped them, which keeps the structural rows out
    of the prose audits and marks the region as one updatable block.
    """
    sections = json.loads(
        _run(["genoffice", "docs", "read", str(docx_path), "--sections", "--json"]).stdout
    )["detail"]["sections"]
    front = sections[1]
    front_end = front["lastBlock"]
    items = _read_items(docx_path)

    heading_indexes = {}
    for block in items:
        text = (block.get("text") or "").split("\t")[0].strip()
        if text in ("DAFTAR ISI", "DAFTAR TABEL", "DAFTAR GAMBAR"):
            heading_indexes.setdefault(text, block["index"])

    ranges = []
    isi_start = heading_indexes.get("DAFTAR ISI")
    tabel_start = heading_indexes.get("DAFTAR TABEL")
    gambar_start = heading_indexes.get("DAFTAR GAMBAR")
    if not (isi_start and tabel_start and gambar_start):
        raise RuntimeError(f"daftar headings not found: {heading_indexes}")
    ranges.append((isi_start + 2, tabel_start - 1, "DaftarIsi"))
    ranges.append((tabel_start + 1, gambar_start - 1, "DaftarTabel"))
    ranges.append((gambar_start + 1, front_end - 1, "DaftarGambar"))
    if ranges[-1][1] >= front_end:
        raise RuntimeError("daftar gambar range crosses the section break")
    ops = [
        {"op": "wrap_content_control", "startBlockIndex": start,
         "endBlockIndex": end, "tag": tag, "title": tag}
        for start, end, tag in sorted(ranges, reverse=True)
    ]
    _apply(ops, docx_path, "wrap-daftar")


# ---------------------------------------------------------------------------
# Build loop
# ---------------------------------------------------------------------------

def _entries_fingerprint(entries: Dict[str, list]) -> str:
    return json.dumps(
        {key: [(label, page) for label, page, _level in value]
         for key, value in entries.items()},
        sort_keys=True,
    )


def build_docx(output: Path = OUTPUT_DOCX, max_attempts: int = 5) -> dict:
    """Build the deliverable DOCX with a converged static daftar."""
    WORK_DIR.mkdir(parents=True, exist_ok=True)
    measurement = None
    previous: Optional[str] = None
    plans: Dict[str, Tuple[str, object]] = {}
    part_counts: Dict[str, int] = {}
    docx_path = WORK_DIR / "Kelompok_4.docx"
    for attempt in range(max_attempts):
        html_text, styled = _assemble_html(measurement, part_counts)
        html_path = WORK_DIR / "report.html"
        html_path.write_text(html_text, encoding="utf-8")
        _create(html_path, docx_path)
        print(f"[build] attempt {attempt}: created ({docx_path.stat().st_size} bytes)")
        _phase_styles(docx_path, styled)
        _phase_sections(docx_path)
        new_counts = _phase_figures(docx_path, measurement, plans, part_counts)
        _phase_tables(docx_path)
        _phase_wrap_daftar(docx_path)
        _patch_document(docx_path)

        measurement = _measure_docx(docx_path)
        entries = _daftar_entries(measurement, new_counts)
        fingerprint = _entries_fingerprint(entries)
        state_stable = new_counts == part_counts
        print(
            f"[build] attempt {attempt}: pages={measurement['total']} "
            f"front={measurement['front_count']} fingerprint={fingerprint[:80]}"
        )
        if fingerprint == previous and state_stable:
            break
        previous = fingerprint
        part_counts = new_counts
        plans = {
            label: plan
            for label, plan in (
                (label, _decide_figure_plan(
                    label, src, part_counts.get(label, 0), measurement, plans
                ))
                for _html_body, info in _collect_chapters()
                for label, src, _alt in info["figures"]
            )
            if plan
        }

    output.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy(docx_path, output)
    print(f"[build] wrote {output} ({output.stat().st_size} bytes)")
    return measurement


def main() -> None:
    output = REPORT_DIR / "Kelompok_4.docx"
    if "--out" in sys.argv:
        output = Path(sys.argv[sys.argv.index("--out") + 1])
    build_docx(output)


if __name__ == "__main__":
    main()
