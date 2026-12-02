/* DIHASILKAN OLEH tools/build.js - JANGAN DIEDIT LANGSUNG.
   Sumber: shared/rules.js
   Ubah berkas sumbernya, lalu jalankan: node tools/build.js */
/**
 * Rule engine dan validator survey form 2026.
 *
 * Aturan kondisional dan syarat wajib isian hanya boleh ditulis di sini. UI membaca
 * hasilnya untuk menampilkan atau menyembunyikan pertanyaan, backend memanggilnya lagi
 * sebelum menulis ke spreadsheet, dan tools/test.js mengujinya di Node.
 *
 * Sama seperti survey-def.js, berkas ini disalin apa adanya ke sisi server dan sisi klien
 * oleh tools/build.js, jadi harus tetap ES5 dan bebas dependensi.
 *
 * Peta aturan ke formulir sumber ada di docs/BUSINESS_RULES.md.
 */

var RULES = (function () {

  var LAYANAN_PEMICU_BLOK3 = ['1', '2', '4', '8'];
  var KATEGORI_PEMICU_PEMBANGUNAN = ['1', '2', '3', '4'];
  var STATUS_SUDAH_DIPEROLEH = ['1', '2'];

  /* ------------------------------------------------------------------ utilitas */

  function has(list, value) {
    if (!list) return false;
    for (var i = 0; i < list.length; i++) {
      if (String(list[i]) === String(value)) return true;
    }
    return false;
  }

  function intersects(list, values) {
    for (var i = 0; i < values.length; i++) {
      if (has(list, values[i])) return true;
    }
    return false;
  }

  function isBlank(value) {
    return value === null || value === undefined || String(value).trim() === '';
  }

  function trim(value) {
    return value === null || value === undefined ? '' : String(value).trim();
  }

  function findOption(list, code) {
    for (var i = 0; i < list.length; i++) {
      if (list[i].code === String(code)) return list[i];
    }
    return null;
  }

  function labelOf(list, code) {
    var opt = findOption(list, code);
    return opt ? opt.label : '';
  }

  /**
   * Menyeragamkan jawaban pilihan ganda menjadi daftar kode.
   *
   * Nilai yang masuk bisa berupa daftar (jawaban baru), string tunggal (draft lama yang
   * tersimpan sebelum jenis sumber data boleh lebih dari satu, atau payload pihak luar),
   * atau kosong. Ketiganya diperlakukan sama supaya aturan dan sanitizer tidak perlu
   * memeriksa tipe di setiap tempat.
   */
  function toCodeList(value) {
    var out = [];
    var list;
    if (value === null || value === undefined || value === '') list = [];
    else if (Array.isArray(value)) list = value;
    else list = [value];

    for (var i = 0; i < list.length; i++) {
      var code = trim(list[i]);
      if (code && out.indexOf(code) === -1) out.push(code);
    }
    return out;
  }

  /** Label beberapa kode sekaligus, untuk ringkasan review dan kolom spreadsheet. */
  function labelsOf(list, codes, separator) {
    var out = [];
    var items = toCodeList(codes);
    for (var i = 0; i < items.length; i++) {
      var label = labelOf(list, items[i]);
      if (label) out.push(label);
    }
    return out.join(separator === undefined ? ', ' : separator);
  }

  /** Menjumlahkan kode bitmask supaya angkanya sebanding dengan questionnaire kertas. */
  function bitmask(codes) {
    var total = 0;
    for (var i = 0; i < (codes || []).length; i++) {
      var n = parseInt(codes[i], 10);
      if (!isNaN(n)) total += n;
    }
    return total;
  }

  /**
   * Apps Script dan browser sudah memuat SURVEY_DEF sebagai global; Node memuatnya lewat
   * require dan meneruskannya sebagai argumen. Pembacaan global dijaga supaya tidak
   * melempar ReferenceError di lingkungan yang tidak punya global itu.
   */
  function defaultDef() {
    return typeof SURVEY_DEF !== 'undefined' ? SURVEY_DEF : null;
  }

  function isTrue(value) {
    var v = trim(value).toUpperCase();
    return v === 'TRUE' || v === 'YA' || v === '1' || v === 'YES';
  }

  function intConfig(config, key, fallback) {
    var n = parseInt(trim(config && config[key]), 10);
    return isNaN(n) ? fallback : n;
  }

  /** Nomor HP Indonesia disimpan dalam satu bentuk: 08xxxxxxxxxx. */
  function normalizePhone(value) {
    var digits = trim(value).replace(/[^0-9+]/g, '');
    if (digits.indexOf('+62') === 0) digits = '0' + digits.substring(3);
    else if (digits.indexOf('62') === 0 && digits.length > 10) digits = '0' + digits.substring(2);
    digits = digits.replace(/[^0-9]/g, '');
    if (digits.length > 0 && digits.charAt(0) === '8') digits = '0' + digits;
    return digits;
  }

  function isValidPhone(value) {
    var p = normalizePhone(value);
    return /^0[0-9]{8,14}$/.test(p);
  }

  function isValidEmail(value) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trim(value));
  }

  /* ---------------------------------------------------- aturan tampil pertanyaan */

  /**
   * Aturan tampil bisa dipanggil atas payload yang datang dari luar, termasuk payload
   * cacat. Membaca respondentt lewat penjaga ini membuat aturan mengembalikan false alih-alih
   * melempar, sehingga kesalahan muncul sebagai pesan validasi, bukan sebagai kegagalan
   * server yang tidak menjelaskan apa pun kepada respondent.
   */
  function resp(state) {
    return (state && state.respondentt) ? state.respondentt : {};
  }

  /** R1 - jenis disabilitas hanya bila Rincian 7 dijawab Ya. */
  function showDisabilityType(state) {
    return resp(state).disabilitasStatus === '1';
  }

  /** R2 - isian pekerjaan lain bila Rincian 8 berkode 7. */
  function showJobOther(state) {
    return resp(state).pekerjaan === '7';
  }

  /** R3 - isian kategori organization lain bila section 9 berkode 9. */
  function showKategoriOther(state) {
    return resp(state).kategoriOrganization === '9';
  }

  /** R4 - isian pemanfaatan lain bila Rincian 10 berkode 5. */
  function showPemanfaatanOther(state) {
    return resp(state).pemanfaatan === '5';
  }

  /** R5 - isian sarana lain bila Rincian 12 memuat kode 32. */
  function showChannelOther(state) {
    return has(state && state.channels, '32');
  }

  /**
   * Sarana utama. Formulir menulisnya tunggal, sedangkan Rincian 12 boleh lebih dari satu.
   * Pertanyaan tambahan hanya muncul saat memang ambigu, dan bisa dimatikan lewat CONFIG.
   */
  function showChannelPrimary(state, config) {
    if (!isTrue(config && config.ASK_SARANA_UTAMA ? config.ASK_SARANA_UTAMA : 'TRUE')) return false;
    return ((state && state.channels) || []).length > 1;
  }

  function primaryChannelCode(state, config) {
    var channels = (state && state.channels) || [];
    if (channels.length === 0) return '';
    if (channels.length === 1) return String(channels[0]);
    if (showChannelPrimary(state, config) && !isBlank(state.channelPrimary)) {
      return String(state.channelPrimary);
    }
    // CONFIG mematikan pertanyaan: ambil kode terkecil yang dipilih.
    var lowest = channels[0];
    for (var i = 1; i < channels.length; i++) {
      if (parseInt(channels[i], 10) < parseInt(lowest, 10)) lowest = channels[i];
    }
    return String(lowest);
  }

  /** R10 - teks indikator ke-8 menyebut sarana utama yang dipilih respondent. */
  function indicatorText(indicator, state, config, def) {
    if (!indicator.contextual) return indicator.text;
    var code = primaryChannelCode(state, config);
    if (!code) return indicator.fallbackText || indicator.text;
    var opt = findOption(def.options.saranaLayanan, code);
    if (!opt) return indicator.fallbackText || indicator.text;
    var name = opt.short || opt.label;
    if (opt.other) {
      var manual = trim(state.channelOther);
      if (manual) name = manual;
    }
    return indicator.text.replace('{SARANA_UTAMA}', name);
  }

  /** R6 - Blok III diisi bila section 11 memuat kode 1, 2, 4, atau 8. */
  function showBlockIII(state) {
    return intersects(state && state.services, LAYANAN_PEMICU_BLOK3);
  }

  /** R7 - kolom (4)(5)(6) diisi bila data sudah diperoleh. */
  function showSourceMeta(item) {
    return has(STATUS_SUDAH_DIPEROLEH, (item || {}).statusPerolehan);
  }

  /** R8 - kolom (7) diisi bila data sudah diperoleh dan section 9 berkode 1-4. */
  function showPembangunan(item, state) {
    return showSourceMeta(item) &&
           has(KATEGORI_PEMICU_PEMBANGUNAN, resp(state).kategoriOrganization);
  }

  /** R9 - kolom (8) diisi bila data sudah diperoleh. Lihat catatan di BUSINESS_RULES.md. */
  function showQualityScore(item) {
    return showSourceMeta(item);
  }

  /** Langkah yang benar-benar ditampilkan pada state saat ini. */
  function visibleSteps(state, def) {
    state = state || {};
    var out = [];
    for (var i = 0; i < def.steps.length; i++) {
      var step = def.steps[i];
      if (step.id === 'kebutuhan' && !showBlockIII(state)) continue;
      out.push(step);
    }
    return out;
  }

  /* ------------------------------------------------------------------ validasi */

  function err(step, field, message) {
    return { step: step, field: field, message: message };
  }

  function requireChoice(errors, step, field, value, list, message) {
    if (isBlank(value)) {
      errors.push(err(step, field, message));
    } else if (!findOption(list, value)) {
      errors.push(err(step, field, 'Pilihan tidak dikenali. Silakan pilih ulang.'));
    }
  }

  /** Versi jamak requireChoice: minimal satu kode, dan semua kode harus dikenali. */
  function requireChoices(errors, step, field, values, list, message) {
    var codes = toCodeList(values);
    if (codes.length === 0) {
      errors.push(err(step, field, message));
      return;
    }
    for (var i = 0; i < codes.length; i++) {
      if (!findOption(list, codes[i])) {
        errors.push(err(step, field, 'Pilihan tidak dikenali. Silakan pilih ulang.'));
        return;
      }
    }
  }

  function validateIdentitas(state, config, def, errors) {
    var r = resp(state);
    var step = 'identitas';

    if (isTrue(config.REQUIRE_NAMA) && isBlank(r.nama)) {
      errors.push(err(step, 'nama', 'Mohon isi nama Anda.'));
    }
    if (isTrue(config.REQUIRE_EMAIL) && isBlank(r.email)) {
      errors.push(err(step, 'email', 'Mohon isi alamat e-mail Anda.'));
    }
    if (!isBlank(r.email) && !isValidEmail(r.email)) {
      errors.push(err(step, 'email', 'Format e-mail belum benar. Contoh: nama@email.com'));
    }
    if (isTrue(config.REQUIRE_HP) && isBlank(r.noHp)) {
      errors.push(err(step, 'noHp', 'Mohon isi nomor handphone Anda.'));
    }
    if (!isBlank(r.noHp) && !isValidPhone(r.noHp)) {
      errors.push(err(step, 'noHp', 'Nomor handphone belum benar. Contoh: 081234567890'));
    }

    requireChoice(errors, step, 'jenisKelamin', r.jenisKelamin, def.options.jenisKelamin,
      'Mohon pilih jenis kelamin.');
    requireChoice(errors, step, 'pendidikan', r.pendidikan, def.options.pendidikan,
      'Mohon pilih pendidikan tertinggi yang ditamatkan.');
    requireChoice(errors, step, 'umur', r.umur, def.options.umur,
      'Mohon pilih kelompok umur Anda.');
    requireChoice(errors, step, 'disabilitasStatus', r.disabilitasStatus,
      def.options.disabilitasStatus,
      'Mohon jawab pertanyaan tentang disabilitas.');

    if (showDisabilityType(state)) {
      requireChoice(errors, step, 'disabilitasJenis', r.disabilitasJenis,
        def.options.disabilitasJenis, 'Mohon pilih jenis disabilitas.');
    }
  }

  function validateProfil(state, config, def, errors) {
    var r = resp(state);
    var step = 'profil';

    requireChoice(errors, step, 'pekerjaan', r.pekerjaan, def.options.pekerjaan,
      'Mohon pilih pekerjaan utama Anda.');
    if (showJobOther(state) && isBlank(r.pekerjaanLain)) {
      errors.push(err(step, 'pekerjaanLain', 'Mohon sebutkan pekerjaan Anda.'));
    }

    requireChoice(errors, step, 'kategoriOrganization', r.kategoriOrganization,
      def.options.kategoriOrganization, 'Mohon pilih kategori organization.');
    if (showKategoriOther(state) && isBlank(r.kategoriOrganizationLain)) {
      errors.push(err(step, 'kategoriOrganizationLain', 'Mohon sebutkan kategori organization.'));
    }

    requireChoice(errors, step, 'pemanfaatan', r.pemanfaatan, def.options.pemanfaatan,
      'Mohon pilih pemanfaatan utama hasil kunjungan Anda.');
    if (showPemanfaatanOther(state) && isBlank(r.pemanfaatanLain)) {
      errors.push(err(step, 'pemanfaatanLain', 'Mohon sebutkan pemanfaatannya.'));
    }
  }

  function validateLayanan(state, config, def, errors) {
    var step = 'layanan';
    state = state || {};

    if (!state.services || state.services.length === 0) {
      errors.push(err(step, 'services',
        'Mohon pilih minimal satu jenis layanan yang Anda gunakan.'));
    }
    if (!state.channels || state.channels.length === 0) {
      errors.push(err(step, 'channels',
        'Mohon pilih minimal satu sarana yang Anda gunakan.'));
    }
    if (showChannelOther(state) && isBlank(state.channelOther)) {
      errors.push(err(step, 'channelOther', 'Mohon sebutkan sarana lain yang digunakan.'));
    }
    if (showChannelPrimary(state, config) && isBlank(state.channelPrimary)) {
      errors.push(err(step, 'channelPrimary',
        'Mohon pilih sarana yang paling sering Anda gunakan.'));
    }
    if (!isBlank(state.channelPrimary) && !has(state.channels, state.channelPrimary)) {
      errors.push(err(step, 'channelPrimary',
        'Sarana utama harus salah satu sarana yang Anda pilih.'));
    }
  }

  function validateKepuasan(state, config, def, errors) {
    var step = 'kepuasan';
    state = state || {};
    var answers = state.satisfaction || {};
    var scale = def.ratingScale;
    for (var i = 0; i < def.indikator.length; i++) {
      var ind = def.indikator[i];
      var value = answers[ind.id];
      if (isBlank(value)) {
        errors.push(err(step, ind.id,
          'Mohon beri nilai kepuasan untuk pernyataan nomor ' + ind.no + '.'));
        continue;
      }
      var n = parseInt(value, 10);
      if (isNaN(n) || n < scale.min || n > scale.max) {
        errors.push(err(step, ind.id,
          'Nilai kepuasan nomor ' + ind.no + ' harus antara ' + scale.min +
          ' dan ' + scale.max + '.'));
      }
    }
  }

  function validateKebutuhan(state, config, def, errors) {
    var step = 'kebutuhan';
    state = state || {};
    if (!showBlockIII(state)) return;

    var items = state.dataNeeds || [];
    var min = intConfig(config, 'BLOK3_MIN_ITEMS', 1);
    var max = intConfig(config, 'BLOK3_MAX_ITEMS', 10);

    if (items.length < min) {
      errors.push(err(step, 'dataNeeds',
        'Mohon isi minimal ' + min + ' kebutuhan data.'));
      return;
    }
    if (items.length > max) {
      errors.push(err(step, 'dataNeeds',
        'Kebutuhan data maksimal ' + max + ' baris.'));
      return;
    }

    for (var i = 0; i < items.length; i++) {
      var item = items[i] || {};
      var no = i + 1;
      var prefix = 'item' + i + '.';

      if (isBlank(item.namaData)) {
        errors.push(err(step, prefix + 'namaData',
          'Mohon isi data yang dibutuhkan pada baris ' + no + '.'));
      }
      requireChoice(errors, step, prefix + 'statusPerolehan', item.statusPerolehan,
        def.options.statusPerolehan,
        'Mohon pilih status perolehan data pada baris ' + no + '.');

      if (showSourceMeta(item)) {
        requireChoices(errors, step, prefix + 'jenisSumber', item.jenisSumber,
          def.options.jenisSumber,
          'Mohon pilih minimal satu jenis sumber data pada baris ' + no + '.');
        if (isBlank(item.judulSumber)) {
          errors.push(err(step, prefix + 'judulSumber',
            'Mohon isi judul sumber data pada baris ' + no + '.'));
        }
        if (isBlank(item.tahunSumber)) {
          errors.push(err(step, prefix + 'tahunSumber',
            'Mohon isi tahun sumber data pada baris ' + no + '.'));
        } else {
          var year = parseInt(item.tahunSumber, 10);
          var maxYear = def.meta.surveyYear + 1;
          if (isNaN(year) || year < 1960 || year > maxYear) {
            errors.push(err(step, prefix + 'tahunSumber',
              'Tahun sumber data pada baris ' + no + ' harus antara 1960 dan ' +
              maxYear + '.'));
          }
        }
      }

      if (showPembangunan(item, state)) {
        requireChoice(errors, step, prefix + 'digunakanPembangunan',
          item.digunakanPembangunan, def.options.digunakanPembangunan,
          'Mohon jawab pertanyaan perencanaan/evaluasi pada baris ' + no + '.');
      }

      if (showQualityScore(item)) {
        var nilai = item.nilaiKualitas;
        if (isBlank(nilai)) {
          errors.push(err(step, prefix + 'nilaiKualitas',
            'Mohon beri nilai kepuasan kualitas data pada baris ' + no + '.'));
        } else {
          var v = parseInt(nilai, 10);
          if (isNaN(v) || v < def.ratingScale.min || v > def.ratingScale.max) {
            errors.push(err(step, prefix + 'nilaiKualitas',
              'Nilai kualitas data pada baris ' + no + ' harus antara ' +
              def.ratingScale.min + ' dan ' + def.ratingScale.max + '.'));
          }
        }
      }
    }
  }

  function validateCatatan(state, config, def, errors) {
    state = state || {};
    var max = intConfig(config, 'KRITIK_MAX_CHARS', 1000);
    if (trim(state.notes).length > max) {
      errors.push(err('catatan', 'notes',
        'Kritik dan saran maksimal ' + max + ' karakter.'));
    }
  }

  var STEP_VALIDATORS = {
    identitas: validateIdentitas,
    profil: validateProfil,
    layanan: validateLayanan,
    kepuasan: validateKepuasan,
    kebutuhan: validateKebutuhan,
    catatan: validateCatatan
  };

  function validateStep(stepId, state, config, def) {
    var errors = [];
    var fn = STEP_VALIDATORS[stepId];
    if (fn) fn(state, config || {}, def || defaultDef(), errors);
    return errors;
  }

  /** Validasi seluruh survei. Dipanggil frontend sebelum review, dan backend sebelum tulis. */
  function validateAll(state, config, def) {
    def = def || defaultDef();
    config = config || {};
    var errors = [];
    for (var key in STEP_VALIDATORS) {
      if (STEP_VALIDATORS.hasOwnProperty(key)) {
        STEP_VALIDATORS[key](state, config, def, errors);
      }
    }
    return errors;
  }

  /** Ringkasan per langkah untuk halaman review. */
  function stepStatus(state, config, def) {
    def = def || defaultDef();
    var out = [];
    var steps = visibleSteps(state, def);
    for (var i = 0; i < steps.length; i++) {
      var step = steps[i];
      if (step.id === 'review') continue;
      var errors = validateStep(step.id, state, config, def);
      out.push({
        id: step.id,
        title: step.title,
        complete: errors.length === 0,
        errorCount: errors.length,
        firstError: errors.length ? errors[0].message : ''
      });
    }
    return out;
  }

  return {
    // utilitas dipakai bersama UI dan backend
    has: has,
    intersects: intersects,
    isBlank: isBlank,
    trim: trim,
    findOption: findOption,
    labelOf: labelOf,
    labelsOf: labelsOf,
    toCodeList: toCodeList,
    bitmask: bitmask,
    isTrue: isTrue,
    intConfig: intConfig,
    normalizePhone: normalizePhone,
    isValidPhone: isValidPhone,
    isValidEmail: isValidEmail,

    // aturan tampil
    showDisabilityType: showDisabilityType,
    showJobOther: showJobOther,
    showKategoriOther: showKategoriOther,
    showPemanfaatanOther: showPemanfaatanOther,
    showChannelOther: showChannelOther,
    showChannelPrimary: showChannelPrimary,
    primaryChannelCode: primaryChannelCode,
    indicatorText: indicatorText,
    showBlockIII: showBlockIII,
    showSourceMeta: showSourceMeta,
    showPembangunan: showPembangunan,
    showQualityScore: showQualityScore,
    visibleSteps: visibleSteps,

    // validasi
    validateStep: validateStep,
    validateAll: validateAll,
    stepStatus: stepStatus
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { RULES: RULES };
}
