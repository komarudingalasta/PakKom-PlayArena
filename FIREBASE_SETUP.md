# Firebase PakKom QuizBuzz V5.9

**Status pengembangan.** Belum dipublikasikan. Panduan ini berlaku untuk aplikasi V5.9 dan room baru. Jangan mengganti Rules saat pertandingan V5.8 masih berjalan. Perubahan Console, rilis aplikasi dan rollback produksi masing-masing memerlukan persetujuan eksplisit.

## 1. Pastikan tujuan dan inventaris

1. Buka [Firebase Console](https://console.firebase.google.com/), pilih proyek yang sudah ada dengan ID `pakkom-quizbuzz`. Jika ID tidak terlihat, minta akses minimum dari pemilik. Jangan membuat proyek atau bucket baru.
2. Buka ikon roda gigi → Project settings → General → Your apps → aplikasi Web → SDK setup and configuration → Config. Cocokkan dengan `firebase-config.js`, termasuk appId, projectId, authDomain dan databaseURL. Konfigurasi Web Firebase bersifat publik. Jangan menyimpan token CLI, service account, kredensial admin atau ekspor data peserta di Git.
3. Pastikan URL instance Realtime Database adalah `https://pakkom-quizbuzz-default-rtdb.asia-southeast1.firebasedatabase.app`. Periksa instance yang dipilih di Realtime Database → Data dan Rules. Jangan gunakan Firestore Rules untuk RTDB.
4. Periksa paket di Usage and billing, koneksi serta download di Realtime Database → Usage. Spark RTDB memiliki batas 100 koneksi serentak, 1 GB penyimpanan dan 10 GB unduhan bulanan menurut [audit](docs/AUDIT.md). Dua room berisi 50 tim ditambah satu host dan satu projector masing-masing membutuhkan sekitar 104 koneksi. Hitung juga tab lain dan sisakan cadangan. Paket serta pemakaian aktual belum diverifikasi.
5. Salin Rules **aktif** dari Console untuk tiap instance dan bucket ke penyimpanan privat dengan waktu, nama resource dan checksum. Catat versi aplikasi aktif. Bandingkan dengan [arsip Git V5.8](docs/backup/v5.8). Arsip berasal dari commit d65466a, tidak membuktikan isi Console. Verifikasi backup data melalui prosedur pemilik sebelum migrasi. Jangan menyalin data riil ke emulator.

## 2. Authentication dan domain

1. Authentication → Sign-in method → Anonymous. Periksa apakah Enabled. Jika belum dan konfigurasi telah disetujui, aktifkan Anonymous dan simpan. Jangan mengaktifkan Identity Platform, penagihan atau provider lain untuk langkah ini.
2. Di Authentication → Settings → Authorized domains, periksa domain yang dibutuhkan aplikasi. Untuk GitHub Pages nama host adalah `komarudingalasta.github.io`, tanpa skema atau path. Anonymous Auth tidak memakai redirect OAuth. Jangan menambahkan domain yang tidak diperlukan. Pengujian lokal di sini menggunakan emulator.
3. Jangan menyalakan penghapusan akun otomatis untuk migrasi ini. Host dan peserta memakai Anonymous Auth dengan persistensi lokal. Hilangnya penyimpanan browser, pergantian perangkat atau penghapusan akun dapat menghilangkan akses atas UID lama. Kode room tidak memindahkan kepemilikan host.
4. Pastikan perangkat host tepercaya. Buka projector melalui tombol host dan izinkan popup situs. Aplikasi membuat instance Firebase bernama projector dengan autentikasi di memori. Host memeriksa sumber jendela, origin, path dan kode, lalu memberikan izin untuk UID yang berbeda. Membuka URL display secara mandiri tidak memberi izin. Setelah host dimuat ulang, buka ulang projector melalui host jika diperlukan. Jendela satu origin berbagi lingkungan perangkat. Jangan menyerahkan browser host yang masih login kepada pihak lain.

## 3. Berkas publikasi dan struktur

| Tujuan Console | Seluruh isi yang digunakan setelah persetujuan |
|---|---|
| Realtime Database → instance di atas → Rules | [database.rules.json](database.rules.json) |
| Storage → bucket yang sudah ada → Rules, hanya jika berlaku | [storage.rules](storage.rules) |

Tidak ada potongan tambahan yang perlu ditempel. File dalam `firebase/rules/` adalah sumber modular. Jangan menempel modul satu per satu. Setelah mengubah sumber jalankan `node firebase/build-rules.mjs` lalu `node firebase/build-rules.mjs --check`. Commit sumber dan hasil bersamaan. Skrip ini hanya menulis file lokal.

| Modul | Kontrak |
|---|---|
| room | Root tertutup. Host membuat room lengkap secara atomik. UID pemilik tidak dapat diganti atau dihapus. Hanya host bisa mengubah skor, babak, status, riwayat, blokir dan daftar pengeluaran. Pembacaan lokasi kosong diperlukan untuk transaksi pembuatan. |
| teams | Sebelum bergabung, pengguna terautentikasi dengan kode dapat membaca locked, status, maxTeams, indexedJoin, slot boolean dan tim sendiri. Pendaftaran satu update atomik pada teams/UID, slots/nomor dan names/nama. Kapasitas 2–50. Skor dan statistik awal nol. Setelah bergabung peserta dapat memperbarui online dan leftAt miliknya. |
| buzzer | Klaim pertama yang sah dan dikomit server menang. Hanya anggota yang tidak diblokir saat bel terbuka boleh mengunci bel atas UID sendiri, dengan wonAt dari server. Daftar blokir di luar buzzer. Host mencatat statistik buzz ketika menilai atau membatalkan buzz. Latensi memengaruhi urutan. |
| projector | viewers/kode/UID ditulis oleh host. UID yang diberi hak baca tidak dapat mendaftar sebagai tim di room tersebut. Izin lama dicabut saat popup diganti atau ditutup jika host masih aktif. Putus mendadak dapat menyisakan izin yang perlu ditinjau. |
| games | privateGames/kode khusus host. windows/kode berisi game, turn dan until dalam milidetik Unix. submissions/kode/game/turn/UID hanya menerima satu string 1–512 karakter per anggota sebelum tenggat. Hanya host dan pemilik kiriman yang dapat membaca jawaban tersebut. |

Seluruh anggota dan viewer yang diberi izin dapat melihat snapshot pertandingan termasuk identitas tim, UID dan riwayat. **Jangan menyimpan kunci, pembahasan privat, jawaban individu atau rahasia dalam rooms.** Gunakan privateGames untuk kunci, misalnya `privateGames/ABC123/quiz/q1/key`. Backend tidak dapat mengenali rahasia yang ditulis host dalam teks pertanyaan atau judul. Setiap putaran jawaban harus memiliki ID turn unik. Tutup jendela dengan menghapus windows/kode saat berganti soal. Format pengiriman bersama ini merupakan fondasi untuk 30 permainan. Tambahkan validasi isi sesuai game dan uji setiap modul sebelum diaktifkan.

## 4. Media dan Storage

V5.9 menggunakan avatar bawaan, tujuh MP3 GitHub Pages dan sintesis Web Audio. Tidak ada unggahan foto, Base64 ke RTDB atau dependensi bucket. Storage Rules menolak seluruh operasi klien. Jika Console menawarkan upgrade atau pembuatan bucket, lewati Storage. Periksa konsumen lain, link unduhan lama dan IAM sebelum mempertimbangkan publikasi aturan bucket. Rules tidak mencabut token unduhan lama dan tidak membatasi Admin SDK. Lihat [pengujian Storage](docs/storage.md).

## 5. Verifikasi lokal

Gunakan Node 24, Java 21, Firebase CLI 14.27.0, Python Playwright dan Chromium. Instalasi hanya untuk pengujian. Semua identitas dan data uji sintetis di loopback. Nama demo-pq hanya digunakan emulator. Jangan menjalankan aplikasi web biasa untuk pengujian karena konfigurasi default mengarah ke layanan aktual.

```sh
node firebase/build-rules.mjs --check
node --check app.js
node tests/core.test.mjs
node tests/engine.test.mjs
node tests/budget.mjs
python tests/browser.py
```

- Jalankan dua instance disposable Database Emulator v4.11.2 di terminal terpisah dengan `java -jar firebase-database-emulator-v4.11.2.jar --host 127.0.0.1 --port 9911` dan perintah yang sama dengan port 9912. JAR tersedia dari cache emulator Firebase CLI setelah pemasangan emulator database. Jalankan `node tests/rules.emulator.mjs` dan `python tests/live-browser.py`. Hentikan kedua proses setelah selesai. Skrip mengatur ulang Rules emulator dan fixture uji. Jangan memakai emulator bersama yang berisi data penting.
- Tes Chromium kedua memakai Firebase Database SDK 12.3.0 dengan token simulasi dan memeriksa checksum SDK. Tes pertama memakai fixture offline. Keduanya memblokir trafik aplikasi ke produksi.
- Ikuti perintah awal [tests/auth.emulator.mjs](tests/auth.emulator.mjs) untuk menjalankan Auth dan RTDB bersama di port 9909 dan 9913. Empat akun Anonymous Auth lokal diuji melalui token keluaran emulator, terpisah dari pengujian Chromium.
- Jalankan [prosedur Storage](docs/storage.md) pada port 19732. Jangan memakai perintah deploy.
- Cakupan dan keterbatasan dicatat dalam [status pengembangan](DEVELOPMENT_STATUS.md). Lanjutkan uji perangkat fisik, audio, pergantian jaringan, pembatasan akses dan beban sebelum meminta persetujuan.

## 6. Peralihan terkoordinasi setelah semua gate lulus

1. Cocokkan hash commit aplikasi dan Rules yang diuji. Tuntaskan room lama, umumkan jeda, cegah klien baru masuk selama pergantian, dan verifikasi kembali salinan Console. Jangan menghapus room lama. Klien lama menulis hostUid terpisah dan memakai ID push tim. Aturan baru sengaja menolak alur ini. Tidak ada migrasi otomatis sesi aktif.
2. Setelah persetujuan untuk perubahan terkait, pada Realtime Database → Rules pilih instance tepat, ganti seluruh editor dengan isi database.rules.json, tinjau diff. Jika simulator tersedia, periksa baca tanpa login, peserta menulis skor dan host mengendalikan room. Pastikan hasil sesuai. Klik Publish hanya pada jendela rilis yang disetujui. Jangan menggunakan Test Mode.
3. Jika bucket tersedia, tidak dipakai konsumen lain dan ada persetujuan tersendiri, Storage → Rules → ganti seluruh isi dengan storage.rules, tinjau dan Publish. Jangan mengubah paket.
4. Rilis aplikasi V5.9 yang sesuai melalui alur persetujuan main terpisah. Hindari periode klien baru memakai Rules lama. Verifikasi aset yang disajikan GitHub Pages serta cache klien. Minta host memuat ulang dan membuat room baru.
5. Dalam uji produksi yang diotorisasi, cek host, dua perangkat tim dan popup projector. Uji lock, bel, jawaban salah dan rebutan, skor, undo, pergantian babak, kick dan podium. Periksa penolakan yang tidak semestinya, penggunaan RTDB dan autentikasi. Catat hasil sebelum membuka akses umum.

## 7. Rollback

- Jika akses meluas, hentikan penggunaan dan laporkan. Dengan persetujuan insiden, [maintenance.rules.json](docs/backup/maintenance.rules.json) menutup seluruh akses klien RTDB tanpa menghapus data. Ini memutus pertandingan. Untuk Storage gunakan kebijakan tertutup. Jangan mengendurkan akses untuk menyelesaikan permission denied.
- Kembalikan pasangan aplikasi dan Rules terakhir yang sudah diverifikasi aman dari salinan Console dengan persetujuan pemilik. Bandingkan checksum dan gunakan editor layanan yang sesuai. Jika satu-satunya salinan mengizinkan semua pengguna anonim menulis room, tetap gunakan pemeliharaan sampai perbaikan disetujui. Jangan otomatis memublikasikan arsip V5.8.
- Pulihkan aplikasi melalui commit revert yang ditinjau pada branch pengembangan dan jalur rilis resmi, tanpa force push. Jangan membuat klien lama menjadi jalur baca room V5.9. Uji ulang autentikasi, hak tiap peran dan integritas skor. Catat jam, operator, hash, status layanan dan room yang terdampak. Rollback Rules tidak mengembalikan isi database.
