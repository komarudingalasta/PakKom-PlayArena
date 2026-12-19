# V5.9 Modular Foundation & Reliability — pengembangan

Baseline main d65466a862911502040fb262947746f1b08eb2f4, salinan backup/v5.8-d65466a di GitHub. Branch kerja v5.9-modular-foundation. Clone bersih, README dan CSS V5.8 Exact Home, tema Cobalt + Coral. Judul PakKom QuizBuzz, tagline aktual “Bel cerdas cermat. Siapa cepat, dia menjawab.” Tagline baru ditargetkan untuk katalog. Firebase JS 12.3.0, Auth anonim dan RTDB asia-southeast1. Tidak ada manifest, SW atau tes di baseline.

## Checkpoint awal

Pemeriksaan statis menemukan akses tulis seluruh room bagi auth anonim, countdown menulis setiap detik, join dan penilaian rentan balapan, serta pemulihan tim tanpa validasi UID. Prioritas pertama menjaga data, transaksi dan siklus listener. Berikutnya tes integrasi, pembatasan akses dan pengukuran. Rules yang aktif belum diverifikasi. Rilis diblokir sampai otorisasi backend diuji dan disetujui.

## Bukti checkpoint

| Commit / tahap | Perubahan dan pemeriksaan | Tindak lanjut |
|---|---|---|
| f11bd30 | Status clone, hash dan cadangan. Empat aset GitHub Pages cocok dengan main sesuai [audit](docs/AUDIT.md). | Pisahkan logika berisiko. |
| 4381192 | Registry dan reducer murni untuk room, klaim, skor serta undo. Sembilan kasus Node lulus. | Integrasi tampilan lama. |
| c8a0733 | [Spesifikasi induk](MASTER_SPEC.md) diringkas secara terstruktur dalam 22 bagian dan [roadmap](ROADMAP.md) disimpan. | Gunakan sebagai acuan, bukan bukti fitur sudah jadi. |
| b31f9c1 | Integrasi modul buzzer dinamis saat masuk room, pembuatan atomik, sesi UID, timer lokal, audio dan reduced motion. Chromium offline lulus. Perbaikan kode tautan setelah home mereset room perlu regresi. | Validasi Rules dan undangan. |
| 0a4007f | Kandidat terpisah. Emulator menunjukkan 1 dari 2 klaim paralel diterima. Penulisan peserta tingkat room tidak kompatibel. | Reservasi nama dan slot atomik. |
| Reservasi | Jalur opsional indexedJoin, penanganan tim lama, random kode dengan Web Crypto, escaping nilai tampilan. Emulator menerima update tiga lokasi, menolak duplikasi dan lock. Chromium offline menguji kedua konfigurasi. | Integrasi SDK dengan emulator dan uji beban. |

## Reproduksi

- Node 24 tanpa paket tambahan. Jalankan `node tests/core.test.mjs`, `node tests/engine.test.mjs`, `node tests/budget.mjs` dan `node --check app.js`.
- Jalankan `python tests/browser.py` dengan Playwright Python dan chromium di PATH. Fixture lokal untuk tiga tab mengintersepsi jaringan. Cakupan meliputi home lebar 360/390/768/1280, lazy loading, sesi rusak, validasi judul kosong, lock, tautan undangan, refresh host saat countdown pada mode indeks, opsi avatar dan bel, reload, projector, bel, penilaian, undo, podium dan pelepasan listener. Ini simulasi, tanpa suara atau perangkat fisik yang diverifikasi.
- Ikuti [prosedur emulator](docs/firebase-candidate.md) khusus namespace demo-pq. Rules kandidat diuji terpisah dari fixture browser, belum ada uji browser dengan SDK Firebase asli. Tidak ada perubahan database.rules.json, storage.rules atau layanan produksi.

## Performa

Gzip lokal level 9 dalam byte. Baseline awal 30.088. V5.9 core 17.645 termasuk HTML dan konfigurasi, CSS 15.004, awal 32.649, modul 1.044, total dengan permainan 33.693. Semua memenuhi batas ukuran awal. Jika ditambah transfer SDK baseline 116.868 byte, estimasi awal 149.517 byte. Pengukuran aktual baseline 147.650 byte. Waktu dan transfer aktual build V5.9 dengan SDK masih perlu pengukuran di staging. Media, QR dan sesi RTDB terpisah.

## Status dan risiko terbuka

**V5.9 belum siap rilis.** Branch ini hanya untuk pengembangan. Jangan gunakan untuk pengujian langsung pada Firebase produksi. Persetujuan eksplisit diperlukan untuk Rules dan merge main.

1. Jalur lama masih melakukan transaksi satu room untuk join, penilaian, undo dan awal hitung mundur. Ini menjaga konsistensi, tetapi berbiaya bandwidth dan konflik saat riwayat besar. Listener membaca room lengkap. Pisahkan data aktif, riwayat dan baca per peran. Statistik percobaan mentah per ketukan tidak lagi ditulis. Kemenangan tetap dihitung. Konfirmasikan kebutuhan ekspor data lama.
2. Hitung mundur memakai startedAt dari server dan offset lokal. Host harus aktif untuk membuka bel. Uji tab tertidur, jaringan putus, pergantian versi di tengah sesi dan pembatalan bersamaan. Jangan campur klien V5.8 dan V5.9 dalam satu room. Penanganan countdown lama, kehadiran, aksi pembatalan dan multi-tab belum tuntas.
3. Selesaikan seluruh hambatan [Rules](docs/firebase-candidate.md), termasuk integritas daftar blokir, deduplikasi statistik, data privat, hak projector, migrasi UID dan Storage. Pertahankan indexedJoin nonaktif hingga aturan siap. Belum ada jaminan keamanan server berdasarkan pemeriksaan UI.
4. Modul baru memisahkan logika inti kompetisi, audio dan kontrak reducer. Tampilan dan akses Firebase masih di app.js. Pisahkan controller, adapter sinkronisasi dan view bertahap. Katalog 30 permainan, PWA dan fitur roadmap berikutnya belum diimplementasikan.
5. Selesaikan matriks QA manual pada audit, termasuk memori, audio, perangkat, aksesibilitas, performa jaringan, retensi dan regresi semua kontrol lama. Jangan menyimpulkan seluruh fungsi V5.8 lolos dari pengujian sebagian.
