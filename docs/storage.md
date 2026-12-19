# Cloud Storage dalam V5.9

Aset bel berasal dari GitHub Pages dan Web Audio. Aplikasi tidak membutuhkan akses langsung ke bucket. Aturan kandidat di storage.rules menolak seluruh pembacaan dan penulisan klien, termasuk pengguna Firebase Auth anonim. Perubahan ini tidak diterapkan di produksi. Sebelum rilis, periksa keberadaan konsumen bucket lain dan minta persetujuan. Aturan ini tidak mengatur akses IAM, Admin SDK atau token unduhan lama.

## Uji lokal

Jalankan dari akar repositori dengan Node 24, Java 21 dan Firebase CLI 14.27.0. Gunakan direktori sementara agar konfigurasi emulator terpisah dari proyek produksi.

```sh
work=$(mktemp -d)
cp storage.rules tests/storage.emulator.mjs "$work/"
cd "$work" || exit 1
printf '%s\n' '{"storage":{"rules":"storage.rules"},"emulators":{"storage":{"host":"127.0.0.1","port":19732},"ui":{"enabled":false}}}' > firebase.json
npx --yes firebase-tools@14.27.0 emulators:exec --only storage --project demo-pq 'node storage.emulator.mjs'
```

Hasil lokal dengan runtime Storage Rules 1.1.3 dan proyek demo-pq, exit 0. Masing-masing tiga identitas simulasi (tanpa login, Auth anonim, Auth kata sandi) menerima HTTP 403 untuk enam operasi (metadata, unduh, daftar, buat, timpa, hapus). Dua kontrol administratif emulator mendapat HTTP 200 saat menulis objek sintetis dan membaca ulang isinya. Pengujian hanya menggunakan REST pada loopback dan tidak menguji autentikasi nyata.
