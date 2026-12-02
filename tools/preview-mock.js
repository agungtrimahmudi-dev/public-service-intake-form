/*
  Tiruan backend untuk preview lokal.

  Tujuannya satu: alur pengisian bisa dicoba dan ditinjau tanpa akun Google. Yang ditiru
  hanya permukaannya, dan sengaja meniru perilaku yang penting saja - pencarian master
  dengan perangkingan yang sama seperti produksi, jeda jaringan, validasi ulang di sisi
  server, dan idempotency.

  Berkas ini disisipkan ke preview/index.html oleh tools/build.js dan tidak pernah ikut
  ke Apps Script.
*/

/*__SEARCH_SRC__*/

(function () {
  var SAMPLE = /*__SAMPLE_DATA__*/null;
  var LATENCY_MS = 350;

  function toObjects(rows, headers) {
    var out = [];
    for (var i = 0; i < rows.length; i++) {
      var obj = {};
      for (var c = 0; c < headers.length; c++) obj[headers[c]] = rows[i][c];
      out.push(obj);
    }
    return out;
  }

  var INSTANSI = toObjects(SAMPLE.MASTER_INSTANSI, [
    'organization_id', 'nama_resmi', 'alias', 'kategori_kode', 'kategori_nama',
    'kab_kota', 'provinsi', 'aktif']);

  var PRODUK = toObjects(SAMPLE.MASTER_PRODUCTS, [
    'produk_id', 'jenis_sumber_kode', 'jenis_sumber', 'judul', 'tahun', 'wilayah',
    'keyword', 'url_referensi', 'aktif']);

  var BUKU = toObjects(SAMPLE.MASTER_BUKU, [
    'book_id', 'isbn10', 'isbn13', 'judul', 'subtitle', 'penulis', 'penerbit', 'tahun',
    'kategori', 'lokasi_rak', 'jumlah_eksemplar', 'tersedia', 'external_source',
    'external_id', 'aktif']);

  var submissions = {};
  var counter = 0;

  function later(value) {
    return new Promise(function (resolve) {
      setTimeout(function () { resolve(value); }, LATENCY_MS);
    });
  }

  function pad(n, len) {
    var s = String(n);
    while (s.length < len) s = '0' + s;
    return s;
  }

  window.MOCK_API = {

    searchOrganization: function (query) {
      var hits = SEARCH.rank(INSTANSI, query, function (row) {
        return {
          primary: row.nama_resmi,
          aliases: SEARCH.splitAlias(row.alias),
          extras: [row.kab_kota, row.provinsi]
        };
      }, 8);
      return later(hits.map(function (row) {
        return {
          id: row.organization_id,
          label: row.nama_resmi,
          subtitle: row.kategori_nama + ' · ' + row.kab_kota,
          metadata: { kategoriKode: row.kategori_kode, kategoriNama: row.kategori_nama }
        };
      }));
    },

    searchProduk: function (query) {
      var produk = SEARCH.rank(PRODUK, query, function (row) {
        return {
          primary: row.judul,
          aliases: SEARCH.splitAlias(row.keyword),
          extras: [row.wilayah, row.tahun, row.jenis_sumber]
        };
      }, 8).map(function (row) {
        return {
          id: row.produk_id,
          label: row.judul + ' ' + row.tahun,
          subtitle: row.jenis_sumber + ' · ' + row.wilayah,
          metadata: {
            sourceType: 'MASTER_PRODUK',
            jenisSumberKode: row.jenis_sumber_kode,
            jenisSumberNama: row.jenis_sumber,
            judulSumber: row.judul,
            tahunSumber: String(row.tahun)
          }
        };
      });

      var sisa = 8 - produk.length;
      var buku = sisa <= 0 ? [] : SEARCH.rank(BUKU, query, function (row) {
        return {
          primary: row.judul,
          aliases: [row.subtitle, row.penulis],
          extras: [row.penerbit, row.tahun, row.kategori]
        };
      }, sisa).map(function (row) {
        return {
          id: row.book_id,
          label: row.judul,
          subtitle: row.penulis + ' · ' + row.tahun + ' · ' +
            (String(row.tersedia).toUpperCase() === 'TRUE' ? 'Tersedia' : 'Sedang tidak tersedia'),
          metadata: {
            sourceType: 'MASTER_BUKU',
            jenisSumberKode: '1',
            jenisSumberNama: 'Publikasi',
            judulSumber: row.judul,
            tahunSumber: String(row.tahun)
          }
        };
      });

      return later(produk.concat(buku));
    },

    submitSurvey: function (payload) {
      var config = (window.__BOOTSTRAP__ || {}).config || SURVEY_DEF.configDefaults;
      var uuid = payload && payload.meta ? payload.meta.submissionUuid : '';

      if (!uuid) {
        return later({
          ok: false, errorCode: 'MISSING_UUID',
          message: 'Sesi pengisian tidak lengkap. Muat ulang halaman.'
        });
      }
      if (submissions[uuid]) {
        return later({
          ok: true, duplicate: true, responseId: submissions[uuid],
          message: 'Jawaban Anda sudah tersimpan sebelumnya.'
        });
      }

      var errors = RULES.validateAll(payload, config, SURVEY_DEF);
      if (errors.length > 0) {
        return later({
          ok: false, errorCode: 'VALIDATION_FAILED',
          message: 'Ada isian yang belum lengkap.', errors: errors
        });
      }

      counter += 1;
      var responseId = (config.RESPONSE_ID_PREFIX || 'SURVEY26') + '-' + pad(counter, 6);
      submissions[uuid] = responseId;
      console.log('[preview] payload tersimpan', JSON.parse(JSON.stringify(payload)));
      return later({
        ok: true, duplicate: false, responseId: responseId,
        message: 'Survei berhasil dikirim.'
      });
    }
  };

  console.log('[preview] Backend tiruan aktif. Data tidak disimpan ke mana pun.');
})();
