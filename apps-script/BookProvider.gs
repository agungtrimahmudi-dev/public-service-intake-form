/**
 * Sumber metadata buku.
 *
 * Mode diatur lewat CONFIG.BOOK_PROVIDER:
 *   LOCAL     hanya MASTER_BUKU (default, dan cukup untuk pilot)
 *   HYBRID    MASTER_BUKU dulu; bila hasilnya kurang, lengkapi dari provider eksternal
 *   EXTERNAL  langsung ke provider eksternal
 *   OFF       modul buku dimatikan
 *
 * Aturan yang tidak boleh dilanggar: hasil dari provider eksternal tidak pernah berarti
 * buku itu ada di rak. Ketersediaan, lokasi rak, dan jumlah eksemplar hanya boleh datang
 * dari MASTER_BUKU. Karena itu hasil eksternal ditandai `external: true` dan tidak pernah
 * membawa field ketersediaan.
 */

function searchBooks(query, limit) {
  var config = getConfig();
  var mode = RULES.trim(config.BOOK_PROVIDER).toUpperCase() || 'LOCAL';
  limit = limit || RULES.intConfig(config, 'AUTOCOMPLETE_LIMIT', 8);

  if (mode === 'OFF') return [];

  var results = [];
  if (mode !== 'EXTERNAL') {
    results = searchBooksLocal_(query, limit);
  }
  if ((mode === 'HYBRID' || mode === 'EXTERNAL') && results.length < limit) {
    var external = searchBooksExternal_(query, limit - results.length);
    results = results.concat(external);
  }
  return results;
}

function searchBooksLocal_(query, limit) {
  var rows = readMasterCached_(SHEET.MASTER_BUKU);
  var hits = SEARCH.rank(rows, query, function (row) {
    return {
      primary: row.judul,
      aliases: [row.subtitle, row.penulis],
      extras: [row.penerbit, row.tahun, row.isbn13, row.isbn10, row.kategori]
    };
  }, limit);

  var out = [];
  for (var i = 0; i < hits.length; i++) {
    var row = hits[i];
    var tersedia = String(row.tersedia).trim().toUpperCase();
    var status = (tersedia === 'FALSE' || tersedia === '0' || tersedia === 'TIDAK')
      ? 'Sedang tidak tersedia' : 'Tersedia';
    out.push({
      id: String(row.book_id || ''),
      label: RULES.trim(row.judul),
      subtitle: [RULES.trim(row.penulis), RULES.trim(row.tahun), status]
        .filter(function (v) { return !!v; }).join(' · '),
      metadata: {
        sourceType: 'MASTER_BUKU',
        jenisSumberKode: '1',
        jenisSumberNama: 'Publikasi',
        judulSumber: RULES.trim(row.judul),
        tahunSumber: RULES.trim(row.tahun),
        lokasiRak: RULES.trim(row.lokasi_rak)
      }
    });
  }
  return out;
}

/**
 * Provider eksternal. Gagal diam-diam adalah perilaku yang diinginkan: survei tidak boleh
 * berhenti hanya karena Google Books lambat atau kuotanya habis.
 */
function searchBooksExternal_(query, limit) {
  var apiKey = scriptProps_().getProperty(PROP_BOOK_API_KEY);
  var url = 'https://www.googleapis.com/books/v1/volumes' +
    '?q=' + encodeURIComponent(query) +
    '&maxResults=' + Math.min(limit || 5, 10) +
    '&country=ID';
  if (apiKey) url += '&key=' + encodeURIComponent(apiKey);

  try {
    var response = UrlFetchApp.fetch(url, {
      muteHttpExceptions: true,
      followRedirects: true,
      validateHttpsCertificates: true
    });
    if (response.getResponseCode() !== 200) {
      logError_('searchBooksExternal_', 'HTTP ' + response.getResponseCode());
      return [];
    }
    var data = JSON.parse(response.getContentText());
    var items = data.items || [];
    var out = [];
    for (var i = 0; i < items.length; i++) {
      var info = items[i].volumeInfo || {};
      var tahun = String(info.publishedDate || '').substring(0, 4);
      out.push({
        id: 'GB:' + String(items[i].id || ''),
        label: String(info.title || ''),
        subtitle: [(info.authors || []).join(', '), tahun, 'katalog eksternal']
          .filter(function (v) { return !!v; }).join(' · '),
        external: true,
        metadata: {
          sourceType: 'EKSTERNAL',
          jenisSumberKode: '1',
          jenisSumberNama: 'Publikasi',
          judulSumber: String(info.title || ''),
          tahunSumber: tahun
        }
      });
    }
    return out;
  } catch (e) {
    logError_('searchBooksExternal_', e);
    return [];
  }
}
