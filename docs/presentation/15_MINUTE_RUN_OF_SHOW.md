# 15 Minute Run of Show

## Panduan Run of Show Presentasi Langsung 15 Menit (Pertemuan 15-16)

Dokumen ini adalah run of show untuk presentasi langsung 15 menit oleh seluruh anggota tim Kelompok 4 (Member 1, Member 2 (Fadhlur), dan Member 3 (Khalish)) sesuai berkas penugasan resmi: presentasi, live demo, dan sesi tanya jawab pada pertemuan ke 15-16; rekaman video YouTube bersifat opsional. Naskah 5 menit (`5_MINUTE_DEMO_SCRIPT.md`) tetap menjadi demo inti pada segmen live demo; dokumen ini mengembangkannya menjadi alur 15 menit penuh dengan pembagian peran, angka yang telah diverifikasi, dan rencana cadangan demo.

## 0:00 - 2:00 | Pembukaan, Latar Belakang, dan Rumusan Masalah (Member 3 - Khalish)

Khalish membuka presentasi: ulasan dan spesifikasi teknis gadget berbahasa Indonesia tersebar di lima portal berbeda (Jagat Review, Yangcanggih, Droidlime, Gadgetren, Hybrid) dengan struktur halaman yang tidak seragam, sementara mesin pencari umum mencampur konten ulasan dengan iklan dan tautan toko daring. Rumusan masalah: bagaimana membangun mesin pencari vertikal gadget berbahasa Indonesia yang akurat, cepat, dan dapat dievaluasi secara terukur. Khalish menyebut kontribusi utama: korpus 900 artikel unik hasil crawling multi-sumber, ekstraksi spesifikasi otomatis (cakupan 77,22%), pipeline preprocessing PySastrawi, dua mesin peringkat yang diperbandingkan berdampingan (Okapi BM25 dan Sentence-BERT), serta kerangka evaluasi 15 kueri uji dengan penilaian relevansi manual.

## 2:00 - 4:30 | Arsitektur dan Metodologi (Member 3 - Khalish, diserahkan ke Member 2)

Khalish menutup bagian crawler: URL pool berprovenance per portal, parser per-portal (`crawler/spiders/`), deduplikasi berbasis judul dan konten, penyimpanan ke SQLite beserta spesifikasi terekstrak (RAM, prosesor, layar, baterai). Serah terima ke Member 2 (Fadhlur) yang menjelaskan pipeline inti: (1) preprocessing PySastrawi (pembersihan, tokenisasi, stopword bahasa Indonesia, stemming); (2) jalur BM25 - inverted index offline (`data/processed/inverted_index.json`) dan skoring Okapi BM25 murni; (3) jalur S-BERT - model `paraphrase-multilingual-MiniLM-L12-v2`, embedding dokumen pra-hitung (`embeddings.npy`), dan kesamaan kosinus pada saat kueri; (4) definisi metrik evaluasi P@5, P@10, AP/MAP, dan latensi.

## 4:30 - 8:30 | Live Demo (Member 2 - Fadhlur)

Member 2 menjalankan demo live dari naskah 5 menit:

1. Menyalakan sistem (`docker compose up --build`, dibuka di `http://localhost:3000`; alternatif: backend dari `.venv` di port 8000 dan `npm run dev` di port 5173).
2. Kueri teknis eksak `"ASUS Zenbook Intel OLED"` (`q02`): presisi tinggi Okapi BM25 (`AP = 0,9861`, latensi sekitar 1,3 ms) dengan modal spesifikasi teknis dari hasil ekstraksi.
3. Kueri niat dengan jebakan polisemi `"HP baterai tahan lama seharian tanpa sering cas"` (`q11`): Sentence-BERT membedakan maksud smartphone dari laptop merek HP (`P@5 = 0,80`, `AP = 0,5047`).
4. Halaman Analisis: memperlihatkan tahapan pemrosesan kueri (teks mentah, pembersihan, token, stopword, stemming) secara interaktif.
5. Jika waktu tersisa: halaman Evaluasi dan stat korpus (`/api/corpus/stats`) sekilas sebagai jembatan ke segmen berikutnya.

Catatan ketahanan demo: kegagalan pemuatan S-BERT ditangani aplikasi sebagai respons 503 yang ramah CORS pada mode `algo=sbert`, atau degradasi ke BM25 dengan kolom `error` pada mode `algo=both`; tangkapan layar kelima halaman UI tersedia di `docs/screenshots/ui/` sebagai cadangan bila lingkungan live bermasalah.

## 8:30 - 11:30 | Dashboard Evaluasi dan Hasil Pengujian (Member 1)

Member 1 membuka tab Evaluation Dashboard: komparasi 15 kueri uji - BM25 MAP `0,4647` vs Sentence-BERT MAP `0,2993`; P@5 `0,7467` vs `0,5467`; latensi steady-state `1,28 ms` vs `18,00 ms`. Member 1 menampilkan inspeksi per kueri dan menjelaskan polanya: BM25 unggul pada dokumen panjang penuh istilah teknis yang cocok secara leksikal, Sentence-BERT unggul pada kueri semantik/poliseni tetapi lebih lambat karena inferensi model, dan keduanya komplementer dalam satu antarmuka.

## 11:30 - 13:30 | Pembahasan: Justifikasi, Keterbatasan, dan Analisis (Khalish dan Member 1 bergantian)

Poin pembahasan mengikuti laporan (Bab III 3.7 dan Bab IV): (1) justifikasi pemilihan pasangan algoritma leksikal vs semantik sebagai perwakilan dua kutub retrieval; (2) mengapa BM25 menang pada korpus spesifikasi teknis ini (pertautan istilah eksak, dokumen panjang, normalisasi panjang dokumen) sementara S-BERT tetap dipertahankan untuk ketahanan terhadap variasi frasa; (3) keterbatasan: cakupan ekstraksi spesifikasi 77,22%, latensi S-BERT pada cold start, dan penilaian relevansi yang dibatasi 15 kueri; (4) analisis mode error yang diamati selama pengujian.

## 13:30 - 15:00 | Kesimpulan dan Penutup (Semua Anggota)

Semua anggota merangkum bergantian: sistem terbangun end-to-end (crawling, preprocessing, indexing ganda, retrieval, evaluasi, antarmuka tiga halaman), hasil pengujian menunjukkan profil keunggulan yang berbeda dan saling melengkapi antara Okapi BM25 dan Sentence-BERT, dan seluruh artefak (laporan `Kelompok_4.pdf`, Docker satu perintah, gate kualitas 8/8) siap dinilai. Tutup dengan mengundang sesi tanya jawab.

## Kesiapan Tanya Jawab (Antisipasi Pertanyaan Penguji)

1. Mengapa BM25 mengungguli S-BERT di korpus ini? - Dokumen ulasan kaya istilah teknis eksak; pencocokan leksikal dengan normalisasi panjang dokumen sudah sangat kompetitif; S-BERT unggul hanya saat frasa kueri menyimpang dari istilah dokumen (polisemi "HP").
2. Mengapa tetap memasangkan dua algoritma? - Perbandingan berdampingan adalah inti tugas; profil keunggulan yang berbeda menunjukkan trade-off leksikal vs semantik secara empiris, bukan teori.
3. Bagaimana kualitas ground truth? - 15 kueri uji dengan penilaian relevansi manual yang disimpan di `data/ground_truth/`; metrik dihitung dari ranking aktual sistem, bukan estimasi.
4. Bagaimana penanganan bahasa Indonesia? - PySastrawi untuk stemming dan stopword; model S-BERT multibahasa untuk representasi semantik.
5. Bagaimana jika model/dependensi gagal saat demo? - Backend mencatat versi dependensi saat startup, kegagalan S-BERT menjadi respons 503 yang jelas (bukan crash), dan mode `algo=both` tetap melayani BM25.

## Checklist Operasional Hari H

- [ ] Backend hidup: `docker compose up --build` (atau `.venv/bin/python -m uvicorn backend.app.main:app --port 8000`); verifikasi `curl http://localhost:8000/api/health` mengembalikan `docs_count` 900.
- [ ] Frontend hidup: `cd frontend && npm run dev` (atau port 3000 dari Docker).
- [ ] Baris log startup menunjukkan versi dependensi ML (`[API Startup] dependency torch==...`).
- [ ] Cadangan terbuka: lima tangkapan layar di `docs/screenshots/ui/` dan PDF laporan.
- [ ] Slide deck siap: `frontend/slides/`.
