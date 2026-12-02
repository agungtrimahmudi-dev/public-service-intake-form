/** Fungsi kecil yang dipakai lintas modul. */

/** Waktu Indonesia bagian tengah; spreadsheet dibaca manusia, bukan mesin UTC. */
var APP_TIMEZONE = 'Asia/Makassar';

function nowIso_() {
  return Utilities.formatDate(new Date(), APP_TIMEZONE, "yyyy-MM-dd'T'HH:mm:ss");
}

function uuid_() {
  return Utilities.getUuid();
}

function padNumber_(value, digits) {
  var s = String(value);
  while (s.length < digits) s = '0' + s;
  return s;
}

/**
 * Nomor respons dibuat server, tidak pernah dari browser.
 * Penghitungnya di Script Properties, bukan jumlah baris sheet: baris bisa dihapus petugas,
 * dan dua submit bersamaan akan membaca jumlah baris yang sama.
 */
function nextResponseId_(config) {
  var prefix = RULES.trim(config.RESPONSE_ID_PREFIX) || 'SURVEY26';
  var digits = RULES.intConfig(config, 'RESPONSE_ID_DIGITS', 6);
  var wilayah = RULES.trim(config.KODE_WILAYAH);

  var props = scriptProps_();
  var current = parseInt(props.getProperty(PROP_RESPONSE_COUNTER), 10);
  if (isNaN(current) || current < 0) current = 0;
  var next = current + 1;
  props.setProperty(PROP_RESPONSE_COUNTER, String(next));

  var parts = [prefix];
  if (wilayah) parts.push(wilayah);
  parts.push(padNumber_(next, digits));
  return { responseId: parts.join('-'), nomorUrut: next };
}

/**
 * Log error ke Stackdriver saja.
 * Pesan error tidak pernah dikirim mentah ke browser: isinya bisa memuat ID spreadsheet.
 */
function logError_(context, error) {
  var message = error && error.stack ? error.stack : String(error);
  console.error('[survey form] ' + context + ': ' + message);
}

/** Membersihkan teks bebas sebelum masuk sheet. */
function cleanText_(value, maxLength) {
  var text = RULES.trim(value);
  // Awalan tanda sama dengan, plus, minus, atau at membuat Sheets menganggapnya rumus.
  if (/^[=+\-@]/.test(text)) text = "'" + text;
  if (maxLength && text.length > maxLength) text = text.substring(0, maxLength);
  return text;
}
