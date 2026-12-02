/**
 * Konfigurasi aplikasi.
 *
 * Dua sumber, dengan peran berbeda:
 *   - Script Properties menyimpan hal yang tidak boleh dilihat siapa pun selain pemilik
 *     script: ID spreadsheet dan API key. Tidak pernah dikirim ke client.
 *   - Sheet CONFIG menyimpan knob yang memang perlu diubah petugas tanpa membuka editor.
 *
 * Nilai sheet CONFIG dibaca sekali lalu ditahan di CacheService, karena setiap panggilan
 * autocomplete akan menyentuhnya.
 */

var PROP_SPREADSHEET_ID = 'SURVEY_SPREADSHEET_ID';
var PROP_BOOK_API_KEY = 'GOOGLE_BOOKS_API_KEY';
var PROP_RESPONSE_COUNTER = 'SURVEY_RESPONSE_COUNTER';

// Naikkan versi saat format atau nilai administrasi CONFIG berubah agar cache lama
// tidak menahan konfigurasi sebelum deployment terbaru.
var CONFIG_CACHE_KEY = 'survey_config_v2';

function scriptProps_() {
  return PropertiesService.getScriptProperties();
}

function getSpreadsheetId_() {
  var id = scriptProps_().getProperty(PROP_SPREADSHEET_ID);
  if (!id) {
    throw new Error(
      'Spreadsheet belum terpasang. Jalankan fungsi setupDatabase() satu kali dari editor ' +
      'Apps Script, atau isi Script Property ' + PROP_SPREADSHEET_ID + '.');
  }
  return id;
}

/** Nilai default dipakai bila sheet CONFIG belum punya baris untuk sebuah key. */
function configDefaults_() {
  return SURVEY_DEF.configDefaults;
}

/**
 * Membaca seluruh sheet CONFIG menjadi objek datar.
 * Kunci yang tidak ada di sheet diisi dari default, jadi aplikasi tetap jalan pada
 * spreadsheet yang baru dibuat.
 */
function getConfig(forceRefresh) {
  var cache = CacheService.getScriptCache();
  if (!forceRefresh) {
    var cached = cache.get(CONFIG_CACHE_KEY);
    if (cached) {
      try {
        return JSON.parse(cached);
      } catch (e) {
        // cache rusak, baca ulang dari sheet
      }
    }
  }

  var config = {};
  var defaults = configDefaults_();
  for (var key in defaults) {
    if (defaults.hasOwnProperty(key)) config[key] = defaults[key];
  }

  var rows = readSheet_(SHEET.CONFIG);
  for (var i = 0; i < rows.length; i++) {
    var k = String(rows[i].key || '').trim();
    if (!k) continue;
    config[k] = String(rows[i].value === null || rows[i].value === undefined
      ? '' : rows[i].value).trim();
  }

  var ttl = parseInt(config.MASTER_CACHE_SECONDS, 10);
  cache.put(CONFIG_CACHE_KEY, JSON.stringify(config), isNaN(ttl) ? 600 : ttl);
  return config;
}

/** Dipanggil dari editor setelah mengubah sheet CONFIG supaya perubahan langsung terpakai. */
function clearConfigCache() {
  var cache = CacheService.getScriptCache();
  cache.remove(CONFIG_CACHE_KEY);
  cache.removeAll([
    'survey_master_' + SHEET.MASTER_INSTANSI,
    'survey_master_' + SHEET.MASTER_PRODUCTS,
    'survey_master_' + SHEET.MASTER_BUKU
  ]);
  return 'Cache konfigurasi dan master data dibersihkan.';
}

/**
 * Konfigurasi yang aman dikirim ke browser.
 * Daftar putih, bukan daftar hitam: apa pun yang ditambahkan petugas di sheet CONFIG
 * tidak ikut terkirim kecuali namanya disebut di sini.
 */
var CLIENT_CONFIG_KEYS = [
  'APP_NAME', 'APP_VERSION', 'SURVEY_YEAR',
  'REQUIRE_NAMA', 'REQUIRE_EMAIL', 'REQUIRE_HP',
  'ASK_SARANA_UTAMA', 'BLOK3_MIN_ITEMS', 'BLOK3_MAX_ITEMS',
  'KRITIK_MAX_CHARS', 'AUTOSAVE_ENABLED', 'DRAFT_TTL_HOURS',
  'AUTOCOMPLETE_LIMIT', 'AUTOCOMPLETE_MIN_CHARS'
];

function getClientConfig_() {
  var full = getConfig();
  var out = {};
  for (var i = 0; i < CLIENT_CONFIG_KEYS.length; i++) {
    var key = CLIENT_CONFIG_KEYS[i];
    if (full[key] !== undefined) out[key] = full[key];
  }
  return out;
}
