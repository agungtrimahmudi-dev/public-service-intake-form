# Rencana UAT dan Pelaporan PDF survey form Digital

## Status Dokumen

Dokumen ini adalah handoff eksekusi untuk GPT Luna. Dokumen menyatukan rancangan
pelaporan PDF, keputusan UAT, batasan produksi saat ini, dan langkah pemindahan
hosting setelah UAT.

Status awal yang sudah diverifikasi:

- Baseline awal `node tools/test.js` menghasilkan **66 uji lolos**; suite saat ini berjumlah 79.
- Aplikasi Apps Script sudah live dan memiliki data respondent nyata.
- VPS pribadi dipakai sebagai host UAT sementara, bukan keputusan hosting produksi.
- Komputer kantor yang dipertimbangkan sebagai host produksi memakai Windows dan
  Docker, tetapi akses jaringan, uptime, dan kebijakan IT belum diaudit.
- Service Gotenberg sudah disiapkan di `docker-compose.yml` VPS, tetapi belum boleh
  dianggap aktif sampai seluruh gate Tahap 0 lulus.
- `PDF_LEDGER`, workflow pelaporan PDF, dan integrasi webhook belum dianggap aktif
  sebelum diverifikasi ulang pada state aktual.

Status eksekusi per 16 Agustus 2026:

- Suite Apps Script saat ini menghasilkan **80 uji lolos**; 66 uji adalah baseline sebelum
  perubahan pelaporan.
- Deployment Apps Script `@13` memuat webhook best-effort dengan kill switch dan payload
  minimal tanpa PII.
- Gotenberg aktif privat di jaringan Docker UAT; smoke render pulih setelah restart Gotenberg,
  sedangkan n8n, Postgres, dan Caddy tidak restart.
- Tab `PDF_LEDGER` sudah dibuat lewat n8n dan diverifikasi memiliki 22 header kontrak.
- Workflow `survey form 2026 - Proses Pelaporan` sudah diimpor ke n8n sebagai **inactive**. Ia belum
  diaktifkan karena secret webhook, e-mail pengelola, dan environment UAT belum diisi.

Environment privat yang harus tersedia sebelum aktivasi:

```text
SURVEY_N8N_WEBHOOK_KEY
SURVEY_N8N_WEBHOOK_SECRET
SURVEY_UAT_MANAGER_EMAIL
SURVEY_UAT_RUN_MODE=UAT
```

Nilai privat seperti URL, ID spreadsheet, ID credential, alamat e-mail, IP server,
dan secret tidak ditulis di dokumen ini. Ambil nilai tersebut hanya dari tempat
penyimpanan operasionalnya saat eksekusi.

## Tujuan

Membangun sistem pelaporan yang siap dipakai untuk UAT penuh bersama teman-teman
kantor. UAT dijalankan di VPS sementara, memakai perangkat nyata dan alur
pengisian nyata, kemudian seluruh respons UAT dibersihkan setelah hasilnya
diverifikasi. Setelah itu diputuskan apakah sistem dijalankan di komputer kantor,
cloud/VPS kantor, atau kombinasi polling dan hosting internal.

Produk yang dibangun:

| Produk | Isi | Distribusi UAT |
|---|---|---|
| Tanda terima | Bukti pengisian singkat | E-mail ke e-mail pengisi sebenarnya |
| Salinan questionnaire | form 26 terisi, empat halaman | Arsip Google Drive privat |
| Laporan rekap | Agregasi seluruh respons | E-mail hanya ke e-mail pengelola UAT |

## Keputusan Terkunci

| Aspek | Keputusan |
|---|---|
| Host UAT | VPS pribadi |
| Host produksi | Ditentukan setelah UAT |
| Pengisi UAT | Teman-teman kantor dari perangkat nyata |
| Status data UAT | Data uji yang dibersihkan setelah verifikasi |
| Tanda terima | Dikirim ke alamat yang diisi peserta |
| Penerima rekap UAT | E-mail pribadi pengelola UAT |
| Penerima mentor | Tidak digunakan selama UAT |
| Trigger UAT | Webhook bila VPS dapat menerima HTTPS; polling sebagai fallback |
| Trigger produksi | Dipilih setelah audit jaringan kantor |
| Mesin render | Gotenberg/Chromium |
| Aplikasi pengisian | Apps Script + Google Sheets |
| Orkestrasi | n8n |
| Ledger | Tab `PDF_LEDGER`, hanya ditulis n8n |
| Metrik kepuasan | Rata-rata asli skala 1-10 |
| IKM | Tidak ditampilkan |
| Mutu A/B/C/D | Tidak ditampilkan |
| Cleanup skema | Dijalankan dalam kampanye integrasi yang sama, dengan migrator aman |
| Sheet `FORMULIR` | Dipertahankan selama masa pantau UAT |
| Reset data | `resetTransactionData()` dilarang digunakan |
| Counter respons | Tidak pernah diturunkan |

## Batasan Penting

- VPS adalah lingkungan UAT. Jangan menjadikannya keputusan produksi hanya karena
  UAT berhasil.
- Respons peserta besok adalah data uji. Respons tersebut boleh dikirim melalui
  alur produksi penuh, tetapi harus memiliki manifest privat agar dapat dibersihkan
  secara selektif.
- E-mail yang sudah terkirim tidak dapat ditarik kembali. Tanda terima harus
  memiliki penanda `[UAT survey form]` dan menjelaskan bahwa dokumen bukan bukti survei
  resmi.
- Laporan rekap UAT hanya dikirim ke e-mail pengelola yang disimpan di konfigurasi
  privat. Jangan mengirim ke mentor sebenarnya.
- Jangan menyalin data respondent ke repo. Manifest UAT hanya boleh berada di folder
  run privat yang diabaikan Git.
- Jangan menghapus data lama dengan menghitung nomor baris. Gunakan `response_id`
  dan `submission_uuid`.

## Arsitektur Portabel

```text
Respondent
   |
   v
Apps Script Web App  --->  Google Sheets
   |                            |
   | trigger adapter             | n8n read
   v                            v
       n8n - survey form 2026 - Proses Pelaporan
                    |
       +------------+-------------+
       |            |             |
       v            v             v
   Gotenberg      Drive         Gmail
       |
       v
    PDF
```

Workflow inti tidak boleh bergantung pada cara pemicu. Adapter webhook dan adapter
polling/sweeper hanya menghasilkan input yang sama:

```text
response_id
trigger_source
app_version
```

Dengan demikian workflow dapat dipindahkan dari VPS ke komputer kantor atau cloud
tanpa membangun ulang renderer dan logika ledger.

## Kontrak Data dan Keamanan

### Payload Webhook

Payload dibuat dari nilai server dan memiliki tepat enam field:

```json
{
  "event": "submission.success",
  "response_id": "<response-id>",
  "submission_uuid": "<uuid>",
  "app_version": "<version>",
  "sent_at_epoch_ms": 0,
  "nonce": "<server-generated-uuid>"
}
```

Payload tidak boleh mengandung nama, e-mail, nomor HP, kritik/saran, jawaban
survei, atau objek `state`.

Canonical message untuk HMAC:

```js
[event, responseId, submissionUuid, appVersion,
 String(sentAtEpochMs), nonce].join('\n')
```

Kontrak autentikasi:

| Bagian | Nilai |
|---|---|
| Algoritma | HMAC-SHA256 |
| Encoding | Lowercase hexadecimal, 64 karakter |
| Header key | `X-survey form-Key` |
| Header signature | `X-survey form-Signature` |
| Timestamp window | Maksimum 300 detik |
| Perbandingan | Constant-time |
| Header salah | 403 |
| HMAC salah | 401 |
| Payload valid | 202 sebelum pekerjaan berat dimulai |

Secret terpisah untuk header key dan HMAC. Secret hanya berada di Script Properties
dan credential/environment privat n8n. Secret tidak pernah berada di node `Set`,
workflow export, dokumen, log, screenshot, atau PDF.

Script Properties yang digunakan:

```text
SURVEY_N8N_WEBHOOK_URL
SURVEY_N8N_WEBHOOK_KEY
SURVEY_N8N_WEBHOOK_SECRET
SURVEY_WEBHOOK_ENABLED
```

Webhook hanya aktif jika `SURVEY_WEBHOOK_ENABLED` bernilai `TRUE` secara eksplisit.
Mengosongkan URL atau mematikan flag adalah kill switch tanpa deployment baru.

### Circuit Breaker

Circuit breaker Apps Script bersifat best-effort. Ia bukan antrean durable; fungsi
rekonsiliasi n8n adalah jaminan pemulihan.

- Skip fetch jika fitur mati atau konfigurasi tidak lengkap.
- Skip fetch selama breaker terbuka.
- Buka breaker selama 900 detik setelah exception, status non-2xx, atau latency
  melebihi 3 detik.
- Kegagalan CacheService tidak boleh menggagalkan submit.
- Request menggunakan POST JSON, HTTPS, `muteHttpExceptions:true`, dan tidak
  mengikuti redirect.
- Hasil submit tetap sukses jika webhook gagal.

### PDF Ledger

`PDF_LEDGER` tidak ditambahkan ke `Schema.gs` dan hanya ditulis n8n.

Header:

```text
response_id
status
attempt
first_seen_at
updated_at
processed_at
trigger_source
receipt_status
receipt_message_id
questionnaire_status
questionnaire_file_id
questionnaire_file_url
report_status
report_file_id
report_file_url
manager_email_status
manager_message_id
app_version
error_step
error_code
error_message
execution_id
```

Status keseluruhan:

```text
PROCESSING | DONE | PARTIAL | FAILED | VOID
```

Aturan idempotensi:

- Baris belum ada: klaim sebagai `PROCESSING`, attempt 1.
- `DONE`: berhenti tanpa e-mail atau file baru.
- `VOID`: berhenti.
- `PROCESSING` kurang dari 10 menit: anggap eksekusi lain sedang berjalan.
- `PROCESSING` lebih dari 10 menit: naikkan attempt dan lanjut.
- `FAILED`/`PARTIAL`: lanjutkan hanya efek samping yang belum selesai.
- File dan e-mail yang sudah memiliki status `DONE` tidak diulangi.

## Tahap 0: Baseline dan Backup

1. Buat run ID untuk UAT.
2. Simpan manifest rencana dan checksum dokumen.
3. Jalankan `node tools/test.js`; baseline 66 uji harus tetap termasuk dalam 80 uji lolos.
4. Periksa perubahan lokal sebelum edit.
5. Backup file proyek ke run privat.
6. Backup database PostgreSQL n8n sebelum mengubah Compose.
7. Backup `docker-compose.yml`, `.env` tidak boleh disalin ke proyek, dan Caddyfile
   tetap berada di VPS.
8. Catat status, image, restart count, RAM, swap, disk, dan jaringan setiap container.
9. Jangan mencetak isi secret.
10. Jika backup gagal, berhenti sebelum menjalankan container baru.

Acceptance criteria:

- Backup dapat dibaca dan memiliki timestamp.
- Database n8n tetap dapat dipulihkan secara teoritis.
- Tidak ada secret masuk ke output.
- Baseline 66 uji tetap hijau dan suite saat ini berjumlah 80 uji.

## Tahap 1: Gate Gotenberg di VPS UAT

Target awal VPS harus diukur, bukan diasumsikan.

```bash
free -m
swapon --show
df -h /
docker stats --no-stream
docker compose ps
```

Ambang:

| Kondisi | Keputusan |
|---|---|
| Available >= 700 MB | Lanjut, limit Gotenberg 512 MB |
| Available 400-699 MB | Tambah swap 2 GB, limit 384 MB |
| Tetap < 400 MB | Berhenti dan gunakan fallback Google Docs |

Konfigurasi Gotenberg:

- `gotenberg/gotenberg:8` dengan digest image yang dicatat privat.
- Tidak ada `ports:`.
- Hanya berada di jaringan Docker internal `survey_pdf`.
- n8n berada di jaringan default dan `survey_pdf`.
- `mem_limit:512m`, `memswap_limit:1g`, `cpus:1.0`.
- `--chromium-max-concurrency=1`.
- JavaScript Chromium dimatikan karena HTML PDF harus statis.
- Aktifkan perlindungan private/public IP jika flag tersedia pada image.
- Tidak ada route Caddy ke port 3000.

Verifikasi empat lapis:

1. Port 3000 tidak terbuka dari host/internet.
2. n8n dapat memanggil `http://gotenberg:3000/health`.
3. HTML kecil dengan nama file `index.html` menjadi PDF HTTP 200.
4. HTML besar diuji; Gotenberg boleh gagal, tetapi n8n, Postgres, dan Caddy tidak
   boleh restart.

Jika gate gagal, jangan lanjut membuat workflow PDF. Gunakan jalur fallback Google
Docs hanya setelah keputusan eksplisit pemilik.

## Tahap 2: Sheets dan Drive

1. Buat tab `PDF_LEDGER` manual pada workbook yang benar, atau jalankan workflow n8n
   inactive `survey form UAT - Admin - Initialize PDF_LEDGER` yang melakukan pemeriksaan metadata,
   pembuatan tab bila belum ada, penulisan header, dan verifikasi ulang.
2. Pastikan header utuh dan status bertipe teks.
3. Buat folder privat arsip questionnaire.
4. Buat folder privat laporan rekap.
5. Jangan membagikan folder sebagai `anyone with link`.
6. Verifikasi `setupDatabase()` tidak menghapus atau menimpa `PDF_LEDGER`. Jangan
   menjalankan fungsi destruktif.
7. Simpan nama folder dan e-mail penerima hanya di konfigurasi privat.

## Tahap 3: Perubahan Apps Script

File hand-written yang dapat berubah:

```text
apps-script/SubmissionService.gs
apps-script/WebhookService.gs
apps-script/Config.gs
apps-script/Validation.gs
apps-script/Schema.gs
apps-script/Setup.gs
apps-script/Rekap.gs
tools/test.js
```

File generated tidak boleh diedit langsung:

```text
apps-script/SurveyDef.gs
apps-script/Rules.gs
apps-script/Search.gs
apps-script/SampleData.gs
apps-script/shared_def.html
apps-script/shared_rules.html
apps-script/logo.html
preview/index.html
```

Refactor `submitSurvey()` dengan aturan berikut:

1. Jangan `return` sukses dari dalam blok write sebelum webhook decision disimpan.
2. Simpan `submitResult` dan `webhookSeed`.
3. Isi seed hanya setelah seluruh transaksi dan `SUBMISSION_LOG=SUCCESS` berhasil.
4. Duplicate tidak mengisi seed.
5. Lepas lock di `finally`.
6. Panggil webhook setelah `finally`, bukan saat lock masih dipegang.
7. Jika release lock gagal, lewati webhook dan biarkan sweeper memulihkan.
8. Hasil webhook tidak boleh mengubah hasil submit.

Urutan yang harus dibuktikan test:

```text
write transactions
write SUCCESS log
release lock
send webhook
return success
```

Versi aplikasi berasal dari `SURVEY_DEF.meta.appVersion`, bukan nilai CONFIG lama.
Rating server hanya menerima integer utuh 1 sampai 10. Tambahkan test untuk desimal,
`10abc`, string kosong, dan nilai di luar rentang.

## Tahap 4: Cleanup Schema yang Disetujui

Cleanup dilakukan dalam kampanye integrasi, tetapi migrator harus dijalankan pada
salinan spreadsheet lebih dahulu.

| Item | Tindakan |
|---|---|
| `MASTER_PETUGAS` | Hapus hanya jika tab kosong dan tidak dibutuhkan |
| `MASTER_WILAYAH` | Hapus hanya jika tab kosong dan tidak dibutuhkan |
| `MASTER_PRODUCTS.url_referensi` | Hapus fisik, schema, sample, CSV, preview |
| `MASTER_BUKU.external_source` | Hapus fisik, schema, sample, preview |
| `MASTER_BUKU.external_id` | Hapus fisik, schema, sample, preview |
| CONFIG `APP_NAME` | Hapus row dan whitelist |
| CONFIG `APP_VERSION` | Hapus row dan whitelist |
| CONFIG `SURVEY_YEAR` | Hapus row dan whitelist |
| `RESPONDEN.completed_at` | Pertahankan kolom fisik; kosongkan row baru |
| `CATATAN.panjang_karakter` | Pertahankan kolom fisik; kosongkan row baru |

Wajib dipertahankan:

```text
master_product_id
jumlah_eksemplar
lokasi_rak
tersedia
blok3_ditampilkan
jumlah_kebutuhan_data
jenis_layanan_bitmask
sarana_layanan_bitmask
source_type
app_version
submission_uuid
response_id
```

Alasan: beberapa kolom masih menjadi provenance, data perpustakaan, kompatibilitas
formulir, atau bagian histori yang digunakan laporan/rebuild.

Migrator tidak boleh menggunakan `setupDatabase()` untuk menghapus kolom. Migrator
harus:

- memiliki mode dry-run;
- memvalidasi header unik;
- menghapus kolom berdasarkan nama;
- menghapus beberapa kolom dari kanan ke kiri;
- menolak menghapus tab yang berisi data;
- tidak menggeser kolom transaksi historis;
- dapat dijalankan dua kali tanpa perubahan kedua;
- memiliki fixture sentinel sebelum dan sesudah kolom cleanup;
- membersihkan cache setelah migrasi.

## Tahap 5: Workflow n8n Utama

Nama workflow:

```text
survey form 2026 - Proses Pelaporan
```

Workflow harus dapat dipanggil dari webhook, trigger manual, dan sweeper.

Urutan logis:

1. Webhook/execute trigger.
2. Normalisasi input.
3. Verifikasi header, HMAC, timestamp, nonce, dan response ID.
4. Jawab webhook sebelum pekerjaan berat.
5. Baca dan klaim `PDF_LEDGER`.
6. Tunggu konsistensi Sheets sekitar lima detik.
7. Baca hanya kolom yang diperlukan dari sumber.
8. Rakit model data ter-allowlist.
9. Escape seluruh teks.
10. Rakit HTML receipt.
11. Render receipt.
12. Rakit HTML questionnaire.
13. Render questionnaire.
14. Rakit HTML rekap.
15. Render rekap.
16. Upload questionnaire dan rekap yang belum ada.
17. E-mail receipt ke e-mail pengisi bila belum terkirim.
18. E-mail rekap hanya ke e-mail pengelola UAT.
19. Update ledger per efek samping.
20. Kirim error ke error workflow jika proses benar-benar gagal.

Mode UAT:

```text
RUN_MODE=UAT
EMAIL_REKAP=<e-mail pribadi pengelola UAT>
REDIRECT_RECEIPT_EMAIL=FALSE
EMAIL_SUBJECT_PREFIX=[UAT survey form]
TRIGGER_SOURCE=uat-vps
```

Receipt tidak dialihkan karena UAT memang menguji e-mail ke pengisi sebenarnya.
Rekap tidak pernah dikirim ke mentor selama UAT.

## Tahap 6: Desain PDF

### Receipt

- A5 potret, tepat satu halaman.
- Logo, response number, waktu WITA, layanan, jumlah kebutuhan data, rata-rata skala
  1-10.
- Tidak memuat nomor HP, e-mail, atau kritik/saran.
- Subjek memuat `[UAT survey form]` selama UAT.
- Disclaimer menyatakan dokumen bukan bukti survei resmi.

### Questionnaire

- Letter landscape, tepat empat halaman.
- Urutan halaman sama dengan form 26.
- Blok I dua kolom.
- Blok II memiliki 16 indikator dan angka 1-10.
- Blok III memiliki sepuluh baris.
- Field yang tidak ditanyakan diberi label/arsiran.
- Tidak menggunakan glyph `☐`/`☒`; gunakan CSS.
- Nama file memakai `response_id`, bukan nama respondent.

### Rekap

- A4 potret, target dua sampai empat halaman.
- Menampilkan jumlah dan periode data dalam WITA.
- Menampilkan rata-rata asli tiap indikator dan denominator.
- Menampilkan rata-rata keseluruhan skala 1-10.
- Menampilkan distribusi profil, layanan, sarana, dan kebutuhan data.
- Kritik/saran tanpa nama, terbaru dahulu, dibatasi konfigurasi.
- Tidak menampilkan IKM, normalisasi, atau mutu A-D.
- Sumber angka langsung dari q01-q16, bukan rata-rata yang sudah dibulatkan di
  sheet `REKAP`.

Semua HTML harus inline, tanpa CDN/font eksternal, tanpa JavaScript, dan seluruh
nilai dari Sheets harus di-escape.

Verifikasi media box:

| Produk | Ukuran target | Halaman |
|---|---:|---:|
| Receipt | A5 potret | 1 |
| Questionnaire | 792 x 612 pt | 4 |
| Rekap | A4 potret | 2-4 |

## Tahap 7: Uji Sintetis Sebelum Teman Kantor

1. Gunakan response ID uji yang sudah ada atau fixture sintetis, bukan respons nyata.
2. Pastikan penerima e-mail masih alamat pengelola untuk laporan.
3. Pastikan receipt test dapat diarahkan ke alamat pengujian yang disepakati.
4. Uji HMAC benar, HMAC salah, header hilang, timestamp kedaluwarsa, dan nonce baru.
5. Jalankan ulang response ID yang sama; tidak boleh ada file/e-mail ganda.
6. Hentikan Gotenberg; submit Apps Script tetap sukses.
7. Nyalakan Gotenberg; jalankan rekonsiliasi.
8. Verifikasi ledger memperbaiki efek samping yang tertinggal.
9. Periksa media box dan isi ketiga PDF.
10. Hapus seluruh artefak sintetis sebelum UAT peserta.

## Tahap 8: UAT Teman Kantor

Sebelum membuka formulir:

1. Buat run ID UAT.
2. Simpan mode UAT dan waktu mulai di manifest privat.
3. Pastikan workflow aktif dan Gotenberg sehat.
4. Pastikan e-mail laporan hanya diarahkan ke pengelola.
5. Pastikan subject e-mail memiliki `[UAT survey form]`.
6. Catat baseline restart count dan kondisi VPS.

Selama UAT:

- Peserta mengisi dari HP/perangkat nyata.
- Jangan mengubah master atau schema di tengah sesi.
- Catat response ID, submission UUID, waktu, status ledger, dan hasil e-mail.
- Jangan menyebarkan PDF hasil UAT ke luar kelompok penguji.
- Jangan menganggap response number UAT dapat dipakai kembali.

Kriteria UAT lulus:

- Peserta dapat menyelesaikan form.
- Submit berhasil.
- Receipt diterima pengisi sebenarnya.
- Rekap masuk hanya ke e-mail pengelola.
- Questionnaire tepat empat halaman.
- Tidak ada duplikasi file/e-mail.
- Gotenberg tidak membuat n8n/Postgres restart.
- Rekonsiliasi dapat memulihkan kegagalan.
- Tidak ada PII yang bocor ke webhook payload atau log.

## Tahap 9: Manifest dan Cleanup UAT

Manifest privat minimal:

```text
run_id
response_id
submission_uuid
created_at
receipt_email
ledger_status
questionnaire_file_id
report_file_id
cleanup_status
```

Manifest tidak boleh masuk repo atau dokumen publik.

Setelah UAT dinyatakan selesai:

1. Bekukan manifest.
2. Cocokkan jumlah manifest dengan `PDF_LEDGER`.
3. Hapus row UAT dari `RESPONDEN`, `LAYANAN_RESPONDEN`, `KEPUASAN`,
   `KEBUTUHAN_DATA`, `CATATAN`, dan `SUBMISSION_LOG` berdasarkan ID.
4. Hapus file PDF UAT dari Drive.
5. Tandai ledger UAT `VOID` atau hapus row ledger UAT sesuai kebijakan audit.
6. Jalankan `rebuildOutput()` untuk membangun output dari respons yang dipertahankan.
7. Verifikasi respons lama tetap ada dan tidak berubah.
8. Jangan menjalankan `resetTransactionData()`.
9. Jangan menurunkan counter.
10. Catat e-mail yang sudah terkirim sebagai artefak yang tidak dapat ditarik kembali.

## Tahap 10: Keputusan Hosting Pasca-UAT

Audit komputer kantor Windows + Docker:

- Windows edition dan virtualisasi.
- Docker Desktop/WSL2 dan hak administrator.
- RAM/CPU/disk aktual.
- Auto-start setelah reboot.
- Apakah komputer selalu menyala.
- Kebijakan IT dan firewall.
- Proxy dan akses Google API.
- Backup volume PostgreSQL dan n8n.
- Akses UI n8n dari jaringan internal.
- Apakah tersedia HTTPS publik.
- Apakah inbound port boleh dibuka.
- Kebutuhan monitoring dan pemulihan listrik/jaringan.

Pilihan:

| Host | Trigger yang mungkin | Catatan |
|---|---|---|
| Komputer kantor, tanpa HTTPS publik | Polling/sweeper Sheets | Tidak membuka port inbound |
| Komputer kantor, tunnel/domain resmi | Webhook HTTPS | Bergantung kebijakan IT dan uptime |
| Cloud/VPS kantor | Webhook HTTPS atau polling | Lebih cocok untuk uptime 24/7 |
| Cloud sementara | Webhook | Hanya jika disetujui untuk data pribadi |

Gunakan hasil UAT untuk membandingkan latency, penggunaan RAM, stabilitas render,
kemudahan backup, recovery setelah reboot, dan biaya operasional. Jangan memilih
hosting permanen hanya berdasarkan keberhasilan satu sesi UAT.

## Tahap 11: Test dan Release Gate

Perubahan logic mengikuti TDD:

1. Tambah test yang gagal.
2. Implementasi minimum.
3. Test hijau.
4. Jalankan `node tools/build.js`.
5. Jalankan `node tools/test.js` lagi setelah build.
6. Periksa generated diff.
7. Periksa tidak ada secret.
8. Baru push/deploy.

Test wajib mencakup:

- baseline 66 tetap lulus;
- payload tepat enam field;
- payload tanpa PII;
- known-answer HMAC;
- signed byte menjadi hex yang benar;
- SUCCESS baru mengirim satu webhook;
- duplicate tidak mengirim;
- gagal/invalid/BUSY tidak mengirim;
- output gagal tidak menggagalkan submit;
- release lock terjadi sebelum webhook;
- breaker membuka dan pulih;
- rating hanya integer 1-10;
- schema fixture tidak bergeser;
- migrator aman dijalankan dua kali;
- fungsi admin tidak menjadi RPC anonim.

Perintah release Apps Script tetap:

```bash
node tools/test.js
node tools/build.js
node tools/test.js
npx clasp push --force
npx clasp create-deployment --deploymentId <deployment-id-yang-sama> --description "survey form UAT PDF"
```

Selalu pertahankan deployment ID agar URL dan QR tidak berubah. Jangan melakukan
deployment tanpa checkpoint dan backup.

## Definition of Done

- Rencana tersanitasi tersimpan di dokumen ini.
- Baseline 66 uji dan test tambahan lulus setelah build; suite saat ini berjumlah 80 uji.
- VPS lolos gate Gotenberg tanpa restart core n8n/Postgres.
- PDF receipt, questionnaire, dan rekap terbentuk sesuai ukuran/halaman.
- Rata-rata laporan tetap skala 1-10.
- Payload webhook tidak membawa PII dan seluruhnya ditandatangani.
- Ledger mencegah file/e-mail ganda.
- Gagal laporan tidak menggagalkan submit.
- Sweeper dapat memulihkan respons tertinggal.
- Tanda terima dikirim ke pengisi selama UAT.
- Rekap UAT hanya dikirim ke e-mail pengelola.
- Seluruh respons dan file UAT dapat diidentifikasi melalui manifest.
- Cleanup UAT tidak menyentuh respons lama.
- Tidak ada `resetTransactionData()`.
- Counter respons tidak diturunkan.
- Hosting produksi belum diputuskan sebelum audit komputer kantor.
- Hasil UAT dan rekomendasi hosting tercatat.
