# Panduan pemasangan — pindah survey form 2026 ke komputer kantor

Dikerjakan dalam satu hari, di depan komputer kantor. Sistem yang sekarang **tidak
diserahkan**; yang dibuat adalah duplikat milik akun mentor, dan duplikat itulah yang
melayani respondent. Susunan lama tetap utuh di akun pribadi sebagai pegangan.

Perkiraan lima sampai tujuh jam. Mentor perlu hadir dari bagian 03 sampai 09.

Setiap bagian diakhiri **Bukti** — sesuatu yang bisa gagal. Jangan lanjut sebelum buktinya
terpenuhi. Beberapa bagian meminta keluaran disalin dan dikirim untuk diperiksa; itu
satu-satunya cara keadaan mesin ini terbaca dari jarak jauh.

---

## Kartu isian

Isi sambil jalan. Nilai-nilai ini saling menunjuk, dan salah satu saja tertukar membuat
sistem menulis ke tempat yang salah tanpa memberi pesan galat apa pun.

| # | Apa | Didapat dari | Isi |
|---|---|---|---|
| 1 | Domain ngrok | dasbor ngrok, bagian Domains | `________________.ngrok-free.app` |
| 2 | Authtoken ngrok | dasbor ngrok, Your Authtoken | dibawa terpisah, jangan ditulis di sini |
| 3 | Kunci enkripsi n8n | dibuat skrip di `C:\survey form\n8n\.env` | dibawa terpisah, jangan ditulis di sini |
| 4 | ID spreadsheet **baru** | URL salinan, antara `/d/` dan `/edit` | `________________________________` |
| 5 | ID folder questionnaire **baru** | URL folder Drive, setelah `/folders/` | `________________________________` |
| 6 | ID folder laporan **baru** | URL folder Drive, setelah `/folders/` | `________________________________` |
| 7 | Nomor respons terakhir | `SURVEY_RESPONSE_COUNTER` di script lama | `__________` |
| 8 | Client ID OAuth | Google Cloud Console milik mentor | `________________________________` |
| 9 | URL Web App **baru** | hasil deploy di bagian 09 | `________________________________` |

Nilai yang **tidak berubah** dan disalin apa adanya dari script lama: `SURVEY_N8N_WEBHOOK_KEY`,
`SURVEY_N8N_WEBHOOK_SECRET`. Keduanya harus sama persis dengan kredensial di n8n baru, jadi
jangan dibuat ulang tanpa alasan.

---

## Yang dibawa

- Flashdisk berisi: `pasang-n8n-kantor.ps1`, folder `susunan-kantor/`
  (`docker-compose.yml`, `Caddyfile`, `env.contoh`), `survey form-2026-Proses-Pelaporan.sanitized.json`,
  panduan ini, dan `survey form-Server-Kantor-Runbook-Pemasangan.pdf`.
- Untuk bagian 01b, dua berkas saja: `tools/make_qr.py` dan `assets/office-logo.svg`. **Bukan
  seluruh repo** — repo memuat `DEPLOYMENT.local.md` yang berisi ID sungguhan, dan berkas itu
  tidak dibutuhkan untuk membuat QR.
- Catatan rahasia **terpisah dari flashdisk**: authtoken ngrok, `SURVEY_N8N_WEBHOOK_KEY`,
  `SURVEY_N8N_WEBHOOK_SECRET`, dan seluruh Script Properties script lama.
- HP untuk uji pengisian sungguhan, dengan data seluler yang bisa dimatikan dari WiFi kantor.

---

## 00 Potret keadaan mesin

Sebelum menyentuh apa pun. Kalau ternyata ada container yang sudah berjalan dari percobaan
sebelumnya, itu harus ketahuan sekarang, bukan setelah ada dua susunan bertabrakan.

```powershell
docker version
docker images
docker ps -a
Test-Path C:\survey form\n8n\.env
```

**Bukti:** keluaran keempat perintah disalin dan dikirim. Bila `Test-Path` menjawab `True`,
**berhenti dan kirim dulu** — berkas `.env` yang sudah ada memuat kunci enkripsi yang tidak
boleh tertimpa.

---

## 01 Nyalakan susunan

Skripnya memasang empat layanan: n8n, Gotenberg, gerbang penyaring, dan terowongan ngrok.
Halaman n8n tetap hanya bisa dibuka dari komputer ini; yang keluar ke internet hanya satu
alamat webhook.

Jalankan lebih dulu tanpa menyentuh Docker, untuk memeriksa berkas yang akan ditulis:

```powershell
cd <folder flashdisk>
powershell -ExecutionPolicy Bypass -File .\pasang-n8n-kantor.ps1 `
  -DomainNgrok <isian 1> -TokenNgrok <isian 2> -HanyaTulisBerkas
```

Periksa isi `C:\survey form\n8n\docker-compose.yml`, lalu jalankan sungguhan tanpa
`-HanyaTulisBerkas`.

**Segera setelah `.env` dibuat:** salin kunci enkripsinya ke penyimpanan rahasia kantor.
Cadangan basis data tanpa kunci itu tidak ada gunanya sama sekali, dan kunci itu tidak dapat
dibuat ulang.

**Bukti:** skrip berhenti sendiri dengan tulisan `SELESAI` dan menyebut alamat webhook.
Di dalamnya sudah termasuk lima pembuktian yang masing-masing bisa menggagalkan pemasangan:
empat layanan `running`, n8n menjangkau Gotenberg, zona waktu `+0800`, webhook publik
menjawab `401`, dan halaman akar menjawab `404`.

Bila skrip berhenti pada `connect.ngrok-agent.com:443 tidak terjangkau`, jaringan kantor
memblokir ngrok. Lompat ke bagian **Bila mentok** di akhir panduan ini; jangan mencoba
mengakalinya sendiri.

---

## 01b Pasang Python di komputer kantor

Boleh dikerjakan sambil menunggu image Docker terunduh pada bagian 01 — unduhan itu memakan
beberapa menit dan tidak menuntut ditunggui.

Tidak ada satu pun langkah pemasangan di panduan ini yang memanggil Python; keempat layanan
seluruhnya container Docker. Gunanya ke depan: mentor dapat mencetak ulang QR sendiri dari
komputer ini, tanpa bergantung pada mesin kerja siapa pun.

**Yang perlu disalin dari flashdisk cuma dua berkas,** bukan seluruh repo:

```
tools/make_qr.py
assets/office-logo.svg
```

Pertahankan bentuk foldernya, misalnya `C:\survey form\qr-tool\tools\make_qr.py` dan
`C:\survey form\qr-tool\assets\office-logo.svg`, lalu jalankan perintahnya dari `C:\survey form\qr-tool`.
Menyalin repo utuh ke sini ikut membawa `DEPLOYMENT.local.md` yang memuat ID sungguhan, dan
itu tidak dibutuhkan sama sekali untuk membuat QR.

### Pemasangan

```powershell
winget install --id Python.Python.3.12 --scope user
```

Sengaja 3.12, bukan versi terbaru. `zxing-cpp` — pustaka yang dipakai untuk membaca ulang QR
hasil buatan sendiri — biasanya terlambat menyediakan wheel siap pakai bagi Python yang baru
rilis, dan tanpa wheel pip akan mencoba mengompilasi dari sumber serta menuntut compiler C++.
Kalau ternyata wheel untuk versi terbaru sudah ada, versi itu boleh dipakai.

**Matikan alias yang membajak perintahnya.** Settings → Apps → Advanced app settings →
App execution aliases → matikan `python.exe` dan `python3.exe`. Keduanya berkas kosong 0 byte
yang membuka Microsoft Store, dan selama masih menyala, perintah `python` tetap membuka toko
meski Python sungguhan sudah terpasang.

**Tutup PowerShell lalu buka lagi,** karena PATH hanya dibaca saat sesi dimulai.

### Pembuktian

```powershell
py --version
py -c "import sys; print(sys.executable)"
```

Jalur yang tercetak harus menunjuk folder pemasangan sungguhan. Jalur yang memuat
`WindowsApps` berarti aliasnya masih menyala.

```powershell
py -m pip install --upgrade pip
py -m pip install "qrcode[pil]" zxing-cpp

cd C:\survey form\qr-tool
py tools/make_qr.py --url "https://contoh.test/uji" --outdir uji-qr --slug uji
```

**Bukti:** baris terakhir berbunyi `Diverifikasi: hasil pindai sama persis dengan URL yang
diminta.`

Bila yang muncul justru `PERINGATAN: zxing-cpp tidak terpasang, QR tidak diverifikasi ulang`,
berarti `qrcode` berhasil tetapi `zxing-cpp` gagal. QR tetap dibuat, tetapi **tidak diperiksa
ulang** — dan pemeriksaan ulang itu justru bagian paling berharga dari skripnya. Jangan
dianggap lolos; kirim keluaran `py -m pip install zxing-cpp` selengkapnya.

Hapus folder `uji-qr` sesudahnya.

---

## 02 Salin spreadsheet ke akun mentor

Dari akun pribadi, buka `SURVEY_DATABASE 2026`, Share, tambahkan e-mail mentor sebagai
**Editor**.

Lalu **dari akun mentor** — bukan dari akun pribadi, karena pemilik salinan adalah yang
menyalinnya — buka spreadsheet itu, File → Make a copy. Beri nama `SURVEY_DATABASE 2026`.

Salinan membawa seluruh isi: 16 sheet, master data, CONFIG, dan tiga respons yang sudah
masuk. Nomor respons akan melanjutkan urutan asal isian 7 pada kartu diisi benar di bagian 08.

Catat ID salinan ke **isian 4**.

**Bukti:** buka salinan, hitung jumlah tab-nya, dan pastikan sheet `RESPONDEN` berisi baris
yang sama banyak dengan aslinya. Kirim jumlah tab dan jumlah baris `RESPONDEN` keduanya.

---

## 03 Buat folder arsip milik mentor

Dari akun mentor, buat dua folder di My Drive:

- `survey form - Arsip Questionnaire`
- `survey form - Laporan Rekap`

Keduanya **tidak boleh** disetel dapat diakses lewat tautan. PDF questionnaire memuat nama,
alamat e-mail, nomor telepon, dan seluruh jawaban respondent.

Catat kedua ID-nya ke **isian 5** dan **6**, diambil dari URL folder setelah `/folders/`.

**Bukti:** buka setelan berbagi tiap folder, pastikan tertulis "Restricted".

---

## 04 Buat client OAuth milik mentor

Di Google Cloud Console, **masuk sebagai mentor**:

1. Buat proyek baru, misalnya `survey-baubau`.
2. Aktifkan tiga API: Google Sheets API, Google Drive API, Gmail API.
3. Layar persetujuan OAuth: tipe External, isi nama aplikasi dan e-mail dukungan.
4. **Terbitkan ke "In production".** Jangan tinggalkan berstatus Testing.
5. Credentials → Create credentials → OAuth client ID → Web application.
6. Authorized redirect URI, tulis persis:
   `http://localhost:5678/rest/oauth2-credential/callback`
7. Catat Client ID ke **isian 8**, dan Client Secret ke catatan rahasia.

**Kenapa butir 4 tidak boleh dilewat:** pada aplikasi berstatus Testing, refresh token Google
kedaluwarsa setiap tujuh hari. Pelaporan akan mati sendiri seminggu setelah hari ini, tanpa
ada yang menyentuh apa pun, dan penyebabnya sangat sulit ditebak saat kejadian.

Aplikasi yang terbit tanpa verifikasi akan menampilkan layar peringatan "Google hasn't
verified this app" saat pertama disetujui. Itu wajar; lanjutkan lewat Advanced.

**Bukti:** pada halaman OAuth consent screen tertulis Publishing status **In production**.
Kirim tangkapan layarnya, atau ketikkan apa yang tertulis di sana.

**Bila buntu** — akun mentor tidak bisa membuat proyek Cloud: pakai client lama dari proyek
pribadi, tambahkan e-mail mentor sebagai Test User, terbitkan layar persetujuannya, dan
daftarkan redirect URI yang sama. Catat di serah terima bahwa satu ketergantungan pada akun
pribadi tersisa.

---

## 05 Buat akun pemilik n8n

Buka `http://localhost:5678`, buat akun pemilik memakai **e-mail mentor**. Simpan kata
sandinya di penyimpanan rahasia kantor bersama kunci enkripsi.

**Bukti:** bisa keluar lalu masuk lagi dengan kata sandi yang baru disimpan.

---

## 06 Buat lima kredensial

Buat semuanya **sebelum** workflow diimpor, dan beri nama **persis** seperti di bawah. n8n
mencocokkan kredensial berdasarkan nama saat impor, jadi penamaan yang tepat menghemat
pemasangan satu per satu pada 19 node.

| Nama persis | Jenis | Isinya |
|---|---|---|
| `Google Sheets account` | Google Sheets OAuth2 API | Client ID dan Secret dari bagian 04 |
| `Google Drive account` | Google Drive OAuth2 API | Client ID dan Secret yang sama |
| `Gmail account` | Gmail OAuth2 | Client ID dan Secret yang sama |
| `survey form UAT Webhook Header` | Header Auth | Name: `Authorization`, Value: `Bearer <SURVEY_N8N_WEBHOOK_KEY>` |
| `survey form UAT Webhook HMAC` | Crypto | secret apa adanya, tanpa tambahan apa pun |

Tiga yang pertama menuntut mentor menekan izinkan pada jendela Google. Periksa lebih dulu
bahwa alamat balikan yang ditampilkan n8n berbunyi
`http://localhost:5678/rest/oauth2-credential/callback`; bila berbeda, daftarkan alamat itu
juga di bagian 04 butir 6 sebelum mencoba.

**Bukti:** tombol uji sambungan hijau pada ketiga kredensial Google. Yang dua terakhir tidak
punya tombol uji; keduanya baru terbukti pada uji asap di bagian 12.

---

## 07 Siapkan dan impor workflow

Ganti seluruh penanda ID spreadsheet di berkas workflow. Ada **13 tempat**, jadi jangan
dikerjakan dengan mata:

```powershell
$id = '<isian 4>'
(Get-Content .\survey form-2026-Proses-Pelaporan.sanitized.json -Raw) `
  -replace 'REPLACE_WITH_SURVEY_DATABASE_SPREADSHEET_ID', $id |
  Set-Content .\workflow-siap.json -Encoding utf8

# Harus menjawab 0. Kalau bukan 0, ada yang belum terganti.
(Select-String -Path .\workflow-siap.json -Pattern 'REPLACE_WITH_SURVEY_DATABASE_SPREADSHEET_ID' -AllMatches).Matches.Count
```

Di n8n: Workflows → Import from File → pilih `workflow-siap.json`.

Setelah terimpor, buka beberapa node dan pastikan kredensialnya terpasang. Bila ada node
bertanda merah, pasangkan tangan sesuai tabel bagian 06.

**Jangan diaktifkan dulu.** Penanda `REPLACE_WITH_ERROR_WORKFLOW_ID` di pengaturan workflow
baru diisi pada bagian 10.

**Bukti:** jumlah node terbaca **53**, dan tidak ada satu pun node bertanda merah.

---

## 08 Isi CONFIG dan Script Properties

### CONFIG, pada spreadsheet salinan

| Kunci | Isi |
|---|---|
| `SURVEY_UAT_RUN_MODE` | `UAT` — **jangan diubah**, workflow menolak nilai lain dan berhenti dengan galat |
| `SURVEY_UAT_MANAGER_EMAIL` | e-mail mentor |
| `SURVEY_UAT_QUESTIONNAIRE_FOLDER_ID` | isian 5 |
| `SURVEY_UAT_REPORT_FOLDER_ID` | isian 6 |

Pastikan juga `KODE_WILAYAH` masih `7472`, dan `PENCACAH` serta `PEMERIKSA` terisi.

### Script Properties, pada project Apps Script salinan

Dibuat di bagian 09, tetapi daftarnya dicatat di sini karena diambil dari script lama:

| Property | Isi |
|---|---|
| `SURVEY_SPREADSHEET_ID` | isian 4 — **bukan** ID spreadsheet lama |
| `SURVEY_RESPONSE_COUNTER` | isian 7, disalin dari script lama |
| `SURVEY_N8N_WEBHOOK_URL` | `https://<isian 1>/webhook/survey-2026-uat-report` |
| `SURVEY_N8N_WEBHOOK_KEY` | disalin apa adanya dari script lama |
| `SURVEY_N8N_WEBHOOK_SECRET` | disalin apa adanya dari script lama |
| `SURVEY_WEBHOOK_ENABLED` | `TRUE` |

**Bukti:** CONFIG terbaca lengkap. Salah satu dari keempat kunci CONFIG yang kosong membuat
workflow berhenti pada node `Validate UAT configuration` dengan pesan yang menyebut kunci
mana yang kurang.

---

## 09 Salin project Apps Script dan deploy

Dari akun pribadi, bagikan project Apps Script ke e-mail mentor sebagai Editor.

**Dari akun mentor**, salin projectnya: buka Drive, temukan berkas project itu, klik kanan →
Make a copy. Salinan dimiliki mentor dan memuat seluruh berkas kode.

Script Properties **tidak ikut tersalin**. Buka Project Settings pada salinan, lalu isi
keenam properti dari tabel bagian 08.

Setelah `SURVEY_SPREADSHEET_ID` terisi, jalankan `setupDatabase()` sekali dari editor. Fungsi
ini aman diulang: sheet yang sudah ada tidak dibuat ulang dan CONFIG yang sudah terisi tidak
ditimpa. Perannya di sini memastikan struktur lengkap dan memicu dialog otorisasi Google
untuk akun mentor.

Lalu jalankan `clearConfigCache()`, dan Deploy → New deployment → Web app:

- Execute as: **Me**, yaitu mentor
- Who has access: **Anyone**

Catat URL-nya ke **isian 9**.

**Bukti:** buka URL itu dari HP. Formulirnya tampil, berlambang Office, bertuliskan
"government statistical office Kota Sample City". Kirim URL-nya.

---

## 10 Pasang pemberitahuan kegagalan

Tanpa ini, kegagalan hanya diketahui saat seseorang menyadari PDF tidak pernah datang, dan
itu bisa berminggu-minggu kemudian.

1. Buat workflow baru: satu node **Error Trigger**, satu node pengirim e-mail ke mentor.
2. Isi pesannya dengan nama workflow, nama node yang gagal, dan tautan ke eksekusinya.
3. Pada workflow pelaporan: Settings → Error Workflow → pilih workflow tadi.
4. **Terbitkan** kedua workflow, bukan sekadar simpan.

**Bukti:** matikan Gotenberg (`docker compose stop gotenberg`), picu pelaporan, dan pastikan
e-mail pemberitahuan benar-benar masuk. Nyalakan lagi sesudahnya. Pemberitahuan yang belum
pernah diuji sama saja dengan tidak ada.

---

## 11 Terbitkan workflow

n8n 2.x memisahkan draft dari versi terbit, dan webhook produksi menjalankan versi terbit.
Perubahan yang hanya tersimpan sebagai draft tidak berpengaruh apa pun, meski antarmukanya
melaporkan sukses.

**Bukti:** pada detail workflow, `versionId` sama dengan `activeVersionId`. Aktifkan
workflow-nya.

---

## 12 Uji asap

Isi formulir dari HP lewat URL isian 9, seperti respondent biasa, memakai alamat e-mail yang
benar-benar dapat dibuka. Catat jamnya. Tunggu sekitar satu menit.

Periksa **empat sumber**, bukan satu:

| Sumber | Yang harus terlihat |
|---|---|
| Lembar `WEBHOOK_LOG` | satu baris baru untuk response number itu, kolom `phase` berisi `fetch-ok`, status 202 |
| Daftar eksekusi n8n | satu eksekusi baru berhasil, dan `trigger_source` bernilai `uat-webhook` |
| Folder arsip Drive milik mentor | `survey form-<response number>-questionnaire`, sekitar 150 KB |
| Kotak surat | dua e-mail: tanda terima ke respondent, questionnaire terisi ke mentor |

`trigger_source` harus `uat-webhook`. Nilai `uat-manual` berarti yang barusan dilihat picuan
tangan, bukan jalur produksi — dan itu pernah menyesatkan penyusunnya berhari-hari.

Periksa juga isinya, bukan hanya keberadaannya:

- Stempel waktu pada PDF sama dengan jam pengisian, tidak bergeser berjam-jam.
- Tanda terima tepat satu halaman.
- Nama lampiran berbentuk `survey form-<response number>-tanda-terima.pdf`, bukan deretan huruf acak.
- Seluruh kolom status pada `PDF_LEDGER` bernilai `DONE`.
- **Nomor responsnya melanjutkan urutan**, tidak mengulang dari `000001`. Kalau mengulang,
  `SURVEY_RESPONSE_COUNTER` salah isi — perbaiki sekarang juga, sebelum ada pengisian lain.

---

## 13 Uji ketahanan

Tiga percobaan, ketiganya wajib.

1. **Kiriman ganda.** Kirim ulang response number yang sama. Tidak boleh muncul PDF kedua
   maupun e-mail kedua; lembar kendali harus menghentikannya.
2. **Gotenberg mati.** `docker compose stop gotenberg`, lalu isi formulir sekali lagi.
   Pengisian tetap harus tersimpan sempurna di spreadsheet — kegagalan pelaporan tidak boleh
   menggagalkan pengisian. Nyalakan lagi sesudahnya.
3. **Panel administrasi tertutup.** Dari HP dengan data seluler, matikan WiFi, lalu buka
   `https://<isian 1>/`. Harus 404. Bila yang muncul halaman masuk n8n, **hentikan
   semuanya** dan perbaiki `Caddyfile` — panel administrasi sedang terbuka ke seluruh
   internet.

---

## 14 Cetak ulang QR

URL respondent berubah, jadi QR yang lama menunjuk aplikasi yang salah.

Bila bagian 01b sudah dikerjakan, ini bisa langsung dijalankan di komputer kantor dari
`C:\survey form\qr-tool`:

```powershell
py tools/make_qr.py --url "<isian 9>" --outdir qr --slug survey-2026-baubau
```

Perintah ini membaca ulang QR yang baru dibuatnya memakai decoder yang berbeda dari
pembuatnya, dan menghapus ketiga berkasnya bila hasil bacanya tidak sama persis dengan URL
yang diminta. QR yang terlihat baik tetapi tidak terpindai adalah kegagalan yang baru
ketahuan setelah dicetak dan disebarkan.

Bila Python belum sempat dipasang, jalankan dari mesin kerja dengan tanda yang sama:

```bash
node tools/buat-qr.js --url "<isian 9>" --outdir qr --slug survey-2026-baubau
```

**Bukti:** baris terakhir keluarannya menyebut hasil pindai sama persis dengan URL yang
diminta, dan ketiga berkas benar-benar ada di folder `qr`.

**Musnahkan cetakan QR yang lama.** Selembar saja yang tertinggal dan tersebar akan
mengirim respondent ke aplikasi yang tidak lagi dilayani siapa pun.

---

## 15 Pensiunkan susunan lama

Baru dikerjakan setelah bagian 12 dan 13 lulus seluruhnya.

1. Pada project Apps Script **lama**, setel `SURVEY_WEBHOOK_ENABLED` menjadi `FALSE`.
2. Hapus deployment Web App lama, atau ubah aksesnya menjadi "Only myself".
3. Biarkan spreadsheet, project, dan folder lama apa adanya. Itulah pegangannya.
4. **Jangan matikan VPS hari ini.** Matikan setelah susunan baru berjalan beberapa hari dan
   cadangannya pernah dipulihkan sekali.

Butir 1 dan 2 mencegah keadaan yang paling merepotkan: dua aplikasi hidup yang menulis ke dua
spreadsheet berbeda, sehingga data respondent terbelah tanpa ada yang menyadarinya.

---

## 16 Cadangkan dan buktikan nyala otomatis

```powershell
New-Item -ItemType Directory -Force C:\survey form\backup | Out-Null
docker run --rm -v n8n_n8n_data:/data -v "C:/survey form/backup:/backup" `
  alpine tar czf "/backup/n8n-$(Get-Date -Format yyyyMMdd).tar.gz" -C /data .
Get-ChildItem C:\survey form\backup | Select-Object Name,Length,LastWriteTime
```

Perhatikan tanda kutip dan garis miring maju pada jalur Windows. Tanpa kutip, PowerShell
membaca titik dua pada `C:\` sebagai pemisah dan perintahnya gagal dengan pesan yang
menyesatkan. Nama volume mengikuti nama folder susunan; pastikan dengan `docker volume ls`
bila perintah di atas mengeluh volumenya tidak ditemukan.

Lalu nyalakan ulang komputer, masuk seperti biasa, tunggu dua menit, dan jalankan
`docker compose ps` dari `C:\survey form\n8n`.

**Bukti:** berkas `.tar.gz` ada dan bukan nol byte, dan keempat layanan `running` tanpa
disentuh sama sekali.

Docker Desktop menyala saat pengguna **masuk**, bukan saat komputer menyala. Komputer yang
dinyalakan lalu ditinggal di layar masuk tidak menjalankan apa pun.

---

## Bila mentok

| Gejala | Periksa lebih dulu |
|---|---|
| Skrip berhenti di `connect.ngrok-agent.com tidak terjangkau` | Jaringan kantor memblokir ngrok. Jangan diakali; kirim kabar, ada dua jalur pengganti yang sudah disiapkan |
| Alamat publik tidak menjawab sama sekali | `docker compose logs terowongan`. Bila mengeluh pada `--url`, ganti perintahnya menjadi `http --domain=<isian 1> gerbang:8080` |
| Alamat publik menjawab 404 | Jalur pada `Caddyfile` tidak sama persis dengan `/webhook/survey-2026-uat-report` |
| Webhook menjawab HTML, bukan JSON | Halaman peringatan ngrok. Kirim kabar; perlu satu header tambahan pada Apps Script dan satu deployment baru |
| Pengisian tersimpan, tetapi tidak ada eksekusi n8n | Baca kolom `phase` pada `WEBHOOK_LOG`. Kolom itu langsung menyebut penyebabnya |
| Eksekusi gagal pada pembuatan PDF | `docker compose logs gotenberg`, lalu uji kesehatannya dari bagian 01 |
| Eksekusi gagal pada langkah yang menyentuh Google | Uji sambungan kredensial. Persetujuan OAuth dapat kedaluwarsa, terutama bila layar persetujuan masih Testing |
| Stempel waktu PDF meleset berjam-jam | `docker compose exec n8n date` |
| Perubahan workflow tidak berpengaruh | Bandingkan `versionId` dengan `activeVersionId`. Kemungkinan besar belum diterbitkan |
| PDF atau e-mail terkirim dua kali | Periksa `PDF_LEDGER`. Bila barisnya tersangkut pada `PROCESSING`, pekerjaan sebelumnya berhenti di tengah jalan |

**Pembatalan, kapan pun.** Belum ada yang dihapus dan belum ada tautan yang tersebar, jadi
berhenti di bagian mana pun tidak merugikan apa pun. Susunan lama masih utuh dan masih
melayani sampai bagian 15 dikerjakan. Jangan menghapus apa pun hari ini kecuali yang
disebut di bagian 15.
