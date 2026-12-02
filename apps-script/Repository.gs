/**
 * Akses spreadsheet.
 *
 * Semua pembacaan dan penulisan sheet lewat berkas ini. Aturannya dua:
 *   - tulis sekali per sheet dengan setValues(), bukan appendRow() berulang;
 *   - baca sekali lalu petakan ke objek, jangan getRange() per sel.
 *
 * Batas eksekusi Apps Script 6 menit tidak akan pernah tersentuh oleh satu submit, tetapi
 * kuota panggilan SpreadsheetApp habis jauh lebih cepat kalau kedua aturan itu dilanggar.
 */

function openSpreadsheet_() {
  return SpreadsheetApp.openById(getSpreadsheetId_());
}

function getSheet_(name) {
  var sheet = openSpreadsheet_().getSheetByName(name);
  if (!sheet) {
    throw new Error('Sheet "' + name + '" tidak ditemukan. Jalankan setupDatabase() untuk ' +
      'membuat struktur workbook.');
  }
  return sheet;
}

/** Membaca seluruh isi sheet sebagai array objek berdasarkan baris header. */
function readSheet_(name) {
  var sheet = getSheet_(name);
  var lastRow = sheet.getLastRow();
  var lastCol = sheet.getLastColumn();
  if (lastRow < 2 || lastCol < 1) return [];

  var values = sheet.getRange(1, 1, lastRow, lastCol).getValues();
  var headers = values[0];
  var out = [];
  for (var r = 1; r < values.length; r++) {
    var row = {};
    var empty = true;
    for (var c = 0; c < headers.length; c++) {
      var key = String(headers[c] || '').trim();
      if (!key) continue;
      row[key] = values[r][c];
      if (row[key] !== '' && row[key] !== null) empty = false;
    }
    if (!empty) out.push(row);
  }
  return out;
}

/** Menyusun satu baris mengikuti urutan kolom skema. Kolom tak terisi jadi string kosong. */
function buildRow_(sheetName, obj) {
  var headers = SCHEMA[sheetName];
  var row = [];
  for (var i = 0; i < headers.length; i++) {
    var v = obj[headers[i]];
    row.push(v === undefined || v === null ? '' : v);
  }
  return row;
}

/**
 * Menambah baris kosong bila kisi sheet akan terlampaui.
 *
 * Sheet baru dibuat dengan 1000 baris, dan setValues() menolak rentang di luar kisi alih-alih
 * memperluasnya. Satu blok FORMULIR memakan sekitar 50 baris, jadi batas itu tersentuh
 * setelah dua puluhan tamu — kegagalan yang muncul sebagai rekap yang diam-diam berhenti
 * terisi, bukan sebagai error yang terlihat.
 *
 * Ruang dilebihkan supaya penyisipan tidak terjadi pada setiap kiriman.
 */
function ensureRowCapacity_(sheet, lastRowNeeded) {
  var maxRows = sheet.getMaxRows();
  if (lastRowNeeded <= maxRows) return 0;
  var extra = lastRowNeeded - maxRows + 500;
  sheet.insertRowsAfter(maxRows, extra);
  return extra;
}

/** Menulis banyak baris sekaligus di akhir sheet. */
function appendRows_(sheetName, rows) {
  if (!rows || rows.length === 0) return 0;
  var sheet = getSheet_(sheetName);
  var startRow = sheet.getLastRow() + 1;
  var width = SCHEMA[sheetName].length;
  ensureRowCapacity_(sheet, startRow + rows.length - 1);
  sheet.getRange(startRow, 1, rows.length, width).setValues(rows);
  return startRow;
}

function appendObjects_(sheetName, objects) {
  var rows = [];
  for (var i = 0; i < objects.length; i++) {
    rows.push(buildRow_(sheetName, objects[i]));
  }
  return appendRows_(sheetName, rows);
}

/**
 * Mencari satu baris berdasarkan nilai sebuah kolom.
 * Dipakai untuk pemeriksaan idempotency, jadi hanya membaca kolom yang diperlukan.
 */
function findRowByColumn_(sheetName, columnName, value) {
  var headers = SCHEMA[sheetName];
  var colIndex = -1;
  for (var i = 0; i < headers.length; i++) {
    if (headers[i] === columnName) { colIndex = i + 1; break; }
  }
  if (colIndex === -1) throw new Error('Kolom ' + columnName + ' tidak ada di ' + sheetName);

  var sheet = getSheet_(sheetName);
  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return null;

  var values = sheet.getRange(2, colIndex, lastRow - 1, 1).getValues();
  var target = String(value);
  for (var r = 0; r < values.length; r++) {
    if (String(values[r][0]) === target) {
      var full = sheet.getRange(r + 2, 1, 1, headers.length).getValues()[0];
      var obj = {};
      for (var c = 0; c < headers.length; c++) obj[headers[c]] = full[c];
      obj._rowNumber = r + 2;
      return obj;
    }
  }
  return null;
}

/**
 * Menghapus semua baris yang kolomnya bernilai `value`.
 *
 * Dipakai hanya pada jalur pemulihan: submit yang mati di tengah menyisakan baris anak
 * tanpa induk, dan percobaan ulang dengan UUID yang sama harus menulis data bersih.
 * Penghapusan dari bawah ke atas supaya nomor baris tidak bergeser saat iterasi.
 */
function deleteRowsByColumn_(sheetName, columnName, value) {
  var headers = SCHEMA[sheetName];
  var colIndex = headers.indexOf(columnName);
  if (colIndex === -1) return 0;

  var sheet = getSheet_(sheetName);
  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return 0;

  var values = sheet.getRange(2, colIndex + 1, lastRow - 1, 1).getValues();
  var target = String(value);
  var deleted = 0;
  for (var r = values.length - 1; r >= 0; r--) {
    if (String(values[r][0]) === target) {
      sheet.deleteRow(r + 2);
      deleted++;
    }
  }
  return deleted;
}

/** Mengubah nilai satu sel pada baris yang sudah diketahui nomornya. */
function updateCell_(sheetName, rowNumber, columnName, value) {
  var colIndex = SCHEMA[sheetName].indexOf(columnName);
  if (colIndex === -1) return;
  getSheet_(sheetName).getRange(rowNumber, colIndex + 1).setValue(value);
}

/**
 * Menulis ulang satu baris utuh mengikuti skema.
 *
 * Dipakai pada baris SUBMISSION_LOG yang sudah ada: menulis seluruh kolom sekaligus
 * memastikan tidak ada sisa dari percobaan sebelumnya — status berubah SUCCESS sementara
 * kolom error masih memuat pesan kegagalan lama adalah catatan yang menyesatkan.
 */
function updateRow_(sheetName, rowNumber, obj) {
  var headers = SCHEMA[sheetName];
  getSheet_(sheetName).getRange(rowNumber, 1, 1, headers.length)
    .setValues([buildRow_(sheetName, obj)]);
}

/**
 * Membaca sheet master dengan cache.
 * Autocomplete memanggil ini pada setiap ketikan yang lolos debounce; tanpa cache,
 * spreadsheet dibaca ulang puluhan kali per respondent.
 */
function readMasterCached_(sheetName) {
  var cache = CacheService.getScriptCache();
  var key = 'survey_master_' + sheetName;
  var cached = cache.get(key);
  if (cached) {
    try {
      return JSON.parse(cached);
    } catch (e) {
      // lanjut baca dari sheet
    }
  }

  var rows = readSheet_(sheetName);
  var active = [];
  for (var i = 0; i < rows.length; i++) {
    var aktif = String(rows[i].aktif === undefined ? 'TRUE' : rows[i].aktif)
      .trim().toUpperCase();
    if (aktif === 'FALSE' || aktif === 'TIDAK' || aktif === '0') continue;
    active.push(rows[i]);
  }

  var ttl = parseInt(getConfig().MASTER_CACHE_SECONDS, 10);
  ttl = isNaN(ttl) ? 600 : ttl;
  try {
    cache.put(key, JSON.stringify(active), ttl);
  } catch (e) {
    // Master terlalu besar untuk cache (batas 100 KB per entri). Bukan kegagalan:
    // pencarian tetap jalan, hanya lebih lambat.
  }
  return active;
}
