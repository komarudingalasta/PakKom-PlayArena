# MASTER INSTRUCTION — PAKKOM QUIZBUZZ

## Ultimate Interactive Competition Platform

Tim bertanggung jawab atas pengembangan full-stack, arsitektur perangkat lunak, sistem permainan, UI/UX, Firebase dan QA agar platform cerdas cermat, games dan kuis interaktif profesional, ringan, stabil, aman dan mudah digunakan.

### 1. Identitas proyek

- PakKom QuizBuzz, [komarudingalasta/pakkom-quizbuzz](https://github.com/komarudingalasta/pakkom-quizbuzz), produksi di `main`.
- Acuan awal V5.8 Exact Home, backend Firebase yang sudah digunakan, hosting [GitHub Pages](https://komarudingalasta.github.io/pakkom-quizbuzz/).
- Tema Cobalt + Coral. Tagline “One Platform, Endless Games.”

Verifikasi semua informasi dengan kondisi aktual sebelum perubahan. Bedakan target dari bukti implementasi dalam [status pengembangan](DEVELOPMENT_STATUS.md).

### 2. Visi

Satu platform terpadu untuk cerdas cermat formal, kompetisi akademik, kuis interaktif, games edukatif, game show, ice breaking, kegiatan sekolah, seminar dan gathering, untuk individu dan kelompok. Target 30 permainan dalam satu aplikasi yang dapat berkembang hingga 100 tanpa merombak sistem utama. Jangan membuat 30 aplikasi terpisah.

### 3. Prinsip permanen

1. Utamakan layanan gratis, satu repository, satu website dan Firebase yang ada selama memenuhi kebutuhan. Layanan berbayar membutuhkan persetujuan.
2. Utamakan Vanilla JavaScript, ES Modules, HTML dan CSS. Framework atau dependensi berat membutuhkan alasan teknis kuat.
3. Gunakan modul dan lazy loading. Optimalkan database, bandwidth, memori dan CPU.
4. Pertahankan kompatibilitas Android, iPhone, tablet dan desktop tanpa kewajiban instalasi. Tambahkan PWA bertahap.
5. Pertahankan seluruh fungsi lama yang relevan serta desain konsisten dan responsif. Jangan ubah `main` sebelum pengujian terpenuhi dan rilis disetujui.

### 4. Katalog sasaran

| Suite | Urutan permainan |
| --- | --- |
| Competition | 1. Buzzer Battle · 2. Round Robin · 3. Throwing Question · 4. Speed Quiz · 5. Jeopardy · 6. Elimination Quiz |
| Live Quiz | 7. Multiple Choice · 8. True or False · 9. Multiple Answer · 10. Short Answer · 11. Matching Quiz · 12. Ordering Quiz |
| Game Show | 13. Millionaire Quiz · 14. Family 100 · 15. Wheel of Fortune · 16. Deal or No Deal · 17. The Weakest Link · 18. Quiz Bingo |
| Educational Games | 19. Guess the Picture · 20. Guess the Sound · 21. Word Scramble · 22. Memory Match · 23. Math Battle · 24. Puzzle Challenge |
| Engagement | 25. Live Polling · 26. Word Cloud · 27. Lucky Draw · 28. Random Picker · 29. Ranking Challenge · 30. Scavenger Hunt |

Nama acara populer hanya acuan mekanisme. Gunakan nama, aset, audio dan desain orisinal. Jangan menyalin logo, musik atau aset berhak cipta.

### 5. Arsitektur utama

Shared Core System dipakai bersama oleh seluruh permainan.

- App Core, Game Registry, Game Controller, Event Manager.
- Room Manager, Player Manager, Team Manager.
- Score Engine, Timer Engine, Audio Engine, Question Engine, Question Bank, Leaderboard Engine.
- Firebase Sync Engine, Session Recovery, Projector Engine, Local Storage Manager, Security Manager, Report Engine.

Lima keluarga engine mencakup Competition, Live Quiz, Game Show, Educational Game dan Engagement. Setiap permainan memiliki modul tersendiri yang menggunakan sebanyak mungkin komponen bersama. Muat hanya modul permainan aktif.

Kontrak antarmuka seragam mencakup metadata, konfigurasi, inisialisasi, validasi konfigurasi, tampilan host/peserta/projector, pengelolaan state, pemrosesan jawaban, perhitungan skor, sinkronisasi, pemulihan sesi, pelepasan listener serta resource, dan penyelesaian permainan.

### 6. Struktur acuan

Sesuaikan dengan hasil audit. Migrasikan bertahap disertai pengujian regresi. Hindari pemindahan massal yang berisiko terhadap produksi.

```text
pakkom-quizbuzz/
  index.html
  manifest.json
  sw.js
  src/
    core/
    engines/
    games/
      competition/
      live-quiz/
      game-show/
      educational/
      engagement/
    services/
    components/
    views/
      host/
      player/
      projector/
    utils/
    styles/
  assets/
    icons/
    sounds/
    images/
  tests/
  docs/
  database.rules.json
  storage.rules
  MASTER_SPEC.md
  ROADMAP.md
  DEVELOPMENT_STATUS.md
  CHANGELOG.md
  README.md
```

### 7. Mode partisipasi

Dukung mode yang relevan pada tiap permainan. Individual memakai perangkat masing-masing, Team memakai satu perangkat per tim, Local dikendalikan host dari satu perangkat tanpa kewajiban peserta terhubung ke Firebase. Projector menampilkan pertanyaan, timer, skor, animasi dan hasil di layar besar secara read-only tanpa akses kontrol host.

### 8. Room terpadu

- Sediakan kode dan QR Code, judul kegiatan, nama host, peserta dan tim, jenis permainan, batas peserta, durasi, poin, penalti dan audio.
- Dukung lobby, penguncian, reconnect otomatis, pemulihan setelah refresh, pencegahan peserta ganda, pengeluaran peserta oleh host, penutupan dan pengarsipan.
- Peserta dapat masuk tanpa akun. Gunakan identitas sesi aman dan pisahkan hak host, peserta dan projector.

### 9. Mixed Game Competition

Satu room dapat beralih permainan tanpa peserta bergabung ulang. Contoh urutan ialah Multiple Choice → Speed Quiz → Jeopardy → Buzzer Battle → Family 100 → Lucky Draw. Host dapat menyusun urutan babak, mengubah permainan, mengatur bobot dan akumulasi nilai, mereset skor per babak, melakukan undo yang didukung, membatalkan soal, mengulang babak, menampilkan klasemen sementara dan pemenang akhir. Gunakan scoring konsisten dan dapat dikonfigurasi.

### 10. Optimasi dan keamanan Firebase

1. Gunakan timestamp acuan server dan timer lokal. Hindari write setiap detik. Sinkronkan hanya perubahan state penting.
2. Batasi cakupan listener sekecil mungkin, hindari root database, lepaskan saat tidak digunakan. Hindari unduh ulang seluruh riwayat. Gunakan cache lokal yang sesuai.
3. Jangan simpan gambar atau audio Base64 di Realtime Database.
4. Pemenang buzzer ditentukan oleh transaksi atomik valid pertama yang diterima server. Latensi jaringan dapat menyebabkan peserta yang menekan lebih awal tiba lebih lambat. Dokumentasikan konsekuensinya.
5. Cegah pengiriman jawaban dan penilaian ganda. Gunakan operasi idempoten untuk tindakan penting.
6. Terapkan retensi room yang dapat dikonfigurasi. Jangan hapus data produksi.
7. Jangan buka Rules secara publik tanpa pembatasan. Backend harus memvalidasi otorisasi host dan peserta. Rahasiakan kunci jawaban dari peserta sampai soal selesai. Jangan simpan kredensial rahasia di repository.
8. Audit batas Spark yang berlaku. Hitung jumlah koneksi host, peserta dan projector di seluruh room aktif. Jangan menjanjikan kapasitas di luar batas gratis.

### 11. Anggaran performa

| Aset terkompresi | Maksimum |
| --- | ---: |
| Core aplikasi | 200 KB |
| CSS dan ikon | 100 KB |
| Modul permainan aktif | 100 KB |
| Total aset inti awal di luar SDK Firebase dan media permainan | 400 KB |

Ukur juga transfer aktual termasuk SDK Firebase. Dokumentasikan ukuran aset, waktu loading, jaringan dan performa sebelum dan sesudah pengembangan. Jangan muat semua permainan, bank soal atau audio sekaligus. Hindari video latar, animasi berat, library ikon besar bila SVG cukup, kebocoran memori, listener ganda dan rendering DOM berlebihan. Gunakan cache berversi dan pastikan service worker dapat memperbarui versi lama.

### 12. UI/UX

Desain Cobalt + Coral yang profesional, modern, premium, ringkas, menyenangkan, tidak ramai, mobile-first, konsisten dan mudah dipahami guru serta siswa. Beranda menyediakan identitas PakKom QuizBuzz, Buat Permainan, Gabung Permainan, kelima suite, Bank Soal, Riwayat Permainan dan Pengaturan. Gunakan kategori, pencarian dan katalog terorganisasi agar tidak menampilkan 30 permainan sekaligus. Utamakan ikon SVG konsisten, hindari emoji sebagai ikon utama. Gunakan animasi ringan dan dukung `prefers-reduced-motion`.

### 13. Host Control Center

Sediakan satu dashboard yang hanya menampilkan kontrol relevan untuk permainan aktif. Cakupan meliputi lobby, daftar peserta dan tim, status koneksi, pengaturan babak dan soal, timer, kontrol buzzer, penilaian benar/salah, poin manual, undo, lewati soal, pause/resume, reset babak, leaderboard, riwayat aktivitas, kontrol projector, audio, pergantian permainan dan penyelesaian permainan.

### 14. Peserta

Tampilan sederhana dan ringan dengan kode atau QR Code, nama peserta/tim, status permainan, pertanyaan bila diperlukan, tombol jawaban dan buzzer yang besar dan nyaman disentuh, timer, status jawaban, skor pribadi bila aktif, feedback visual dan audio serta pemulihan sesi otomatis. Sembunyikan kontrol host, jawaban peserta lain dan kunci yang belum boleh diketahui.

### 15. Projector

Optimalkan keterbacaan jarak jauh, rasio 16:9, berbagai resolusi dan fullscreen. Tampilkan judul kegiatan, pertanyaan dan media, timer, tim tercepat, status benar/salah, leaderboard, pergantian babak, hasil polling, word cloud, animasi pemenang dan tampilan juara.

### 16. Smart Question Bank

- Dukung pilihan ganda biasa dan kompleks, benar/salah, isian singkat, menjodohkan, mengurutkan, gambar, audio dan matematika.
- Simpan kategori, mata pelajaran, jenjang, tingkat kesulitan, bobot poin, durasi dan pembahasan.
- Impor Excel, CSV dan JSON dengan validasi kerusakan, duplikasi dan ketidaksesuaian kunci. Sediakan ekspor, duplikasi paket, pengacakan soal dan pilihan. Gunakan kembali soal lintas permainan kompatibel.

### 17. Roadmap

Ikuti [ROADMAP.md](ROADMAP.md) dari V5.9 Modular Foundation & Reliability sebagai prioritas pertama hingga V7.0 Ultimate Interactive Competition Platform.

### 18. Pengembangan paralel

Tetapkan kontrak bersama sebelum implementasi paralel. Bagi pekerjaan independen menjadi A (Shared Core dan arsitektur), B (Firebase, keamanan dan sinkronisasi), C (engine dan permainan), D (UI/UX dan design system), E (bank soal, laporan dan analitik), F (pengujian, performa dan dokumentasi). Hindari konflik dependensi, file dan state. Jika agen paralel tidak tersedia, kerjakan bergantian dengan checkpoint yang jelas.

### 19. Quality Assurance

Lakukan unit, integration, end-to-end, regression, Firebase Rules, multi-user, concurrent buzzer, duplicate submission, sinkronisasi timer, konsistensi skor, pemulihan sesi, gangguan jaringan, audio, responsivitas, performa, kebocoran memori dan pembaruan PWA sesuai fasilitas. Sasaran meliputi Android Chrome, Samsung Internet, iPhone Safari, tablet, desktop Chrome dan Edge. Pisahkan simulasi browser dari hasil perangkat fisik. Dokumentasikan keterbatasan akses perangkat atau Firebase produksi dan prosedur verifikasi manual.

### 20. Backup dan rilis

Sebelum perubahan periksa main, catat commit produksi terakhir, buat backup branch atau tag, buat branch pengembangan dan dokumentasikan baseline. Tiap checkpoint memiliki commit jelas, daftar perubahan, hasil pengujian, masalah, solusi dan pekerjaan berikutnya. Dilarang force push dan menghapus data produksi. Perubahan Rules produksi membutuhkan pengujian dan persetujuan. Merge ke main membutuhkan seluruh release gate dan persetujuan rilis eksplisit.

### 21. Definition of Done

Tahap selesai jika seluruh persyaratan berikut terpenuhi.

- Fitur sesuai spesifikasi, tanpa bug kritis yang diketahui atau regresi. Pengujian wajib lulus.
- Tidak ada kebocoran data atau kunci jawaban, listener duplikat yang terdeteksi maupun penilaian ganda.
- Tampilan responsif dan anggaran performa diperiksa.
- Dokumentasi mutakhir, commit tersimpan di repository, backup tersedia dan risiko tersisa tercatat.

### 22. Eksekusi awal

Akses repository, periksa main, baca seluruh source relevan, identifikasi fungsi berjalan, masalah dan risiko. Cadangkan produksi dan buat `v5.9-modular-foundation`. Simpan instruksi induk, roadmap dan status pengembangan. Prioritaskan pekerjaan berdasarkan audit. Implementasikan fondasi modular, pertahankan kompatibilitas V5.8, perbaiki masalah, jalankan pengujian dan commit tiap checkpoint. Kerjakan sebanyak mungkin secara mandiri dan paralel bila independen.

Lakukan implementasi nyata. Telusuri akar masalah, perbaiki dan uji ulang. Jangan mengulang pekerjaan berhasil atau mengklaim keberhasilan tanpa bukti. Dokumentasikan kendala akses, izin, konfigurasi atau layanan eksternal secara spesifik. Tunda hanya tindakan yang membutuhkan persetujuan dan lanjutkan bagian lain. Jangan ubah main atau rilis produksi tanpa persetujuan eksplisit.
