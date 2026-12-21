# Realtime Database V6.0

## Perbedaan terhadap origin/main

Baseline Git `5611091` (V5.9). Ini perbandingan berkas repositori. Rules yang benar-benar aktif di Console belum diverifikasi. Tidak ada perubahan pada Firebase produksi.

| Jalur | Perubahan V6 |
|---|---|
| rooms/$code | Pasangan game dan duration opsional untuk kompatibilitas room lama. Setelah dibuat keduanya tetap. Enam pilihan game, durasi bilangan bulat 5–120 detik. board hanya untuk jeopardy, string tetap hingga 3.000 karakter. |
| rooms/$code/buzzer | Hanya room lama atau buzzer yang bisa membuka bel. Kompetisi lainnya menjaga bel tertutup tanpa pemenang dan hitung mundur. |
| privateGames/$code/competition | Hanya host room terkunci boleh menyimpan data permainan non-buzzer. Bentuk objek wajib, revisi naik, game tetap, payload privat sampai 524.288 karakter. Tidak bisa dihapus atau dibuka lagi setelah selesai. Data privat V5.9 pada cabang lain tetap didukung untuk room lama. |
| rooms/$code/competition | Proyeksi host dibatasi ke game, revision dan payload string sampai 65.536 karakter. Game dan revisi harus sesuai data privat. Tidak boleh menurunkan atau mengulang revisi atau menghapus proyeksi. |
| windows/$code | Untuk room V6 hanya Speed Quiz dengan fase privat open yang menerima pembukaan jendela. Nomor giliran berupa string dan batas waktu sama dengan until privat dikurangi 1 ms. Tutup fase privat dahulu sebelum menghapus jendela yang belum kedaluwarsa. |
| submissions/$code/$game/$turn/$uid | Satu jawaban per UID tim dan giliran. Speed Quiz mewajibkan objek answer hingga 512 karakter dan at sama dengan now server. Room V6 memeriksa fase privat, giliran dan batas waktu lagi sehingga jendela lama tidak cukup untuk mengirim. |
| viewers, teams, slots, names | Tetap memakai izin V5.9. Proyektor mendapat izin baca dari host. Keanggotaan dan reservasi nama serta slot memakai satu pembaruan atomik. |

Urutan finalisasi untuk kelima game baru adalah menyimpan revisi privat dengan phase dan status finished, menutup jendela jawaban bila ada, lalu melakukan satu transaksi pada room dengan proyeksi final yang sesuai, locked true, status finished, finishedAt timestamp server dan buzzer tertutup tanpa winnerTeamId serta countdown nol. Buzzer langsung melakukan transaksi room. Jika jaringan putus sebelum publikasi, baca ulang data privat lalu publikasi revisi tersebut tanpa menambah skor. Setelah selesai, perubahan room termasuk skor dan kehadiran ditolak. Host tetap dapat mencabut akses proyektor.

Rules tidak memeriksa struktur JSON di dalam string payload atau board. Host dipercaya untuk perhitungan skor dan pemilihan data yang boleh ditampilkan. Jangan masukkan jawaban ke proyeksi publik atau board. Uji pemisahan kunci pada serializer klien. Perubahan privat dan publik terpisah sehingga selama gangguan, layar bisa tertinggal hingga sinkronisasi berhasil.

## Uji lokal

Bangun dengan `node firebase/build-rules.mjs` setelah mengubah fragmen. Periksa hasil menggunakan `node firebase/build-rules.mjs --check`. Hanya database.rules.json gabungan yang mewakili aturan lengkap.

Gunakan instance emulator kosong khusus pengujian. Dari akar repo jalankan `java -jar /lokasi/firebase-database-emulator-v4.11.2.jar --host 127.0.0.1 --port 9911`. Di terminal lain jalankan `node tests/rules.emulator.mjs`. Skrip memasang Rules dan mengganti data sintetis di namespace demo-pq pada loopback, termasuk pengujian mode pemeliharaan. Matikan emulator ketika selesai.

Hasil lokal Java 21 dan Node 24, exit 0. Uji meliputi penolakan lintas peran, konfigurasi tetap, pembatasan board, revisi, jendela kedaluwarsa atau tertinggal, duplikasi, finalisasi dengan penggantian room utuh, larangan membuka ulang, pemeliharaan dan pemulihan aturan. Pada 50 pendaftaran dan 150 klaim bel serentak dalam tiga putaran selalu ada tepat satu pemenang per putaran. Ini simulasi REST lokal menggunakan identitas tiruan dan tidak mengukur kapasitas produksi.

## Urutan rilis dan pemulihan

1. Tunggu persetujuan rilis aplikasi dan perubahan Rules secara eksplisit. Ekspor Rules aktif dan snapshot data secara aman di luar Git. Catat commit aplikasi, versi cache dan proyek yang benar. Pastikan tidak ada pertandingan aktif. Klien lama yang menyelesaikan room tanpa mengunci lebih dahulu dapat ditolak.
2. Validasi ulang di lingkungan uji dengan klien baru dan sesi lama. Dalam jendela pemeliharaan yang disetujui, pasang Rules gabungan dahulu, kemudian aplikasi yang kompatibel. Verifikasi peran, pendaftaran, bel, jendela Speed Quiz, pemulihan sesi, finalisasi dan cache sebelum menerima pertandingan.
3. Jika gagal, hentikan pembuatan room dan isolasi sesi V6. Gunakan aturan pemeliharaan hanya bila disetujui karena memblokir semua klien. Kembalikan versi aplikasi dan cache terdahulu bersama salinan Rules aktif sebelum rilis yang telah diuji. Hindari membuka akses V5.9 terhadap data V6 yang belum diisolasi. Periksa ulang hak akses dan pemulihan sesi sebelum membuka layanan. Jangan menghapus atau menimpa data pertandingan secara otomatis.
