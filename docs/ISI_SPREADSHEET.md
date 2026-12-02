# Isi spreadsheet SURVEY_DATABASE

Workbook berisi **15 tab**, bukan 6. Tab di Google Sheets menggulir ke samping, jadi yang
terlihat pertama biasanya hanya sebagian. Klik tanda panah di kiri bawah, atau klik ikon
daftar tab di sebelah tanda tambah, untuk melihat semuanya.

Lima belas tab itu terbagi tiga kelompok dengan peran yang sangat berbeda:

- **6 tab transaksi** — diisi aplikasi, jangan diketik manual.
- **6 tab master dan konfigurasi** — diisi petugas, tidak pernah ditulis aplikasi.
- **3 tab output** — `FORMULIR`, `REKAP`, dan `RINCIAN_DATA`, bentuk baca dari tab transaksi.

Memisahkan ketiganya membuat data master bisa diperbarui kapan saja tanpa risiko merusak
jawaban respondent yang sudah masuk, dan membuat tab yang dibuka sehari-hari tidak sama
dengan tab yang menyimpan data mentah.

**Kalau hanya ingin membaca jawaban seorang tamu, buka `FORMULIR`.** Dua belas tab pertama
adalah bentuk penyimpanan; tiga tab terakhir yang dibuat untuk dibaca orang.

---

## Kelompok 1 — Diisi aplikasi

Jangan mengetik apa pun di sini. Satu survei yang diselesaikan menghasilkan satu baris di
`RESPONDEN`, plus baris pendukung di tab lain yang semuanya dihubungkan oleh `response_id`.

### 1. RESPONDEN
Satu baris per respondent. Isinya identitas, jawaban Blok I, dan catatan teknis seperti waktu
mulai, waktu selesai, durasi pengisian, serta kode wilayah dan nama petugas dari CONFIG.

Kolom kode dan label ditulis berpasangan, misalnya `pendidikan_code` berisi `3` dan
`pendidikan_label` berisi `D4/S1`. Kode untuk diolah, label untuk dibaca manusia.

Ada juga `jenis_layanan_bitmask` dan `sarana_layanan_bitmask`. Itu penjumlahan kode pilihan
ganda, sama seperti yang ditulis petugas di questionnaire kertas. Memilih Perpustakaan (1) dan
Konsultasi Statistik (8) menghasilkan 9.

### 2. LAYANAN_RESPONDEN
section 11 dan 12 dipecah jadi satu baris per pilihan, karena satu respondent boleh memilih
lebih dari satu. Kolom `group_type` membedakan `JENIS_LAYANAN` dari `SARANA_LAYANAN`.

Bentuk ini yang membuat pertanyaan "layanan apa yang paling banyak dipakai" bisa dijawab
dengan pivot table biasa, tanpa memisah-misah angka bitmask.

### 3. KEPUASAN
Satu baris per respondent, dengan kolom `q01` sampai `q16` berisi nilai 1-10 untuk keenam
belas indikator Blok II. Urutan kolom sama persis dengan urutan pernyataan di questionnaire.

Rata-rata per indikator tinggal dihitung dengan `AVERAGE` per kolom.

### 4. KEBUTUHAN_DATA
Blok III. Satu baris per kebutuhan data, jadi satu respondent bisa punya beberapa baris.
Kolom `urutan` menandai Data #1, #2, dan seterusnya milik respondent yang sama.

Kolom sumber data, pertanyaan pembangunan, dan nilai kualitas akan kosong bila respondent
menjawab data belum atau tidak diperoleh. Kosong di situ berarti "memang tidak ditanyakan",
bukan "terlewat".

Jenis sumber data boleh dipilih lebih dari satu, dan tetap ditulis pada satu baris:
`jenis_sumber_code` berisi kode dipisah titik koma (`1;4`), `jenis_sumber_label` berisi
labelnya (`Publikasi; Tabulasi Data`). Pemisahnya titik koma, sama seperti kolom `keyword`,
supaya Sheets tidak membaca `1,4` sebagai angka desimal.

Untuk menghitung frekuensi per jenis sumber, pecah dulu kolom kode dengan
`SPLIT(A2;";")` lalu hitung hasilnya — jangan pivot kolom itu apa adanya, karena `1;4`
akan terhitung sebagai satu kategori tersendiri.

Kolom `source_type` menunjukkan asal isian: `MASTER_PRODUK` bila respondent memilih dari
daftar, `MASTER_BUKU` bila dari koleksi perpustakaan, `MANUAL` bila mengetik sendiri.
Kolom ini berguna untuk tahu seberapa sering master data sudah mencukupi.

### 5. CATATAN
Kritik dan saran Blok IV, satu baris per respondent yang mengisinya. Respondent yang
mengosongkannya tidak menghasilkan baris. Teks disimpan apa adanya, tidak pernah diringkas
atau diperbaiki sistem.

### 6. SUBMISSION_LOG
Catatan teknis tiap pengiriman: `submission_uuid`, `response_id`, waktu diterima, status
`SUCCESS` atau `FAILED`, dan lama proses.

Ini tab yang dibuka saat ada keluhan "sudah saya kirim tapi tidak masuk". Tab ini juga yang
membuat pengiriman ulang tidak menghasilkan baris ganda: sebelum menulis, aplikasi memeriksa
apakah UUID-nya sudah pernah tercatat.

---

## Kelompok 2 — Diisi petugas

### 7. MASTER_INSTANSI
Daftar organization untuk autocomplete. Kolom yang paling menentukan adalah `kategori_kode`,
karena kode itu mengisi kategori organization respondent secara otomatis, dan kategori itu pula
yang menentukan muncul-tidaknya pertanyaan perencanaan pembangunan di Blok III.

Kolom `alias` diisi singkatan yang biasa diketik orang, dipisah titik koma. Tanpa alias,
mengetik "bappeda" tidak akan menemukan "Badan Perencanaan Pembangunan Daerah Kota Sample City".

### 8. MASTER_PRODUCTS
Daftar publikasi dan tabel untuk autocomplete di Blok III. Saat respondent memilih dari sini,
jenis sumber, judul, dan tahun terisi otomatis.

Kolom `keyword` berisi kata yang mungkin diketik respondent, dipisah titik koma. Ini yang
membuat "penduduk" menemukan "Jumlah Penduduk Menurut Kecamatan" meski respondent tidak hafal
judul resminya.

### 9. MASTER_BUKU
Koleksi perpustakaan. Opsional. Kalau diisi, koleksinya ikut muncul saat respondent mengetik
kebutuhan data, lengkap dengan status tersedia atau tidak.

Kolom `lokasi_rak`, `jumlah_eksemplar`, dan `tersedia` hanya boleh berasal dari catatan
perpustakaan sendiri. Metadata dari katalog luar tidak pernah membuktikan bukunya ada di rak.

### 10. MASTER_PETUGAS
Belum dipakai. Disiapkan untuk fase petugas, ketika kantor perlu tahu siapa yang bertugas
pada tiap respons. Boleh dibiarkan kosong.

### 11. MASTER_WILAYAH
Belum dipakai. Disiapkan bila nanti perlu memilah respons per kecamatan atau kelurahan.
Boleh dibiarkan kosong.

### 12. CONFIG
Pengaturan aplikasi dalam bentuk pasangan `key` dan `value`. Ini satu-satunya tempat
mengubah perilaku aplikasi tanpa menyentuh kode.

Setelah mengubah apa pun di sini, jalankan `clearConfigCache` dari editor Apps Script.
Tanpa itu, nilai lama masih dipakai sampai 10 menit.

Kolom `keterangan` sudah menjelaskan tiap knob. Yang paling sering disentuh:

| key | Untuk apa |
|---|---|
| `KODE_WILAYAH` | Ikut membentuk response number |
| `PENCACAH`, `PEMERIKSA` | Blok Keterangan Pencacahan |
| `REQUIRE_NAMA`, `REQUIRE_EMAIL`, `REQUIRE_HP` | Wajib atau tidaknya identitas |
| `DRAFT_TTL_HOURS` | Umur draft di perangkat, penting untuk tablet bersama |
| `BLOK3_MIN_ITEMS` | Minimal baris kebutuhan data saat Blok III tampil |

---

## Kelompok 3 — Tab output

Dua tab ini yang dibuka sehari-hari. Isinya turunan: ditulis aplikasi setiap kali ada
kiriman masuk, dan bisa dibangun ulang kapan saja dari tab transaksi. Menghapus barisnya
tidak menghilangkan data apa pun.

Judul kolomnya bahasa manusia, isinya label saja — tidak ada kode, tidak ada kolom kembar
kode dan label, tidak perlu menyatukan lima tab lewat `response_id`.

### 13. FORMULIR
Questionnaire form 26 yang sudah terisi, satu blok per tamu, dibaca dari atas ke bawah persis
seperti formulir kertas: Blok I keterangan respondent, Blok II enam belas pernyataan
kepuasan lengkap dengan bunyinya, Blok III kebutuhan data, Blok IV catatan, lalu Keterangan
Pencacahan. Sekitar 50 baris per tamu.

Ini bukan ringkasan. Seluruh isi jawaban ada di sini, termasuk pernyataan Blok II satu per
satu — bukan hanya rata-ratanya.

Pertanyaan yang aturannya menyembunyikan tidak dicetak sama sekali, sama seperti petugas
melewatinya di kertas. Yang muncul tapi tidak dijawab dibiarkan kosong. Blok III yang tidak
berlaku dinyatakan terang-terangan, bukan dikosongkan diam-diam.

Blok tamu terbaru ada di paling bawah — tekan `Ctrl` + `End`. Untuk mencari tamu tertentu,
`Ctrl` + `F` lalu ketik response numbernya.

Tab ini memang menumpuk: seratus tamu berarti sekitar 5.400 baris, lima ratus tamu sekitar
27.000 baris. Google Sheets sanggup jauh di atas itu, dan aplikasi menambah baris kisi
sendiri sebelum menulis. Untuk melihat banyak tamu sekaligus, `REKAP` yang dipakai — di sana
satu tamu tetap satu baris.

Kolom A menyimpan response number di setiap baris dan sengaja disembunyikan; itu yang membuat
satu blok bisa dihapus dan ditulis ulang utuh. Jangan dihapus kolomnya.

### 14. REKAP
Satu baris per tamu — bentuk tabel dari isi yang sama, untuk menyaring, mengurutkan, dan
menghitung. Waktu isi, durasi, identitas, organization, layanan dan sarana yang dipakai,
rata-rata kepuasan, indikator dengan nilai terendah beserta bunyi pertanyaannya, ringkasan
kebutuhan data, dan kritik saran.

Di sini Blok II memang dipadatkan jadi rata-rata dan indikator terendah. Untuk melihat
keenam belas nilainya satu per satu, buka `FORMULIR`.

Kolom **Indikator Terendah** adalah pintu masuk perbaikan layanan: langsung menunjuk
pernyataan mana yang paling rendah dinilai tamu itu, tanpa membuka questionnaire.

Nomor handphone dan e-mail sengaja tidak ikut di tab ini. `REKAP` yang paling sering
dibagikan dan di-screenshot, sementara kontaknya tetap ada di `FORMULIR` dan `RESPONDEN`
bila memang perlu ditindaklanjuti.

### 15. RINCIAN_DATA
Satu baris per kebutuhan data, jadi satu tamu bisa punya beberapa baris. Untuk menjawab
"data apa saja yang diminta bulan ini" dan "mana yang belum bisa dipenuhi", cukup pasang
filter di tab ini.

Kolom **Cara Mengisi** menunjukkan apakah tamu memilih dari daftar produk Office atau mengetik
sendiri. Kalau "Ketik sendiri" mendominasi, itu tanda `MASTER_PRODUCTS` perlu ditambah.

### Kalau isinya terlihat tidak sinkron
Jalankan `rebuildOutput` dari editor Apps Script. Fungsi itu menulis ulang ketiga tab dari
awal berdasarkan tab transaksi, dan aman diulang berapa kali pun.

---

## Cara membaca hasilnya nanti

Untuk kebutuhan sehari-hari, tiga tab output sudah cukup. Yang di bawah ini untuk olahan
yang lebih dalam; semua tab transaksi disatukan lewat `response_id`.

- **Rata-rata kepuasan per indikator** — `AVERAGE` tiap kolom `q01`-`q16` di KEPUASAN.
- **Layanan paling banyak dipakai** — pivot LAYANAN_RESPONDEN, filter `group_type` =
  `JENIS_LAYANAN`, hitung `option_label`.
- **Data yang paling sering diminta** — pivot KEBUTUHAN_DATA pada `nama_data`.
- **Organization yang paling sering datang** — pivot RESPONDEN pada `organization_nama`.
- **Berapa yang mengetik manual** — pivot KEBUTUHAN_DATA pada `source_type`. Kalau `MANUAL`
  mendominasi, berarti MASTER_PRODUCTS perlu ditambah.
