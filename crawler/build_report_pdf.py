"""Build the course report PDF in the USK FMIPA Tugas Akhir layout.

Reference: docs/report/template/PEDOMAN_FORMAT_USK.md and
docs/report/template/template_ta_fmipa_usk_2024.pdf (Lampiran 7-17). The
report implements the page setup (A4, margins left 4 cm / top 3 cm /
right 3 cm / bottom 3 cm, Times New Roman 12 pt, 1.5 line spacing,
justified text with first-line indents) and the page numbering scheme
(front matter in lowercase roman numerals, body chapters in Arabic
numerals, all at the bottom centre per the course owner's decision).

Excluded on purpose per the course brief: lembar pengesahan, pernyataan
bebas plagiasi, halaman deklarasi, publication/distribution forms, and
the "Lampiran N" annotation labels the template uses to describe its own
format pages.

The build is a two-pass pipeline: pass 1 renders the document with
placeholder daftar entries, measures real page numbers for every heading,
table caption, and figure (pdftotext + pdfimages), and pass 2 re-renders
with the measured entries and stamps the page numbers (reportlab + pypdf)
because headless Chromium cannot draw CSS margin boxes.
"""

import base64
import html
import os
import re
import shutil
import subprocess
import tempfile
from pathlib import Path
from typing import Dict, List, Optional, Tuple

from markdown_it import MarkdownIt

# Page geometry shared by the layout CSS and figure handling. A4 is
# 595.27 x 841.89 pt; margins 4 cm left / 3 cm elsewhere.
PAGE_BOTTOM_PT = 3 * 28.35
CONTENT_HEIGHT_PT = 841.89 - 2 * PAGE_BOTTOM_PT
TEXT_WIDTH_PT = 14 * 28.35

REPORT_DIR = Path("docs/report")
CHAPTER_FILES = [
    REPORT_DIR / "BAB_I_Pendahuluan.md",
    REPORT_DIR / "BAB_II_Tinjauan_Kepustakaan.md",
    REPORT_DIR / "BAB_III_Metode_Penelitian.md",
    REPORT_DIR / "BAB_IV_Hasil_dan_Pembahasan.md",
    REPORT_DIR / "BAB_V_Kesimpulan_dan_Saran.md",
    REPORT_DIR / "Daftar_Pustaka.md",
    REPORT_DIR / "Lampiran_Kontribusi_Anggota.md",
]
IDENTITY_FILE = REPORT_DIR / "00_Halaman_Judul_dan_Pengesahan.md"
ABSTRACT_FILE = REPORT_DIR / "01_Abstrak_dan_Abstract.md"
LOGO_FILE = REPORT_DIR / "assets" / "usk-logo-black-white.png"
OUTPUT_PDF = REPORT_DIR / "Kelompok_4.pdf"

CHAPTER_LABELS = {
    "BAB_I_Pendahuluan.md": ("BAB I", "PENDAHULUAN"),
    "BAB_II_Tinjauan_Kepustakaan.md": ("BAB II", "TINJAUAN KEPUSTAKAAN"),
    "BAB_III_Metode_Penelitian.md": ("BAB III", "METODE PENELITIAN"),
    "BAB_IV_Hasil_dan_Pembahasan.md": ("BAB IV", "HASIL DAN PEMBAHASAN"),
    "BAB_V_Kesimpulan_dan_Saran.md": ("BAB V", "KESIMPULAN DAN SARAN"),
    "Daftar_Pustaka.md": ("DAFTAR PUSTAKA", None),
    "Lampiran_Kontribusi_Anggota.md": ("LAMPIRAN", "MATRIKS KONTRIBUSI ANGGOTA"),
}

EDGE_CANDIDATES = [
    r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
    r"C:\Program Files\Microsoft\Edge\Application\msedge.exe",
    r"C:\Program Files\Google\Chrome\Application\chrome.exe",
    "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
]
BROWSER_COMMANDS = [
    "msedge",
    "microsoft-edge",
    "microsoft-edge-stable",
    "google-chrome",
    "google-chrome-stable",
    "chromium",
    "chromium-browser",
]


def _find_browser() -> str:
    for command in BROWSER_COMMANDS:
        resolved = shutil.which(command)
        if resolved:
            return resolved
    for path in EDGE_CANDIDATES:
        if os.path.isfile(path):
            return path
    raise FileNotFoundError(
        "No headless Chromium/Edge binary found on system. "
        "Install Microsoft Edge or Google Chrome (or set PATH to include it)."
    )


# ---------------------------------------------------------------------------
# Identity parsing (single source of truth: 00_Halaman_Judul_dan_Pengesahan.md)
# ---------------------------------------------------------------------------

def _parse_identity() -> Dict[str, object]:
    raw = IDENTITY_FILE.read_text(encoding="utf-8")
    lines = [line.strip().lstrip("*").strip() for line in raw.splitlines()]

    def find(prefix: str) -> str:
        for line in lines:
            if line.startswith(prefix):
                return line[len(prefix):].strip().rstrip("*").strip()
        raise ValueError(f"Identity line starting with {prefix!r} not found")

    subtitle_lines = [
        line.lstrip("#").strip()
        for line in raw.splitlines()
        if re.match(r"^#{2,3}\s+", line) and "Halaman Judul" not in line
    ]
    if len(subtitle_lines) < 2:
        raise ValueError("Cover subtitle lines not found in the identity file")
    subtitle, subtitle2 = subtitle_lines[0], subtitle_lines[1]
    members: List[Tuple[str, str]] = []
    for line in lines:
        match = re.match(r"^\d+\.\s+(.+?)\s*\(NPM\.\s*([^)]+)\)", line)
        if match:
            members.append((match.group(1), match.group(2)))
    if len(members) != 3:
        raise ValueError(f"Expected 3 team members, parsed {len(members)}")
    dosen_match = re.search(r"\*\*Dosen Pengampu:\*\*\s*(.+?)(?:\s*\(|$)", raw)
    if not dosen_match:
        raise ValueError("Dosen Pengampu line not found in the identity file")
    dosen = dosen_match.group(1).strip()
    return {
        "subtitle": subtitle,
        "subtitle2": subtitle2,
        "members": members,
        "dosen": dosen,
    }


# ---------------------------------------------------------------------------
# Markdown helpers (math preprocessing + local image embedding, unchanged)
# ---------------------------------------------------------------------------

def _extract_braced(text: str, start: int) -> tuple[str, int]:
    """Extract balanced {...} group starting at index `start`."""
    if start >= len(text) or text[start] != "{":
        return "", start
    depth = 0
    for idx in range(start, len(text)):
        if text[idx] == "{":
            depth += 1
        elif text[idx] == "}":
            depth -= 1
            if depth == 0:
                return text[start + 1 : idx], idx + 1
    return text[start + 1 :], len(text)


def _replace_fracs(expr: str) -> str:
    """Replace nested \\frac{num}{den} expressions cleanly without regex brace issues."""
    out: List[str] = []
    i = 0
    while i < len(expr):
        if expr.startswith(r"\frac{", i):
            num, pos = _extract_braced(expr, i + 5)
            if pos < len(expr) and expr[pos] == "{":
                den, pos2 = _extract_braced(expr, pos)
                num_clean = _replace_fracs(num)
                den_clean = _replace_fracs(den)
                out.append(f"({num_clean}) / ({den_clean})")
                i = pos2
                continue
        out.append(expr[i])
        i += 1
    return "".join(out)


def _latex_to_readable_html(expr: str) -> str:
    """Convert subset of LaTeX math used in report chapters to clean HTML."""
    s = expr.strip()
    s = re.sub(r"\\text\{([^}]*)\}", r"\1", s)
    s = _replace_fracs(s)
    replacements = [
        (r"\\left\(", "("),
        (r"\\right\)", ")"),
        (r"\\sum_\{([^}]*)\}\^\{([^}]*)\}", r"&Sigma;<sub>\1</sub><sup>\2</sup>"),
        (r"\\sum_\{([^}]*)\}", r"&Sigma;<sub>\1</sub>"),
        (r"\\ln", "ln"),
        (r"\\cdot", " &middot; "),
        (r"\\cap", " &cap; "),
        (r"\\in", " &isin; "),
        (r"\\hat\{u\}", "u&#770;"),
        (r"\\hat\{v\}", "v&#770;"),
        (r"\\hat\{V\}", "V&#770;"),
        (r"\\\|([^|]+)\\\|_2", r"||\1||<sub>2</sub>"),
        (r"\\\|", "||"),
        (r"\\quad", " &nbsp;&nbsp; "),
        (r"\{,\}", ","),
        (r"_\{([^}]*)\}", r"<sub>\1</sub>"),
        (r"\^\{([^}]*)\}", r"<sup>\1</sup>"),
        (r"_([A-Za-z0-9]+)", r"<sub>\1</sub>"),
        (r"\^([A-Za-z0-9]+)", r"<sup>\1</sup>"),
    ]
    for pattern, repl in replacements:
        s = re.sub(pattern, repl, s)
    return s.replace("{", "").replace("}", "")


def _preprocess_math(md_text: str) -> str:
    def _block_sub(match: re.Match) -> str:
        rendered = _latex_to_readable_html(match.group(1))
        return f'\n<div class="equation">{rendered}</div>\n'

    def _inline_sub(match: re.Match) -> str:
        rendered = _latex_to_readable_html(match.group(1))
        return f'<span class="inline-math">{rendered}</span>'

    md_text = re.sub(r"\$\$(.+?)\$\$", _block_sub, md_text, flags=re.DOTALL)
    md_text = re.sub(r"(?<!\$)\$([^$\n]+?)\$(?!\$)", _inline_sub, md_text)
    return md_text


def _embed_local_images(
    html_body: str, base_dir: Path, figure_prefix: Optional[str]
) -> Tuple[str, List[Tuple[str, str]], Dict[str, Path]]:
    """Embed local images as data URIs and number figures per chapter.

    Returns the rewritten HTML, ordered ``(label, title)`` pairs for the
    daftar gambar, and a ``label -> source path`` map used by the
    figure-slicing planner. ``figure_prefix`` is the chapter Arabic
    numeral (for example ``"4"`` produces Gambar 4.1, 4.2, ...).
    """
    img_pattern = re.compile(r'<img\s+([^>]*?)src="([^"]+)"([^>]*?)/?>', re.IGNORECASE)
    labels: List[Tuple[str, str]] = []
    sources: Dict[str, Path] = {}
    counter = {"index": 0}

    def _replace(match: re.Match) -> str:
        before, src, after = match.group(1), match.group(2), match.group(3)
        if src.startswith(("http://", "https://", "data:")):
            return match.group(0)
        img_path = (base_dir / src).resolve()
        if not img_path.is_file():
            return match.group(0)
        encoded = base64.b64encode(img_path.read_bytes()).decode("ascii")
        alt_match = re.search(r'alt="([^"]*)"', before + after)
        caption = html.unescape(alt_match.group(1)) if alt_match else ""
        counter["index"] += 1
        label = f"Gambar {figure_prefix}.{counter['index']}"
        labels.append((label, caption))
        sources[label] = img_path
        sumber = (
            "Sumber: Dokumentasi tim Kelompok 4 (2026)"
            if "/screenshots/" in src.replace("\\", "/")
            else "Sumber: Hasil pengolahan data penelitian tim Kelompok 4 (2026)"
        )
        cap_html = (
            f"<figcaption><b>{label}</b> {html.escape(caption)}</figcaption>"
            f'<div class="figure-sumber">{sumber}</div>'
        )
        return (
            f'<figure class="report-figure">'
            f'<img {before}src="data:image/png;base64,{encoded}"{after}/>'
            f"{cap_html}</figure>"
        )

    return img_pattern.sub(_replace, html_body), labels, sources


def _table_captions(raw_md: str) -> List[Tuple[str, str]]:
    """Collect ordered ``Tabel <n>.<m> <title>`` caption lines from a chapter.

    Captions are authored as a bold label paragraph (``**Tabel 4.1** ...``).
    Plain prose sentences that merely start with a label ("Tabel 4.1
    menunjukkan ...") are not captions and are skipped.
    """
    captions = []
    for line in raw_md.splitlines():
        stripped = line.strip()
        match = re.match(r"^(?:\*\*)?Tabel\s+(\d+\.\d+)(?:\*\*)?\s+(.+?)\s*$", stripped)
        if not match:
            continue
        if not stripped.startswith("**") and not match.group(2)[:1].isupper():
            continue
        captions.append((f"Tabel {match.group(1)}", match.group(2)))
    return captions


def _render_chapter(md: MarkdownIt, path: Path) -> Tuple[str, dict]:
    """Render one body chapter in the USK chapter layout.

    The markdown ``# BAB IV Hasil dan Pembahasan`` heading is replaced by
    the two-line centred chapter block (BAB IV / HASIL DAN PEMBAHASAN),
    figures are numbered per chapter, and table caption paragraphs get a
    dedicated class. Returns the section HTML plus the daftar entries
    (headings, tables, figures) collected from this chapter.
    """
    raw = path.read_text(encoding="utf-8")
    label_main, label_sub = CHAPTER_LABELS[path.name]
    figure_prefix = None
    for candidate in ("I", "II", "III", "IV", "V"):
        if path.name.startswith(f"BAB_{candidate}_"):
            figure_prefix = {"I": "1", "II": "2", "III": "3", "IV": "4", "V": "5"}[candidate]
    processed = _preprocess_math(raw)
    rendered = md.render(processed)
    figure_entries: List[Tuple[str, str]] = []
    figure_sources: Dict[str, Path] = {}
    if figure_prefix:
        rendered, figure_entries, figure_sources = _embed_local_images(
            rendered, path.parent, figure_prefix
        )

    # Style markdown table caption paragraphs ("Tabel N.M ...") and collect
    # them for the daftar tabel.
    table_entries: List[Tuple[str, str]] = []
    for table_label, title in _table_captions(raw):
        pattern = re.compile(rf"<p>\s*<strong>{re.escape(table_label)}</strong>\s*(.*?)</p>")
        replacement = (
            f'<p class="table-caption"><strong>{table_label}</strong> \\1</p>'
        )
        if pattern.search(rendered):
            rendered = pattern.sub(replacement, rendered, count=1)
            table_entries.append((table_label, title))

    # Sumber line below every table (coursework DoD).
    rendered = rendered.replace(
        "</table>",
        "</table><p class=\"sumber\">Sumber: Hasil pengolahan data penelitian "
        "tim Kelompok 4 (2026)</p>",
    )

    # Chapter heading block: drop the markdown h1, prepend the centred
    # two-line chapter label.
    rendered = re.sub(r"^<h1>[^<]*</h1>\s*", "", rendered, count=1)
    if label_sub:
        heading = (
            f'<div class="chapter-title"><div>{label_main}</div>'
            f"<div>{label_sub}</div></div>"
        )
    else:
        heading = f'<div class="chapter-title"><div>{label_main}</div></div>'
    rendered = heading + rendered

    heading_entries: List[Tuple[str, str]] = []
    for match in re.finditer(r"<h2>(\d+\.\d+[^<]*)</h2>", rendered):
        label = re.sub(r"<[^>]+>", "", match.group(1)).strip()
        heading_entries.append((label, ""))

    info = {
        "label": label_main,
        "sub": label_sub,
        "headings": heading_entries,
        "tables": table_entries,
        "figures": figure_entries,
        "figure_sources": figure_sources,
    }
    spacing = " single-space pustaka" if path.name == "Daftar_Pustaka.md" else ""
    return f'<section class="chapter{spacing} page-break">{rendered}</section>', info


# ---------------------------------------------------------------------------
# Front matter: cover, abstrak, kata pengantar, daftar
# ---------------------------------------------------------------------------

def _render_cover(identity: Dict[str, object]) -> str:
    """Render the cover page following template Lampiran 7."""
    title = f"{identity['subtitle']} {identity['subtitle2']}".upper()
    member_blocks = "".join(
        f'<p class="cover-member">{html.escape(name.upper())}</p>'
        f'<p class="cover-npm">NPM {html.escape(npm)}</p>'
        for name, npm in identity["members"]
    )
    logo_b64 = base64.b64encode(LOGO_FILE.read_bytes()).decode("ascii")
    return f"""
<section class="cover page-break">
  <p class="cover-title">{html.escape(title)}</p>
  <p class="cover-kind">LAPORAN PROYEK AKHIR</p>
  <p class="cover-purpose">Diajukan untuk melengkapi tugas-tugas dan memenuhi
  syarat-syarat guna menyelesaikan mata kuliah Penelusuran Informasi</p>
  <p class="cover-oleh">Oleh:</p>
  {member_blocks}
  <p class="cover-logo"><img src="data:image/png;base64,{logo_b64}" alt="Logo USK"/></p>
  <p class="cover-inst">PROGRAM STUDI INFORMATIKA<br/>
  DEPARTEMEN INFORMATIKA<br/>
  FAKULTAS MATEMATIKA DAN ILMU<br/>
  PENGETAHUAN ALAM<br/>
  UNIVERSITAS SYIAH KUALA, BANDA ACEH<br/>
  DESEMBER, 2026</p>
</section>"""


def _render_abstract_pages(md_front: MarkdownIt) -> List[str]:
    """Render the ABSTRAK and ABSTRACT pages from 01_Abstrak_dan_Abstract.md."""
    raw = ABSTRACT_FILE.read_text(encoding="utf-8")
    raw = re.sub(r"^#\s+Abstrak dan Abstract\s*$", "", raw, flags=re.MULTILINE)
    parts = re.split(r"^##\s+Abstrak Bahasa Indonesia.*$", raw, flags=re.MULTILINE)
    rest = parts[1] if len(parts) > 1 else raw
    sub_parts = re.split(r"^##\s+Abstract English.*$", rest, flags=re.MULTILINE)
    id_text = sub_parts[0].strip()
    en_text = sub_parts[1].strip() if len(sub_parts) > 1 else ""

    pages = []
    for heading, text, extra_class in (
        ("ABSTRAK", id_text, ""),
        ("ABSTRACT", en_text, " abstract-en"),
    ):
        body = md_front.render(_preprocess_math(text))
        # Kata kunci / Keywords: the whole line is italic per Lampiran 11.
        body = re.sub(
            r"<p>\s*(Kata kunci:[^<]*)</p>", r"<p><i>\1</i></p>", body, count=1
        )
        body = re.sub(
            r"<p>\s*(Keywords:[^<]*)</p>", r"<p><i>\1</i></p>", body, count=1
        )
        pages.append(
            f'<section class="front-section single-space page-break{extra_class}">'
            f'<h2 class="front-heading">{heading}</h2>{body}</section>'
        )
    return pages


def _daftar_section(
    title: str, entries: List[Tuple[str, str, int]], page_header: bool = False
) -> str:
    """Render one daftar page with dot leaders and right-aligned numbers."""
    rows = []
    for label, page, level in entries:
        indent_class = f" lv{level}"
        rows.append(
            f'<div class="toc-row{indent_class}"><span class="toc-label">'
            f"{html.escape(label)}</span><span class=\"toc-dots\"></span>"
            f'<span class="toc-page">{html.escape(str(page))}</span></div>'
        )
    body = "".join(rows)
    header = '<div class="toc-head">Halaman</div>' if page_header else ""
    return (
        f'<section class="front-section single-space page-break">'
        f'<h2 class="front-heading">{title}</h2>{header}{body}</section>'
    )


# ---------------------------------------------------------------------------
# Pass-1 measurement
# ---------------------------------------------------------------------------

def _page_texts(pdf_path: Path) -> List[str]:
    """Return the extracted text of every page of ``pdf_path``."""
    info = subprocess.run(
        ["pdfinfo", str(pdf_path)], capture_output=True, text=True, check=True
    ).stdout
    total = int(re.search(r"Pages:\s+(\d+)", info).group(1))
    pages = []
    for page in range(1, total + 1):
        text = subprocess.run(
            ["pdftotext", "-f", str(page), "-l", str(page), str(pdf_path), "-"],
            capture_output=True,
            text=True,
            check=True,
        ).stdout
        pages.append(text)
    return pages


def _measure(pdf_path: Path, chapter_infos: List[dict]) -> dict:
    """Locate every daftar entry and the body page offset in the pass-1 PDF."""
    pages = _page_texts(pdf_path)
    stripped = [[line.strip() for line in page.splitlines()] for page in pages]

    body_first = None
    for index, lines in enumerate(stripped, start=1):
        if any(line == "BAB I" for line in lines) and any(
            "PENDAHULUAN" in line for line in lines
        ):
            body_first = index
            break
    if body_first is None:
        raise RuntimeError("BAB I start page not found in pass-1 PDF")
    front_count = body_first - 1

    front_pages: Dict[str, int] = {}
    for index, lines in enumerate(stripped[1:front_count], start=2):
        for line in lines:
            if line in (
                "ABSTRAK",
                "ABSTRACT",
                "DAFTAR ISI",
                "DAFTAR TABEL",
                "DAFTAR GAMBAR",
            ):
                front_pages.setdefault(line, index)

    chapter_starts: Dict[str, int] = {}
    for index, lines in enumerate(stripped[body_first - 1 :], start=body_first):
        for line in lines:
            if line in ("BAB I", "BAB II", "BAB III", "BAB IV", "BAB V") or line in (
                "DAFTAR PUSTAKA",
                "LAMPIRAN",
            ):
                chapter_starts.setdefault(line, index)

    # Caption titles let us tell a real caption apart from a prose sentence
    # that merely opens with the same label ("Tabel 4.1 menunjukkan ...").
    caption_prefixes: Dict[str, str] = {}
    for info in chapter_infos:
        for label, title in [*info["tables"], *info["figures"]]:
            caption_prefixes[label] = " ".join(title.split())[:24]

    heading_pages: Dict[str, int] = {}
    table_pages: Dict[str, int] = {}
    figure_pages: Dict[str, int] = {}
    for index, lines in enumerate(stripped[body_first - 1 :], start=body_first):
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
        "chapter_infos": chapter_infos,
    }


# Split a page-spanning figure only when the empty gap it would leave is
# meaningful, and shave a rounding guard off every slice so the renderer
# never pushes a part that was meant to fill a page exactly.
SPLIT_MIN_FIRST_PT = 100.0
SPLIT_MIN_LAST_PT = 120.0
SPLIT_SAFETY_PT = 14.0
# Room for the caption + Sumber lines and block margins under a
# scaled-to-fit figure (the whole block must join the anchor text page).
FIGURE_CAPTION_ALLOWANCE_PT = 60.0


def _page_ink_bottom_pt(pdf_path: Path, page: int, dpi: int = 72) -> float:
    """Return the lowest non-white ink row of a page, in points from the top.

    Renders the page with pdftoppm and scans the bitmap bottom-up. Pass an
    unstamped PDF when the result feeds layout math (a stamped page number
    would count as ink).
    """
    from PIL import Image

    with tempfile.TemporaryDirectory(dir="/tmp/opencode") as tmp:
        prefix = str(Path(tmp) / "ink")
        subprocess.run(
            ["pdftoppm", "-f", str(page), "-l", str(page), "-r", str(dpi),
             "-png", str(pdf_path), prefix],
            check=True, capture_output=True,
        )
        rendered = sorted(Path(tmp).glob("ink*.png"))
        if not rendered:
            return 0.0
        with Image.open(rendered[0]) as image:
            gray = image.convert("L")
            width, height = gray.size
            pixels = gray.load()
            for row in range(height - 1, -1, -1):
                for column in range(0, width, 2):
                    if pixels[column, row] < 245:
                        return row * 72.0 / dpi
    return 0.0


def _plan_figure_split(
    width_px: int, height_px: int, remaining_pt: float,
    safety_pt: float = SPLIT_SAFETY_PT,
) -> Optional[Tuple[str, object]]:
    """Plan how to place a figure that does not fit the remaining space.

    Returns ``("rows", boundaries)`` to cut the source PNG so the first
    part fills the remaining space of the current page and every
    following part fits one content page exactly, or ``("fit", fraction)``
    to scale the whole figure down (never below 85 percent width) when it
    is only barely taller than the remaining space and slicing would
    leave a sliver. Returns ``None`` when no treatment is worthwhile.
    """
    scale = TEXT_WIDTH_PT / width_px            # pt per source pixel
    total_pt = height_px * scale
    if total_pt <= remaining_pt:
        return None
    if remaining_pt < SPLIT_MIN_FIRST_PT:
        return None

    fit_fraction = (remaining_pt - FIGURE_CAPTION_ALLOWANCE_PT) / total_pt
    if fit_fraction >= 0.80:
        # Barely over: keep the figure whole and scale it down (never
        # below 80 percent width, which would hurt screenshot legibility).
        return ("fit", round(fit_fraction, 4))

    full_pt = CONTENT_HEIGHT_PT - safety_pt
    heights_pt = [remaining_pt - safety_pt]
    while total_pt - sum(heights_pt) > full_pt:
        heights_pt.append(full_pt)
    leftover_pt = total_pt - sum(heights_pt)
    if leftover_pt < SPLIT_MIN_LAST_PT and len(heights_pt) > 1:
        # Absorb a sliver by shrinking the previous full page part.
        give = min(SPLIT_MIN_LAST_PT - leftover_pt, heights_pt[-1] - full_pt / 2)
        heights_pt[-1] -= give
        leftover_pt += give
    if leftover_pt < SPLIT_MIN_LAST_PT:
        return None

    boundaries = []
    consumed = 0.0
    for part_pt in heights_pt:
        consumed += part_pt
        boundaries.append(int(round(consumed / scale)))
    return ("rows", boundaries)


def _slice_image(src: Path, boundaries: List[int]) -> List[bytes]:
    """Crop a source PNG at the given row boundaries into PNG byte parts."""
    import io

    from PIL import Image

    with Image.open(src) as image:
        image.load()
        edges = [0, *boundaries, image.height]
        parts = []
        for top, bottom in zip(edges, edges[1:]):
            buffer = io.BytesIO()
            image.crop((0, top, image.width, bottom)).save(
                buffer, format="PNG", optimize=True
            )
            parts.append(buffer.getvalue())
    return parts


def _apply_figure_splits(
    chapter_sections: List[str],
    chapter_infos: List[dict],
    plans_by_label: Dict[str, Tuple[str, object]],
) -> List[str]:
    """Rewrite figure blocks whose label carries a plan: ("rows", cuts)
    becomes stacked partial images, ("fit", fraction) scales the whole
    image down; figures without a plan render unchanged."""
    sections = list(chapter_sections)
    for index, (section, info) in enumerate(zip(sections, chapter_infos)):
        for label, plan in plans_by_label.items():
            source = info["figure_sources"].get(label)
            if source is None or f"<b>{label}</b>" not in section:
                continue
            pattern = re.compile(
                r'<figure class="[^"]*"><img [^>]*?'
                r'src="data:image/png;base64,[^"]+"[^>]*/>'
                r"<figcaption><b>" + re.escape(label) + r"</b>.*?</figure>",
                re.DOTALL,
            )
            match = pattern.search(section)
            if not match:
                continue
            block = match.group(0)
            caption_part = block[block.index("<figcaption>"):]
            if plan[0] == "fit":
                replacement = (
                    f'<figure class="report-figure fit">'
                    f'<img style="width: {plan[1] * 100:.1f}%" '
                    f'src="data:image/png;base64,'
                    f'{base64.b64encode(source.read_bytes()).decode("ascii")}"/>'
                    f"{caption_part}</figure>"
                )
            else:
                parts = _slice_image(source, plan[1])
                images = "".join(
                    f'<img class="split-img" src="data:image/png;base64,'
                    f'{base64.b64encode(part).decode("ascii")}"/>'
                    for part in parts
                )
                replacement = (
                    f'<figure class="report-figure split">{images}{caption_part}</figure>'
                )
            section = section[: match.start()] + replacement + section[match.end():]
        sections[index] = section
    return sections


def _update_figure_splits(
    probe: Path,
    measurement: dict,
    chapter_infos: List[dict],
    part_counts: Dict[str, int],
    current_boundaries: Dict[str, List[int]],
) -> Tuple[Dict[str, List[int]], Dict[str, int]]:
    """Decide the slice plan for every figure from the rendered probe.

    An unsplit figure that is taller than one content page is clipped by
    Chromium and carries its caption on the next page, so its image page
    is ``caption_page - 1``; the anchor gap lives one page earlier. Split
    figures stay stable while their first part sits flush on its page
    bottom (keeping their current boundaries); a pushed part triggers a
    re-plan against the newly measured gap.
    """
    from PIL import Image

    boundaries_by_label: Dict[str, List[int]] = {}
    new_counts: Dict[str, int] = {}
    content_bottom = 841.89 - PAGE_BOTTOM_PT
    for info in chapter_infos:
        for label, _caption in info["figures"]:
            source: Optional[Path] = info["figure_sources"].get(label)
            if source is None:
                continue
            with Image.open(source) as image:
                width_px, height_px = image.size
            scaled_height = TEXT_WIDTH_PT * height_px / width_px
            parts = part_counts.get(label, 0)
            caption_page = measurement["figure_pages"].get(label)
            if not caption_page:
                new_counts[label] = parts
                if parts:
                    boundaries_by_label[label] = current_boundaries.get(label, ("rows", []))
                continue

            if parts == 0:
                image_page = caption_page - (1 if scaled_height > CONTENT_HEIGHT_PT else 0)
                anchor_page = image_page - 1
                if anchor_page < 1:
                    new_counts[label] = 0
                    continue
                remaining = content_bottom - _page_ink_bottom_pt(probe, anchor_page) - SPLIT_SAFETY_PT
                plan = _plan_figure_split(width_px, height_px, remaining)
                if plan:
                    boundaries_by_label[label] = plan
                    new_counts[label] = 1 if plan[0] == "fit" else len(plan[1]) + 1
                else:
                    new_counts[label] = 0
                continue

            # Split figure: stable while part 1 sits flush on its page.
            # A scaled-to-fit figure (single part) is stable when its
            # caption stayed on the same page.
            part1_page = caption_page - (parts - 1)
            if _page_ink_bottom_pt(probe, part1_page) >= content_bottom - 45:
                new_counts[label] = parts
                boundaries_by_label[label] = current_boundaries.get(label, ("rows", []))
                continue
            anchor_page = part1_page - 1
            remaining = content_bottom - _page_ink_bottom_pt(probe, anchor_page) - SPLIT_SAFETY_PT
            rows = _plan_figure_split(width_px, height_px, remaining)
            if rows:
                boundaries_by_label[label] = rows
                new_counts[label] = len(rows) + 1
            else:
                new_counts[label] = 0
    return boundaries_by_label, new_counts


def _roman(number: int) -> str:
    values = [
        (1000, "m"), (900, "cm"), (500, "d"), (400, "cd"), (100, "c"), (90, "xc"),
        (50, "l"), (40, "xl"), (10, "x"), (9, "ix"), (5, "v"), (4, "iv"), (1, "i"),
    ]
    result = []
    for value, symbol in values:
        while number >= value:
            result.append(symbol)
            number -= value
    return "".join(result)


def _stamp_page_numbers(pdf_path: Path, measurement: dict) -> None:
    """Stamp page numbers onto the rendered PDF per the USK numbering rules.

    Front matter (after the unnumbered cover) gets lowercase roman
    numerals at the bottom centre; body pages get Arabic numerals, also
    at the bottom centre (course-owner decision; the PEDOMAN default of
    top-right for body continuation pages is intentionally overridden).
    """
    from io import BytesIO

    from pypdf import PdfReader, PdfWriter
    from reportlab.lib.pagesizes import A4
    from reportlab.pdfgen import canvas

    from pypdf.generic import RectangleObject

    writer = PdfWriter(clone_from=str(pdf_path))
    front_count = measurement["front_count"]
    page_width, page_height = A4

    buffer = BytesIO()
    overlay_canvas = canvas.Canvas(buffer, pagesize=A4)
    for index in range(1, len(writer.pages) + 1):
        # showPage() resets the canvas font, so set it on every page.
        overlay_canvas.setFont("Times-Roman", 12)
        if index == 1:
            overlay_canvas.showPage()
            continue
        text = _roman(index) if index <= front_count else str(index - front_count)
        overlay_canvas.drawCentredString(page_width / 2, 1.5 * 28.35, text)
        overlay_canvas.showPage()
    overlay_canvas.save()
    buffer.seek(0)

    overlay_reader = PdfReader(buffer)
    for index, page in enumerate(writer.pages):
        page.merge_page(overlay_reader.pages[index])
        # merge_page writes the combined content stream uncompressed.
        page.compress_content_streams()
        page.mediabox = RectangleObject([0, 0, page_width, page_height])

    # merge_page also duplicates resources for every merged page; drop the
    # identical copies and the now-unreferenced originals so the stamped
    # file stays close to the raw Chromium export size.
    writer.compress_identical_objects(remove_duplicates=True, remove_unreferenced=True)

    with open(pdf_path, "wb") as handle:
        writer.write(handle)


# ---------------------------------------------------------------------------
# HTML assembly, two-pass build
# ---------------------------------------------------------------------------

CSS = """
  @page { size: A4; margin: 3cm 3cm 3cm 4cm; }
  body {
    font-family: "Times New Roman", Times, serif;
    font-size: 12pt;
    line-height: 1.5;
    color: #000000;
    margin: 0;
    padding: 0;
  }
  .page-break { page-break-after: always; break-after: page; }
  section:last-child { page-break-after: auto; break-after: auto; }

  .cover { text-align: center; }
  .cover p { text-align: center; text-indent: 0; }
  .cover-title {
    font-size: 18pt; font-weight: bold; text-transform: uppercase;
    margin: 42pt 0 0 0; line-height: 1.3;
  }
  .cover-kind { font-size: 16pt; font-weight: bold; margin-top: 22pt; }
  .cover-purpose { font-size: 12pt; margin-top: 16pt; }
  .cover-oleh { font-size: 14pt; margin-top: 16pt; }
  .cover-member {
    font-size: 14pt; font-weight: bold; text-decoration: underline;
    text-transform: uppercase; margin: 4pt 0 0 0;
  }
  .cover-npm { font-size: 14pt; font-weight: bold; margin: 0 0 2pt 0; }
  .cover-logo { margin: 10pt 0; }
  .cover-logo img { width: 3.5cm; height: auto; }
  .cover-inst {
    font-size: 14pt; font-weight: bold; line-height: 1.45; margin-top: 8pt;
  }

  .front-heading, .chapter-title {
    text-align: center; font-size: 14pt; font-weight: bold;
    text-transform: uppercase; margin: 0 0 18pt 0;
  }
  .chapter-title div + div { margin-top: 2pt; }
  h2 {
    font-size: 12pt; font-weight: bold; margin-top: 14pt; margin-bottom: 6pt;
    text-align: left; page-break-after: avoid;
  }
  h3 {
    font-size: 12pt; font-weight: bold; margin-top: 12pt; margin-bottom: 4pt;
    text-align: left; page-break-after: avoid;
  }
  .chapter p, .front-section p {
    text-align: justify; margin: 0 0 8pt 0; text-indent: 1cm;
  }
  .single-space p, .single-space li { line-height: 1.15; }
  /* Lampiran 11: the English abstract body is set in italics. */
  .abstract-en p { font-style: italic; }
  /* Daftar Pustaka: APA hanging indent, first line flush left. */
  .chapter.pustaka p, .chapter.pustaka li {
    text-indent: -1cm; margin-left: 1cm; text-align: left;
  }
  .front-section p { text-indent: 0; }
  ul, ol { margin: 6pt 0 10pt 0; padding-left: 20pt; }
  li { text-align: justify; margin-bottom: 4pt; }
  code {
    font-family: "Consolas", "Courier New", monospace; font-size: 10pt;
    background-color: #f3f4f6; padding: 1pt 3pt; border-radius: 2pt;
  }
  table {
    width: 100%; border-collapse: collapse; margin: 8pt 0 12pt 0;
    font-size: 10pt; line-height: 1.3;
    border: 1px solid #374151;
  }
  th, td { border: 1px solid #374151; padding: 4pt 6pt; vertical-align: top; text-align: left; }
  th { background-color: #e5e7eb; font-weight: bold; text-align: center; }
  tr { break-inside: avoid; page-break-inside: avoid; }
  .table-caption, .chapter p.table-caption {
    text-indent: 0; text-align: center; font-size: 11pt;
    margin: 10pt 0 4pt 0; page-break-after: avoid;
  }
  .equation {
    text-align: center; margin: 10pt 0; padding: 6pt 10pt; font-style: italic;
  }
  .inline-math { font-style: italic; }
  .sumber, .chapter p.sumber, .figure-sumber {
    text-indent: 0; text-align: left; font-size: 10pt;
    margin: 2pt 0 12pt 0;
  }
  figure.report-figure {
    margin: 12pt 0 14pt 0; text-align: center;
    break-inside: avoid; page-break-inside: avoid;
  }
  figure.report-figure img { max-width: 100%; height: auto; }
  /* A page-spanning figure is pre-sliced into partial images: part 1
     fills the space left on the current page, the rest fill the
     following pages, so no large empty gap precedes the figure and no
     content is clipped. A barely-over figure is instead scaled down
     whole to fill the remaining space. */
  figure.report-figure.split {
    break-inside: auto; page-break-inside: auto;
  }
  figure.report-figure.split img {
    display: block; width: 100%; height: auto;
  }
  /* A scaled-to-fit figure keeps its whole block (image + caption +
     Sumber) on the anchor page, so it must be allowed to sit there. */
  figure.report-figure.fit {
    break-inside: auto; page-break-inside: auto;
  }
  figure.report-figure.fit img {
    display: block; height: auto; margin: 0 auto;
  }
  figure.report-figure figcaption {
    font-size: 11pt; margin-top: 5pt; text-align: center; text-indent: 0;
  }

  .toc-row { display: flex; align-items: baseline; margin-bottom: 3pt; }
  .toc-head {
    text-align: right; font-size: 12pt; margin: 0 0 4pt 0;
  }
  .toc-row.lv2 { margin-left: 0; font-weight: bold; }
  .toc-row.lv1 { margin-left: 0.75cm; font-weight: normal; }
  .toc-label { white-space: nowrap; }
  .toc-dots {
    flex: 1; border-bottom: 1.5px dotted #000; margin: 0 4pt; min-width: 24pt;
    transform: translateY(-3pt);
  }
  .toc-page { white-space: nowrap; }
"""


def _assemble_html(sections: List[str]) -> str:
    return f"""<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="utf-8" />
<title>Laporan Proyek Akhir Penelusuran Informasi - Kelompok 4</title>
<style>{CSS}</style>
</head>
<body>
{''.join(sections)}
</body>
</html>
"""


def _render_pdf(html_text: str, out_path: Path) -> None:
    browser = _find_browser()
    with tempfile.NamedTemporaryFile(
        "w", suffix=".html", delete=False, encoding="utf-8"
    ) as tmp:
        tmp.write(html_text)
        tmp_html = tmp.name
    try:
        cmd = [
            browser,
            "--headless",
            "--disable-gpu",
            "--no-pdf-header-footer",
            f"--print-to-pdf={out_path}",
            Path(tmp_html).as_uri(),
        ]
        result = subprocess.run(cmd, capture_output=True, text=True, check=False)
        if result.returncode != 0 or not out_path.is_file():
            raise RuntimeError(
                f"PDF export failed (code={result.returncode}): {result.stderr}"
            )
    finally:
        if os.path.exists(tmp_html):
            os.remove(tmp_html)


def _build_daftar_front(
    measurement: dict, part_counts: Optional[Dict[str, int]] = None
) -> str:
    """Build the DAFTAR ISI / TABEL / GAMBAR sections from the measurement."""
    front_pages = measurement["front_pages"]

    def roman_page(key: str) -> str:
        page = front_pages.get(key)
        return _roman(page) if page else "-"

    isi: List[Tuple[str, str, int]] = [
        ("Halaman Judul", "i", 0),
        ("Abstrak", roman_page("ABSTRAK"), 0),
        ("Abstract", roman_page("ABSTRACT"), 0),
        ("Daftar Isi", roman_page("DAFTAR ISI"), 0),
        ("Daftar Tabel", roman_page("DAFTAR TABEL"), 0),
        ("Daftar Gambar", roman_page("DAFTAR GAMBAR"), 0),
    ]
    body_offset = measurement["front_count"]
    for info in measurement["chapter_infos"]:
        start = measurement["chapter_starts"].get(info["label"])
        label = info["label"]
        if label.startswith("BAB") and info.get("sub"):
            label = f"{label} {info['sub']}"
        isi.append((label, str(start - body_offset) if start else "-", 2))
        if info["label"].startswith("BAB"):
            for heading, _ in info["headings"]:
                number = heading.split()[0]
                page = measurement["heading_pages"].get(number)
                isi.append((heading, str(page - body_offset) if page else "-", 1))
    daftar_isi = _daftar_section("DAFTAR ISI", isi, page_header=True)

    daftar_tabel_entries = [
        (label, str(measurement["table_pages"].get(label, 0) - body_offset), 0)
        for info in measurement["chapter_infos"]
        for label, _ in info["tables"]
    ]
    daftar_tabel = _daftar_section("DAFTAR TABEL", daftar_tabel_entries)

    figure_entries: List[Tuple[str, str, int]] = []
    counts = part_counts or {}
    for info in measurement["chapter_infos"]:
        for label, _ in info["figures"]:
            page = measurement["figure_pages"].get(label)
            if page:
                # The caption sits under the LAST slice; the daftar points
                # to the page where the figure starts.
                page = page - max(counts.get(label, 1) - 1, 0)
            figure_entries.append(
                (label, str(page - body_offset) if page else "-", 0)
            )
    daftar_gambar = _daftar_section("DAFTAR GAMBAR", figure_entries)
    return daftar_isi + daftar_tabel + daftar_gambar


def build_pdf(output_pdf: str = "docs/report/Kelompok_4.pdf") -> str:
    identity = _parse_identity()
    md = MarkdownIt("commonmark", {"html": True}).enable("table")
    md_front = MarkdownIt("commonmark", {"html": True, "breaks": True}).enable("table")

    cover = _render_cover(identity)
    front_sections = _render_abstract_pages(md_front)
    chapter_sections: List[str] = []
    chapter_infos: List[dict] = []
    for path in CHAPTER_FILES:
        section, info = _render_chapter(md, path)
        chapter_sections.append(section)
        chapter_infos.append(info)

    out_path = Path(output_pdf).resolve()
    out_path.parent.mkdir(parents=True, exist_ok=True)

    # Iterative two-pass build: the daftar pages themselves shift the page
    # numbers they report, so render, measure, rebuild the daftar, and
    # repeat until the daftar HTML converges (the entry set is stable, so
    # this settles on the second iteration in practice).
    daftar_html = ""
    plans_by_label: Dict[str, Tuple[str, object]] = {}
    part_counts: Dict[str, int] = {}
    measurement = None
    probe = out_path.with_suffix(".probe.pdf")
    for _attempt in range(6):
        sections = _apply_figure_splits(
            chapter_sections, chapter_infos, plans_by_label
        )

        def assemble(daftar: str) -> str:
            return _assemble_html(
                [cover, *front_sections, daftar, *sections]
            )

        _render_pdf(assemble(daftar_html), probe)
        measurement = _measure(probe, chapter_infos)
        new_plans, new_counts = _update_figure_splits(
            probe, measurement, chapter_infos, part_counts, plans_by_label
        )
        new_daftar = _build_daftar_front(measurement, new_counts)
        if (
            new_daftar == daftar_html
            and new_plans == plans_by_label
            and new_counts == part_counts
        ):
            break
        daftar_html = new_daftar
        plans_by_label = new_plans
        part_counts = new_counts
    else:
        probe.unlink(missing_ok=True)
        raise RuntimeError(
            "Daftar page numbers / figure slices did not converge in 6 passes"
        )
    probe.unlink(missing_ok=True)

    final_sections = _apply_figure_splits(
        chapter_sections, chapter_infos, plans_by_label
    )
    _render_pdf(
        _assemble_html([cover, *front_sections, daftar_html, *final_sections]),
        out_path,
    )
    _stamp_page_numbers(out_path, measurement)

    size_kb = out_path.stat().st_size / 1024.0
    print(
        f"[ReportPDF] Exported {output_pdf} ({size_kb:.1f} KB, "
        f"front matter {measurement['front_count']} pages) using "
        f"{os.path.basename(_find_browser())}"
    )
    return str(out_path)


if __name__ == "__main__":
    build_pdf()
