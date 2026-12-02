/**
 * Pencarian master data untuk autocomplete.
 *
 * Semua fungsi di sini dipanggil dari browser lewat google.script.run, jadi:
 *   - hanya mengembalikan field yang memang ditampilkan, tidak seluruh baris sheet;
 *   - tidak pernah melempar error ke UI, karena kegagalan pencarian tidak boleh
 *     menghentikan pengisian survei. Kegagalan cukup berarti "tidak ada saran".
 */

function searchOrganization(query) {
  try {
    var config = getConfig();
    var minChars = RULES.intConfig(config, 'AUTOCOMPLETE_MIN_CHARS', 2);
    var limit = RULES.intConfig(config, 'AUTOCOMPLETE_LIMIT', 8);
    if (RULES.trim(query).length < minChars) return [];

    var rows = readMasterCached_(SHEET.MASTER_INSTANSI);
    var hits = SEARCH.rank(rows, query, function (row) {
      return {
        primary: row.nama_resmi,
        aliases: SEARCH.splitAlias(row.alias),
        extras: [row.kab_kota, row.provinsi]
      };
    }, limit);

    var out = [];
    for (var i = 0; i < hits.length; i++) {
      var row = hits[i];
      var wilayah = RULES.trim(row.kab_kota);
      var kategori = RULES.trim(row.kategori_nama);
      out.push({
        id: String(row.organization_id || ''),
        label: String(row.nama_resmi || ''),
        subtitle: [kategori, wilayah].filter(function (v) { return !!v; }).join(' · '),
        metadata: {
          kategoriKode: String(row.kategori_kode || ''),
          kategoriNama: kategori
        }
      });
    }
    return out;
  } catch (e) {
    logError_('searchOrganization', e);
    return [];
  }
}

function searchProduk(query) {
  try {
    var config = getConfig();
    var minChars = RULES.intConfig(config, 'AUTOCOMPLETE_MIN_CHARS', 2);
    var limit = RULES.intConfig(config, 'AUTOCOMPLETE_LIMIT', 8);
    if (RULES.trim(query).length < minChars) return [];

    var results = searchProdukLocal_(query, limit);

    // Master buku ikut dicari supaya koleksi perpustakaan muncul di kolom yang sama.
    var provider = RULES.trim(config.BOOK_PROVIDER).toUpperCase();
    if (results.length < limit && provider !== 'OFF') {
      var books = searchBooks(query, limit - results.length);
      results = results.concat(books);
    }
    return results;
  } catch (e) {
    logError_('searchProduk', e);
    return [];
  }
}

function searchProdukLocal_(query, limit) {
  var rows = readMasterCached_(SHEET.MASTER_PRODUCTS);
  var hits = SEARCH.rank(rows, query, function (row) {
    return {
      primary: row.judul,
      aliases: SEARCH.splitAlias(row.keyword),
      extras: [row.wilayah, row.tahun, row.jenis_sumber]
    };
  }, limit);

  var out = [];
  for (var i = 0; i < hits.length; i++) {
    var row = hits[i];
    var tahun = RULES.trim(row.tahun);
    var judul = RULES.trim(row.judul);
    out.push({
      id: String(row.produk_id || ''),
      label: tahun ? judul + ' ' + tahun : judul,
      subtitle: [RULES.trim(row.jenis_sumber), RULES.trim(row.wilayah)]
        .filter(function (v) { return !!v; }).join(' · '),
      metadata: {
        sourceType: 'MASTER_PRODUK',
        jenisSumberKode: String(row.jenis_sumber_kode || ''),
        jenisSumberNama: RULES.trim(row.jenis_sumber),
        judulSumber: judul,
        tahunSumber: tahun
      }
    });
  }
  return out;
}
