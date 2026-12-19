# PakKom QuizBuzz V5.9 — branch pengembangan

Lihat [konfigurasi dan pengujian Firebase](FIREBASE_SETUP.md) sebelum menjalankan aplikasi. Konfigurasi web menunjuk layanan yang sudah ada. Gunakan emulator untuk pengembangan. Rules baru membutuhkan klien V5.9 dan room baru. Belum ada persetujuan rilis.

[Spesifikasi](MASTER_SPEC.md) · [Status](DEVELOPMENT_STATUS.md) · [Roadmap](ROADMAP.md)

## V5.4 – Competition Audio

Basis: V5.3.1 Mobile & Room Fix.

Perubahan audio:
- Bunyi BEL tim tetap memakai 30 suara pilihan tim, lalu voice hanya menyebut nama tim.
- BENAR memakai chime naik khusus, lalu voice “Benar!”.
- SALAH memakai tone turun khusus, lalu voice “Salah!”.
- Rebutan kembali memakai double-beep khusus, lalu voice “Rebutan dibuka kembali.”
- Audio memakai antrean (audio queue), sehingga sound effect dan voice tidak diputar bersamaan.
- Event baru dapat membatalkan antrean lama yang sudah tidak relevan.
- Voice utama hanya pada Host/Projector; perangkat peserta tidak ikut berbicara.
- Audio di-unlock pada interaksi pertama untuk kompatibilitas kebijakan autoplay browser.

Firebase rules tidak berubah dari V5.3.1.


## V5.4.1 Audio & Voice Fix
- Voice pemenang: “Tim [nama], menekan bel.”
- Voice benar: “Benar. Tim [nama], mendapat [poin] poin.”
- Voice salah: “Salah. Tim [nama].”
- Pemilihan voice Indonesia bila tersedia dan referensi utterance dipertahankan untuk Android.
- Host kini menampilkan panel BENAR/SALAH yang jelas setelah penilaian.
- Efek bel, benar, salah tetap berbeda dan seluruh audio tetap berurutan.

## V5.5 — Cobalt + Coral
- Brand tetap **PakKom QuizBuzz**.
- Halaman Buat Room didesain ulang dengan palet cobalt + coral.
- Nama Kompetisi sekarang wajib dan disimpan sebagai `rooms/{code}/title`.
- Live preview nama kompetisi + nama babak sebelum room dibuat.
- Judul kompetisi ikut tampil pada area host dan projector.
- Audio/voice engine V5.4.1 tetap dipertahankan.

## V5.5.1 — Full Cobalt + Coral Theme
- Tema Cobalt + Coral kini diterapkan menyeluruh, bukan hanya halaman Buat Kompetisi.
- Home, Join, Lobby, dashboard host, leaderboard, participant buzzer, projector, hasil, dan modal diselaraskan.
- Branding home diperbaiki menjadi PakKom QuizBuzz.
- Hijau/merah tetap khusus keputusan benar/salah.

## V5.6 — Live Match Console
- Dashboard host didesain ulang sebagai console pertandingan, tanpa sidebar admin.
- Tiga fokus utama: Status Bel, Tim Tercepat + keputusan, dan Klasemen.
- Daftar tim dan riwayat keputusan tampil langsung tanpa pindah halaman.
- Kontrol bawah: Undo, Batalkan Buzz, Batalkan Soal, Ganti Babak, dan mode.
- Alur buzzer/Firebase/audio V5.5.1 tetap dipertahankan.
- Responsif untuk desktop/tablet/HP.


## V5.6.1 — Clean Home
- Menghapus logo/nama PakKom QuizBuzz yang berulang di area hero Home.
- Menghapus keterangan di bawah judul “Bel cerdas cermat. Siapa cepat, dia menjawab.”
- Branding cukup satu kali pada header: PakKom QuizBuzz.
- Fungsi pertandingan/Firebase V5.6 tidak diubah.

## V5.7 — Start Console Home
- Home rebuilt to match approved visual: Mulai QuizBuzz hero, trophy+buzzer CSS artwork, primary Buat Kompetisi CTA, inline room-code join, and compact tagline.
- Removed old two-card Home structure and ambiguous symbol icons.
- Uses consistent inline SVG icons; no emoji/action placeholder icons.
- Existing Firebase, buzzer, host console, audio, and competition logic retained.

## V5.8 Exact Home
Home diselaraskan dengan visual final: piala polos tanpa bintang, tanpa ikon empat kotak pada kode room, proporsi hero/kartu/input disimetriskan.
