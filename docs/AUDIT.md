# Audit awal V5.9 pada V5.8 Exact Home

## Bukti dasar

Audit ini merujuk ke commit `d65466a862911502040fb262947746f1b08eb2f4` pada `komarudingalasta/pakkom-quizbuzz`, branch `main`. [Situs GitHub Pages](https://komarudingalasta.github.io/pakkom-quizbuzz/) merespons HTTP 200. Hasil unduhan HTML, JS, konfigurasi Firebase publik dan CSS identik per byte dengan commit tersebut. Ini tidak memverifikasi konfigurasi Rules yang aktif di server. README dan CSS menyebut V5.8, judul HTML memuat PakKom QuizBuzz, CSS memakai Cobalt #2457e6 dan Coral #ff6b5f. Tagline beranda saat audit adalah “Bel cerdas cermat. Siapa cepat, dia menjawab.” Tagline “One Platform, Endless Games.” adalah target.

Alur yang teridentifikasi dari kode meliputi pembuatan room, kode dan tautan QR, pilihan avatar dan bel, tim, host, projector, babak, rebutan, penilaian, pembatalan, undo, riwayat dan podium. Temuan berikut menggambarkan baseline sebelum perbaikan. Lihat DEVELOPMENT_STATUS.md untuk perubahan di branch pengembangan.

## Risiko dan prioritas

1. **Penghambat rilis, otorisasi.** Dalam database.rules.json, izin baca dan tulis pada rooms/$code cukup dengan auth non-null, termasuk akun anonim. Validasi tipe dan identitas saja tidak membatasi hak ubah status, skor atau penghapusan room. Tampilan projector tanpa tombol tetap memiliki izin backend yang berlebihan. Pisahkan kontrol host, data publik, keanggotaan, perintah peserta dan data pribadi. Simpan kunci jawaban terpisah dari cabang yang dapat dibaca. Batasi pembacaan lobi sebelum bergabung. Uji cabang induk dan anak di emulator. Jangan publikasikan Rules sebelum hasil uji dan persetujuan.
2. **Privasi.** storage.rules memperbolehkan pembacaan oleh akun terautentikasi dan memeriksa metadata pemilik baru saat pembaruan tanpa memastikan pemilik sebelumnya. Perlu pemeriksaan pemilik lama, otorisasi berdasarkan keanggotaan serta pembatasan format. Alur gabung normal memakai avatar, tetapi jalur foto lama dan Rules masih mengizinkan Base64. Hindari penulisan foto ke RTDB. Generator QR eksternal menerima URL berisi kode room. Pertimbangkan generator lokal sebelum penggunaan sensitif.
3. **Konsistensi.** Pembuatan room menulis banyak bidang secara terpisah. Pendaftaran membaca kapasitas dan nama sebelum menulis, sehingga dua pendaftaran serentak dapat melampaui batas. Penilaian membaca snapshot lokal dan menulis patch tanpa memeriksa ulang versi pemenang. Undo hanya memulihkan skor. Gunakan transaksi dengan identitas aksi, validasi di server dan uji pengulangan.
4. **Keadilan.** Pemenang adalah transaksi valid pertama yang diterima dan berhasil dikomit server saat bel terbuka. Jaringan, antrean dan pengulangan transaksi dapat mengubah urutan dibanding sentuhan fisik. Durasi dari jam perangkat hanya indikatif. Baseline belum memeriksa blokir di dalam transaksi dan menulis percobaan terpisah. Countdown menulis tiap detik dan dapat tertinggal jika host keluar.
5. **Sinkronisasi dan sesi.** watchRoom mengganti listener lama, tetapi mendengarkan seluruh room termasuk attempts dan history. Snapshot awal membesar dan setiap perubahan dapat memicu render ulang penuh meski RTDB mengirim delta. Batasi cabang menurut peran, paginasi riwayat, tetapkan retensi yang disetujui tanpa menghapus data produksi. Tangani JSON lokal rusak, verifikasi pemilik tim saat pemulihan, bersihkan listener saat tim dikeluarkan atau room hilang. Status online statis tidak menjamin koneksi aktif.
6. **Audio dan perangkat.** Tujuh MP3 dimuat sesuai kebutuhan dan 23 bel memakai Web Audio. Antrean juga memakai speechSynthesis dengan preferensi bahasa Indonesia. Browser bisa menolak autoplay dan tidak menyediakan suara tersebut. Pembatalan saat efek sedang diputar bisa menyisakan ucapan lama setelah jeda. Uji interaksi pertama, kunci layar dan pergantian audio cepat. Baseline memakai ES modules, pointerdown, localStorage dan CSS responsif, tanpa aturan prefers-reduced-motion, manifest atau service worker. Kompatibilitas fisik belum terbukti.

## Kapasitas gratis

[Dokumentasi batas RTDB](https://firebase.google.com/docs/database/usage/limits) dan [tabel harga Firebase](https://firebase.google.com/pricing) yang diperiksa mencantumkan **100 koneksi bersamaan, penyimpanan 1 GB dan unduhan 10 GB per bulan** untuk RTDB Spark. Paket aktual dan sisa kuota proyek belum diperiksa di Console.

Hitung semua koneksi aktif pada database yang sama. Jumlahkan host, perangkat peserta atau tim, projector per room, lalu tambahkan tab ekstra, pengamat dan koneksi lain. Satu room dengan 50 tim, satu host dan satu projector memakai sekitar 52 koneksi. Dua room serupa membutuhkan 104, melampaui batas. Jika menyisihkan 10 koneksi sebagai cadangan operasional, dua room masing-masing 43 tim, satu host dan satu projector memakai 90 koneksi. Ini contoh perencanaan, bukan jaminan kapasitas. Pantau penggunaan aktual di Console termasuk lalu lintas protokol, koneksi ulang dan unduhan awal.

## Performa V5.8

Satu pengukuran per URL dari mesin Cloud dengan curl -fsSL --compressed dan keluaran size_download serta time_total. Semua respons tabel HTTP 200. Kolom gzip lokal memakai git show pada commit dasar lalu gzip -9cn. SDK berasal dari www.gstatic.com/firebasejs/12.3.0/.

| Aset | Transfer badan respons (byte) | Waktu (detik) | gzip lokal (byte) |
|---|---:|---:|---:|
| index.html | 380 | 0,317 | 380 |
| app.js | 14643 | 0,366 | 14504 |
| firebase-config.js | 359 | 0,653 | 359 |
| style.css | 15400 | 0,395 | 14845 |
| firebase-app.js | 23203 | 0,820 | — |
| firebase-auth.js | 42782 | 0,819 | — |
| firebase-database.js | 50883 | 0,793 | — |
| Total | 147650 | — | 30088 tanpa SDK |

Total transfer aset aplikasi 30.782 byte dan SDK 116.868 byte. Pengukuran tidak mencakup header, autentikasi, trafik RTDB, QR atau media. Waktu per permintaan tidak boleh dijumlahkan sebagai waktu siap pakai. Untuk pembandingan akhir, ukur median lima pemuatan cache kosong dan hangat pada lingkungan uji dengan Network dan Performance, catat transfer termasuk SDK, LCP, waktu tombol dapat digunakan, serta trafik per babak. Jangan membandingkan simulasi lokal dengan waktu produksi sebagai bukti peningkatan.

## Verifikasi manual sebelum rilis

Gunakan emulator atau proyek uji terisolasi dengan data sintetis. Catat commit, versi browser dan OS, jaringan, hasil aktual dan bukti. Daftar ini belum menandakan pengujian berhasil.

- Jalankan matriks host, peserta dan projector pada Chrome Android, Samsung Internet, Safari iPhone, tablet, Chrome dan Edge desktop. Periksa orientasi, keyboard, tombol sentuh, zoom, kontras, pengurangan gerak, fullscreen 16:9 serta QR dari perangkat lain.
- Gunakan identitas terpisah untuk host, dua tim, projector dan pengguna luar. Di emulator pastikan hanya host mengontrol room, projector hanya membaca, pengguna luar tidak membaca data privat dan tim hanya mengirim aksi yang sah. Verifikasi semua operasi yang ditolak tidak mengubah data.
- Isi slot terakhir bersamaan dan ulangi nama tim. Hanya satu pendaftaran sah boleh diterima. Tekan bel serentak dan berulang dengan latensi berbeda. Periksa satu pemenang, satu entri nilai, blokir setelah salah, rebutan, pembatalan, pengali final, tanpa minus, undo beserta statistik, pergantian babak dan podium.
- Matikan jaringan, refresh, buka tab kedua, ubah jam lokal dan latarbelakangkan host saat countdown. Pastikan pemulihan identitas, bel tidak terbuka setelah pembatalan, tidak ada tulis per detik dan tidak ada skor ganda. Ulangi keluar dan masuk 20 kali sambil membandingkan listener aktif, heap setelah GC dan jumlah pengumuman per aksi.
- Uji MP3, sintesis, suara Indonesia tersedia atau tidak, kebijakan autoplay dan pembatalan saat audio aktif. Pastikan peserta tidak mendengar narasi host. Saat PWA diperkenalkan, verifikasi pembaruan dua versi berurutan dengan tab lama dan koneksi yang terputus.
