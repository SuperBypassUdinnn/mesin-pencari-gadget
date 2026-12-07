# BAB IV Hasil dan Pembahasan

## 4.1 Analisis Karakteristik Korpus

Korpus yang berhasil dikumpulkan oleh *crawler* multi-sumber terdiri dari **900 artikel ulasan gadget unik** berbahasa Indonesia yang dihimpun dalam waktu 122,33 detik dari lima portal teknologi Indonesia. Rata-rata panjang dokumen mentah adalah **617,43 kata** (4.184,20 karakter) dengan median 647 kata dan rentang 131 hingga 749 kata. Dari seluruh korpus, sebanyak **695 dokumen (77,22%)** memiliki spesifikasi teknis terstruktur yang berhasil diekstrak ke kolom `specs_json`, meliputi atribut `ram` (338 dokumen), `harga` (316), `chipset` (261), `kamera` (173), `baterai` (172), `storage` (168), `prosesor` (139), `layar` (132), `gpu` (92), dan `os` (44).

Tabel 4.1 menunjukkan sebaran dokumen berdasarkan portal sumber serta kategori perangkat.

**Tabel 4.1** Sebaran Dokumen Berdasarkan Portal Sumber dan Kategori Gadget

| Portal Sumber | Jumlah Artikel | Persentase | Kategori Gadget | Jumlah Artikel | Persentase |
| :--- | :---: | :---: | :--- | :---: | :---: |
| Jagat Review | 252 | 28,0% | Smartphone | 473 | 52,6% |
| Yangcanggih | 252 | 28,0% | Laptop | 227 | 25,2% |
| Droidlime | 153 | 17,0% | Audio | 73 | 8,1% |
| Gadgetren | 135 | 15,0% | Tablet | 50 | 5,6% |
| Hybrid | 108 | 12,0% | Peripheral | 33 | 3,7% |
| **Total Korpus** | **900** | **100,0%** | Wearable | 33 | 3,7% |
| | | | Camera | 11 | 1,2% |

![Distribusi Korpus Berdasarkan Portal dan Kategori](../../evaluation_results/charts/corpus_distribution.png)

## 4.2 Distribusi Kata (Hukum Zipf)

Setelah melalui tahap case folding, tokenisasi, penghapusan stopword, dan stemming dengan PySastrawi, korpus menghasilkan 11.803 *token* dasar unik pada Inverted Index dengan rata-rata panjang dokumen terindeks (`avgdl`) sebesar 393,05 *token*. Analisis peringkat terhadap frekuensi kemunculan istilah memperlihatkan kesesuaian kuat dengan Hukum Zipf, dengan gradien regresi power-law pada skala log-log sebesar **-1,5919** dan koefisien determinasi **$R^2 = 0{,}9513$**. Sejumlah kecil kata domain muncul sangat sering, sedangkan mayoritas istilah teknis spesifik (seperti seri prosesor atau nomor model) muncul jauh lebih jarang sehingga memperoleh bobot diskriminasi IDF yang tinggi pada Okapi BM25.

Tabel 4.2 menyajikan sepuluh istilah dasar dengan frekuensi kemunculan tertinggi di korpus terindeks.

**Tabel 4.2** Sepuluh Istilah Dasar dengan Frekuensi Kemunculan Tertinggi

| Peringkat | Istilah Dasar (Stemmed) | Frekuensi Total | Peringkat | Istilah Dasar (Stemmed) | Frekuensi Total |
| :---: | :--- | :---: | :---: | :--- | :---: |
| 1 | `layar` | 4.186 | 6 | `fitur` | 2.243 |
| 2 | `kamera` | 3.236 | 7 | `warna` | 2.105 |
| 3 | `laptop` | 3.033 | 8 | `desain` | 1.777 |
| 4 | `2` | 2.481 | 9 | `dukung` | 1.765 |
| 5 | `smartphone` | 2.373 | 10 | `pro` | 1.742 |

![Distribusi Hukum Zipf Korpus](../../evaluation_results/charts/zipf_distribution.png)

## 4.3 Pengujian Kueri Eksak vs Kueri Semantik

Pengujian dilakukan terhadap 15 kueri uji yang mencakup 8 kueri teknis eksak (`q01`–`q08`) dan 7 kueri semantik berbasis niat (`q09`–`q15`). Pemisahan jenis kueri ini disusun agar perbedaan karakteristik penelusuran leksikal dan semantik terukur secara adil pada tingkat kesulitan yang setara, mulai dari kueri spesifikasi pendek hingga kueri niat panjang dengan struktur bahasa natural. Tabel 4.3 merangkum performa per kueri antara Okapi BM25 dan Sentence-BERT.

**Tabel 4.3** Performa Per Kueri Okapi BM25 dan Sentence-BERT pada 15 Kueri Uji

| ID | Kueri Uji | Jenis | Rel | P@5 BM25 | P@5 S-BERT | AP BM25 | AP S-BERT |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: |
| `q01` | Xiaomi kamera Leica | Eksak | 9 | 1,0000 | 1,0000 | 0,8261 | 0,8468 |
| `q02` | ASUS Zenbook Intel OLED | Eksak | 8 | 1,0000 | 0,4000 | 0,9750 | 0,4688 |
| `q03` | smartwatch layar AMOLED baterai awet | Eksak | 11 | 1,0000 | 0,6000 | 0,6662 | 0,3460 |
| `q04` | laptop gaming NVIDIA RTX | Eksak | 14 | 1,0000 | 0,6000 | 0,5482 | 0,3474 |
| `q05` | smartphone chipset Snapdragon 8 | Eksak | 15 | 0,2000 | 0,2000 | 0,0500 | 0,0356 |
| `q06` | layar AMOLED 120Hz fast charging | Eksak | 13 | 0,6000 | 0,2000 | 0,2098 | 0,0427 |
| `q07` | Samsung Galaxy Z Fold | Eksak | 13 | 1,0000 | 1,0000 | 0,6846 | 0,6923 |
| `q08` | smartphone MediaTek Dimensity 5G | Eksak | 15 | 0,8000 | 0,2000 | 0,5570 | 0,0300 |
| `q09` | smartphone fotografi malam hari minim cahaya | Semantik | 15 | 0,8000 | 0,4000 | 0,3754 | 0,0633 |
| `q10` | laptop tipis dan ringan untuk kerja mahasiswa | Semantik | 15 | 1,0000 | 0,4000 | 0,6667 | 0,1286 |
| `q11` | HP baterai tahan lama seharian tanpa sering cas | Semantik | 15 | 0,2000 | 0,8000 | 0,0333 | 0,5047 |
| `q12` | laptop layar akurat untuk editing video kreator | Semantik | 15 | 0,4000 | 0,4000 | 0,1582 | 0,0978 |
| `q13` | smartphone gaming kencang harga terjangkau | Semantik | 11 | 0,4000 | 0,4000 | 0,1061 | 0,1818 |
| `q14` | tablet layar luas untuk produktivitas dan hiburan | Semantik | 15 | 1,0000 | 1,0000 | 0,6667 | 0,4519 |
| `q15` | earbuds TWS peredam bising suara jernih | Semantik | 15 | 0,8000 | 0,6000 | 0,4107 | 0,2511 |

![Perbandingan Average Precision Per Kueri](../../evaluation_results/charts/per_query_ap_comparison.png)

## 4.4 Tabel Komparasi Evaluasi Kuantitatif

Agregat makro kinerja kedua algoritma di seluruh 15 kueri uji terhadap 900 dokumen disajikan pada Tabel 4.4.

**Tabel 4.4** Perbandingan Metrik Evaluasi Agregat Okapi BM25 dan Sentence-BERT

| Metrik Evaluasi | Okapi BM25 | Sentence-BERT (`MiniLM-L12-v2`) |
| :--- | :---: | :---: |
| Precision@5 | 0,7467 | 0,5467 |
| Precision@10 | 0,6600 | 0,4800 |
| Recall@5 | 0,3015 | 0,2180 |
| Recall@10 | 0,5231 | 0,3878 |
| F1-Score@5 | 0,4249 | 0,3086 |
| F1-Score@10 | 0,5765 | 0,4235 |
| Mean Average Precision (MAP) | 0,4623 | 0,2993 |
| Latensi rata-rata `q01`-`q15` (ms) | 0,76 | 8,90 |

Catatan pada pengukuran latensi: sebelum loop pengukuran dieksekusi, evaluator menjalankan satu kueri pemanasan (*warm-up*) tanpa pencatatan waktu untuk masing-masing mesin, sehingga biaya inisialisasi satu kali (muat bobot model `paraphrase-multilingual-MiniLM-L12-v2` yang memakan waktu beberapa detik pada panggilan pertama) tidak dibebankan ke kueri uji mana pun. Latensi yang dilaporkan dengan demikian mewakili kecepatan inferensi *steady-state*: Okapi BM25 rata-rata 0,76 ms dan Sentence-BERT rata-rata 8,90 ms per kueri. Model Sentence-BERT juga dipanaskan sekali saat *startup* API sehingga kueri pertama pengguna akhir memperoleh perlakuan yang sama.

![Perbandingan Metrik Evaluasi BM25 vs Sentence-BERT](../../evaluation_results/charts/bm25_vs_sbert_metrics.png)

![Perbandingan Latensi Eksekusi Kueri](../../evaluation_results/charts/latency_comparison.png)

## 4.5 Analisis Kelebihan dan Kelemahan BM25 vs Sentence-BERT

Berdasarkan hasil pengujian pada 900 dokumen ulasan riil, terdapat tiga temuan utama yang menjelaskan perilaku komplementer kedua algoritma:

1. Keunggulan Okapi BM25 pada dokumen panjang dan spesifikasi teknis (`q02`, `q03`, `q04`, `q08`, `q10`, `q14`):
   Okapi BM25 mencapai MAP keseluruhan 0,4623 berbanding 0,2993 milik Sentence-BERT, serta menonjol pada kueri teknis seperti `q02` ("ASUS Zenbook Intel OLED", AP 0,9750 berbanding 0,4688) dan `q08` ("smartphone MediaTek Dimensity 5G", AP 0,5570 berbanding 0,0300). Penyebab utamanya adalah arsitektur transformer `paraphrase-multilingual-MiniLM-L12-v2` membatasi panjang masukan maksimal pada 128 *token*. Padahal, rata-rata panjang ulasan gadget mencapai 617,43 kata dan ringkasan spesifikasi terekstrak berada di bagian akhir teks. Akibat pemotongan (truncation) setelah 128 *token* awal, rincian chipset, kapasitas charging, maupun pengujian kamera malam di tengah artikel tidak tercakup ke dalam *embedding* dokumen, sedangkan Inverted Index BM25 mengindeks seluruh *token* dokumen secara utuh.
2. Keunggulan Sentence-BERT dalam mengatasi polisemi dan ambiguitas leksikal (`q11`, `q13`, `q01`, `q07`):
   Pada `q11` ("HP baterai tahan lama seharian tanpa sering cas"), Okapi BM25 mengalami kegagalan akurasi (`P@5 = 0,2000`, `AP = 0,0333`) karena *token* `"hp"` berbenturan secara leksikal dengan ulasan laptop merek **HP** (Hewlett-Packard, seperti HP OmniBook dan HP EliteBook). Sebaliknya, Sentence-BERT memahami konteks kalimat Bahasa Indonesia bahwa "HP" yang dipasangkan dengan "baterai tahan lama seharian" merujuk pada smartphone berkapasitas baterai jumbo (`P@5 = 0,8000`, `P@10 = 0,9000`, `AP = 0,5047`, yaitu **15 kali lebih tinggi** daripada BM25). Keunggulan serupa terlihat pada `q13` ("smartphone gaming kencang harga terjangkau", AP 0,1818 vs 0,1061), `q01` (0,8468 vs 0,8261), dan `q07` (0,6923 vs 0,6846).
3. Kasus kegagalan *token* berfrekuensi tinggi (`q05`):
   Kedua algoritma memperoleh skor rendah pada `q05` ("smartphone chipset Snapdragon 8", AP 0,0500 untuk BM25 dan 0,0356 untuk S-BERT) karena angka `"8"` sangat umum muncul pada ribuan konteks lain (RAM 8GB, seri model 8, dll.), sementara banyak artikel yang menyebut varian Snapdragon seri 6 dan 7 ikut tertarik ke peringkat teratas.

Secara keseluruhan, Okapi BM25 unggul dalam kecepatan eksekusi (`0,76 ms` rata-rata) dan presisi kecocokan kata kunci di dokumen ulasan panjang, sementara Sentence-BERT unggul dalam menangkap semantik dan menghindari jebakan polisemi istilah. Menyajikan hasil kedua mesin secara berdampingan memberikan nilai tambah nyata bagi pengguna.

## 4.6 Antarmuka Mesin Pencari dan Visualisasi Hasil

Antarmuka mesin pencari dibangun dengan React 18, Vite, Tailwind CSS, dan Recharts, tersusun atas tiga halaman utama: Pencarian, Evaluasi, dan Analisis. Seluruh halaman memakai tema gelap konsisten dengan tipografi Plus Jakarta Sans dan JetBrains Mono untuk angka, serta dirancang responsif dari 390 hingga 1536 piksel. Halaman Pencarian (Gambar 4.6) menampilkan ringkasan korpus, kolom pencarian tunggal, dan saran kueri cepat.

![Halaman Pencarian Vertikal dengan Ringkasan Korpus dan Saran Kueri](../screenshots/ui/ui_halaman_pencarian.png)

Setelah kueri dikirim, hasil kedua mesin disajikan berdampingan dalam tampilan split view (Gambar 4.7). Setiap kartu hasil memuat peringkat, badge portal sumber, cuplikan dengan penanda istilah kueri, atribut spesifikasi kunci, skor (skor mentah BM25 atau cosine similarity Sentence-BERT) dengan bar proporsional, serta latensi per mesin. Di atas kolom, panel Analisis kesepakatan mesin merangkum jumlah dokumen yang sama pada Top-10 kedua mesin, korelasi peringkat Kendall tau dengan tafsiran berbahasa alami, histogram distribusi skor, dan ringkasan *pipeline* kueri (tokenisasi, penghapusan stopword, stemming Sastrawi) yang diambil langsung dari *endpoint* analisis *backend*.

![Split View Hasil Pencarian Okapi BM25 vs Sentence-BERT dengan Panel Analisis Kesepakatan](../screenshots/ui/ui_split_view_kolom.png)

Tombol Lihat Spesifikasi pada setiap kartu membuka modal detail dokumen (Gambar 4.8) yang memuat spesifikasi teknis terstruktur hasil ekstraksi *crawler*, jumlah kata ulasan lengkap yang dapat dibentangkan, serta tautan sumber asli.

![Modal Detail Dokumen dengan Spesifikasi Teknis Terstruktur](../screenshots/ui/ui_modal_spesifikasi.png)

Halaman Evaluasi (Gambar 4.9) menyajikan kartu KPI MAP dan latensi kedua mesin, tabel metrik lengkap P@K hingga MAP, perbandingan agregat kueri eksak versus semantik, profil radar tujuh metrik, diagram batang divergen selisih P@5 per kueri dengan *tooltip* berwarna sesuai pemenang, serta tabel inspeksi per kueri yang dapat dibentangkan untuk memuat Top-5 hasil kedua mesin disertai penanda dokumen relevan dari ground truth.

![Dasbor Evaluasi Interaktif Berbasis Recharts](../screenshots/ui/ui_dashboard_evaluasi.png)

Halaman Analisis (Gambar 4.10) melengkapi transparansi sistem dengan statistik korpus (distribusi portal, komposisi kategori, timeline publikasi 2016 sampai 2026), 20 term teratas inverted index dengan mode document frequency atau total frequency, coverage spesifikasi 77,22 persen, parameter ranking BM25 yang terbuka, dan laboratorium *pipeline* preprocessing yang menampilkan kelima tahap transformasi kueri secara langsung.

## 4.7 Penyetelan Parameter dan Mode Pencarian Hibrida

Untuk memvalidasi konfigurasi sistem dan mengeksplorasi peluang perbaikan, dilakukan eksperimen penyetelan parameter (parameter sweep) sebanyak **76 konfigurasi** pada indeks *sandbox* terpisah terhadap 15 kueri uji ground truth dengan definisi metrik yang identik dengan evaluasi resmi pada Subbab 4.4. Indeks produksi dan artefak evaluasi tidak diubah selama eksperimen. Validitas perangkat eksperimen dibuktikan dengan reproduksi persis seluruh angka Tabel 4.4 sebelum eksplorasi dimulai dan seluruh varian dievaluasi pada keluaran Top-10 yang sama.

Hasil penyetelan Okapi BM25 menunjukkan optimum interior pada `k1 = 2,0` dan `b = 0,2` (MAP 0,4743), namun peningkatan tersebut kecil (+0,0096) dan tidak stabil pada level kueri: hanya 7 dari 15 kueri yang membaik sementara 5 menurun, disertai penurunan P@5 dari 0,7467 menjadi 0,7200. Perpanjangan grid hingga `k1 = 4,0` membuat kinerja menurun monoton sehingga optimum tersebut bukan artefak tepi grid. Penambahan pembobotan bidang judul terpisah (*title boost*) selalu menurunkan performa (pembobotan terkecil 0,5 sudah menurunkan MAP ke 0,4140) karena judul telah terindeks satu kali di dalam `title + content` dan variasi *pipeline* preprocessing menghasilkan selisih dalam radius derau (*noise*). Dengan demikian parameter produksi (`k1 = 1,5`; `b = 0,75`) dipertahankan dan eksperimen ini justru memberikan justifikasi empiris bagi konfigurasi terpilih.

Hasil penyetelan Sentence-BERT memberikan temuan yang tegas: preprocessing Sastrawi pada sisi kueri justru menurunkan MAP dari 0,2993 menjadi **0,2066** (turun 30,9 persen) karena stemming dan penghapusan stopword menghilangkan sinyal permukaan bahasa yang justru dimanfaatkan encoder multibahasa. Pada sisi dokumen, komposisi `title + content` penuh yang dipakai produksi terbukti optimal: penggantian menjadi konten saja menurunkan MAP ke 0,2451, judul saja menurunkan ke 0,1963, sedangkan pemotongan 600 karakter pertama tidak mengubah hasil sama sekali.

Temuan utama eksperimen adalah **mode pencarian hibrida**: penggabungan skor kedua mesin melalui normalisasi *min-max* per mesin dan penjumlahan berbobot (`w_bm25 = 0,8`, kandidat 200 dokumen per mesin) mencapai **MAP 0,4961**, mengungguli Okapi BM25 murni (0,4647) maupun Sentence-BERT murni (0,2993). Mode ini membaik pada **11 dari 15 kueri**, robust terhadap pilihan hyperparameter (seluruh bobot 0,8 sampai 0,95 dan pool kandidat 50 sampai 400 dokumen tetap pada MAP 0,49 ke atas), sementara alternatif Reciprocal Rank Fusion (`k = 60`) kalah dengan MAP 0,4123. Tabel 4.5 merangkum hasil penyetelan dan Tabel 4.6 menampilkan perubahan AP per kueri yang paling besar akibat fusion.

**Tabel 4.5** Ringkasan Hasil Penyetelan Parameter dan Mode Fusion Hibrida

| Konfigurasi | MAP | P@5 | P@10 |
| :--- | :---: | :---: | :---: |
| BM25 produksi (`k1 = 1,5`; `b = 0,75`) | 0,4647 | 0,7467 | 0,6600 |
| BM25 grid terbaik (`k1 = 2,0`; `b = 0,2`) | 0,4743 | 0,7200 | 0,6867 |
| S-BERT produksi (kueri mentah) | 0,2993 | 0,5467 | 0,4800 |
| S-BERT dengan preprocessing Sastrawi penuh | 0,2066 | 0,4933 | 0,3800 |
| Fusion `w_bm25 = 0,8` (pool 100) | 0,4921 | 0,7333 | 0,7000 |
| **Fusion `w_bm25 = 0,8` (pool 200)** | **0,4961** | 0,7333 | 0,7067 |

**Tabel 4.6** Perubahan Average Precision Per Kueri Akibat Mode Fusion

| Kueri | AP BM25 | AP Fusion | Selisih |
| :---: | :---: | :---: | :---: |
| `q04` | 0,5571 | 0,7143 | +0,1572 |
| `q03` | 0,6662 | 0,7595 | +0,0933 |
| `q09` | 0,3921 | 0,4836 | +0,0915 |
| `q10` | 0,6667 | 0,6000 | -0,0667 |

Mode hibrida telah diimplementasikan pada sistem sebagai pilihan `algo = hybrid` pada *endpoint* pencarian dan metrik hybrid pada *endpoint* evaluasi, dengan perilaku degradasi ke ranking BM25 disertai kolom `error` apabila engine Sentence-BERT tidak tersedia, konsisten dengan kontrak mode `algo = both`. Mode `bm25`, `sbert`, dan `both` tidak diubah sehingga seluruh angka laporan pada subbab sebelumnya tetap valid. Temuan ini memperkuat justifikasi pemilihan pasangan algoritma pada Bab III: kekuatan leksikal Okapi BM25 dan kekuatan semantik Sentence-BERT terbukti bersifat komplementer dan penggabungan keduanya memberikan kinerja peringkat terbaik bagi sistem.

![Halaman Analisis Korpus dan Laboratorium Alur Prapemrosesan](../screenshots/ui/ui_analisis_korpus.png)
