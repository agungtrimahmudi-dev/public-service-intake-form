# Memasang survey form Digital ke Google

Dua jalur pemasangan. Jalur clasp lebih cepat kalau sudah terbiasa dengan terminal; jalur
manual tidak memerlukan apa pun selain browser. Hasil akhirnya sama.

Sebelum mulai, jalankan build supaya berkas hasil salinan di `apps-script/` sesuai dengan
sumbernya di `shared/`:

```bash
node tools/build.js
node tools/test.js
```

Uji harus lolos sebelum berkas diunggah. Uji itu memeriksa aturan resmi formulir, bukan
sekadar gaya penulisan kode.

## Jalur A — clasp

`clasp` adalah CLI resmi Google untuk Apps Script. Perlu Node.

**1. Nyalakan Apps Script API** sekali untuk akun yang dipakai, di
https://script.google.com/home/usersettings.

**2. Login.** Perintah ini membuka browser dan meminta izin, jadi jalankan sendiri di
terminal:

```bash
npx @google/clasp login
```

**3. Buat project** dari akar repo:

```bash
npx @google/clasp create-script --title "survey form Digital 2026" --type standalone --rootDir apps-script
```

Pakai `standalone`, bukan `webapp`: pada clasp 3.x, `--type webapp` ditolak dengan pesan
"Invalid container file type". Project standalone tetap bisa dideploy sebagai Web App.

Perintah itu menulis `.clasp.json`, yang memuat ID project dan sudah masuk `.gitignore`.

**4. Kembalikan manifest.** `create-script` menimpa `apps-script/appsscript.json` dengan
bawaannya — timezone berubah ke `America/New_York` dan blok `webapp` hilang. Kembalikan
berkas itu ke versi repo sebelum push, kalau tidak Web App akan dideploy tanpa
`ANYONE_ANONYMOUS` dan seluruh jadwal terbaca pada zona waktu yang salah:

```bash
git checkout apps-script/appsscript.json
```

**5. Unggah:**

```bash
npx @google/clasp push --force
```

**6. Deploy sebagai Web App:**

```bash
npx @google/clasp create-deployment --description "Pilot survey form 2026"
```

URL-nya berbentuk `https://script.google.com/macros/s/<DEPLOYMENT_ID>/exec`.

**7. Buka editor** dengan `npx @google/clasp open-script`, lalu lanjut ke bagian
"Penyiapan setelah unggah" di bawah. Menjalankan `setupDatabase()` tetap harus lewat editor:
eksekusi pertama memunculkan dialog otorisasi Google yang hanya bisa disetujui pemilik akun.

## Jalur B — manual lewat browser

**1.** Buka https://script.google.com dan buat project baru.

**2.** Di Project Settings, centang "Show appsscript.json manifest file in editor".

**3.** Salin isi setiap berkas di `apps-script/` ke project, dengan nama yang persis sama:

| Berkas lokal | Tipe di editor | Nama di editor |
|---|---|---|
| `appsscript.json` | manifest | `appsscript` |
| `Code.gs`, `Config.gs`, `Schema.gs`, `Repository.gs`, `MasterData.gs`, `BookProvider.gs`, `Validation.gs`, `SubmissionService.gs`, `Setup.gs`, `Utils.gs`, `SurveyDef.gs`, `Rules.gs`, `Search.gs`, `SampleData.gs` | Script | tanpa akhiran `.gs` |
| `index.html`, `styles.html`, `components.html`, `shared_def.html`, `shared_rules.html` | HTML | tanpa akhiran `.html` |
| `app.js.html` | HTML | `app.js` |

Nama berkas HTML penting: `index.html` memanggilnya lewat `include('app.js')`,
`include('shared_def')`, dan seterusnya. Salah satu huruf saja membuat halaman kosong.

## Penyiapan setelah unggah

**1. Buat database.** Di editor, pilih fungsi `setupDatabase` lalu Run. Google akan meminta
izin akses Spreadsheet pada eksekusi pertama.

Fungsi itu membuat workbook `SURVEY_DATABASE 2026`, seluruh sheet beserta headernya, mengisi
sheet CONFIG dengan nilai default, dan memasukkan data contoh ke tiga sheet master. URL
workbook tercetak di Execution log. Menjalankannya lagi aman: sheet yang sudah ada tidak
ditimpa dan master yang sudah berisi tidak diisi ulang.

**2. Isi CONFIG** di workbook, minimal empat baris berikut:

| key | isi dengan |
|---|---|
| `KODE_WILAYAH` | kode wilayah kantor, mis. `7472`; kosongkan bila tidak dipakai pada response number |
| `PENCACAH` | nama petugas pencacah |
| `PEMERIKSA` | nama petugas pemeriksa |
| `REQUIRE_NAMA` | `TRUE` atau `FALSE`, sesuai keputusan penanggung jawab |

Sisa knob dijelaskan di kolom keterangan sheet CONFIG. Setelah mengubah CONFIG, jalankan
fungsi `clearConfigCache` supaya perubahan langsung terpakai; tanpa itu nilai lama masih
dipakai sampai 10 menit.

**3. Ganti data master contoh** dengan data sungguhan. Kolomnya sudah siap; data contoh
boleh dihapus seluruhnya. Sheet yang perlu diisi lebih dulu: `MASTER_INSTANSI` dan
`MASTER_PRODUCTS`.

**4. Deploy sebagai Web App** (lewati bila sudah memakai `create-deployment` di jalur A).
Deploy → New deployment → Web app, dengan pengaturan:

- Execute as: **Me**
- Who has access: **Anyone**

Pilihan "Execute as: Me" diperlukan supaya respondent tidak perlu login Google dan tetap bisa
menulis ke spreadsheet milik kantor. Konsekuensinya, endpoint memperlakukan seluruh masukan
sebagai kiriman pihak tak dikenal; itulah alasan sanitizer dan validator server ada.

**5. Uji sekali** dengan membuka URL deployment di HP, isi sampai selesai, lalu periksa
bahwa satu baris muncul di sheet `RESPONDEN` dan `SUBMISSION_LOG` berisi status `SUCCESS`.

**6. Kosongkan data uji** sebelum survei sungguhan dimulai dengan menjalankan fungsi
`resetTransactionData` dari editor. Fungsi itu mengosongkan enam sheet transaksi,
mengembalikan penghitung response number ke nol, dan tidak menyentuh master data.

## Metadata buku eksternal (opsional)

Tidak diperlukan untuk pilot. Kalau nanti dipakai:

1. Simpan kunci di Project Settings → Script Properties, dengan nama `GOOGLE_BOOKS_API_KEY`.
2. Ubah `BOOK_PROVIDER` di sheet CONFIG menjadi `HYBRID`.
3. Jalankan `clearConfigCache`.

Kunci tidak pernah dikirim ke browser dan tidak boleh ditulis di sheet mana pun. Bila
provider gagal atau lambat, pencarian jatuh kembali ke master lokal dan survei tetap jalan.

## Memperbarui aplikasi

Setelah mengubah kode: jalankan `node tools/test.js`, lalu `node tools/build.js`, lalu
`npx @google/clasp push --force`. Naikkan versi pada deployment yang sudah ada, jangan
membuat yang baru:

```bash
npx @google/clasp create-deployment --deploymentId <DEPLOYMENT_ID> --description "Pilot survey form 2026"
```

Menyertakan `--deploymentId` menjaga URL tetap sama. Tanpa itu, URL berubah dan QR code yang
sudah disebar akan menunjuk versi lama.
