/**
 * Penyiapan workbook SURVEY_DATABASE.
 *
 * Jalankan setupDatabase() satu kali dari editor Apps Script. Fungsi ini aman diulang:
 * sheet yang sudah ada tidak dibuat ulang, header yang sudah benar tidak ditulis ulang,
 * dan data contoh hanya diisi ketika sheet master masih kosong.
 */

function setupDatabase() {
  var props = scriptProps_();
  var id = props.getProperty(PROP_SPREADSHEET_ID);
  var ss;

  if (id) {
    ss = SpreadsheetApp.openById(id);
  } else {
    ss = SpreadsheetApp.create('SURVEY_DATABASE ' + SURVEY_DEF.meta.surveyYear);
    props.setProperty(PROP_SPREADSHEET_ID, ss.getId());
    ss.setSpreadsheetTimeZone(APP_TIMEZONE);
  }

  var names = allSheetNames_();
  for (var i = 0; i < names.length; i++) {
    ensureSheet_(ss, names[i]);
  }

  // Sheet "Sheet1" bawaan spreadsheet baru tidak dipakai.
  var leftover = ss.getSheetByName('Sheet1');
  if (leftover && ss.getSheets().length > 1 && leftover.getLastRow() === 0) {
    ss.deleteSheet(leftover);
  }

  seedConfig_(ss);
  seedSampleMasters_(ss);
  clearConfigCache();

  var url = ss.getUrl();
  console.log('SURVEY_DATABASE siap: ' + url);
  return url;
}

function ensureSheet_(ss, name) {
  var sheet = ss.getSheetByName(name);
  if (!sheet) sheet = ss.insertSheet(name);

  var headers = SCHEMA[name];
  var current = sheet.getLastColumn() > 0
    ? sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0]
    : [];

  var needsHeader = current.length < headers.length;
  if (!needsHeader) {
    for (var i = 0; i < headers.length; i++) {
      if (String(current[i]).trim() !== headers[i]) { needsHeader = true; break; }
    }
  }

  if (needsHeader) {
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    sheet.getRange(1, 1, 1, headers.length)
      .setFontWeight('bold')
      .setBackground('#1f3864')
      .setFontColor('#ffffff');
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function seedConfig_(ss) {
  var sheet = ss.getSheetByName(SHEET.CONFIG);
  var existing = {};
  var lastRow = sheet.getLastRow();
  if (lastRow > 1) {
    var values = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
    for (var i = 0; i < values.length; i++) {
      existing[String(values[i][0]).trim()] = true;
    }
  }

  var keterangan = {
    KODE_WILAYAH: 'Kode wilayah kantor, dipakai pada response number. Kosongkan bila tidak dipakai.',
    PENCACAH: 'Nama petugas pencacah, Blok Keterangan Pencacahan.',
    PEMERIKSA: 'Nama petugas pemeriksa, Blok Keterangan Pencacahan.',
    REQUIRE_NAMA: 'TRUE bila nama wajib diisi respondent.',
    REQUIRE_EMAIL: 'TRUE bila e-mail wajib diisi respondent.',
    REQUIRE_HP: 'TRUE bila nomor handphone wajib diisi respondent.',
    ASK_SARANA_UTAMA: 'TRUE menampilkan pertanyaan sarana utama saat respondent memilih lebih dari satu sarana.',
    BLOK3_MIN_ITEMS: 'Jumlah minimum baris kebutuhan data ketika Blok III tampil.',
    BLOK3_MAX_ITEMS: 'Jumlah maksimum baris kebutuhan data.',
    DRAFT_TTL_HOURS: 'Masa berlaku draft di perangkat, dalam jam. Penting untuk mode kiosk.',
    BOOK_PROVIDER: 'LOCAL, HYBRID, EXTERNAL, atau OFF. HYBRID dan EXTERNAL memerlukan Script Property GOOGLE_BOOKS_API_KEY.',
    MASTER_CACHE_SECONDS: 'Lama master data ditahan di cache, dalam detik.',
    SURVEY_UAT_MANAGER_EMAIL: 'E-mail pengelola laporan UAT; tidak dikirim ke browser.',
    SURVEY_UAT_RUN_MODE: 'Mode pipeline pelaporan UAT; harus bernilai UAT selama pengujian.'
  };

  var rows = [];
  var defaults = SURVEY_DEF.configDefaults;
  for (var key in defaults) {
    if (!defaults.hasOwnProperty(key)) continue;
    if (existing[key]) continue;
    rows.push([key, defaults[key], keterangan[key] || '']);
  }
  if (rows.length > 0) {
    sheet.getRange(sheet.getLastRow() + 1, 1, rows.length, 3).setValues(rows);
  }
}

/**
 * Data contoh berasal dari data/sample/master-sample.json dan dibawa ke sini oleh
 * tools/build.js sebagai SampleData.gs. Satu sumber, dipakai bersama oleh penyiapan
 * spreadsheet dan preview lokal.
 */
function seedSampleMasters_(ss) {
  if (typeof SAMPLE_DATA === 'undefined') return;
  var targets = [SHEET.MASTER_INSTANSI, SHEET.MASTER_PRODUCTS, SHEET.MASTER_BUKU];
  for (var i = 0; i < targets.length; i++) {
    var rows = SAMPLE_DATA[targets[i]];
    if (rows && rows.length) seedIfEmpty_(ss, targets[i], rows);
  }
}

function seedIfEmpty_(ss, sheetName, rows) {
  var sheet = ss.getSheetByName(sheetName);
  if (sheet.getLastRow() > 1) return;
  sheet.getRange(2, 1, rows.length, rows[0].length).setValues(rows);
}

/**
 * Menghapus seluruh isi sheet transaksi dan sheet output tanpa menyentuh master data.
 * Dipakai setelah uji coba, sebelum survei sungguhan dimulai. Tidak dipanggil dari web app.
 */
function resetTransactionData() {
  var ss = openSpreadsheet_();
  var targets = TRANSACTION_SHEETS.concat(OUTPUT_SHEETS);
  for (var i = 0; i < targets.length; i++) {
    var sheet = ss.getSheetByName(targets[i]);
    if (!sheet) continue;
    var lastRow = sheet.getLastRow();
    if (lastRow > 1) sheet.deleteRows(2, lastRow - 1);
  }
  scriptProps_().setProperty(PROP_RESPONSE_COUNTER, '0');
  return 'Data transaksi dikosongkan dan penghitung response number dikembalikan ke 0.';
}
