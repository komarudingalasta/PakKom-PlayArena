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

## Firebase Security & Optimization — status terkini

Perubahan di bawah menggantikan konfigurasi kandidat pada checkpoint awal. **Belum dirilis.** [Panduan Firebase Console dan pengujian](FIREBASE_SETUP.md) adalah acuan. File Rules di branch ini telah diperbarui, sedangkan konfigurasi Web, main dan backend produksi tidak diubah.

| Commit | Implementasi dan hasil | Tindak lanjut |
|---|---|---|
| 2b0baaf | Salinan kedua Rules dari main identik berdasarkan Git blob. | Simpan juga salinan Console yang aktif sebelum rilis. |
| 5fe24a0 | Storage ditutup. Emulator menolak 18 operasi dari tiga jenis klien dan menerima dua kontrol administratif. | Inventaris konsumen bucket, IAM dan URL lama. |
| b66c9ba | UID host immutable, keanggotaan, popup dengan Auth terpisah, buzzer dan blokir dipisah, kunci privat, kiriman satu kali. Uji RTDB adversarial serta Chromium lulus. | Cegah paparan UID di lobi. |
| f03cfb7 | Lima modul menghasilkan database.rules.json, okupansi slot kini boolean. Token empat pengguna Anonymous Auth emulator berfungsi dengan RTDB. Simulasi maintenance dan pemulihan lulus. | Uji dua tim dan proyektor. |
| c5869f3 | Regresi dua tim menemukan hasil SALAH lama menutupi pemenang rebutan baru. Prioritas tampilan, feedback babak dan audio diperbaiki. Tes ulang SDK dan fixture offline lulus. | QA perangkat fisik dan beban. |

## Bukti pengujian

- Node 24, sembilan kasus lulus. Cakupan mencakup pengulangan transaksi, blokir, perhitungan final dan tanpa minus, undo, timer, sesi dan registry. Pemeriksaan komposisi Rules dan sintaks lulus.
- RTDB Emulator v4.11.2 dengan identitas REST simulasi menguji baca/tulis tanpa hak, pengambilalihan host, manipulasi skor, nama/slot ganda, slot palsu, penguncian, data foto, ekspulsi, blokir, waktu palsu, jawaban ganda/kedaluwarsa, privasi kunci, pencabutan viewer, akhir permainan dan rollback. Dua klaim paralel menghasilkan satu sukses dan satu penolakan. Ini bukan tolok ukur latensi.
- Auth dan RTDB emulator bersama menguji empat UID berbeda dari pendaftaran anonim lokal. Storage diuji terpisah. Tidak ada akun atau resource produksi yang dibuat.
- Playwright Chromium dengan Firebase Database SDK 12.3.0 dan identitas simulasi menguji host, dua tim, dan projector. Lulus untuk buat, refresh host dan peserta, lock/unlock, penolakan join terkunci, kode dan tautan, refresh projector dengan UID baru, countdown, bel, batal buzz, benar, undo, salah dan rebutan, tim lain menang, batal soal, pergantian babak, kick, keluar dan bergabung kembali dengan skor utuh, selesai saat countdown serta podium.
- Fixture Chromium offline menguji lebar home 360/390/768/1280, lazy loading, sesi rusak, validasi judul, 30 pilihan avatar dan suara, izin projector, refresh host saat countdown, podium dan pelepasan listener. Belum menguji keluaran speaker fisik, pemindaian QR kamera atau Safari fisik.
- Gzip lokal level 9 dalam byte. Baseline awal 30.088. V5.9 core 17.704, CSS 15.004, awal 32.708, modul 1.075, total 33.783. Semua memenuhi target. Dengan SDK baseline 116.868 byte, estimasi awal 149.576 byte. Transfer aktual V5.8 sebesar 147.650 byte. Transfer aktual dan waktu V5.9 di staging masih perlu diukur.

## Batas kompatibilitas dan pekerjaan berikutnya

1. Klien V5.8 lama tidak kompatibel dengan Rules baru. Emulator menolak pembuatan room dari hostUid saja. Selesaikan pertandingan lama dan gunakan klien V5.9 dengan room baru. Tidak ada migrasi atau penghapusan data otomatis. Pengujian regresi di atas menggunakan fungsi lama melalui klien yang diperbarui. Jangan memublikasikan aplikasi dan Rules secara terpisah tanpa jendela pemeliharaan serta persetujuan.
2. Listener masih membaca pertandingan lengkap setelah bergabung, termasuk UID dan riwayat. Penilaian, undo dan awal countdown masih memakai transaksi room. Ukur konflik dan biaya jaringan. Identitas anonim baru dapat bergabung lagi selama lobi terbuka. Pencabutan izin popup setelah host terputus mendadak, retensi dan pemulihan UID perlu pengujian lanjutan.
3. Kunci harus tetap di privateGames. Bentuk kiriman umum belum memvalidasi semantik setiap game. Nama yang mengandung karakter terlarang RTDB dapat bertabrakan setelah normalisasi. Statistik buzz dihitung saat penilaian atau pembatalan buzz, bukan untuk ketukan kalah atau pemenang yang ditinggalkan tanpa keputusan.
4. Verifikasi jaringan terputus, tab latar, audio, konsumsi memori, kontrol serentak dan perangkat fisik sesuai [audit](docs/AUDIT.md). Lanjutkan pemisahan controller dan view. Katalog 30 permainan serta PWA masih mengikuti roadmap.


## V5.9 RC checkpoint — automated verification
Verified application checkpoint: 69228ed782ee9d7d65434460d67921fa7e9aaed0.
CI: https://github.com/komarudingalasta/pakkom-quizbuzz/actions/runs/50554412403 — completed successfully.
The six latest runs through this checkpoint all succeeded.
- Registry contains 30 catalog entries; only Buzzer Battle is implemented.
- Shared score and timer integrated; legacy lifecycle round and finish transactions integrated, generic phase controller remains standalone.
- Projector grants serialized; session storage and stale listener guards added.
- Automated CI includes offline Chromium, real RTDB SDK browser regression with simulated auth, Auth/RTDB/Storage emulator checks, synthetic 50-team stress and 50 concurrent joins/150 buzzer requests, data budget and unit tests.
- Round and finish regression verifies score preservation, synchronized podium and refresh.
- No production rules or main changes authorized. Candidate rules incompatible with V5.8.
- RC designation means automated candidate only, not production readiness. Physical device/audio/network tests, actual Console backup and verification, scoped listener optimization and coordinated release approval remain outstanding. Follow docs/RELEASE_GATE.md.
