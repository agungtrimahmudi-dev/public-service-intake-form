/* DIHASILKAN OLEH tools/build.js - JANGAN DIEDIT LANGSUNG.
   Sumber: shared/search.js
   Ubah berkas sumbernya, lalu jalankan: node tools/build.js */
/**
 * Pencarian dan perangkingan master data.
 *
 * Dipisah dari MasterData.gs supaya perangkingan bisa diuji di Node tanpa spreadsheet.
 * Aturan urutannya: yang persis di depan dulu, baru alias, baru yang sekadar mengandung.
 * Tanpa urutan yang stabil, saran autocomplete terasa acak dan respondent berhenti memakainya.
 */

var SEARCH = (function () {

  function norm(value) {
    return String(value === null || value === undefined ? '' : value)
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function splitAlias(value) {
    return String(value === null || value === undefined ? '' : value)
      .split(/[;,|]/);
  }

  /**
   * Skor satu kandidat terhadap query.
   * Nilai lebih besar berarti lebih relevan; 0 berarti tidak cocok sama sekali.
   */
  function score(fields, query) {
    var q = norm(query);
    if (!q) return 0;
    var best = 0;

    var primary = norm(fields.primary);
    if (primary === q) best = Math.max(best, 100);
    else if (primary.indexOf(q) === 0) best = Math.max(best, 80);
    else if (primary.indexOf(' ' + q) > -1) best = Math.max(best, 60);
    else if (primary.indexOf(q) > -1) best = Math.max(best, 50);

    var aliases = fields.aliases || [];
    for (var i = 0; i < aliases.length; i++) {
      var a = norm(aliases[i]);
      if (!a) continue;
      if (a === q) best = Math.max(best, 90);
      else if (a.indexOf(q) === 0) best = Math.max(best, 70);
      else if (a.indexOf(q) > -1) best = Math.max(best, 40);
    }

    var extras = fields.extras || [];
    for (var j = 0; j < extras.length; j++) {
      var e = norm(extras[j]);
      if (e && e.indexOf(q) > -1) best = Math.max(best, 20);
    }

    // Semua kata query muncul, meski terpisah. Menolong "baubau angka 2026".
    if (best === 0) {
      var words = q.split(' ');
      var haystack = primary + ' ' + norm(aliases.join(' ')) + ' ' + norm(extras.join(' '));
      var allFound = words.length > 0;
      for (var k = 0; k < words.length; k++) {
        if (haystack.indexOf(words[k]) === -1) { allFound = false; break; }
      }
      if (allFound) best = 15;
    }

    return best;
  }

  /**
   * @param items    array data mentah
   * @param query    teks yang diketik respondent
   * @param extract  fungsi item -> { primary, aliases, extras }
   * @param limit    jumlah maksimum hasil
   */
  function rank(items, query, extract, limit) {
    var scored = [];
    for (var i = 0; i < items.length; i++) {
      var s = score(extract(items[i]), query);
      if (s > 0) scored.push({ item: items[i], score: s, index: i });
    }
    scored.sort(function (a, b) {
      if (b.score !== a.score) return b.score - a.score;
      return a.index - b.index; // urutan sheet dipertahankan saat skor sama
    });
    var out = [];
    var max = limit || 8;
    for (var j = 0; j < scored.length && j < max; j++) out.push(scored[j].item);
    return out;
  }

  return { norm: norm, splitAlias: splitAlias, score: score, rank: rank };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { SEARCH: SEARCH };
}
