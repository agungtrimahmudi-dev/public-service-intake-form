# PRODUCT REQUIREMENTS DOCUMENT (PRD)
## survey form Digital — Web App user-needs survey 2026

**Dokumen:** Product Requirements Document  
**Versi:** 1.0  
**Tanggal:** 12 Agustus 2026  
**Status:** Draft siap implementasi  
**Platform utama:** Google Apps Script Web App  
**Penyimpanan:** Google Sheets  
**Target perangkat:** Smartphone, tablet/kiosk, desktop  
**Sumber acuan formulir:** user-needs survey (survey form) Tahun 2026 — formulir cetak yang diberikan sebagai referensi

---

# 1. Ringkasan Produk

survey form Digital adalah aplikasi web berbasis Google Apps Script yang mengubah formulir kertas **user-needs survey (survey form) Tahun 2026** menjadi pengalaman pengisian digital yang lebih ramah, profesional, responsif, dan terstruktur.

Tujuan utama produk bukan sekadar memindahkan formulir kertas ke layar, tetapi:

- mengurangi pengetikan berulang;
- menghilangkan kode-kode internal dari tampilan respondent;
- mengurangi kesalahan input;
- menampilkan pertanyaan hanya ketika relevan;
- memberikan autocomplete pada data yang dapat dikenali sistem;
- menyimpan data langsung ke Google Sheets;
- memisahkan data transaksi dengan data master;
- memungkinkan pengembangan dashboard dan reporting setelah form inti stabil.

Alur utama:

```text
Respondent
   ↓
Apps Script Web App
   ↓
UI Form + Validasi + Conditional Logic
   ↓
Smart Autocomplete / Master Data / Optional External API
   ↓
Apps Script Backend
   ↓
Google Sheets
```

---

# 2. Latar Belakang

Formulir survey form saat ini dirancang dalam format cetak. Dalam bentuk digital, struktur tersebut tidak ideal apabila hanya direplikasi 1:1 karena:

1. layout kertas cukup padat;
2. terdapat banyak pilihan berkode;
3. terdapat pertanyaan lanjutan yang hanya relevan pada kondisi tertentu;
4. terdapat 16 indikator kepuasan dengan skala 1–10;
5. Blok III bersifat berulang karena satu respondent dapat memiliki lebih dari satu kebutuhan data;
6. terdapat informasi yang sebenarnya dapat diisi otomatis oleh sistem;
7. petugas tidak seharusnya melakukan rekap ulang setelah respondent selesai mengisi.

Karena itu dipilih pendekatan **custom web form menggunakan Apps Script HTML Service**, bukan Google Forms biasa.

---

# 3. Tujuan Produk

## 3.1 Tujuan Utama

Membuat alur:

```text
Form kertas
→ pengisian manual
→ petugas membaca ulang
→ input ulang / rekap
→ spreadsheet
```

menjadi:

```text
Respondent
→ Web App
→ validasi otomatis
→ penyimpanan terstruktur
→ Spreadsheet
```

## 3.2 Target Keberhasilan

Produk dianggap berhasil apabila:

- respondent dapat mengisi survei tanpa perlu memahami kode internal formulir;
- respondent dapat menyelesaikan form dengan nyaman dari HP/tablet;
- pertanyaan yang tidak relevan tidak muncul;
- input berulang dapat dikurangi dengan autocomplete dan autofill;
- semua data penting tersimpan konsisten;
- satu submit hanya menghasilkan satu response ID;
- data siap dipakai untuk rekap atau reporting tanpa pengetikan ulang;
- petugas dapat menambahkan data master tanpa mengubah kode aplikasi.

---

# 4. Ruang Lingkup

## 4.1 Termasuk Dalam MVP

MVP mencakup:

- landing page;
- Blok I — Keterangan Respondent;
- Blok II — Kepuasan terhadap Pelayanan;
- Blok III — Kebutuhan Data;
- Blok IV — Catatan;
- progress indicator;
- navigasi Back / Next;
- validasi client-side;
- validasi server-side;
- conditional logic;
- dynamic/repeatable field untuk kebutuhan data;
- autocomplete master organization;
- autocomplete master produk Office;
- dukungan master buku;
- response ID otomatis;
- timestamp otomatis;
- anti-double-submit;
- autosave draft lokal;
- halaman review;
- halaman success;
- penyimpanan ke Google Sheets.

## 4.2 Tidak Termasuk Dalam MVP

Ditunda ke fase berikutnya:

- dashboard analitik lengkap;
- login admin kompleks;
- role-based access control tingkat lanjut;
- visualisasi statistik;
- integrasi BI;
- ekspor laporan kompleks;
- notifikasi WhatsApp;
- AI untuk mengubah jawaban respondent;
- klasifikasi otomatis kritik/saran menggunakan LLM;
- sinkronisasi ke database eksternal.

---

# 5. Jenis Pengguna

## 5.1 Respondent / Tamu

Pengguna utama yang mengisi survei.

Kebutuhan:

- cepat;
- tidak membingungkan;
- tidak melihat kode internal;
- tidak dipaksa mengetik data yang bisa dicari;
- mudah digunakan melalui layar sentuh.

## 5.2 Petugas

Pengguna internal yang bertanggung jawab terhadap pelaksanaan survei.

Kebutuhan:

- memastikan data tersimpan;
- mengetahui response ID;
- mengelola data master;
- melihat data hasil;
- kemudian hari dapat menggunakan dashboard.

## 5.3 Pemeriksa / Admin

Pada fase lanjutan dapat:

- memeriksa data;
- mengoreksi data master;
- mengekspor hasil;
- melihat statistik;
- mengatur konfigurasi aplikasi.

---

# 6. Prinsip UX

Aplikasi harus mengikuti prinsip berikut:

1. **Mobile-first**
2. **Touch-friendly**
3. **Satu kelompok pertanyaan per layar**
4. **Tidak menampilkan instruksi internal bila sistem bisa menanganinya**
5. **Tidak meminta respondent mengetik informasi yang sudah diketahui sistem**
6. **Pertanyaan lanjutan hanya muncul ketika relevan**
7. **Error harus menjelaskan masalah, bukan hanya menampilkan “invalid”**
8. **Tidak menghapus jawaban ketika pengguna kembali ke halaman sebelumnya**
9. **Proses submit harus terasa jelas**
10. **Tampilan harus terasa seperti aplikasi survei resmi, bukan Google Form**

---

# 7. Struktur Navigasi

Direkomendasikan menggunakan wizard bertahap:

```text
Landing
  ↓
Step 1 — Tentang Anda
  ↓
Step 2 — Layanan yang Digunakan
  ↓
Step 3 — Kepuasan Pelayanan
  ↓
Step 4 — Kebutuhan Data
  ↓
Step 5 — Kritik & Saran
  ↓
Review
  ↓
Submit
  ↓
Success
```

Progress indicator:

```text
●────●────●────○────○
60%
```

Jumlah step pada implementasi dapat disesuaikan agar tetap nyaman.

---

# 8. Landing Page

## 8.1 Konten

Landing page menampilkan:

- identitas visual Office;
- judul “user-needs survey 2026”;
- deskripsi singkat tujuan survei;
- informasi kerahasiaan jawaban;
- estimasi waktu pengisian;
- tombol **Mulai Survei**.

## 8.2 Komponen

```text
[Logo]

user-needs survey 2026

Bantu kami meningkatkan kualitas
pelayanan dan data Office.

Waktu pengisian sekitar 5–10 menit.
Jawaban Anda dijaga kerahasiaannya.

[ Mulai Survei ]
```

---

# 9. Blok I — Keterangan Respondent

## 9.1 Field Utama

Field yang direpresentasikan:

- Nama
- E-mail
- Nomor handphone
- Jenis kelamin
- Pendidikan tertinggi yang ditamatkan
- Umur
- Status disabilitas / pendamping penyandang disabilitas
- Jenis disabilitas bila relevan
- Pekerjaan utama
- Kategori organization
- Pemanfaatan utama hasil kunjungan / akses layanan
- Jenis layanan yang digunakan
- Sarana yang digunakan untuk memperoleh layanan

## 9.2 Nama

Komponen:

```text
Nama lengkap
[________________________________]
```

Validasi:

- trim whitespace;
- tidak boleh hanya berupa spasi;
- optional/required mengikuti keputusan final petugas sesuai implementasi resmi.

## 9.3 E-mail

```text
E-mail
[nama@email.com__________________]
```

Validasi:

- pemeriksaan format;
- tidak mengubah kapitalisasi secara destruktif;
- error inline.

## 9.4 Nomor Handphone

```text
Nomor handphone
[08______________________________]
```

Automation:

- trim;
- hapus spasi / karakter separator yang tidak perlu;
- normalisasi internal;
- format tampilan tetap user-friendly.

Contoh penyimpanan internal:

```text
081234567890
```

atau standar lain yang ditetapkan kemudian.

## 9.5 Jenis Kelamin

Gunakan card/radio besar:

```text
[ Laki-laki ]   [ Perempuan ]
```

Kode internal disimpan oleh backend, tetapi tidak perlu terlihat oleh respondent.

## 9.6 Pendidikan

Pilihan:

- ≤ SLTA/Sederajat
- D1/D2/D3
- D4/S1
- S2
- S3

## 9.7 Umur

Pilihan:

- < 17 tahun
- 17–25 tahun
- 26–34 tahun
- 34–44 tahun
- 45–54 tahun
- 55–65 tahun
- > 65 tahun

Catatan implementasi:
label mengikuti formulir sumber. Jika terdapat kebutuhan koreksi rentang umur resmi, perubahan harus dikonfirmasi terlebih dahulu dan tidak boleh dilakukan diam-diam oleh developer.

## 9.8 Disabilitas

Pertanyaan awal:

```text
Apakah Anda merupakan penyandang
disabilitas / pendamping penyandang disabilitas?

[ Ya ] [ Tidak ]
```

Jika **Tidak**:

- field jenis disabilitas disembunyikan;
- value jenis disabilitas dikosongkan.

Jika **Ya**:

tampilkan:

- Disabilitas Fisik
- Disabilitas Intelektual
- Disabilitas Mental
- Disabilitas Sensorik

## 9.9 Pekerjaan Utama

Pilihan:

- Pelajar/Mahasiswa
- Peneliti/Dosen
- ASN/TNI/Polri
- Pegawai BUMN/BUMD
- Pegawai Swasta
- Wiraswasta
- Lainnya

Jika `Lainnya` dipilih:

```text
Sebutkan pekerjaan
[________________________________]
```

## 9.10 Organization

Gunakan smart autocomplete.

Contoh:

```text
Nama organization
[Dinas pend______________________]

Saran:
- Dinas Pendidikan Kota Sample City
- Dinas Pendidikan Kabupaten Sample Regency
```

Fitur:

- debounce;
- minimum karakter pencarian;
- pencarian berdasarkan nama resmi;
- pencarian alias;
- manual fallback;
- selected item menyimpan `organization_id`;
- display tetap menggunakan nama resmi.

Jika tidak ditemukan:

```text
+ Organization tidak ditemukan
```

Kemudian tampil:

- Nama organization manual
- Kategori organization

## 9.11 Kategori Organization

Kategori mengikuti formulir:

- Lembaga Negara
- Kementerian & Lembaga Pemerintah
- TNI/Polri/BIN/Kejaksaan
- Pemerintah Daerah
- Lembaga Internasional
- Lembaga Penelitian & Pendidikan
- BUMN/BUMD
- Swasta
- Lainnya

Automation:

Jika organization ditemukan di `MASTER_INSTANSI`, kategori dapat diisi otomatis.

User tidak perlu memilih ulang kecuali:

- organization tidak ditemukan;
- data master belum memiliki kategori;
- petugas memutuskan kategori tetap perlu dikonfirmasi.

## 9.12 Pemanfaatan Utama

Pilihan:

- Tugas Sekolah/Tugas Kuliah
- Pemerintahan
- Komersial
- Penelitian
- Lainnya

Jika `Lainnya`:

- tampilkan field manual.

## 9.13 Jenis Layanan yang Digunakan

Multi-select.

Pilihan sumber:

- Perpustakaan
- Pembelian Produk Statistik Berbayar
- Akses produk statistik pada Website Office
- Konsultasi Statistik
- Rekomendasi Kegiatan Statistik

Kode internal tidak ditampilkan.

## 9.14 Sarana Memperoleh Layanan

Multi-select:

- PST datang langsung
- PST online
- Website Office / AllStats Office
- Surat/E-mail
- Aplikasi chat
- Lainnya

Jika `Lainnya`:

- tampilkan input manual.

---

# 10. Blok II — Kepuasan terhadap Pelayanan

## 10.1 Struktur

Terdapat 16 indikator kepuasan.

Skala:

```text
1 2 3 4 5 6 7 8 9 10
```

Label:

```text
Sangat tidak puas ← → Sangat puas
```

## 10.2 UX Rating

Gunakan tombol angka besar agar mudah disentuh.

Contoh:

```text
Informasi pelayanan tersedia dengan baik

[1] [2] [3] [4] [5]
[6] [7] [8] [9] [10]

Sangat tidak puas       Sangat puas
```

## 10.3 Indikator

Indikator harus mengikuti teks resmi formulir, antara lain:

1. informasi pelayanan tersedia melalui media elektronik maupun non-elektronik;
2. persyaratan pelayanan mudah dipenuhi/disiapkan;
3. prosedur/alur pelayanan mudah diikuti/dilakukan;
4. jangka waktu penyelesaian sesuai yang ditetapkan;
5. biaya pelayanan sesuai ketetapan;
6. produk pelayanan sesuai yang dijanjikan;
7. sarana dan prasarana memberikan kenyamanan;
8. data Office mudah diakses melalui sarana utama;
9. petugas/aplikasi pelayanan online merespons dengan baik;
10. petugas/aplikasi mampu memberikan informasi yang jelas;
11. fasilitas pengaduan PST mudah diakses;
12. tidak ada diskriminasi dalam pelayanan;
13. tidak ada pelayanan di luar prosedur/kecurangan pelayanan;
14. tidak ada penerimaan gratifikasi;
15. tidak ada pungutan liar;
16. tidak ada praktik percaloan.

## 10.4 Context Injection

Untuk indikator tentang akses melalui sarana utama, aplikasi dapat menyisipkan sarana yang sebelumnya dipilih user.

Contoh:

```text
Seberapa puas Anda terhadap kemudahan
mengakses data Office melalui Website Office / AllStats Office?
```

Catatan:
perubahan kalimat harus tetap menjaga makna pertanyaan sumber.

## 10.5 Kelengkapan

Jika ada rating yang belum dijawab:

- blok Next;
- scroll ke pertanyaan yang belum lengkap;
- highlight field;
- tampilkan pesan spesifik.

---

# 11. Blok III — Kebutuhan Data

## 11.1 Kondisi Tampil

Blok III hanya ditampilkan apabila kondisi jenis layanan sesuai dengan aturan pada formulir sumber.

Rule engine harus menentukan kondisi berdasarkan **ID/kode internal**, bukan teks label.

Contoh struktur:

```javascript
shouldShowBlockIII(selectedServiceCodes)
```

Aturan final harus dikunci berdasarkan formulir resmi sebelum produksi.

## 11.2 Repeatable Data Entry

Satu respondent dapat memiliki lebih dari satu kebutuhan data.

UI:

```text
Data #1

Data yang dibutuhkan/dikonsultasikan
[________________________________]

Status perolehan
[________________________________]

...

[ + Tambah kebutuhan data ]
```

Jangan membuat 10 baris kosong permanen seperti tabel kertas.

## 11.3 Data yang Dibutuhkan / Dikonsultasikan

Field manual + smart autocomplete.

Sumber pencarian:

1. `MASTER_PRODUCTS`
2. optional `MASTER_BUKU`
3. manual fallback

## 11.4 Status Data

Pilihan:

- Ya, sesuai
- Ya, tidak sesuai
- Tidak diperoleh
- Belum diperoleh

Kode disimpan internal.

## 11.5 Metadata Sumber Data

Jika data telah diperoleh sesuai rule sumber, tampilkan:

- Jenis Sumber Data
- Judul Sumber Data
- Tahun Sumber Data

Jenis sumber:

- Publikasi
- Data Mikro
- Peta Wilkerstat
- Tabulasi Data
- Tabel di Website

## 11.6 Metadata Autofill

Jika user memilih item dari master:

```text
Kota Sample City Dalam Angka 2026
```

sistem dapat mengisi:

```text
Jenis sumber : Publikasi
Judul        : Kota Sample City Dalam Angka
Tahun        : 2026
```

## 11.7 Pemanfaatan untuk Perencanaan/Evaluasi

Pertanyaan tampil hanya ketika kondisi resmi yang berkaitan dengan kategori organization terpenuhi.

Pilihan:

- Ya
- Tidak

Rule tersebut harus mengikuti referensi formulir sumber.

## 11.8 Tingkat Kepuasan Kualitas Data

Skala:

```text
1–10
```

Tampil hanya jika kondisi status perolehan sesuai dengan aturan sumber.

## 11.9 Hapus Item

Setiap item kebutuhan data dapat dihapus:

```text
[ Hapus Data Ini ]
```

Tetapi harus ada konfirmasi ringan jika item sudah berisi data.

---

# 12. Blok IV — Catatan

Field:

```text
Kritik dan saran terhadap produk dan
layanan data/informasi statistik Office

[                                      ]
[                                      ]
[                                      ]
```

Prinsip:

- simpan jawaban asli;
- jangan mengubah isi dengan AI;
- jangan melakukan paraphrase otomatis;
- karakter counter boleh digunakan.

Contoh:

```text
128 / 1000 karakter
```

---

# 13. Review Sebelum Submit

Sebelum submit, tampilkan summary:

```text
Periksa jawaban Anda

Tentang Anda                  ✓
Layanan yang digunakan        ✓
Kepuasan pelayanan            ✓
Kebutuhan data                ✓
Kritik & saran                ✓

[ Kembali ]        [ Kirim Survei ]
```

Jika section belum lengkap:

```text
Kepuasan pelayanan            ⚠ 2 belum dijawab
```

User dapat menekan section untuk kembali.

---

# 14. Submit

Saat user menekan submit:

1. tombol langsung disabled;
2. label berubah menjadi `Mengirim...`;
3. frontend membuat/menyertakan `submission_uuid`;
4. payload dikirim ke Apps Script;
5. backend melakukan validasi ulang;
6. backend mengecek idempotency;
7. response ID dibuat;
8. data ditulis secara terstruktur;
9. log dicatat;
10. backend mengembalikan status.

Jika sukses:

```text
✓ Survei berhasil dikirim

Nomor respons:
SURVEY26-000127
```

---

# 15. Anti Double Submit

## 15.1 Masalah

User dapat:

- klik tombol dua kali;
- mengalami internet lambat;
- browser melakukan retry;
- membuka kembali halaman setelah submit.

## 15.2 Solusi

Gunakan `submission_uuid`.

Contoh:

```text
b42b4a91-....-....
```

Backend memeriksa apakah UUID sudah pernah diproses.

Jika sudah:

- jangan tulis ulang data;
- kembalikan response ID lama.

---

# 16. Autosave Draft

## 16.1 Tujuan

Melindungi isian jika:

- browser refresh;
- tab tertutup;
- perangkat berpindah sementara;
- koneksi terganggu.

## 16.2 Penyimpanan

Untuk perangkat publik:

- gunakan `localStorage` atau `sessionStorage`;
- jangan langsung membuat record database setengah jadi.

## 16.3 Setelah Submit

Draft harus dihapus setelah server mengonfirmasi sukses.

## 16.4 Keamanan Kiosk

Untuk perangkat publik bersama:

- draft kadaluarsa otomatis;
- tombol “Mulai Baru” harus menghapus draft lama;
- jangan menampilkan jawaban respondent sebelumnya kepada respondent berikutnya.

---

# 17. Data Master

Master data digunakan untuk mengurangi input manual dan menjaga konsistensi.

Direkomendasikan:

```text
MASTER_INSTANSI
MASTER_BUKU
MASTER_PRODUCTS
MASTER_PETUGAS
MASTER_WILAYAH
CONFIG
```

---

# 18. MASTER_INSTANSI

## 18.1 Tujuan

- autocomplete;
- standardisasi nama;
- mapping kategori organization;
- menghindari variasi penulisan.

## 18.2 Schema

| Column | Type | Description |
|---|---|---|
| organization_id | string | ID unik |
| nama_resmi | string | Nama standar |
| alias | string | Alias/singkatan; dapat dipisah delimiter |
| kategori_kode | string/int | Kode kategori |
| kategori_nama | string | Label kategori |
| kab_kota | string | Wilayah |
| provinsi | string | Opsional |
| aktif | boolean | Status item |

Contoh:

```text
INS001 | Pemerintah Kota Sample City | Pemkot Sample City | 4 | Pemerintah Daerah | Sample City | Sample Province | TRUE
```

## 18.3 Search Behavior

Search mencocokkan:

- `nama_resmi`;
- `alias`;
- optional wilayah.

Ranking:

1. prefix match;
2. exact alias;
3. contains;
4. fuzzy ringan bila diperlukan nanti.

---

# 19. MASTER_BUKU

## 19.1 Tujuan

Menyimpan koleksi lokal yang benar-benar dimiliki atau relevan dengan perpustakaan.

API eksternal tidak boleh dianggap sebagai bukti bahwa buku tersedia secara lokal.

## 19.2 Schema

| Column | Type | Description |
|---|---|---|
| book_id | string | ID lokal |
| isbn10 | string | Opsional |
| isbn13 | string | Opsional |
| judul | string | Judul |
| subtitle | string | Opsional |
| penulis | string | Satu/lebih |
| penerbit | string | Metadata |
| tahun | int | Tahun |
| kategori | string | Opsional |
| lokasi_rak | string | Data lokal |
| jumlah_eksemplar | int | Opsional |
| tersedia | boolean | Data lokal |
| external_source | string | Mis. google_books |
| external_id | string | ID provider |
| aktif | boolean | Status |

## 19.3 Prinsip

Metadata publik dapat membantu mengisi:

- judul;
- penulis;
- penerbit;
- tahun;
- ISBN;
- kategori;
- thumbnail.

Tetapi field berikut harus berasal dari data lokal:

- lokasi rak;
- jumlah eksemplar;
- tersedia/tidak;
- status koleksi internal.

---

# 20. MASTER_PRODUCTS

## 20.1 Tujuan

Digunakan untuk autocomplete kebutuhan data / sumber data.

## 20.2 Schema

| Column | Type |
|---|---|
| produk_id | string |
| jenis_sumber | string |
| judul | string |
| tahun | int |
| wilayah | string |
| keyword | string |
| url_referensi | string |
| aktif | boolean |

Contoh:

```text
PRD001
Publikasi
Kota Sample City Dalam Angka
2026
Kota Sample City
baubau; kota; dalam angka
...
TRUE
```

---

# 21. MASTER_PETUGAS

Fase awal dapat kosong.

Schema:

| Column | Type |
|---|---|
| petugas_id | string |
| nama | string |
| role | string |
| kode_wilayah | string |
| aktif | boolean |

Keterangan:
detail autentikasi petugas diputuskan pada fase admin.

---

# 22. MASTER_WILAYAH

Opsional pada MVP tetapi struktur disiapkan.

Schema:

| Column | Type |
|---|---|
| wilayah_id | string |
| kode | string |
| nama | string |
| level | string |
| parent_id | string |
| aktif | boolean |

---

# 23. External Book Metadata Provider

## 23.1 Status

**Optional integration. Tidak menghambat development awal.**

## 23.2 Provider Abstraction

Aplikasi tidak boleh hard-code UI langsung ke satu API.

Gunakan konsep:

```text
BookSearchProvider
├── LocalSheetProvider
└── ExternalBookProvider
```

Mode konfigurasi:

```text
LOCAL
HYBRID
EXTERNAL
```

Rekomendasi produksi awal:

```text
HYBRID
```

dengan prioritas lokal.

## 23.3 Flow

```text
User mengetik
   ↓
Search MASTER_BUKU
   ↓
Ada hasil relevan?
   ├─ Ya → tampilkan
   └─ Tidak → optional external provider
                ↓
             metadata
```

## 23.4 API Key

Secret tidak boleh:

- ditaruh di HTML;
- ditaruh di JavaScript frontend;
- ditaruh di cell spreadsheet publik.

Gunakan server-side configuration / Apps Script Properties.

Placeholder:

```text
BOOK_API_PROVIDER=google_books
GOOGLE_BOOKS_API_KEY=<SET_IN_SCRIPT_PROPERTIES>
```

---

# 24. Autocomplete Component

Buat satu komponen generik:

```text
SmartAutocomplete
```

Digunakan untuk:

- Organization
- Produk Office
- Buku
- Wilayah
- Master lain

## 24.1 Feature

- debounce 400–500 ms;
- minimum 2–3 karakter;
- loading indicator;
- keyboard navigation;
- touch selection;
- clear selection;
- empty state;
- manual fallback;
- server-side query;
- maksimal hasil awal, misalnya 8–10 item.

## 24.2 Payload

Contoh:

```json
{
  "id": "INS001",
  "label": "Pemerintah Kota Sample City",
  "subtitle": "Pemerintah Daerah · Sample City",
  "metadata": {
    "kategori": "Pemerintah Daerah"
  }
}
```

---

# 25. Spreadsheet Database

Workbook:

```text
SURVEY_DATABASE
```

Sheets:

```text
RESPONDEN
LAYANAN_RESPONDEN
KEPUASAN
KEBUTUHAN_DATA
CATATAN
SUBMISSION_LOG

MASTER_INSTANSI
MASTER_BUKU
MASTER_PRODUCTS
MASTER_PETUGAS
MASTER_WILAYAH
CONFIG
```

---

# 26. RESPONDEN

Schema awal:

| Column |
|---|
| response_id |
| submission_uuid |
| created_at |
| started_at |
| completed_at |
| duration_seconds |
| nama |
| email |
| no_hp |
| jenis_kelamin_code |
| jenis_kelamin_label |
| pendidikan_code |
| pendidikan_label |
| umur_code |
| umur_label |
| disabilitas_status |
| disabilitas_jenis |
| pekerjaan_code |
| pekerjaan_label |
| pekerjaan_lain |
| organization_id |
| organization_nama |
| kategori_organization_code |
| kategori_organization_label |
| pemanfaatan_code |
| pemanfaatan_label |
| pemanfaatan_lain |
| petugas_id |
| kode_wilayah |
| app_version |

---

# 27. LAYANAN_RESPONDEN

Satu respondent dapat memiliki beberapa layanan/sarana.

Schema:

| Column |
|---|
| id |
| response_id |
| group_type |
| option_code |
| option_label |
| other_text |

`group_type`:

```text
JENIS_LAYANAN
SARANA_LAYANAN
```

---

# 28. KEPUASAN

Schema:

| Column |
|---|
| response_id |
| q01 |
| q02 |
| q03 |
| q04 |
| q05 |
| q06 |
| q07 |
| q08 |
| q09 |
| q10 |
| q11 |
| q12 |
| q13 |
| q14 |
| q15 |
| q16 |

Optional derived fields di fase reporting:

- average_score;
- answered_count.

Jangan simpan hasil turunan sebagai sumber utama bila dapat dihitung ulang.

---

# 29. KEBUTUHAN_DATA

Schema:

| Column |
|---|
| kebutuhan_id |
| response_id |
| urutan |
| nama_data |
| master_product_id |
| status_perolehan_code |
| status_perolehan_label |
| jenis_sumber_code |
| jenis_sumber_label |
| judul_sumber |
| tahun_sumber |
| digunakan_pembangunan |
| nilai_kualitas |
| source_type |
| created_at |

`source_type` contoh:

```text
MASTER_PRODUK
MASTER_BUKU
MANUAL
```

---

# 30. CATATAN

Schema:

| Column |
|---|
| response_id |
| kritik_saran |
| created_at |

---

# 31. SUBMISSION_LOG

Tujuan:

- idempotency;
- audit teknis;
- troubleshooting.

Schema:

| Column |
|---|
| submission_uuid |
| response_id |
| received_at |
| status |
| error_code |
| app_version |

Tidak menyimpan secret.

---

# 32. CONFIG

Digunakan untuk konfigurasi non-secret.

Contoh:

| key | value |
|---|---|
| APP_NAME | survey form Digital |
| APP_VERSION | 1.0.0 |
| SURVEY_YEAR | 2026 |
| BOOK_PROVIDER | HYBRID |
| AUTOCOMPLETE_LIMIT | 8 |
| AUTOSAVE_ENABLED | TRUE |

Secret tetap di Script Properties.

---

# 33. Response ID

Format sementara:

```text
SURVEY26-000001
```

atau:

```text
SURVEY26-{KODE_WILAYAH}-{RUNNING_NUMBER}
```

Format final harus disetujui petugas sebelum produksi.

Backend adalah satu-satunya pihak yang boleh menghasilkan response ID.

---

# 34. Keterangan Pencacahan

Bagian yang diisi petugas tidak ditampilkan sebagai bagian form respondent.

Data yang berhubungan dengan:

- pencacah;
- pemeriksa;
- kode wilayah;
- nomor urut;

harus dikelola oleh sistem/petugas.

Pada MVP dapat digunakan config statis bila perangkat hanya digunakan di satu lokasi.

Fase admin dapat menambahkan login atau mode setup.

---

# 35. Validation Strategy

Gunakan dua lapis validasi:

```text
Frontend Validation
        +
Backend Validation
```

Frontend untuk UX.

Backend sebagai sumber kebenaran.

Backend tidak boleh mempercayai payload frontend secara penuh.

---

# 36. Error Handling

## 36.1 Error Validasi

Contoh:

```text
Mohon pilih tingkat kepuasan untuk pertanyaan ini.
```

Bukan:

```text
Invalid input.
```

## 36.2 Error Server

Contoh:

```text
Jawaban belum berhasil dikirim.
Data Anda masih tersimpan di perangkat ini.

[ Coba Lagi ]
```

## 36.3 Error API Eksternal

Form utama tidak boleh gagal hanya karena API buku gagal.

Flow:

```text
External API error
→ fallback ke master lokal/manual
→ survei tetap dapat dilanjutkan
```

---

# 37. Performance

Target:

- landing tampil cepat pada koneksi kantor normal;
- autocomplete tidak melakukan request setiap keypress;
- data master dicache bila aman;
- tidak membaca seluruh spreadsheet besar untuk setiap pencarian;
- backend batch-write sebisa mungkin;
- hindari banyak `appendRow()` berulang dalam satu transaksi bila bisa menggunakan range write.

---

# 38. Security

## 38.1 Secrets

Dilarang menyimpan API key di:

- source frontend;
- HTML;
- browser;
- spreadsheet yang dapat dilihat respondent.

## 38.2 Data Respondent

- jangan expose sheet ID sensitif di UI bila tidak diperlukan;
- jangan mengembalikan dataset respondent ke client;
- response endpoint hanya mengembalikan data minimum;
- log tidak boleh menyimpan secret;
- validasi input sebelum penulisan.

## 38.3 Public Web App

Jika aplikasi dibuka tanpa login Google:

- endpoint harus dirancang seolah input berasal dari pihak tidak tepercaya;
- semua field divalidasi server-side;
- rate/abuse mitigation dapat ditambahkan bila nanti diperlukan.

---

# 39. Accessibility

Minimal:

- label input jelas;
- focus state terlihat;
- kontras cukup;
- tidak bergantung pada warna saja;
- area tombol cukup besar untuk sentuhan;
- keyboard navigation dasar;
- error terhubung ke field;
- font tidak terlalu kecil.

---

# 40. Responsive Design

Breakpoint sederhana:

```text
Mobile
Tablet
Desktop
```

## Mobile

- 1 column;
- tombol full width bila perlu;
- rating dapat wrap menjadi 2 baris.

## Tablet

- tetap fokus single-column untuk form;
- max-width agar tidak melebar.

## Desktop

- form berada di tengah;
- gunakan whitespace;
- jangan meniru tabel kertas secara penuh.

---

# 41. Visual Direction

Arah visual:

- bersih;
- resmi;
- modern;
- tidak berlebihan;
- identitas Office dapat diterapkan pada header dan aksen;
- card dengan border/shadow ringan;
- hierarchy tipografi jelas;
- progress bar konsisten.

Hindari:

- terlalu banyak warna;
- animasi berat;
- layout seperti spreadsheet;
- dropdown untuk semua pertanyaan;
- teks kode internal.

---

# 42. Project Structure Apps Script

Rekomendasi:

```text
/
├── Code.gs
├── Config.gs
├── Validation.gs
├── Repository.gs
├── MasterData.gs
├── SubmissionService.gs
├── BookProvider.gs
├── Utils.gs
│
├── index.html
├── app.js.html
├── styles.html
├── components.html
└── templates.html
```

Jika menggunakan `clasp`, source dapat dipecah lebih rapi di lokal.

---

# 43. Backend Responsibilities

## `Code.gs`

- `doGet()`
- entry point public web app.

## `SubmissionService.gs`

- validasi payload;
- idempotency;
- generate response ID;
- write transaction-like sequence;
- return result.

## `MasterData.gs`

- search organization;
- search produk;
- search buku;
- normalization.

## `BookProvider.gs`

- local provider;
- optional external provider.

## `Repository.gs`

- read/write spreadsheet;
- centralize sheet names;
- batch writes.

## `Validation.gs`

- validator server-side;
- conditional validation.

## `Config.gs`

- sheet IDs;
- non-secret config;
- property reader.

---

# 44. Frontend Responsibilities

## `index.html`

Shell utama.

## `app.js.html`

State form:

```text
currentStep
formData
validationErrors
loading
submitState
draftState
```

## `styles.html`

Responsive styling.

## Components

- Button
- TextInput
- ChoiceCard
- MultiSelect
- RatingScale
- SmartAutocomplete
- RepeatableDataCard
- ProgressBar
- ErrorMessage
- ReviewSection
- SuccessScreen

---

# 45. Form State

Contoh conceptual:

```javascript
{
  respondentt: {},
  services: [],
  channels: [],
  satisfaction: {},
  dataNeeds: [],
  notes: "",
  metadata: {
    startedAt: "",
    submissionUuid: ""
  }
}
```

State frontend bukan sumber kebenaran permanen.

Backend tetap melakukan validasi.

---

# 46. Conditional Logic Engine

Jangan menyebarkan banyak `if` acak di UI.

Gunakan rules terpusat.

Contoh conceptual:

```javascript
rules = {
  showDisabilityType: state => state.respondentt.disability === true,
  showOtherJob: state => state.respondentt.jobCode === "7",
  showBlockIII: state => /* official rule */,
  showQualityScore: item => /* official rule */
}
```

Keuntungan:

- mudah diuji;
- mudah direview;
- aturan bisnis tidak bercampur dengan markup.

---

# 47. Business Rules yang Harus Dikunci Sebelum Produksi

Beberapa rule sudah terlihat dari formulir, tetapi implementasi final harus diverifikasi dengan penanggung jawab:

1. format nomor respondent;
2. apakah seluruh field Blok I wajib;
3. penentuan “sarana utama” bila respondent memilih lebih dari satu;
4. condition final Blok III;
5. condition pertanyaan perencanaan/evaluasi pembangunan;
6. condition nilai kepuasan kualitas data;
7. apakah field `Lainnya` wajib setelah opsi Lainnya dipilih;
8. apakah respondent dapat mengubah jawaban setelah submit;
9. apakah satu nomor HP/e-mail boleh submit lebih dari sekali;
10. apakah survey digunakan dalam mode tablet bersama.

PRD tidak boleh menebak rule administratif yang belum dipastikan.

---

# 48. Reporting — Fase Lanjutan

Setelah form stabil:

- total respondent;
- respondent per hari;
- jenis layanan terbanyak;
- sarana pelayanan;
- rata-rata indikator kepuasan;
- distribusi nilai;
- daftar kebutuhan data;
- sumber data terbanyak;
- skor kualitas data;
- kritik/saran;
- export CSV/XLSX.

Dashboard **bukan bagian dari gate MVP**.

---

# 49. Fase Implementasi

## Phase 0 — Preparation

Deliverable:

- Google Spreadsheet dibuat;
- sheet schema dibuat;
- minimal sample master data;
- Apps Script project dibuat;
- config awal.

Input minimum untuk development:

- 5–10 organization;
- 5–10 produk Office;
- 5–10 buku bila dibutuhkan;
- data dummy petugas jika perlu.

**Gate:** environment siap.

---

## Phase 1 — Form Engine

Implement:

- landing;
- wizard;
- progress;
- Back/Next;
- Blok I;
- Blok II;
- Blok III;
- Blok IV;
- responsive;
- local state;
- validasi basic.

**Gate:**

- semua bagian formulir sumber dapat diisi;
- tidak ada data hilang saat navigasi;
- UI nyaman pada HP.

---

## Phase 2 — Business Rules

Implement:

- conditional disability;
- conditional Lainnya;
- conditional Blok III;
- conditional metadata;
- conditional quality rating;
- dynamic repeatable data needs;
- context injection.

**Gate:**

- pertanyaan yang tidak relevan tidak tampil;
- rule sesuai formulir yang telah diverifikasi.

---

## Phase 3 — Smart Input

Implement:

- MASTER_INSTANSI;
- autocomplete organization;
- auto kategori;
- MASTER_PRODUCTS;
- autocomplete produk;
- MASTER_BUKU;
- shared SmartAutocomplete.

**Gate:**

- input master dapat dicari;
- manual fallback selalu tersedia;
- data master tidak harus di-hardcode di source.

---

## Phase 4 — Submission Reliability

Implement:

- server validation;
- response ID;
- submission UUID;
- anti-double-submit;
- batch writes;
- submission log;
- error recovery;
- loading states;
- autosave draft.

**Gate:**

- retry tidak menggandakan data;
- failed submit tidak menghapus draft;
- sukses submit menghasilkan data konsisten.

---

## Phase 5 — External Metadata

Implement optional:

- external book provider;
- Script Properties;
- fallback;
- timeout handling;
- caching.

**Gate:**

- form tetap berfungsi jika provider eksternal gagal;
- secret tidak pernah dikirim ke client.

---

## Phase 6 — Field Testing

Uji menggunakan:

- HP Android;
- tablet bila tersedia;
- desktop;
- koneksi normal;
- koneksi lambat;
- browser refresh;
- double-click submit;
- back navigation;
- manual data not found;
- repeatable Blok III.

Target:

- minimal beberapa pengguna uji tanpa bantuan developer.

**Gate:**

Pengguna dapat menyelesaikan survei tanpa perlu dijelaskan langkah demi langkah oleh petugas.

---

## Phase 7 — Petugas/Admin

Setelah MVP stabil:

- mode petugas;
- response list;
- search;
- filter;
- status;
- correction flow bila diizinkan;
- export;
- configuration UI bila perlu.

---

## Phase 8 — Reporting

Implement:

- dashboard;
- agregasi;
- grafik;
- export;
- laporan periodik.

---

# 50. Acceptance Criteria MVP

MVP dinyatakan selesai jika semua kondisi berikut terpenuhi:

- [ ] Landing page berfungsi.
- [ ] Responsive pada HP.
- [ ] Semua field Blok I tersedia.
- [ ] Conditional disabilitas berfungsi.
- [ ] Opsi Lainnya memunculkan input manual.
- [ ] Jenis layanan multi-select berfungsi.
- [ ] Sarana layanan multi-select berfungsi.
- [ ] Seluruh 16 rating Blok II dapat diisi.
- [ ] Missing rating terdeteksi.
- [ ] Blok III mengikuti conditional rule.
- [ ] Kebutuhan data dapat ditambah lebih dari satu.
- [ ] Item kebutuhan data dapat dihapus.
- [ ] Metadata sumber mengikuti kondisi.
- [ ] Rating kualitas data mengikuti kondisi.
- [ ] Kritik/saran dapat diisi.
- [ ] Review page bekerja.
- [ ] Back tidak menghapus data.
- [ ] Draft tersimpan lokal.
- [ ] Refresh dapat memulihkan draft.
- [ ] Autocomplete organization bekerja.
- [ ] Manual organization tetap tersedia.
- [ ] Kategori organization dapat di-autofill.
- [ ] Autocomplete produk bekerja.
- [ ] Master buku dapat digunakan.
- [ ] Submit tervalidasi server-side.
- [ ] Response ID dibuat server-side.
- [ ] Double submit tidak menghasilkan duplikat.
- [ ] Data ditulis ke sheet yang benar.
- [ ] Satu respondent dapat memiliki banyak kebutuhan data.
- [ ] Error submit tidak menghilangkan draft.
- [ ] Success screen menampilkan response ID.
- [ ] Draft dibersihkan setelah sukses.
- [ ] API eksternal gagal tidak membuat survei gagal.
- [ ] Secret tidak muncul di frontend.

---

# 51. Test Cases Minimum

## Navigation

- next;
- back;
- refresh;
- reopen draft.

## Validation

- email invalid;
- HP kosong;
- rating terlewat;
- required conditional field;
- other without text.

## Conditional

- disability yes/no;
- services that show/hide Blok III;
- data obtained/not obtained;
- institution category rule.

## Dynamic

- add 1 need;
- add 5 needs;
- delete middle need;
- reorder behavior tidak diperlukan pada MVP.

## Autocomplete

- exact name;
- alias;
- no result;
- manual entry;
- slow response;
- external provider failure.

## Submit

- normal;
- double click;
- network retry;
- server error;
- duplicate UUID.

---

# 52. Data Preparation Sebelum Coding

Tidak perlu menyiapkan database lengkap.

Minimal:

## MASTER_INSTANSI

5–10 sample valid.

## MASTER_PRODUCTS

5–10 sample valid.

## MASTER_BUKU

5–10 sample jika modul buku akan diuji.

## API

Tidak wajib tersedia pada hari pertama.

Gunakan placeholder:

```text
BOOK_PROVIDER=LOCAL
```

Setelah key tersedia:

```text
BOOK_PROVIDER=HYBRID
```

---

# 53. Definition of Done

Produk dianggap **siap pilot** ketika:

1. seluruh isi formulir sumber dapat direpresentasikan;
2. rule resmi yang digunakan telah diverifikasi;
3. UX mobile layak;
4. data masuk ke schema yang benar;
5. tidak ada duplicate submit;
6. master data dapat diperbarui tanpa mengubah source;
7. aplikasi masih dapat digunakan tanpa API buku;
8. fallback manual tersedia;
9. petugas dapat memahami hasil spreadsheet;
10. beberapa pengguna uji dapat mengisi tanpa bantuan teknis.

---

# 54. Prioritas Eksekusi

Urutan prioritas:

```text
P0 — Correctness
P0 — Data integrity
P0 — Mobile usability
P0 — Official survey logic

P1 — Smart autocomplete
P1 — Autosave
P1 — Reliability

P2 — External metadata
P2 — Petugas/admin

P3 — Dashboard/reporting
P3 — Advanced integrations
```

---

# 55. Keputusan Arsitektur

## Dipilih

- Google Apps Script Web App
- HTML/CSS/JavaScript custom UI
- Google Sheets backend
- server-side Apps Script
- master data in Sheets
- optional external metadata provider
- local autosave
- normalized sheet structure

## Tidak Dipilih untuk MVP

- Google Forms sebagai UI utama
- database SQL eksternal
- React/Next.js frontend
- Firebase
- AI sebagai pengisi jawaban
- dashboard sebagai pekerjaan pertama

---

# 56. Risiko dan Mitigasi

## Risiko: Spreadsheet tumbuh besar

Mitigasi:

- separate sheets;
- batch operations;
- search master efisien;
- pertimbangkan database lain hanya jika skala benar-benar menuntut.

## Risiko: Apps Script quota

Mitigasi:

- cache;
- debounce autocomplete;
- minimalisasi server calls;
- jangan query external API setiap huruf.

## Risiko: API buku gagal

Mitigasi:

- local-first;
- manual fallback;
- API tidak menjadi dependency wajib form.

## Risiko: pengguna meninggalkan form

Mitigasi:

- autosave;
- progress;
- form dibagi per section.

## Risiko: duplikasi data

Mitigasi:

- submission UUID;
- idempotency backend;
- disable submit button.

## Risiko: aturan resmi salah diterjemahkan

Mitigasi:

- rules matrix;
- review bersama petugas sebelum production;
- jangan memperbaiki/menafsirkan formulir secara diam-diam.

---

# 57. Future Enhancements

Setelah versi awal stabil:

- QR code untuk akses survei;
- kiosk mode;
- admin dashboard;
- export Excel;
- PDF report;
- filter periode;
- analytics per layanan;
- notification internal;
- master data approval queue;
- audit correction;
- cache master;
- offline-capable PWA bila benar-benar diperlukan;
- integrasi API produk Office bila sumber resmi dan stabil tersedia;
- sinkronisasi koleksi perpustakaan bila terdapat sistem katalog resmi.

---

# 58. Pertanyaan yang Harus Dijawab Sebelum Production

Tidak menghambat coding awal, tetapi harus dipastikan sebelum rilis:

1. Apa format resmi nomor respondent?
2. Apa kode wilayah yang akan digunakan?
3. Siapa yang menentukan pencacah/pemeriksa?
4. Apakah form hanya digunakan di satu kantor?
5. Apakah link akan public tanpa login?
6. Apakah setiap field identitas wajib?
7. Bagaimana menentukan “sarana utama” bila multi-select?
8. Apakah kategori organization boleh autofill tanpa konfirmasi user?
9. Apakah user boleh submit berulang?
10. Apakah data setelah submit boleh diedit?
11. Apakah ada katalog buku existing dalam Excel/Spreadsheet?
12. Apakah ada master publikasi/produk Office existing?
13. Apakah admin memerlukan dashboard sejak pilot atau setelah pilot?
14. Berapa lama draft lokal boleh bertahan pada kiosk?
15. Apa aturan final Blok III yang telah dikonfirmasi penanggung jawab?

---

# 59. Rencana Eksekusi Pertama

Jika PRD disetujui, pekerjaan pertama:

### Task 1
Buat workbook `SURVEY_DATABASE`.

### Task 2
Buat seluruh sheet dan header schema.

### Task 3
Isi sample data:

```text
MASTER_INSTANSI     5–10 rows
MASTER_PRODUCTS   5–10 rows
MASTER_BUKU         optional 5–10 rows
```

### Task 4
Buat Apps Script project.

### Task 5
Bangun skeleton UI:

```text
Landing
→ Step 1
→ Step 2
→ Step 3
→ Step 4
→ Review
→ Success
```

### Task 6
Implement Blok I–IV tanpa external API.

### Task 7
Implement backend submission.

### Task 8
Implement master autocomplete.

### Task 9
Implement reliability.

### Task 10
Baru aktifkan external book metadata.

---

# 60. Kesimpulan

Strategi implementasi:

```text
FORM RESMI
    ↓
PRESERVE QUESTION LOGIC
    ↓
MODERN DIGITAL UX
    ↓
AUTOMATE KNOWN DATA
    ↓
VALIDATE
    ↓
NORMALIZED STORAGE
    ↓
REPORTING
```

Prinsip utama produk:

> **Sistem membantu respondent mengisi, tetapi tidak menjawab survei atas nama respondent.**

Dan:

> **Data yang sudah diketahui sistem tidak perlu diketik ulang oleh manusia.**

Untuk tahap awal, API eksternal bukan blocker. Master organization, produk Office, dan buku dapat dimulai dari beberapa sample row, sementara arsitektur provider dibuat sejak awal agar sumber data dapat diganti atau ditambah kemudian tanpa membongkar UI utama.
