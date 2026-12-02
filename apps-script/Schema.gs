/**
 * Skema workbook SURVEY_DATABASE.
 *
 * Satu-satunya tempat nama sheet dan urutan kolom didefinisikan. Repository, Setup, dan
 * SubmissionService semuanya membaca dari sini, supaya menambah kolom cukup dilakukan di
 * satu berkas dan tidak pernah menggeser kolom lain secara diam-diam.
 */

var SHEET = {
  RESPONDEN: 'RESPONDEN',
  LAYANAN_RESPONDEN: 'LAYANAN_RESPONDEN',
  KEPUASAN: 'KEPUASAN',
  KEBUTUHAN_DATA: 'KEBUTUHAN_DATA',
  CATATAN: 'CATATAN',
  SUBMISSION_LOG: 'SUBMISSION_LOG',
  MASTER_INSTANSI: 'MASTER_INSTANSI',
  MASTER_BUKU: 'MASTER_BUKU',
  MASTER_PRODUCTS: 'MASTER_PRODUCTS',
  MASTER_PETUGAS: 'MASTER_PETUGAS',
  MASTER_WILAYAH: 'MASTER_WILAYAH',
  CONFIG: 'CONFIG',
  REKAP: 'REKAP',
  RINCIAN_DATA: 'RINCIAN_DATA',
  FORMULIR: 'FORMULIR',
  WEBHOOK_LOG: 'WEBHOOK_LOG'
};

var SCHEMA = {};

SCHEMA[SHEET.RESPONDEN] = [
  'response_id', 'submission_uuid', 'created_at', 'started_at', 'completed_at',
  'duration_seconds',
  'nama', 'email', 'no_hp',
  'jenis_kelamin_code', 'jenis_kelamin_label',
  'pendidikan_code', 'pendidikan_label',
  'umur_code', 'umur_label',
  'disabilitas_status_code', 'disabilitas_status_label',
  'disabilitas_jenis_code', 'disabilitas_jenis_label',
  'pekerjaan_code', 'pekerjaan_label', 'pekerjaan_lain',
  'organization_id', 'organization_nama',
  'kategori_organization_code', 'kategori_organization_label', 'kategori_organization_lain',
  'pemanfaatan_code', 'pemanfaatan_label', 'pemanfaatan_lain',
  'jenis_layanan_bitmask', 'sarana_layanan_bitmask',
  'sarana_utama_code', 'sarana_utama_label', 'sarana_lain',
  'blok3_ditampilkan', 'jumlah_kebutuhan_data',
  'kode_wilayah', 'nomor_urut', 'pencacah', 'pemeriksa',
  'app_version'
];

SCHEMA[SHEET.LAYANAN_RESPONDEN] = [
  'id', 'response_id', 'group_type', 'option_code', 'option_label', 'other_text',
  'created_at'
];

SCHEMA[SHEET.KEPUASAN] = [
  'response_id',
  'q01', 'q02', 'q03', 'q04', 'q05', 'q06', 'q07', 'q08',
  'q09', 'q10', 'q11', 'q12', 'q13', 'q14', 'q15', 'q16',
  'created_at'
];

SCHEMA[SHEET.KEBUTUHAN_DATA] = [
  'kebutuhan_id', 'response_id', 'urutan',
  'nama_data', 'master_product_id',
  'status_perolehan_code', 'status_perolehan_label',
  // Jenis sumber data boleh lebih dari satu: kode dipisah titik koma (mis. 1;4), label
  // dipisah titik koma dan spasi. Satu baris tetap mewakili satu kebutuhan data.
  'jenis_sumber_code', 'jenis_sumber_label',
  'judul_sumber', 'tahun_sumber',
  'digunakan_pembangunan_code', 'digunakan_pembangunan_label',
  'nilai_kualitas', 'source_type', 'created_at'
];

SCHEMA[SHEET.CATATAN] = [
  'response_id', 'kritik_saran', 'panjang_karakter', 'created_at'
];

SCHEMA[SHEET.SUBMISSION_LOG] = [
  'submission_uuid', 'response_id', 'received_at', 'status',
  'error_code', 'error_message', 'app_version', 'durasi_proses_ms'
];

SCHEMA[SHEET.MASTER_INSTANSI] = [
  'organization_id', 'nama_resmi', 'alias', 'kategori_kode', 'kategori_nama',
  'kab_kota', 'provinsi', 'aktif'
];

SCHEMA[SHEET.MASTER_BUKU] = [
  'book_id', 'isbn10', 'isbn13', 'judul', 'subtitle', 'penulis', 'penerbit',
  'tahun', 'kategori', 'lokasi_rak', 'jumlah_eksemplar', 'tersedia',
  'external_source', 'external_id', 'aktif'
];

SCHEMA[SHEET.MASTER_PRODUCTS] = [
  'produk_id', 'jenis_sumber_kode', 'jenis_sumber', 'judul', 'tahun', 'wilayah',
  'keyword', 'url_referensi', 'aktif'
];

SCHEMA[SHEET.MASTER_PETUGAS] = [
  'petugas_id', 'nama', 'role', 'kode_wilayah', 'aktif'
];

SCHEMA[SHEET.MASTER_WILAYAH] = [
  'wilayah_id', 'kode', 'nama', 'level', 'parent_id', 'aktif'
];

SCHEMA[SHEET.CONFIG] = ['key', 'value', 'keterangan'];

/**
 * Sheet output.
 *
 * Sheet transaksi di atas berbentuk penyimpanan: kode dan label berpasangan, satu jawaban
 * tersebar di lima tab yang harus disatukan lewat `response_id`. Dua sheet berikut adalah
 * bentuk bacanya — judul kolom memakai bahasa manusia, isinya label saja, dan satu tamu
 * cukup dilihat pada satu baris.
 *
 * Isinya turunan, bukan sumber kebenaran: boleh dihapus kapan saja dan dibangun ulang
 * dengan rebuildOutput(). Nomor handphone dan e-mail sengaja tidak ikut, karena sheet ini
 * yang paling sering dibuka dan dibagikan; keduanya tetap utuh di RESPONDEN.
 *
 * Urutan kolom di sini adalah satu-satunya acuan; Rekap.gs menyusun barisnya mengikuti
 * urutan ini dan menolak menulis bila panjangnya tidak cocok.
 */
SCHEMA[SHEET.REKAP] = [
  'Nomor Respons', 'Waktu Isi', 'Durasi (menit)',
  'Nama', 'Jenis Kelamin', 'Umur', 'Pendidikan', 'Disabilitas', 'Pekerjaan',
  'Organization', 'Kategori Organization', 'Pemanfaatan Hasil',
  'Jenis Layanan', 'Sarana Layanan', 'Sarana Utama',
  'Rata-rata Kepuasan', 'Nilai Terendah', 'Indikator Terendah',
  'Jumlah Kebutuhan Data', 'Kebutuhan Data', 'Kritik dan Saran'
];

SCHEMA[SHEET.RINCIAN_DATA] = [
  'Nomor Respons', 'Waktu Isi', 'Nama', 'Organization', 'Ke-',
  'Data yang Dibutuhkan', 'Status Perolehan', 'Jenis Sumber',
  'Judul Sumber', 'Tahun Sumber', 'Untuk Perencanaan', 'Nilai Kualitas',
  'Cara Mengisi'
];

/**
 * FORMULIR memuat questionnaire yang sudah terisi, satu blok per tamu, dibaca dari atas ke
 * bawah persis seperti form 26 di kertas — bukan ringkasan, melainkan seluruh isinya.
 *
 * Kolom 'Nomor Respons' ada di setiap baris blok dan disembunyikan. Itu yang membuat satu
 * blok bisa dihapus utuh saat kiriman diulang, tanpa menebak batas blok dari tampilannya.
 */
SCHEMA[SHEET.FORMULIR] = ['Nomor Respons', 'Pertanyaan', 'Jawaban'];

/**
 * Jejak setiap panggilan notifyN8n_, termasuk yang berhenti sebelum sempat mengirim.
 *
 * Tanpa sheet ini kegagalan webhook hanya masuk console.error, yang berarti hilang begitu
 * log eksekusi digulung — dan penelusuran berikutnya terpaksa menebak. `phase` menyebut
 * cabang mana yang diambil, sehingga satu baris cukup untuk menjawab "kenapa tidak terkirim".
 */
SCHEMA[SHEET.WEBHOOK_LOG] = [
  'logged_at', 'response_id', 'submission_uuid', 'phase', 'http_status',
  'elapsed_ms', 'breaker_before', 'breaker_after', 'detail'
];

/** Sheet yang menyimpan jawaban respondent; tidak boleh dibuka ke publik. */
var TRANSACTION_SHEETS = [
  SHEET.RESPONDEN, SHEET.LAYANAN_RESPONDEN, SHEET.KEPUASAN,
  SHEET.KEBUTUHAN_DATA, SHEET.CATATAN, SHEET.SUBMISSION_LOG
];

var MASTER_SHEETS = [
  SHEET.MASTER_INSTANSI, SHEET.MASTER_BUKU, SHEET.MASTER_PRODUCTS,
  SHEET.MASTER_PETUGAS, SHEET.MASTER_WILAYAH, SHEET.CONFIG
];

/** Sheet turunan; isinya selalu bisa dibangun ulang dari sheet transaksi. */
var OUTPUT_SHEETS = [SHEET.FORMULIR, SHEET.REKAP, SHEET.RINCIAN_DATA];

/**
 * Sheet jejak operasional. Sengaja di luar TRANSACTION_SHEETS dan OUTPUT_SHEETS:
 * cleanupPartialWrite_ dan resetTransactionData() menghapus per response_id, sedangkan
 * catatan kegagalan justru harus selamat dari keduanya.
 */
var DIAGNOSTIC_SHEETS = [SHEET.WEBHOOK_LOG];

function allSheetNames_() {
  return TRANSACTION_SHEETS.concat(MASTER_SHEETS).concat(OUTPUT_SHEETS)
    .concat(DIAGNOSTIC_SHEETS);
}
