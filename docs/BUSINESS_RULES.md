# Rules Matrix — survey form 2026

Semua aturan di bawah dibaca langsung dari formulir cetak **form 26 — user-needs survey
Tahun 2026**. Kolom *Sumber* menyebut lokasi aturannya di formulir. Baris yang ditandai
**ASUMSI** tidak tertulis eksplisit di formulir dan harus dikonfirmasi ke penanggung jawab
sebelum produksi.

## 1. Kode internal

Kode ini adalah kontrak antara UI, rule engine, dan spreadsheet. Label boleh berubah; kode
tidak boleh, karena rule Blok III memakai kode, bukan teks.

### Blok I Rincian 4 — Jenis kelamin
| Kode | Label |
|---|---|
| 1 | Laki-laki |
| 2 | Perempuan |

### Blok I Rincian 5 — Pendidikan tertinggi yang ditamatkan
| Kode | Label |
|---|---|
| 1 | ≤ SLTA/Sederajat |
| 2 | D1/D2/D3 |
| 3 | D4/S1 |
| 4 | S2 |
| 5 | S3 |

### Blok I Rincian 6 — Umur
| Kode | Label |
|---|---|
| 1 | < 17 tahun |
| 2 | 17 - 25 tahun |
| 3 | 26 - 34 tahun |
| 4 | 34 - 44 tahun |
| 5 | 45 - 54 tahun |
| 6 | 55 - 65 tahun |
| 7 | > 65 tahun |

Label kode 3 dan 4 tumpang tindih pada umur 34 tahun. Itu apa adanya di formulir cetak, dan
saya salin tanpa koreksi. Memperbaikinya diam-diam akan membuat hasil aplikasi tidak
sebanding dengan hasil questionnaire kertas di kantor lain.

### Blok I Rincian 7 — Disabilitas
| Kode | Label |
|---|---|
| 1 | Ya |
| 2 | Tidak |

Jenis disabilitas: 1 Fisik, 2 Intelektual, 3 Mental, 4 Sensorik.

### Blok I Rincian 8 — Pekerjaan utama
| Kode | Label |
|---|---|
| 1 | Pelajar/Mahasiswa |
| 2 | Peneliti/Dosen |
| 3 | ASN/TNI/Polri |
| 4 | Pegawai BUMN/BUMD |
| 5 | Pegawai Swasta |
| 6 | Wiraswasta |
| 7 | Lainnya (isian) |

### Blok I section 9 — Kategori organization
| Kode | Label |
|---|---|
| 1 | Lembaga Negara |
| 2 | Kementerian & Lembaga Pemerintah |
| 3 | TNI/Polri/BIN/Kejaksaan |
| 4 | Pemerintah Daerah |
| 5 | Lembaga Internasional |
| 6 | Lembaga Penelitian & Pendidikan |
| 7 | BUMN/BUMD |
| 8 | Swasta |
| 9 | Lainnya (isian) |

### Blok I Rincian 10 — Pemanfaatan utama
| Kode | Label |
|---|---|
| 1 | Tugas Sekolah/Tugas Kuliah |
| 2 | Pemerintahan |
| 3 | Komersial |
| 4 | Penelitian |
| 5 | Lainnya (isian) |

### Blok I section 11 — Jenis layanan yang digunakan (boleh lebih dari satu)
| Kode | Label |
|---|---|
| 1 | Perpustakaan |
| 2 | Pembelian Produk Statistik Berbayar |
| 4 | Akses produk statistik pada Website Office |
| 8 | Konsultasi Statistik |
| 16 | Rekomendasi Kegiatan Statistik |

Kodenya deret 1-2-4-8-16, jadi pilihan ganda pada formulir kertas dijumlahkan menjadi satu
angka bitmask. Aplikasi menyimpan pilihan sebagai baris terpisah di `LAYANAN_RESPONDEN`
**dan** menyimpan hasil penjumlahannya di kolom `jenis_layanan_bitmask` pada `RESPONDEN`,
supaya angka pada spreadsheet dapat dicocokkan langsung dengan questionnaire kertas.

### Blok I Rincian 12 — Sarana memperoleh layanan (boleh lebih dari satu)
| Kode | Label |
|---|---|
| 1 | Pelayanan Statistik Terpadu (PST) datang langsung |
| 2 | Pelayanan Statistik Terpadu online (pst.bps.go.id) |
| 4 | Website Office / AllStats Office |
| 8 | Surat/E-mail |
| 16 | Aplikasi chat (WhatsApp, Telegram, ChatUs, dll.) |
| 32 | Lainnya (isian) |

### Blok III Kolom (3) — Status perolehan data
| Kode | Label |
|---|---|
| 1 | Ya, sesuai |
| 2 | Ya, tidak sesuai |
| 3 | Tidak diperoleh |
| 4 | Belum diperoleh |

### Blok III Kolom (4) — Jenis sumber data
Pilihan ganda: satu kebutuhan data boleh menyebut lebih dari satu jenis sumber, minimal satu.

| Kode | Label |
|---|---|
| 1 | Publikasi |
| 2 | Data Mikro |
| 3 | Peta Wilkerstat |
| 4 | Tabulasi Data |
| 5 | Tabel di Website |

Satu kebutuhan data tetap satu baris di `KEBUTUHAN_DATA`. Kode yang dipilih ditulis ke
`jenis_sumber_code` dipisah titik koma (`1;4`), labelnya ke `jenis_sumber_label` dipisah
titik koma dan spasi (`Publikasi; Tabulasi Data`). Pemisahnya bukan koma karena
`setValues()` akan membaca `1,4` sebagai angka desimal pada spreadsheet berlokal Indonesia.

### Blok III Kolom (7) — Digunakan untuk perencanaan/evaluasi pembangunan
| Kode | Label |
|---|---|
| 1 | Ya |
| 2 | Tidak |

## 2. Aturan kondisional

| # | Aturan | Kondisi | Sumber |
|---|---|---|---|
| R1 | Jenis disabilitas ditampilkan | Rincian 7 = `1` (Ya) | Blok I R7: "Jika YA, apa jenis disabilitas yang Anda miliki/dampingi?" |
| R2 | Isian pekerjaan lain | Rincian 8 = `7` | Blok I R8 |
| R3 | Isian kategori organization lain | section 9 = `9` | Blok I R9 |
| R4 | Isian pemanfaatan lain | Rincian 10 = `5` | Blok I R10 |
| R5 | Isian sarana lain | Rincian 12 memuat `32` | Blok I R12 |
| R6 | **Blok III ditampilkan** | section 11 memuat salah satu dari `1`, `2`, `4`, `8` | Judul Blok III: "Diisi jika jenis layanan yang digunakan selain rekomendasi kegiatan statistik (Blok I section 11 berisi salah satu kode 1, 2, 4, 8)" |
| R7 | Kolom (4)(5)(6) Sumber Data ditampilkan | Kolom (3) = `1` atau `2` | Header Blok III: "Diisi jika data sudah diperoleh (Kolom (3) berkode 1 atau 2)" |
| R8 | Kolom (7) Perencanaan/evaluasi ditampilkan | Kolom (3) = `1` atau `2` **dan** section 9 ∈ {`1`,`2`,`3`,`4`} | Header kolom (7): "Jika Blok I section 9 berkode 1, 2, 3, atau 4", di bawah payung "Diisi jika data sudah diperoleh" |
| R9 | Kolom (8) Kepuasan kualitas data ditampilkan | Kolom (3) = `1` atau `2` | Payung "Diisi jika data sudah diperoleh" — **ASUMSI**, lihat catatan |
| R10 | Teks indikator kepuasan nomor 8 disisipi sarana utama | Selalu, memakai sarana utama dari Rincian 12 | Blok II butir 8: "Data Office mudah diakses melalui sarana utama yang digunakan: …......... (sesuai Blok 1 Rincian 12)" |

### Catatan R8 dan R9

Pada formulir cetak, teks "Diisi jika data sudah diperoleh (Kolom (3) berkode 1 atau 2)"
membentang di atas kolom (4) sampai (8). Ketergantungan kolom (4)(5)(6) jelas. Untuk kolom
(7) dan (8) saya ikut menahannya pada syarat yang sama, dengan alasan: respondent tidak dapat
menilai kualitas data yang belum ia terima, dan tidak dapat menyatakan data itu dipakai untuk
perencanaan bila datanya belum ada.

Kalau penanggung jawab memutuskan kolom (8) tetap wajib meski data belum diperoleh, satu
baris di `shared/rules.js` yang berubah — bukan struktur aplikasinya.

## 3. Sarana utama

Formulir menulis "sarana utama yang digunakan" dalam bentuk tunggal, sementara Rincian 12
boleh diisi lebih dari satu. Formulir tidak menjelaskan cara memilihnya.

Keputusan aplikasi:

- satu sarana dipilih → sarana itu otomatis menjadi sarana utama, tanpa pertanyaan tambahan;
- lebih dari satu → muncul satu pertanyaan singkat "Mana yang paling sering digunakan?"
  yang hanya berisi sarana yang sudah dipilih.

Jawabannya disimpan di `RESPONDEN.sarana_utama_code` dan dipakai untuk menyusun kalimat
indikator kepuasan nomor 8. **ASUMSI** — pendekatan ini menambahkan satu pertanyaan yang
tidak ada di kertas; petugas boleh mematikannya lewat CONFIG `ASK_SARANA_UTAMA=FALSE`, dan
sarana utama akan diambil dari kode terkecil yang dipilih.

## 4. Kewajiban isian

| Field | Wajib | Dasar |
|---|---|---|
| Nama | Wajib (CONFIG `REQUIRE_NAMA`) | Keputusan penanggung jawab, 12 Agustus 2026 |
| E-mail | Wajib (CONFIG `REQUIRE_EMAIL`) | Keputusan penanggung jawab, 12 Agustus 2026; format tetap divalidasi |
| Nomor handphone | Wajib (CONFIG `REQUIRE_HP`) | Keputusan penanggung jawab, 12 Agustus 2026; formulir hanya mencatat "untuk keperluan survei" |
| Rincian 4, 5, 6, 7, 8, 9, 10 | Wajib | "Pilih salah satu jawaban" pada tiap rincian |
| section 11, 12 | Wajib minimal satu | Rincian inti yang menentukan Blok II dan Blok III |
| Nama organization | Tidak wajib | Tambahan aplikasi, tidak ada di kertas |
| 16 indikator Blok II | Wajib semua | Blok II tidak menyediakan opsi kosong |
| Isian "Lainnya" | Wajib bila opsi Lainnya dipilih | Formulir menyediakan titik-titik isian |
| Blok III minimal 1 baris | CONFIG `BLOK3_MIN_ITEMS`, default 1 | **ASUMSI** |
| Blok III kolom (4) | Wajib minimal satu bila kolom (3) berkode 1 atau 2 | Pilihan ganda atas permintaan pemeriksa, 13 Agustus 2026 |
| Blok IV kritik/saran | Tidak wajib | Formulir tidak mewajibkan |

## 5. Yang ditambahkan aplikasi di luar formulir

Semua tambahan berikut bersifat membantu pengisian, bukan mengubah pertanyaan:

- **Nama organization + autocomplete `MASTER_INSTANSI`.** Formulir hanya meminta kategori
  organization. Nama organization dipakai untuk mengisi kategori secara otomatis, dan disimpan
  sebagai data tambahan. Respondent tetap dapat mengubah kategori hasil autofill.
- **Autocomplete `MASTER_PRODUCTS` pada Blok III kolom (2)**, yang mengisi kolom (4)(5)(6)
  bila item dipilih dari master.
- **Pertanyaan sarana utama** seperti dijelaskan di bagian 3.
- **Jenis sumber data boleh lebih dari satu.** Formulir cetak menyediakan satu kotak kode
  pada kolom (4), tetapi satu kebutuhan data kerap dilayani dari beberapa sumber sekaligus
  — misalnya angka diambil dari publikasi lalu dirinci lewat tabulasi. Memaksa satu pilihan
  membuat respondent memilih yang paling mendekati dan sumber lain hilang dari catatan.
  Perubahan atas permintaan pemeriksa, 13 Agustus 2026.
- **Metadata teknis**: `response_id`, `submission_uuid`, waktu mulai/selesai, durasi, versi
  aplikasi. Tidak ada yang ditanyakan ke respondent.

## 6. Yang tetap harus dikonfirmasi sebelum produksi

1. Format nomor respondent final (`CONFIG.RESPONSE_ID_FORMAT`, sementara `SURVEY26-{WILAYAH}-{NNNNNN}`).
2. Kode wilayah kantor (`CONFIG.KODE_WILAYAH`).
3. Nama pencacah dan pemeriksa (`CONFIG.PENCACAH`, `CONFIG.PEMERIKSA`) — Blok Keterangan
   Pencacahan diisi petugas, bukan respondent.
4. R9: apakah kepuasan kualitas data tetap ditanyakan saat data belum diperoleh.
5. Apakah satu orang boleh mengisi lebih dari sekali.
6. Berapa lama draft lokal boleh bertahan pada perangkat kiosk (`CONFIG.DRAFT_TTL_HOURS`,
   sementara 12 jam).

Butir 1-3 dan 6 sudah berupa CONFIG, jadi jawabannya cukup diketik di spreadsheet. Butir 4
dan 5 menyentuh rule engine dan validasi.
