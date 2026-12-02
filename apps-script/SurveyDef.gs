/* DIHASILKAN OLEH tools/build.js - JANGAN DIEDIT LANGSUNG.
   Sumber: shared/survey-def.js
   Ubah berkas sumbernya, lalu jalankan: node tools/build.js */
/**
 * Definisi survei survey form 2026.
 *
 * Berkas ini adalah satu-satunya tempat kode internal, label, dan teks pertanyaan hidup.
 * `tools/build.js` menyalinnya apa adanya ke dua target:
 *   - apps-script/SurveyDef.gs      (dieksekusi server-side oleh Apps Script)
 *   - apps-script/shared_def.html   (disisipkan ke halaman, dieksekusi di browser)
 *
 * Karena disalin tanpa transformasi, berkas ini harus tetap ES5 dan tidak boleh memakai
 * `require`, `import`, atau sintaks yang tidak dikenali Apps Script.
 *
 * Sumber seluruh kode dan teks: formulir cetak form 26 user-needs survey Tahun 2026.
 * Perubahan apa pun di sini wajib punya padanan di docs/BUSINESS_RULES.md.
 */

var SURVEY_DEF = {

  meta: {
    appName: 'survey form Digital',
    appVersion: '1.0.0',
    surveyYear: 2026,
    formCode: 'form 26',
    title: 'user-needs survey 2026',
    subtitle: 'government statistical office Kota Sample City',
    intro: 'user-needs survey bertujuan mengidentifikasi kebutuhan data dan persepsi ' +
           'pengguna tentang kualitas pelayanan dan kualitas data Office.',
    kerahasiaan: 'Jawaban Bapak/Ibu dijamin kerahasiaannya sesuai UU No. 16 Tahun 1997 ' +
                 'tentang Statistik.',
    durasi: 'Pengisian memakan waktu sekitar 5-10 menit.',
    periode: 'Pertanyaan berikut merujuk pada periode 1 Januari 2026 sampai dengan saat ' +
             'pengisian questionnaire.',
    dasarHukum: [
      'UU No. 16 Tahun 1997 tentang Statistik',
      'PP No. 51 Tahun 1999 tentang Penyelenggaraan Statistik',
      'Peraturan Menteri PANRB No. 14 Tahun 2017 tentang Pedoman SKM Unit Pelayanan Publik',
      'Peraturan Kepala Office No. 99 Tahun 2014 tentang Penyelenggaraan survey form di Lingkungan Office'
    ]
  },

  /* ---------------------------------------------------------------- opsi jawaban */

  options: {

    // Blok I Rincian 4
    jenisKelamin: [
      { code: '1', label: 'Laki-laki' },
      { code: '2', label: 'Perempuan' }
    ],

    // Blok I Rincian 5
    pendidikan: [
      { code: '1', label: '≤ SLTA/Sederajat' },
      { code: '2', label: 'D1/D2/D3' },
      { code: '3', label: 'D4/S1' },
      { code: '4', label: 'S2' },
      { code: '5', label: 'S3' }
    ],

    // Blok I Rincian 6. Rentang 26-34 dan 34-44 memang tumpang tindih di formulir cetak.
    umur: [
      { code: '1', label: '< 17 tahun' },
      { code: '2', label: '17 - 25 tahun' },
      { code: '3', label: '26 - 34 tahun' },
      { code: '4', label: '34 - 44 tahun' },
      { code: '5', label: '45 - 54 tahun' },
      { code: '6', label: '55 - 65 tahun' },
      { code: '7', label: '> 65 tahun' }
    ],

    // Blok I Rincian 7
    disabilitasStatus: [
      { code: '1', label: 'Ya' },
      { code: '2', label: 'Tidak' }
    ],
    disabilitasJenis: [
      { code: '1', label: 'Disabilitas Fisik' },
      { code: '2', label: 'Disabilitas Intelektual' },
      { code: '3', label: 'Disabilitas Mental' },
      { code: '4', label: 'Disabilitas Sensorik' }
    ],

    // Blok I Rincian 8
    pekerjaan: [
      { code: '1', label: 'Pelajar/Mahasiswa' },
      { code: '2', label: 'Peneliti/Dosen' },
      { code: '3', label: 'ASN/TNI/Polri' },
      { code: '4', label: 'Pegawai BUMN/BUMD' },
      { code: '5', label: 'Pegawai Swasta' },
      { code: '6', label: 'Wiraswasta' },
      { code: '7', label: 'Lainnya', other: true }
    ],

    // Blok I section 9
    kategoriOrganization: [
      { code: '1', label: 'Lembaga Negara' },
      { code: '2', label: 'Kementerian & Lembaga Pemerintah' },
      { code: '3', label: 'TNI/Polri/BIN/Kejaksaan' },
      { code: '4', label: 'Pemerintah Daerah' },
      { code: '5', label: 'Lembaga Internasional' },
      { code: '6', label: 'Lembaga Penelitian & Pendidikan' },
      { code: '7', label: 'BUMN/BUMD' },
      { code: '8', label: 'Swasta' },
      { code: '9', label: 'Lainnya', other: true }
    ],

    // Blok I Rincian 10
    pemanfaatan: [
      { code: '1', label: 'Tugas Sekolah/Tugas Kuliah' },
      { code: '2', label: 'Pemerintahan' },
      { code: '3', label: 'Komersial' },
      { code: '4', label: 'Penelitian' },
      { code: '5', label: 'Lainnya', other: true }
    ],

    // Blok I section 11. Kode berupa bitmask supaya pilihan ganda bisa dijumlahkan.
    jenisLayanan: [
      { code: '1', label: 'Perpustakaan' },
      { code: '2', label: 'Pembelian Produk Statistik Berbayar',
        hint: 'Publikasi Office, Data Mikro, atau Peta Wilayah Kerja Statistik' },
      { code: '4', label: 'Akses produk statistik pada Website Office' },
      { code: '8', label: 'Konsultasi Statistik' },
      { code: '16', label: 'Rekomendasi Kegiatan Statistik' }
    ],

    // Blok I Rincian 12. Bitmask juga.
    saranaLayanan: [
      { code: '1', label: 'Pelayanan Statistik Terpadu (PST) datang langsung',
        short: 'PST datang langsung' },
      { code: '2', label: 'Pelayanan Statistik Terpadu online (pst.bps.go.id)',
        short: 'PST online' },
      { code: '4', label: 'Website Office / AllStats Office',
        short: 'Website Office / AllStats Office' },
      { code: '8', label: 'Surat/E-mail', short: 'Surat atau e-mail' },
      { code: '16', label: 'Aplikasi chat (WhatsApp, Telegram, ChatUs, dll.)',
        short: 'aplikasi chat' },
      { code: '32', label: 'Lainnya', other: true, short: 'sarana lainnya' }
    ],

    // Blok III kolom (3)
    statusPerolehan: [
      { code: '1', label: 'Ya, sesuai' },
      { code: '2', label: 'Ya, tidak sesuai' },
      { code: '3', label: 'Tidak diperoleh' },
      { code: '4', label: 'Belum diperoleh' }
    ],

    // Blok III kolom (4)
    jenisSumber: [
      { code: '1', label: 'Publikasi' },
      { code: '2', label: 'Data Mikro' },
      { code: '3', label: 'Peta Wilkerstat' },
      { code: '4', label: 'Tabulasi Data' },
      { code: '5', label: 'Tabel di Website' }
    ],

    // Blok III kolom (7)
    digunakanPembangunan: [
      { code: '1', label: 'Ya' },
      { code: '2', label: 'Tidak' }
    ]
  },

  /* -------------------------------------------- Blok II, 16 indikator kepuasan */

  indikator: [
    { id: 'q01', no: 1,
      text: 'Informasi pelayanan pada unit layanan ini tersedia melalui media elektronik maupun non elektronik.' },
    { id: 'q02', no: 2,
      text: 'Persyaratan pelayanan yang ditetapkan mudah dipenuhi/disiapkan oleh konsumen.' },
    { id: 'q03', no: 3,
      text: 'Prosedur/alur pelayanan yang ditetapkan mudah diikuti/dilakukan.' },
    { id: 'q04', no: 4,
      text: 'Jangka waktu penyelesaian pelayanan yang diterima sesuai dengan yang ditetapkan.' },
    { id: 'q05', no: 5,
      text: 'Biaya pelayanan yang dibayarkan sesuai dengan biaya yang ditetapkan.' },
    { id: 'q06', no: 6,
      text: 'Produk pelayanan yang diterima sesuai dengan yang dijanjikan.' },
    { id: 'q07', no: 7,
      text: 'Sarana dan prasarana pendukung pelayanan memberikan kenyamanan.' },
    { id: 'q08', no: 8,
      text: 'Data Office mudah diakses melalui sarana utama yang digunakan: {SARANA_UTAMA}.',
      fallbackText: 'Data Office mudah diakses melalui sarana utama yang digunakan.',
      contextual: true },
    { id: 'q09', no: 9,
      text: 'Petugas pelayanan dan/atau aplikasi pelayanan online merespon dengan baik.' },
    { id: 'q10', no: 10,
      text: 'Petugas pelayanan dan/atau aplikasi pelayanan online mampu memberikan informasi yang jelas.' },
    { id: 'q11', no: 11,
      text: 'Fasilitas pengaduan PST mudah diakses.',
      hint: 'Contoh: kotak saran dan pengaduan, webapps.bps.go.id/pengaduan, bpshq@bps.go.id' },
    { id: 'q12', no: 12, text: 'Tidak ada diskriminasi dalam pelayanan.' },
    { id: 'q13', no: 13, text: 'Tidak ada pelayanan di luar prosedur/kecurangan pelayanan.' },
    { id: 'q14', no: 14, text: 'Tidak ada penerimaan gratifikasi.' },
    { id: 'q15', no: 15, text: 'Tidak ada pungutan liar (pungli) dalam pelayanan.' },
    { id: 'q16', no: 16, text: 'Tidak ada praktik percaloan dalam pelayanan.' }
  ],

  ratingScale: {
    min: 1,
    max: 10,
    lowLabel: 'Sangat tidak puas',
    highLabel: 'Sangat puas'
  },

  /* ------------------------------------------------------------------ langkah */

  steps: [
    { id: 'identitas', title: 'Tentang Anda',
      subtitle: 'Blok I - Keterangan Respondent' },
    { id: 'profil', title: 'Pekerjaan & Organization',
      subtitle: 'Blok I - Keterangan Respondent' },
    { id: 'layanan', title: 'Layanan yang Digunakan',
      subtitle: 'Blok I - section 11 dan 12' },
    { id: 'kepuasan', title: 'Kepuasan Pelayanan',
      subtitle: 'Blok II - 16 indikator' },
    { id: 'kebutuhan', title: 'Kebutuhan Data',
      subtitle: 'Blok III', conditional: true },
    { id: 'catatan', title: 'Kritik & Saran',
      subtitle: 'Blok IV - Catatan' },
    { id: 'review', title: 'Periksa Jawaban', subtitle: 'Sebelum dikirim' }
  ],

  /* ------------------------------------------------------- default sheet CONFIG */

  configDefaults: {
    APP_NAME: 'survey form Digital',
    APP_VERSION: '1.0.0',
    SURVEY_YEAR: '2026',
    KODE_WILAYAH: '',
    PENCACAH: '',
    PEMERIKSA: '',
    RESPONSE_ID_PREFIX: 'SURVEY26',
    RESPONSE_ID_DIGITS: '6',
    REQUIRE_NAMA: 'TRUE',
    REQUIRE_EMAIL: 'TRUE',
    REQUIRE_HP: 'TRUE',
    ASK_SARANA_UTAMA: 'TRUE',
    BLOK3_MIN_ITEMS: '1',
    BLOK3_MAX_ITEMS: '10',
    KRITIK_MAX_CHARS: '1000',
    AUTOSAVE_ENABLED: 'TRUE',
    DRAFT_TTL_HOURS: '12',
    AUTOCOMPLETE_LIMIT: '8',
    AUTOCOMPLETE_MIN_CHARS: '2',
    MASTER_CACHE_SECONDS: '600',
    BOOK_PROVIDER: 'LOCAL',
    SURVEY_UAT_MANAGER_EMAIL: '',
    SURVEY_UAT_RUN_MODE: 'UAT'
  }
};

/* Dipakai oleh Node saat menjalankan test. Apps Script dan browser melewati baris ini. */
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { SURVEY_DEF: SURVEY_DEF };
}
