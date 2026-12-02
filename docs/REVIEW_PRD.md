# Kajian Kelayakan PRD — survey form Digital v1.0

Dokumen ini menilai [`PRD_SURVEY_Digital_AppsScript.md`](PRD_SURVEY_Digital_AppsScript.md) terhadap formulir sumber
**form 26 — user-needs survey Tahun 2026**, lalu mencatat apa yang saya ubah atau kunci
sebelum implementasi dimulai.

**Putusan: layak dieksekusi.** PRD sudah menetapkan arsitektur, schema penyimpanan, urutan
fase, dan acceptance criteria yang bisa diuji. Yang kurang bukan struktur, melainkan enam
detail yang PRD sendiri sengaja tunda. Lima di antaranya ternyata tertulis eksplisit di
formulir dan bisa langsung dikunci; satu memang keputusan administratif dan saya jadikan
CONFIG, bukan penghalang.

## Yang sudah kuat

**Pemisahan data transaksi dan data master.** Enam sheet transaksi plus lima sheet master
membuat kebutuhan data satu respondent bisa lebih dari satu baris tanpa merusak struktur, dan
petugas bisa menambah organization baru tanpa menyentuh kode. Ini keputusan yang paling
menentukan umur aplikasi.

**Idempotency lewat `submission_uuid`.** Apps Script Web App berjalan di atas koneksi yang
tidak bisa dipercaya, terutama dari HP di area layanan. `submission_uuid` plus
`SUBMISSION_LOG` adalah cara paling murah untuk menjamin satu respondent = satu baris.

**Rule engine terpusat.** PRD melarang `if` bertebaran di markup. Karena rule Blok III
bergantung pada kombinasi section 9 dan section 11, keputusan ini yang membuat aturan resmi
bisa direview petugas tanpa membaca kode UI.

**Larangan menafsirkan formulir diam-diam.** PRD menyebut ini dua kali. Saya perlakukan
sebagai aturan keras: setiap penyimpangan tercatat di `docs/BUSINESS_RULES.md` dengan
penanda ASUMSI.

## Yang saya kunci dari formulir

PRD menyebut aturan berikut "harus diverifikasi". Formulir cetaknya sudah menyebutkan secara
eksplisit, jadi tidak perlu menunggu:

| Butir PRD | Status setelah membaca formulir |
|---|---|
| §11.1 kondisi tampil Blok III | Terkunci: section 11 memuat kode 1, 2, 4, atau 8 |
| §11.7 kondisi pertanyaan perencanaan/evaluasi | Terkunci: section 9 berkode 1, 2, 3, atau 4 |
| §11.5 kondisi metadata sumber data | Terkunci: kolom (3) berkode 1 atau 2 |
| §9.13 dan §9.14 kode jenis layanan dan sarana | Terkunci: deret bitmask 1-2-4-8-16 dan 1-2-4-8-16-32 |
| §10.3 teks 16 indikator | Terkunci: disalin persis dari Blok II |

Satu yang tersisa: §11.8 kepuasan kualitas data. Payung "diisi jika data sudah diperoleh"
pada formulir membentang sampai kolom itu, tetapi tidak ada kalimat khusus untuknya. Saya
ikutkan pada syarat yang sama dan tandai sebagai ASUMSI.

## Koreksi terhadap PRD

**1. Kode jenis layanan dan sarana adalah bitmask, bukan nomor urut.**
PRD §9.13 dan §9.14 menampilkan kedua daftar sebagai pilihan biasa. Di formulir, kodenya
1-2-4-8-16 justru supaya pilihan ganda bisa dijumlahkan jadi satu angka. Implementasi
menyimpan kedua bentuk: baris normal di `LAYANAN_RESPONDEN` untuk analisis, dan kolom
bitmask di `RESPONDEN` supaya angkanya bisa dicocokkan langsung dengan questionnaire kertas.
Tanpa ini, entri digital dan entri kertas tidak sebanding.

**2. "Sarana utama" perlu jawaban, bukan tebakan.**
PRD §10.4 meminta teks indikator ke-8 disisipi sarana yang dipilih, tetapi Rincian 12 boleh
lebih dari satu. Aplikasi menanyakan satu pertanyaan singkat hanya ketika respondent memilih
lebih dari satu sarana. Ini menambah pertanyaan di luar kertas, jadi bisa dimatikan lewat
CONFIG.

**3. Label umur 26-34 dan 34-44 tumpang tindih.**
Ini salah cetak pada formulir sumber. PRD §9.7 sudah benar menyuruh mempertahankannya. Saya
salin apa adanya dan mencatatnya, karena mengoreksi diam-diam akan membuat hasil kantor ini
tidak sebanding dengan kantor lain.

**4. Nama organization tidak ada di formulir.**
PRD §9.10 memperkenalkan autocomplete organization. Formulir hanya menanyakan kategori. Fitur ini
tetap dibangun karena tujuannya mengurangi salah pilih kategori, tetapi statusnya tambahan
aplikasi: kategori hasil autofill selalu bisa diubah respondent, dan nama organization tidak
pernah menjadi syarat submit.

**5. Blok Keterangan Pencacahan tidak boleh jadi field respondent.**
PRD §34 sudah menyatakannya. Implementasi mengambil pencacah, pemeriksa, dan kode wilayah
dari CONFIG, dan nomor urut dari penghitung server.

**6. Struktur file PRD §42 saya ubah sedikit.**
PRD memisahkan `Validation.gs` dan aturan kondisional di frontend. Kalau aturan ditulis dua
kali, cepat atau lambat keduanya berbeda. Definisi survei dan rule engine saya taruh di satu
berkas `shared/`, lalu disalin apa adanya ke sisi server (`.gs`) dan sisi klien (`.html`)
oleh `tools/build.js`. Satu sumber kebenaran, dua target, dan bisa diuji di Node tanpa
membuka Apps Script.

## Risiko yang PRD belum sebut

**Concurrency pada penomoran response ID.** Dua submit bersamaan bisa mendapat nomor urut
sama. Implementasi memakai `LockService` dengan batas tunggu, dan nomor urut disimpan di
Script Properties, bukan dihitung dari jumlah baris sheet.

**Batas 6 menit eksekusi Apps Script.** Tidak mengganggu satu submit, tetapi mematikan ide
membaca seluruh sheet master pada tiap ketikan autocomplete. Master data dibaca sekali lalu
disimpan di `CacheService` selama 10 menit.

**Draft di perangkat bersama.** PRD §16.4 menyebut risikonya. Implementasi memberi draft masa
berlaku (default 12 jam) dan menghapusnya saat layar sukses ditutup atau tombol "Mulai Baru"
ditekan.

## Yang tetap butuh keputusan petugas

Tujuh butir tercantum di bagian akhir `docs/BUSINESS_RULES.md`. Empat di antaranya cukup
diketik di sheet CONFIG. Tiga sisanya menyentuh rule engine, dan aplikasi tetap bisa dipakai
pilot sebelum jawabannya turun.
