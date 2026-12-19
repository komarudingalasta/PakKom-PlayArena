# Kandidat Rules RTDB V5.9 — jangan deploy

File ini terpisah dari database.rules.json. Gunakan emulator kosong khusus pengujian.
Skrip mengganti Rules emulator dan membersihkan satu room ABC123 di namespace demo-pq.
Jalankan emulator Firebase Realtime Database v4.11.2 di terminal tersendiri
dengan `java -jar firebase-database-emulator-v4.11.2.jar --host 127.0.0.1 --port 9911`,
lalu jalankan `node tests/rules.emulator.mjs` dari root repo.

Pengujian REST memakai identitas simulasi. Cakupan meliputi akses baca,
kepemilikan room, kontrol skor, pendaftaran per UID, penguncian, blokir,
klaim basi, statistik dan dua klaim bersamaan. Pengujian ini tidak
menjalankan SDK browser, transaksi aplikasi lengkap atau Firebase produksi.

## Penghambat rilis

- Kandidat menolak transaksi peserta di tingkat room. Pendaftaran aplikasi
  masih memakai transaksi itu untuk kapasitas dan nama unik. Sebelum deploy,
  desain reservasi slot dan nama atomik yang dapat divalidasi backend atau gunakan
  backend tepercaya. Pertahankan penolakan tulis seluruh room bagi peserta.
- Daftar blocked di dalam buzzer harus dipindah ke lokasi khusus host atau
  ubah struktur klaim. Rules ini memeriksa keberadaan daftar dan penambahan
  anggota, tetapi belum menjamin setiap entri tetap utuh saat ada banyak blokir.
- Statistik buzzes masih perlu deduplikasi per klaim serta penanganan jika host
  menilai sebelum pembaruan statistik. Waktu respons dari klien bersifat indikatif.
- Semua pengguna terautentikasi yang mengetahui kode dapat membaca snapshot room.
  Pisahkan data privat, hak projector, serta kunci soal sebelum memperluas skema.
  Migrasi tim lama ber-ID push dan foto lama belum didukung kandidat.
- Validasi ulang skema host, batas koneksi dan retensi. Lakukan pengujian migrasi
  dan regresi menyeluruh sebelum meminta persetujuan perubahan Rules.
