# Checklist sebelum produksi — survey form Digital 2026

Aplikasi sudah terpasang dan jalur tulisnya sudah diuji di spreadsheet sungguhan. Yang
tersisa adalah pekerjaan yang tidak bisa diselesaikan dari sisi kode: keputusan
administratif, data kantor yang sebenarnya, dan satu uji lapangan oleh manusia.

Tautan project ada di `DEPLOYMENT.local.md` di akar repo (tidak ikut ter-commit).

Urutannya disusun supaya yang paling menentukan dikerjakan lebih dulu. Butir bertanda
**BLOKIR** harus beres sebelum tautan disebar ke respondent.

---

## 1. Akun pemilik — diputuskan: tetap dulu, pindah menyusul

Pilot berjalan di akun Google pribadi yang dipakai saat pemasangan. Keputusan itu diambil
sadar dan tidak menghalangi survei berjalan.

Yang perlu dilakukan sekarang hanya satu: bagikan spreadsheet `SURVEY_DATABASE 2026` ke akun
kantor sebagai **Editor**. Dengan begitu data tetap terbaca petugas lain bila akun pemilik
tidak tersedia, tanpa memindahkan apa pun.

Rencana pemindahan penuh ke akun institusi ada di
[RENCANA_PINDAH_AKUN.md](RENCANA_PINDAH_AKUN.md), lengkap dengan urutan langkah, apa yang
ikut serta, dan apa yang tidak.

---

## 2. SELESAI — Isi sheet CONFIG

Ketiga nilai sudah terisi dan diverifikasi langsung dari spreadsheet pada 17 Agu 2026.

| key | Isi dengan | Status | Akibat bila dibiarkan kosong |
|---|---|---|---|
| `KODE_WILAYAH` | `7472` | terisi `7472` | Nomor respons jadi `SURVEY26-000001`, tanpa segmen wilayah |
| `PENCACAH` | Nama petugas pencacah | terisi `Agung` | Kolom `pencacah` di sheet RESPONDEN kosong |
| `PEMERIKSA` | Nama petugas pemeriksa | terisi `Agung` | Kolom `pemeriksa` kosong |

Empat baris pertama di RESPONDEN (`SURVEY26-000001` s.d. `000004`) terlanjur memakai nomor tanpa
segmen wilayah karena dikirim sebelum CONFIG terisi. Kiriman berikutnya sudah berbentuk
`SURVEY26-7472-NNNNNN`.

### Dari mana kode wilayah diambil

`7472` adalah kode Office Kota Bau-Bau. Sumbernya daftar resmi alamat kantor Office di PPID Office,
yang mencantumkan `7472  Office Kota Bau-Bau, Jl. Sample District No. 52, bps7472@bps.go.id`. Kode yang
sama muncul pada alamat surel dinas kantor, jadi gampang dicocokkan ulang kapan saja.
Provinsi Sample Province berkode `7400`.

Satu hal yang perlu dicocokkan sendiri: jumlah kotak isian **Kode Wilayah** pada Blok
Keterangan Pencacahan di questionnaire cetak. Bila kotaknya empat, `7472` masuk apa adanya. Bila
pedoman pencacahan tahun ini memakai format lain, ikuti pedoman itu — nilai CONFIG ini
sengaja dibiarkan bebas teks supaya bisa mengikuti.

### Dari mana nama pencacah dan pemeriksa diambil

Keduanya berasal dari penugasan kantor, bukan dari sistem. Pada survey form kertas, kolom itu diisi
petugas yang mewawancarai dan petugas yang memeriksa hasilnya. Karena versi digital diisi
sendiri oleh respondent, isi dengan nama petugas PST yang bertanggung jawab atas pelaksanaan
survei pada periode ini.

Nilai ini statis untuk seluruh respons. Kalau petugas PST bergilir dan kantor perlu tahu
siapa yang bertugas pada tiap respons, itu pekerjaan fase petugas, bukan sesuatu yang bisa
diselesaikan lewat CONFIG.

Setelah menyimpan, buka editor Apps Script, pilih fungsi `clearConfigCache`, lalu Run.
Tanpa langkah itu nilai lama masih dipakai sampai 10 menit.

Knob lain di CONFIG sudah punya nilai wajar dan tidak perlu disentuh. Penjelasan tiap knob
ada di kolom `keterangan` pada sheet yang sama.

---

## 3. BLOKIR — Periksa dan lengkapi data master

Kantornya memang regional office, jadi master bawaan bukan data contoh yang harus dibuang —
isinya sudah organization dan publikasi wilayah ini. Pekerjaannya bukan mengganti, melainkan
memeriksa lalu menambah.

### Yang wajib diperiksa: kolom `kategori_kode` di MASTER_INSTANSI

Kolom ini mengisi kategori organization respondent secara otomatis, dan kategori itu pula yang
memutuskan muncul-tidaknya pertanyaan perencanaan pembangunan di Blok III. Salah kode berarti
respondent mendapat pertanyaan yang salah.

Sepuluh baris bawaan dan kodenya:

| organization_id | Organization | kategori_kode | Kategori |
|---|---|---|---|
| INS001 | Pemerintah Kota Sample City | 4 | Pemerintah Daerah |
| INS002 | Dinas Pendidikan dan Kebudayaan Kota Sample City | 4 | Pemerintah Daerah |
| INS003 | Badan Perencanaan Pembangunan Daerah Kota Sample City | 4 | Pemerintah Daerah |
| INS004 | Universitas Dayanu Ikhsanuddin | 6 | Lembaga Penelitian & Pendidikan |
| INS005 | Universitas Muhammadiyah Sample Regency | 6 | Lembaga Penelitian & Pendidikan |
| INS006 | Bank Rakyat Indonesia Cabang Sample City | 7 | BUMN/BUMD |
| INS007 | Ministry of Religious Affairs Office Kota Sample City | 2 | Kementerian & Lembaga Pemerintah |
| INS008 | Kepolisian Resor Sample City | 3 | TNI/Polri/BIN/Kejaksaan |
| INS009 | PT Pelabuhan Indonesia Cabang Sample City | 8 | Swasta |
| INS010 | Dewan Perwakilan Rakyat Daerah Kota Sample City | 1 | Lembaga Negara |

Baris yang paling layak diperdebatkan adalah INS010: DPRD kabupaten/kota bisa dibaca sebagai
Lembaga Negara maupun Pemerintah Daerah, tergantung tafsir pedoman. **Diputuskan kode `1`
(Lembaga Negara)** dan sudah terpasang di MASTER_INSTANSI. Pertahankan konsisten untuk baris
DPRD lain yang menyusul.

Hapus baris yang organizationnya tidak pernah datang ke PST, atau ubah `aktif` menjadi `FALSE`
untuk menyembunyikannya tanpa kehilangan riwayat.

### Yang perlu ditambah

Tambahkan organization yang paling sering datang ke PST tetapi belum terdaftar. Target praktis
20-30 baris. Daftar ini memang dirancang tumbuh sambil survei berjalan, karena respondent
selalu bisa mengetik manual bila organizationnya belum ada.

| Kolom | Catatan |
|---|---|
| `organization_id` | Bebas, asal unik. Lanjutkan pola `INS011`, `INS012` |
| `nama_resmi` | Nama yang ingin muncul konsisten di laporan |
| `alias` | Singkatan yang biasa diketik orang, pisahkan dengan titik koma |
| `kategori_kode` | Angka 1-9 sesuai section 9, lihat `BUSINESS_RULES.md` |
| `kategori_nama` | Label kategori, untuk dibaca manusia |
| `aktif` | `TRUE`, atau `FALSE` untuk menyembunyikan tanpa menghapus |

`MASTER_PRODUCTS` berisi sepuluh publikasi dan tabel Kota Sample City. Tambahkan yang paling
sering diminta di loket. Kolom `jenis_sumber_kode` diisi 1 Publikasi, 2 Data Mikro,
3 Peta Wilkerstat, 4 Tabulasi Data, 5 Tabel di Website. Kolom `keyword` berisi kata yang
mungkin diketik respondent, dipisah titik koma — itulah yang membuat pencarian menemukan
publikasi meski respondent tidak hafal judul resminya.

`MASTER_BUKU` opsional, hanya bila perpustakaan ingin koleksinya ikut muncul.

Setelah mengubah master, jalankan `clearConfigCache` lagi supaya cache pencarian ikut dibuang.

---

## 4. BLOKIR — Uji lapangan satu kali dari HP

Ini satu-satunya bagian yang belum pernah diuji lewat tampilan aplikasi yang sebenarnya.
Jalur tulis backend sudah diuji langsung dan lolos, tetapi pengisian dari layar HP oleh
manusia belum.

Kerjakan berurutan. Tiap langkah menguji hal berbeda, dan urutan ini menghemat pengisian
ulang.

**Langkah 0, di komputer, sebelum menyentuh HP.** Jalankan `clearConfigCache` dari editor.
Tanpa ini, perubahan CONFIG dan master pada butir 2 dan 3 belum terbaca aplikasi, dan seluruh
uji di bawah hanya menguji konfigurasi lama.

**Langkah 1, autocomplete dan response number.** Buka tautan Web App di HP. Isi sampai selesai.
Saat mengisi organization, ketik tiga huruf pertama organization yang tadi ditambahkan sendiri;
saran harus muncul, dan kategori organization terisi sendiri setelah dipilih. Selesaikan sampai
layar sukses, catat response numbernya. Bentuknya harus `SURVEY26-7472-000001`.

**Langkah 2, validasi.** Mulai survei baru. Pada langkah kepuasan, sengaja lewati satu
indikator lalu tekan Lanjut. Harus tertahan, dengan pesan yang menyebut nomor pernyataannya,
dan layar bergulir ke pertanyaan itu.

**Langkah 3, aturan Blok III.** Pada langkah layanan, pilih **hanya** "Rekomendasi Kegiatan
Statistik". Langkah Kebutuhan Data harus hilang dan penghitung langkah berubah dari 7 menjadi
6. Tambahkan "Perpustakaan", langkahnya harus muncul kembali.

**Langkah 4, pemulihan draft.** Di tengah pengisian, tutup tab lalu buka lagi tautannya.
Halaman depan harus menawarkan "Lanjutkan Pengisian" dengan jawaban sebelumnya masih utuh.

**Langkah 5, periksa hasilnya di spreadsheet.** Sheet `RESPONDEN` berisi satu baris per survei
yang diselesaikan, `SUBMISSION_LOG` berstatus `SUCCESS`, dan kolom `kode_wilayah` terisi
`7472`.

Kalau ada yang tidak sesuai, catat langkah dan response numbernya; sheet `SUBMISSION_LOG`
menyimpan jejak teknis untuk penelusuran.

Setelah puas, kosongkan data uji: editor Apps Script → pilih `resetTransactionData` → Run.
Fungsi itu mengosongkan enam sheet transaksi dan mengembalikan penghitung nomor ke nol,
tanpa menyentuh master data.

---

## 5. BLOKIR — Konfirmasi dua aturan yang masih asumsi

Dua hal tidak dinyatakan formulir cetak, jadi diputuskan sendiri oleh aplikasi dan ditandai
ASUMSI di `docs/BUSINESS_RULES.md`. Keduanya perlu diketahui penanggung jawab, meski tidak
harus diubah.

**Kepuasan kualitas data saat data belum diperoleh.** Aplikasi menyembunyikan pertanyaannya,
dengan alasan respondent tidak bisa menilai data yang belum diterima. Bila penanggung jawab
memutuskan pertanyaan itu tetap wajib, yang berubah hanya fungsi `showQualityScore` di
`shared/rules.js`, lalu build dan push ulang.

**Cara menentukan sarana utama.** Formulir menyebut "sarana utama" dalam bentuk tunggal
padahal Rincian 12 boleh diisi lebih dari satu. Aplikasi menanyakan satu pertanyaan tambahan
hanya ketika respondent memilih lebih dari satu sarana. Untuk mematikannya, ubah
`ASK_SARANA_UTAMA` menjadi `FALSE` di CONFIG; sarana utama lalu diambil dari kode terkecil
yang dipilih.

Perlu diketahui juga, bukan untuk diubah: label umur `26 - 34 tahun` dan `34 - 44 tahun`
tumpang tindih. Itu apa adanya di formulir cetak dan sengaja tidak dikoreksi, supaya hasil
kantor ini sebanding dengan kantor lain.

---

## 6. Periksa siapa yang bisa membuka data

Form sekarang mewajibkan nama, e-mail, dan nomor handphone. Itu data pribadi, dan
spreadsheet menyimpannya apa adanya.

- Buka menu Bagikan pada spreadsheet dan pastikan isinya hanya petugas yang memang perlu.
- Jangan mengubah spreadsheet menjadi "siapa saja yang memiliki link". Web App menulis
  memakai izin pemilik script, jadi respondent tidak perlu akses apa pun ke spreadsheet.
- Tautan Web App sendiri memang terbuka tanpa login. Itu disengaja supaya respondent tidak
  perlu akun Google.

---

## 7. Opsional — Matikan kembali Apps Script API

Setelan Apps Script API di https://script.google.com/home/usersettings hanya diperlukan saat
mengunggah kode dari terminal. Setelah pemasangan selesai, setelan itu boleh dimatikan lagi,
dan dinyalakan sebentar setiap kali ada pembaruan.

---

## 8. Sebarkan tautannya

QR code sudah dibuat dan diverifikasi. Berkasnya ada di folder `qr/`:

| Berkas | Untuk apa |
|---|---|
| `qr/survey-2026-baubau.html` | Poster A5 siap cetak. Buka di browser lalu Ctrl+P |
| `qr/survey-2026-baubau.png` | QR 1220x1220 piksel, untuk ditempel ke dokumen lain |
| `qr/survey-2026-baubau.svg` | QR vektor, untuk cetak besar seperti banner atau standing |

Poster memuat lambang Office, judul survei, nama kantor, ajakan pindai, catatan kerahasiaan,
dan tautan dalam bentuk teks kecil sebagai cadangan bila kamera respondent bermasalah.

Folder `qr/` tidak ikut ter-commit karena isinya memuat URL deployment sungguhan.

### Membuat ulang

Perlu dilakukan setiap kali URL Web App berubah — terutama setelah pindah ke akun institusi.
QR lama akan menunjuk aplikasi lama yang datanya masuk ke spreadsheet lain.

```bash
py tools/make_qr.py --url "<URL_WEB_APP>" --outdir qr --slug survey-2026-baubau
```

Butuh `pip install "qrcode[pil]" zxing-cpp` sekali saja. Skrip membaca ulang QR yang baru
dibuat memakai decoder yang berbeda dari pembuatnya; kalau hasil bacaannya tidak persis sama
dengan URL yang diminta, berkasnya dihapus dan skrip keluar dengan status gagal. QR yang
terlihat baik tetapi tidak terpindai adalah kesalahan yang baru ketahuan setelah dicetak.

Teks pada poster bisa diubah lewat argumen `--judul`, `--organization`, `--ajakan`, dan
`--keterangan`. Jalankan `py tools/make_qr.py --help` untuk daftar lengkapnya.

Pada mesin yang belum terpasang Python, `node tools/buat-qr.js` menerima tanda yang sama dan
menghasilkan ketiga berkas yang sama. Pemeriksaan silangnya memakai jsQR alih-alih zxing-cpp,
dengan perilaku yang sama: berkas dihapus bila hasil bacanya tidak cocok.

### Perangkat tablet bersama

`DRAFT_TTL_HOURS` bawaannya 12 jam. Turunkan ke 1 atau 2 bila tablet dipakai banyak orang
dalam sehari, supaya draft respondent sebelumnya tidak bertahan lama di perangkat.

---

## 9. Nanti, setelah survei berjalan

Bukan syarat produksi, tetapi layak dijadwalkan:

- Mode petugas untuk melihat dan mencari respons tanpa membuka spreadsheet.
- Dashboard rekap: rata-rata per indikator, kebutuhan data terbanyak, tren harian.
- Metadata buku dari katalog eksternal, bila perpustakaan memerlukannya.

Urutan prioritasnya mengikuti PRD, dan seluruhnya bisa dikerjakan tanpa membongkar struktur
penyimpanan yang sekarang.
