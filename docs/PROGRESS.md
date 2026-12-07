# Living Progress Tracker & Dependency Map

- **Proyek**: Mesin Pencari Ulasan & Spesifikasi Gadget (`mesin-pencari-gadget`)
- **Mata Kuliah**: Penelusuran Informasi (Information Retrieval) 2025/2026
- **Institusi**: FMIPA Universitas Syiah Kuala (USK)
- **Status Terakhir**: Minggu 4 (Polish UI, Verifikasi, & Kesiapan Demo)

> **ATURAN WAJIB WORKFLOW**:
> 1. Setiap anggota tim atau AI agent yang menyelesaikan suatu tugas **WAJIB** mencentang checkbox (`- [x]`) pada dokumen ini sebelum membuat Pull Request (PR).
> 2. Jangan ubah status tugas anggota lain tanpa konfirmasi di grup.
> 3. Dokumen ini menjadi acuan utama seluruh tim untuk memantau progres tanpa harus memeriksa seluruh baris kode atau menanyakan satu per satu.

---

## 1. Peta Dependensi: Tugas Paralel vs Tugas Berurutan

Diagram alur berikut menjelaskan mana tugas yang **BISA DIKERJAKAN LANGSUNG (PARALEL)** dan mana yang **HARUS MENUNGGU DEPENDENSI ANGGOTA LAIN (SEKUENSIAL)**:

```
┌────────────────────────────────────────────────────────────────────────┐
│                        FASE 1: PENGERJAAN PARALEL                      │
│                  (Bisa Dikerjakan Bersamaan Tanpa Menunggu)            │
└────────────────────────────────────────────────────────────────────────┘
       │                                │                                │
       ▼                                ▼                                ▼
[MEMBER 1 - FRONTEND]         [MEMBER 2 (FADHLUR) - IR]        [MEMBER 3 - DATA & REPORT]
• Inisialisasi React Vite     • Preprocessor PySastrawi        • Script Scraper Gadgetren
• Mockup Hero Search Bar      • Inverted Index & BM25          • Script Scraper JagatReview
• Desain ResultCard & Badges  • Sentence-BERT Embeddings       • Script Scraper Droidlime
• Desain Modal Specs Drawer   • IREvaluator (P/R/F1/MAP)       • Tulis Draf Laporan BAB I
• Desain Slide PPTX / Canva   • Setup Docker & REST API        • Tulis Draf Laporan BAB II
       │                                │                                │
       └────────────────┬───────────────┴────────────────┬───────────────┘
                        │                                │
                        ▼                                ▼
┌────────────────────────────────────────────────────────────────────────┐
│                      FASE 2: INTEGRASI & DEPENDENSI                    │
│                      (Wajib Menunggu Pekerjaan Terkait)                │
└────────────────────────────────────────────────────────────────────────┘
  Jalur Integrasi A (Data ➔ Core Indexing):
  [Member 3 Scrape ≥700 Artikel] ──────────────▶ [Member 2 Jalankan 'make index']
                                                           │
  Jalur Integrasi B (Backend ➔ Frontend Live Search):      │
  [Member 2 FastAPI Search Endpoints Siap] ────▶ [Member 1 Hubungkan API Live]
                                                           │
  Jalur Integrasi C (Ground Truth ➔ Benchmarking):         │
  [Semua Anggota Sepakati 12 Kueri Uji] ────────▶ [Member 2 Jalankan 'make eval']
                                                           │
                                                           ▼
┌────────────────────────────────────────────────────────────────────────┐
│                        FASE 3: FINALISASI & LUARAN                     │
│                        (Semua Komponen Terhubung)                      │
└────────────────────────────────────────────────────────────────────────┘
  Jalur Laporan & Evaluasi Dashboard:
  [Hasil Evaluasi 'metrics_summary.json'] ────┬─▶ [Member 1: Dashboard Recharts UI]
                                              └─▶ [Member 3: Tulis Laporan BAB IV & V]

  Jalur Presentasi Langsung 15 Menit:
  [Docker 'make up' Running] ───────────────────▶ [Semua Anggota Presentasi Live + Demo Inti 5 Menit]
                                                  [Semua Anggota Latihan Run of Show 15 Menit]
                                                  [Opsional: Rekam Video Cadangan]
```

---

## 2. Ringkasan Status Proyek & GitHub Issues Mapping

| Komponen Proyek & GitHub Issue | Penanggung Jawab | Status | Catatan Dependensi |
| :--- | :--- | :--- | :--- |
| **Arsitektur & Scaffolding** | Tim / Fadhlur | **SELESAI (100%)** | Struktur repo, Dockerfile, requirements, dan Makefile siap |
| **[#3] Core IR: Preprocessing Sastrawi & BM25** | Member 2 (Fadhlur) | **CLOSED (100%)** | Lulus 155 unit tests, formula Okapi BM25 murni ([Issue #3](https://github.com/SuperBypassUdinnn/mesin-pencari-gadget/issues/3)) |
| **[#4] Core IR: S-BERT & FastAPI REST API** | Member 2 (Fadhlur) | **CLOSED (100%)** | S-BERT cosine similarity, Evaluator, FastAPI, Docker ([Issue #4](https://github.com/SuperBypassUdinnn/mesin-pencari-gadget/issues/4)) |
| **[#1] Frontend: Komponen UI & Search** | Member 1 | **CLOSED (100%)** | React 18, SearchBar, ResultCard, SplitView responsif; 11 test Vitest hijau; merged via PR #17 ([Issue #1](https://github.com/SuperBypassUdinnn/mesin-pencari-gadget/issues/1)) |
| **[#2] Frontend: Dashboard Evaluasi & Slides** | Member 1 | **CLOSED (100%)** | Dashboard Recharts siap; deck slide 5 menit (`frontend/slides/`) dengan catatan pembicara; merged via PR #17 ([Issue #2](https://github.com/SuperBypassUdinnn/mesin-pencari-gadget/issues/2)) |
| **[#5] Scraper Multi-Sumber (700+ Dokumen)** | Member 3 (Khalish) | **CLOSED (100%)** | 900 artikel dari 5 portal (Jagat Review, Yangcanggih, Droidlime, Gadgetren, Hybrid), 15 kueri ground truth, indeks & evaluasi riil selesai ([Issue #5](https://github.com/SuperBypassUdinnn/mesin-pencari-gadget/issues/5)) |
| **[#6] Naskah Laporan USK FMIPA (Bab I-V)** | Member 3 (Khalish) Lead | **CLOSED (100%)** | Bab I-V lengkap dengan angka riil, grafik/bukti, dan PDF `Kelompok_4.pdf` ([Issue #6](https://github.com/SuperBypassUdinnn/mesin-pencari-gadget/issues/6)) |
| **[#7] Presentasi Langsung 15 Menit, Live Demo, & Delivery** | Bersama (M1, M2, M3) | **IN PROGRESS (90%)** | Docker 1-command terverifikasi (health 900 dokumen, BM25, S-BERT, evaluasi, frontend); deck, naskah demo inti 5 menit, dan run-of-show 15 menit siap; menunggu presentasi langsung (pertemuan 15-16) dan submit `Kelompok_4.pdf`; video opsional ([Issue #7](https://github.com/SuperBypassUdinnn/mesin-pencari-gadget/issues/7)) |
| **[#10] Bugfix: Fail-loud S-BERT loading** | Member 2 (Fadhlurrahman Alaudin) | **CLOSED (100%)** | Diperbaiki & di-merge via PR #14 ([Issue #10](https://github.com/SuperBypassUdinnn/mesin-pencari-gadget/issues/10)) |
| **[#11] Bugfix: Integritas Daftar Pustaka** | Member 3 (Khalish), via review | **CLOSED (100%)** | Referensi terverifikasi, sitasi APA 1:1, PDF regenerasi ([Issue #11](https://github.com/SuperBypassUdinnn/mesin-pencari-gadget/issues/11)) |
| **[#12] Bugfix: PDF exporter lintas-platform** | Member 3 (Khalish), via review | **CLOSED (100%)** | Terverifikasi di Linux; \`make report\` aktif ([Issue #12](https://github.com/SuperBypassUdinnn/mesin-pencari-gadget/issues/12)) |
| **[#13] Docs & UI: README 5 portal + pola UI** | Tim, via review | **CLOSED (100%)** | README, badge, pills, dead code dibersihkan ([Issue #13](https://github.com/SuperBypassUdinnn/mesin-pencari-gadget/issues/13)) |
| **[#20] Refactor UI/UX: Glitch teks latensi, SpecsModal, & Mobile Segment** | Member 1 (Irfan Qadafi) | **CLOSED (100%)** | 5 perbaikan selesai: skor kontekstual, SpecsModal, ekspor JSON, dashboard informatif, segment mobile; 19 test Vitest hijau; merged via PR #23 ([Issue #20](https://github.com/SuperBypassUdinnn/mesin-pencari-gadget/issues/20)) |
| **[#21] Security: Fix npm vulnerabilities & enforce CI/verify audit gate** | Member 2 (Fadhlurrahman Alaudin) | **CLOSED (100%)** | Vulnerabilities resolved (0 vuln); Gate 8 aktif di CI & verifier; merged via PR #22 ([Issue #21](https://github.com/SuperBypassUdinnn/mesin-pencari-gadget/issues/21)) |
| **[#27] Bugfix: S-BERT gagal dimuat di path Windows > 260 karakter** | Member 2 (Fadhlurrahman Alaudin) | **CLOSED (100%)** | Snapshot datar `models/cache/sbert-model`, script unduh, dan catatan README; 164 test hijau, 8/8 gate; merged via PR #28 ([Issue #27](https://github.com/SuperBypassUdinnn/mesin-pencari-gadget/issues/27), [PR #28](https://github.com/SuperBypassUdinnn/mesin-pencari-gadget/pull/28)) |
| **[#30] Redesign UI: Tema Gelap Premium, Hero Pencarian, & Dashboard Konsisten** | Member 1 (Irfan Qadafi) | **SELESAI (100%)** | Sistem warna ink, tipografi Plus Jakarta Sans, hero pencarian, panel kaca, dan penyelarasan seluruh komponen; 19 test Vitest hijau, build produksi sukses, 8/8 gate ([Issue #30](https://github.com/SuperBypassUdinnn/mesin-pencari-gadget/issues/30), [PR #31](https://github.com/SuperBypassUdinnn/mesin-pencari-gadget/pull/31)) |
| **[#51] Bugfix: Pin dependensi ML & log versi saat startup** | Member 2 (Fadhlur) | **CLOSED (100%)** | Upper bound `torch<3.0.0` / `sentence-transformers<7.0.0` + log `[API Startup] dependency ...` fail-open; 173 test hijau, 8/8 gate; merged via PR #52 ([Issue #51](https://github.com/SuperBypassUdinnn/mesin-pencari-gadget/issues/51), [PR #52](https://github.com/SuperBypassUdinnn/mesin-pencari-gadget/pull/52)) |
| **[#54] Core IR: Mode pencarian hybrid (fusion BM25 + S-BERT)** | Member 2 (Fadhlur) | **CLOSED (100%)** | Sweep 76 konfigurasi: fusion min-max `w_bm25=0.8`, pool 200, MAP 0,4961 (+6% atas BM25), 11/15 kueri membaik; `algo=hybrid` + metrik evaluasi, degradasi ke BM25; 185 test hijau ([Issue #54](https://github.com/SuperBypassUdinnn/mesin-pencari-gadget/issues/54)) |

---

## 3. Checklist Detail per Anggota Tim

### Anggota 1: Frontend & UI Lead
*Workspace: `frontend/`*
*Tugas Mandiri / Paralel:*
- [x] Inisialisasi React + Vite + Tailwind CSS (`frontend/`)
- [x] Pembuatan komponen `Navbar.jsx` (navigasi tab Pencarian vs Evaluasi)
- [x] Pembuatan komponen `SearchBar.jsx` dengan 3 tombol pill saran kueri cepat
- [x] Pembuatan komponen `ResultCard.jsx` dengan badge sumber (`[Gadgetren]`, `[Jagat Review]`, `[Droidlime]`)
- [x] Pembuatan tampilan `SplitView.jsx` (komparasi berdampingan BM25 vs S-BERT)
- [x] Pembuatan modal drawer `SpecsModal.jsx` untuk spesifikasi teknis lengkap
- [x] Desain halaman `EvaluationDashboard.jsx` (tabel metrik dan grafik Recharts)
*Tugas Integrasi:*
- [x] Sambungkan `frontend/src/services/api.js` ke backend FastAPI (`http://localhost:8000/api`)
- [x] Uji responsivitas UI pada tampilan mobile dan desktop (Navbar, SearchBar, ResultCard, SplitView, SpecsModal, MetricsTable; 19 test Vitest hijau)
- [x] Buat bahan tayang presentasi live demo mengikuti naskah `docs/presentation/5_MINUTE_DEMO_SCRIPT.md` (deck HTML mandiri dan catatan pembicara di `frontend/slides/`)
*Tugas Tindak Lanjut Issue #20:*
- [x] Hilangkan glitch teks latensi per-dokumen dan beri label skor `BM25 Score` vs `Cosine Sim` dengan bar skala relatif
- [x] Susun ulang `SpecsModal.jsx`: grid spesifikasi di atas, ulasan lengkap dalam accordion, dan badge benar untuk 5 portal
- [x] Fungsikan ekspor hasil kedua engine ke JSON, hapus tombol bobot mati, dan aktifkan shortcut Split View di Navbar
- [x] Tambahkan konteks skor, teks/tipe kueri pada dashboard evaluasi, dan matikan animasi chart Recharts
- [x] Tambahkan segment switcher mobile `[Okapi BM25]` vs `[Sentence-BERT]` pada `SplitView.jsx`
*Tugas Tindak Lanjut Issue #30:*
- [x] Terapkan sistem warna ink, tipografi Plus Jakarta Sans, dan gradien merek yang konsisten di `tailwind.config.js` dan `index.css`
- [x] Bangun hero pencarian dengan ringkasan korpus, saran kueri cepat, dan panel kaca di `SearchPage.jsx`
- [x] Selaraskan Navbar, ResultCard, SplitView, SpecsModal, MetricsTable, dan MetricsBarChart dengan tema baru
- [x] Pertahankan perilaku pencarian, ekspor JSON, modal spesifikasi, dan dashboard; 19 test Vitest hijau dan build produksi sukses

---

### Member 2 (Fadhlur): Core IR & Backend Lead
*Workspace: `backend/`, root `docker-compose.yml`, `Makefile`*
*Tugas Mandiri / Paralel:*
- [x] Setup repositori, Makefile, dan konfigurasi Docker Compose (`backend` + `frontend`)
- [x] Implementasi modul preprocessing teks Bahasa Indonesia dengan PySastrawi (`backend/app/engine/preprocessor.py`)
- [x] Implementasi struktur data Inverted Index dan algoritma Okapi BM25 dari nol (`backend/app/engine/bm25.py`)
- [x] Implementasi dense semantic retrieval Sentence-BERT dengan Cosine Similarity NumPy (`backend/app/engine/sbert.py`)
- [x] Implementasi kalkulator metrik evaluasi IR: P@K, R@K, F1@K, MAP, dan latensi (`backend/app/engine/evaluator.py`)
- [x] Implementasi REST API FastAPI dengan CORS dan endpoint lengkap (`backend/app/main.py`)
- [x] Tambah alias root `/health` untuk health check tooling, payload identik dengan `/api/health` (diverifikasi 23 Nov 2026)
- [x] Tangani kegagalan engine S-BERT sebagai 503 JSON ber-header CORS (algo `both` degradasi ke BM25) dan rute kompatibilitas `/v1/models` (Issue #32, 30 Nov 2026)
- [x] Tambah API analitik: `/api/corpus/stats` (distribusi portal/kategori, timeline, coverage, kosakata, parameter BM25), `/api/analyze` (tahap pipeline preprocessing), dan perluasan `/api/evaluation` dengan queries + ground truth (Issue #34, 30 Nov 2026)
- [x] Overhaul frontend: halaman Analisis korpus, strip analisis kesepakatan mesin, Eksak vs Semantik + radar + delta chart + query explorer di Evaluasi, animasi framer-motion, dan dekluttering elemen redundan (Issue #36, 30 Nov 2026)
- [x] Tindak lanjut anotasi visual: animasi keluar-masuk hasil pencarian, keterbacaan tooltip chart, gradien kuantitas top term, stagger pipeline lab, dan tooltip delta bernilai berwarna (Issue #39, 1 Des 2026)
- [x] Polishing akhir frontend: gradien top term min-max penuh, tooltip seri netral pada delta chart, dan state pencarian plus pipeline lab yang bertahan antar halaman (Issue #41, 1 Des 2026)
- [x] Perbaikan modal spesifikasi: portal ke document.body agar dialog tetap ter-center di viewport meski ancestor pane ber-transform (Issue #43, 1 Des 2026)
- [x] Perbaiki latensi kueri pertama Sentence-BERT: satu kueri warm-up tanpa pencatatan waktu di evaluator sebelum loop benchmark dan pemanasan model saat startup API, sehingga cold-start ~8 detik tidak lagi terhitung sebagai latensi q01; evaluasi, chart, dan laporan diregenerasi (Issue #63, 7 Des 2026)
- [x] Kurasi preprocessing: PROTECTED_WORDS kini aktif juga di jalur stemmer Sastrawi (kata diri `bali`, `mali` tidak lagi over-stem menjadi `bal`/`mal`) dan whitelist stopword domain (`belakang`, `depan`, `dua`, `tiga`, `besar`, `kecil`) agar kata diskriptif ulasan gadget tidak terhapus; index offline dan artefak evaluasi diregenerasi (Issue #63, 7 Des 2026)
- [x] Sederhanakan halaman awal laporan sesuai format rujukan TBA: hapus lembar pengesahan dan pernyataan bebas plagiasi, blok judul ringkas plus metadata (Issue #47, 1 Des 2026)
- [x] Implementasi script offline indexer (`backend/app/engine/indexer.py`)
- [x] Perbaiki kegagalan muat S-BERT pada path Windows lebih dari 260 karakter dengan snapshot lokal datar dan script `scripts/download_sbert_model.py` (Issue #27)
*Tugas Integrasi:*
- [x] Jalankan baseline benchmark evaluasi dan ekspor `evaluation_results/metrics_summary.json`
- [x] Setup CI/CD GitHub Actions (`.github/workflows/ci.yml`) dan Branch Protection
- [x] Setelah korpus $\ge 700$ artikel di-scrape oleh Member 3, jalankan kembali `make index` dan `make eval` untuk memproses seluruh data riil (dieksekusi oleh Member 3 pada korpus 900 dokumen; artefak diverifikasi ulang oleh Member 2 saat review pasca-merge PR #8: index 11.802 term, embedding (900, 384) genuine, metrik Tabel 4.3-4.4 cocok 100%)
- [x] Verifikasi kestabilan container `docker compose up --build` sebelum jadwal demo (diverifikasi 21 Nov 2026: `/api/health` melaporkan 900 dokumen; BM25, S-BERT, evaluasi, document detail, dan frontend `localhost:3000` merespons; layout image backend diperbaiki via Issue #18)

---

### Anggota 3 (Khalish): Data Engineer & Laporan Lead
*Workspace: `crawler/`, `data/raw/`, `docs/report/`*
*Tugas Mandiri / Paralel:*
- [x] Pembangunan spider crawler modular (`crawler/spiders/gadgetren.py`, `jagatreview.py`, `droidlime.py`)
- [x] Pembangunan database SQLite `data/gadget.db` dan skema tabel dokumen
- [x] Penyusunan draf Laporan Akhir format TA FMIPA USK (Bab I Pendahuluan, Bab II Tinjauan Pustaka)
- [x] Penyusunan draf Bab III Metode Penelitian, Bab IV Hasil & Pembahasan, Bab V Kesimpulan & Saran
- [x] Penyusunan Halaman Judul, Pengesahan, Pernyataan Bebas Plagiasi, Abstrak ID & EN, dan Tabel Kontribusi Anggota
*Tugas Integrasi & Tindak Lanjut:*
- [x] Jalankan crawler multi-sumber (`python3 -m crawler.main_crawler`) hingga mencapai kuota target 900 artikel dari 5 portal (Jagat Review, Yangcanggih, Droidlime, Gadgetren, Hybrid)
- [x] Pastikan file `data/raw/documents.json` terisi artikel lengkap dengan spesifikasi (77.2% coverage)
- [x] Jalankan indexing & evaluasi korpus penuh (`make index` & `make eval`) dengan 15 kueri uji ground truth
- [x] Masukkan tangkapan layar (screenshot) bukti crawling dan grafik analitik ke `docs/screenshots/crawling/` dan `evaluation_results/charts/`
- [x] Masukkan grafik evaluasi dari `evaluation_results/charts/` ke Bab IV Laporan
- [ ] Siapkan presentasi langsung 15 menit (presentasi + live demo + tanya jawab) pada pertemuan ke 15-16; perekaman video YouTube bersifat opsional sesuai klarifikasi berkas penugasan resmi (`docs/presentation/5_MINUTE_DEMO_SCRIPT.md`)
- [x] Ekspor Laporan Akhir ke format PDF `Kelompok_4.pdf` untuk dikumpulkan ke e-learning
- [x] Rebuild dokumen laporan ke format resmi TA FMIPA USK: PDF 42 halaman (Kata Pengantar dihapus, institusi `Program Studi Informatika / Departemen Informatika`, daftar isi/tabel/gambar lengkap, nomor halaman romawi/arab per bab) dan DOCX baru dengan persamaan Word native via GenOffice (`crawler/build_report_docx.py`), plus baris Sumber di bawah seluruh tabel/gambar dan caption Tabel 3.1/5.1 (Issue #7, 4 Des 2026)
- [x] Round penuh gate creating-consistent-documents pada laporan: audit kaidah-id 0 error/0 warning (istilah asing dimiringkan di 7 berkas, 2 perbaikan koma EYD di Bab III/IV), abstrak ID dipangkas ke 248 kata (batas Lampiran 11a: 250), abstrak EN italic penuh, gerbang semantik 0 temuan (perbaikan S3/S6), dan render-read 81 halaman bersih di OnlyOffice dan PDF (Issue #7, 5 Des 2026)
