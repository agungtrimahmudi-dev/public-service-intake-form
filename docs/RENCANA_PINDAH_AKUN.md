# Rencana pindah ke akun institusi

Pilot berjalan di akun Google pribadi. Dokumen ini menyiapkan pemindahan ke akun kantor
supaya nanti tinggal dijalankan, bukan dipikirkan ulang dari nol.

Selama pilot, satu hal yang menahan risikonya: spreadsheet `SURVEY_DATABASE 2026` dibagikan ke
akun kantor sebagai Editor. Data tetap terbaca petugas lain meski akun pemilik tidak
tersedia.

## Kapan sebaiknya dipindah

Pemindahan paling murah dilakukan **sebelum survei sungguhan menghasilkan banyak baris**,
dan paling mahal di tengah periode pencacahan. Momen yang wajar:

- setelah pilot selesai dan aturan yang masih asumsi sudah dikonfirmasi;
- di pergantian tahun survei, saat sheet transaksi memang dikosongkan;
- kapan saja bila akun kantor sudah siap dan survei belum dibuka.

Yang harus dihindari: memindah saat tautan sudah tersebar dan respondent sedang mengisi.
URL Web App akan berubah, dan QR code yang sudah dicetak jadi menunjuk aplikasi lama.

## Yang perlu dipahami sebelum mulai

Aplikasi ini terdiri dari tiga hal yang saling menunjuk:

1. **Project Apps Script** — kodenya. Bisa dipasang ulang dari repo kapan saja.
2. **Spreadsheet `SURVEY_DATABASE 2026`** — datanya. Tidak bisa dibuat ulang dari repo.
3. **Script Property `SURVEY_SPREADSHEET_ID`** — yang menyambungkan keduanya, plus
   `SURVEY_RESPONSE_COUNTER` yang menyimpan nomor urut terakhir.

Script Property tidak ikut berpindah bersama file dan tidak tersimpan di repo. Itu satu-satunya
bagian yang harus diurus manual, dan satu-satunya yang bisa membuat aplikasi baru menulis ke
spreadsheet yang salah kalau terlewat.

## Jalur yang dianjurkan: pasang ulang, pindahkan data

Lebih bersih daripada memindahkan kepemilikan file, karena tidak meninggalkan jejak akun lama
pada pemilik project dan proyek Cloud bawaannya.

**1. Catat keadaan sekarang.** Dari akun lama, buka Project Settings pada editor Apps Script
dan salin nilai `SURVEY_RESPONSE_COUNTER`. Angka itu yang menjaga response number tidak mengulang
dari awal.

**2. Salin spreadsheet ke akun kantor.** Masuk sebagai akun kantor, buka spreadsheet lama
yang sudah dibagikan, lalu File → Buat salinan. Salinan itu otomatis dimiliki akun kantor,
lengkap dengan seluruh sheet, master data, dan riwayat respons. Beri nama sama:
`SURVEY_DATABASE 2026`.

Jangan memakai Transfer Ownership pada spreadsheet lama bila project Apps Script akan dipasang
ulang; menyalin lebih aman karena data lama tetap utuh sebagai cadangan sampai pemindahan
terbukti berhasil.

**3. Pasang ulang project dari repo,** seluruhnya sebagai akun kantor. Ikuti
[DEPLOY.md](DEPLOY.md) jalur A atau B. Berhenti sebelum menjalankan `setupDatabase()`.

**4. Sambungkan ke spreadsheet hasil salinan.** Di editor project baru, buka
Project Settings → Script Properties, lalu tambahkan:

| Property | Nilai |
|---|---|
| `SURVEY_SPREADSHEET_ID` | ID spreadsheet salinan, bagian panjang di URL antara `/d/` dan `/edit` |
| `SURVEY_RESPONSE_COUNTER` | Angka yang dicatat pada langkah 1 |

Mengisi `SURVEY_SPREADSHEET_ID` lebih dulu membuat `setupDatabase()` memakai spreadsheet itu
alih-alih membuat yang baru.

**5. Jalankan `setupDatabase()` sekali.** Fungsi ini aman diulang: sheet yang sudah ada tidak
dibuat ulang, header yang sudah benar tidak ditulis ulang, master yang sudah berisi tidak
diisi ulang. Perannya di sini hanya memastikan struktur lengkap dan memicu dialog otorisasi
Google untuk akun kantor.

**6. Deploy sebagai Web App** dan catat URL barunya di `DEPLOYMENT.local.md`.

**7. Uji satu respons** dari HP, lalu pastikan barisnya masuk ke spreadsheet akun kantor,
bukan yang lama. Periksa juga response numbernya melanjutkan urutan, bukan mengulang dari
`000001`.

**8. Matikan yang lama.** Setelah terbukti, hapus deployment lama supaya tidak ada dua
aplikasi menulis ke dua spreadsheet berbeda:

```bash
npx clasp list-deployments
npx clasp delete-deployment <DEPLOYMENT_ID_LAMA>
```

Simpan spreadsheet lama sebagai cadangan sampai beberapa minggu berjalan, jangan langsung
dihapus.

**9. Sebarkan URL baru** dan cetak ulang QR code.

## Jalur singkat: pindahkan kepemilikan

Bisa dipakai bila akun kantor berada pada organisasi Google Workspace yang sama dan
pemindahan kepemilikan diizinkan admin.

Pindahkan **keduanya**, spreadsheet dan project Apps Script, ke akun kantor. Memindahkan
salah satu saja membuat aplikasi berhenti bekerja: script kehilangan akses ke spreadsheet,
atau sebaliknya.

Setelah pindah, akun kantor tetap harus membuka editor dan menyetujui dialog otorisasi
sekali, karena Web App berjalan sebagai pemilik yang mengdeploy. Deployment lama tidak
otomatis berpindah eksekutornya; buat deployment baru dari akun kantor dan pensiunkan yang
lama.

Jalur ini lebih cepat, tetapi menyisakan proyek Google Cloud bawaan yang masih menempel pada
akun lama. Untuk survei resmi yang dipakai bertahun-tahun, jalur pasang ulang lebih rapi.

## Setelah pindah

- Perbarui `DEPLOYMENT.local.md`: script ID, deployment ID, dan URL baru.
- Ganti target `clasp` di mesin kerja: hapus `.clasp.json`, jalankan `clasp login` sebagai
  akun kantor, lalu `clasp clone-script <SCRIPT_ID_BARU> --rootDir apps-script`.
- Periksa daftar berbagi spreadsheet: petugas yang perlu membaca hasil, dan tidak lebih.
- Matikan kembali Apps Script API pada akun yang tidak lagi dipakai untuk mengunggah kode.
