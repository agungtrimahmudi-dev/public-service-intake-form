/**
 * Uji rule engine, validator, perangkingan pencarian, dan sanitizer server.
 *
 * Tidak memerlukan Google. Berkas .gs yang murni logika dimuat ke dalam konteks vm dengan
 * stub seadanya, sehingga aturan yang benar-benar dipakai produksi yang diuji di sini,
 * bukan salinannya.
 *
 * Jalankan: node tools/test.js
 */

'use strict';

const assert = require('assert');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const { SURVEY_DEF } = require(path.join(ROOT, 'shared', 'survey-def.js'));
const { RULES } = require(path.join(ROOT, 'shared', 'rules.js'));
const { SEARCH } = require(path.join(ROOT, 'shared', 'search.js'));

const DEF = SURVEY_DEF;
const CONFIG = Object.assign({}, DEF.configDefaults);

/* ------------------------------------------------- kerangka uji seadanya */

let passed = 0;
const failures = [];

function test(name, fn) {
  try {
    fn();
    passed++;
  } catch (error) {
    failures.push({ name, error });
  }
}

test('Perubahan CONFIG melewati cache lama setelah deployment', () => {
  const cache = new Map([
    ['survey_config_v1', JSON.stringify({ PENCACAH: '', MASTER_CACHE_SECONDS: '600' })]
  ]);
  const context = {
    SURVEY_DEF: { configDefaults: { MASTER_CACHE_SECONDS: '600' } },
    SHEET: { CONFIG: 'CONFIG' },
    CacheService: {
      getScriptCache: () => ({
        get: (key) => cache.get(key) || null,
        put: (key, value) => cache.set(key, value),
        remove: (key) => cache.delete(key),
        removeAll: (keys) => keys.forEach((key) => cache.delete(key))
      })
    },
    readSheet_: () => [{ key: 'PENCACAH', value: 'Agung' }]
  };
  vm.createContext(context);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'apps-script', 'Config.gs'), 'utf8'), context);
  assert.strictEqual(context.getConfig(false).PENCACAH, 'Agung');
  assert.ok(cache.has('survey_config_v2'));
});

/* ---------------------------------------------------------- data contoh */

function baseState(overrides) {
  const state = {
    respondentt: {
      nama: 'Agung', email: 'agung@example.com', noHp: '081234567890',
      jenisKelamin: '1', pendidikan: '3', umur: '3',
      disabilitasStatus: '2', disabilitasJenis: '',
      pekerjaan: '3', pekerjaanLain: '',
      organizationId: 'INS001', organizationNama: 'Pemerintah Kota Sample City',
      kategoriOrganization: '4', kategoriOrganizationLain: '',
      pemanfaatan: '2', pemanfaatanLain: ''
    },
    services: ['1'],
    channels: ['1'],
    channelOther: '',
    channelPrimary: '',
    satisfaction: {},
    dataNeeds: [{
      namaData: 'Jumlah penduduk per kecamatan',
      masterProductId: 'PRD005',
      sourceType: 'MASTER_PRODUK',
      statusPerolehan: '1',
      jenisSumber: ['4'],
      judulSumber: 'Jumlah Penduduk Menurut Kecamatan',
      tahunSumber: 2025,
      digunakanPembangunan: '1',
      nilaiKualitas: 9
    }],
    notes: '',
    meta: { startedAt: '2026-08-12T01:00:00.000Z', submissionUuid: 'uuid-contoh' }
  };
  for (const indikator of DEF.indikator) state.satisfaction[indikator.id] = 8;
  return Object.assign(state, overrides || {});
}

/* ================================================== aturan tampil (R1-R10) */

test('R1: jenis disabilitas hanya tampil ketika dijawab Ya', () => {
  const ya = baseState();
  ya.respondentt.disabilitasStatus = '1';
  assert.strictEqual(RULES.showDisabilityType(ya), true);

  const tidak = baseState();
  assert.strictEqual(RULES.showDisabilityType(tidak), false);
});

test('R2-R4: isian Lainnya mengikuti kode masing-masing rincian', () => {
  const s = baseState();
  s.respondentt.pekerjaan = '7';
  s.respondentt.kategoriOrganization = '9';
  s.respondentt.pemanfaatan = '5';
  assert.strictEqual(RULES.showJobOther(s), true);
  assert.strictEqual(RULES.showKategoriOther(s), true);
  assert.strictEqual(RULES.showPemanfaatanOther(s), true);

  const t = baseState();
  assert.strictEqual(RULES.showJobOther(t), false);
  assert.strictEqual(RULES.showKategoriOther(t), false);
  assert.strictEqual(RULES.showPemanfaatanOther(t), false);
});

test('R5: isian sarana lain hanya ketika kode 32 dipilih', () => {
  const s = baseState({ channels: ['1', '32'] });
  assert.strictEqual(RULES.showChannelOther(s), true);
  assert.strictEqual(RULES.showChannelOther(baseState({ channels: ['1', '16'] })), false);
});

test('R6: Blok III tampil untuk kode layanan 1, 2, 4, 8 dan tidak untuk 16 saja', () => {
  assert.strictEqual(RULES.showBlockIII(baseState({ services: ['16'] })), false);
  assert.strictEqual(RULES.showBlockIII(baseState({ services: [] })), false);
  for (const code of ['1', '2', '4', '8']) {
    assert.strictEqual(RULES.showBlockIII(baseState({ services: [code] })), true,
      'kode ' + code + ' seharusnya memunculkan Blok III');
  }
  assert.strictEqual(RULES.showBlockIII(baseState({ services: ['16', '4'] })), true);
});

test('R7: metadata sumber hanya untuk status 1 dan 2', () => {
  assert.strictEqual(RULES.showSourceMeta({ statusPerolehan: '1' }), true);
  assert.strictEqual(RULES.showSourceMeta({ statusPerolehan: '2' }), true);
  assert.strictEqual(RULES.showSourceMeta({ statusPerolehan: '3' }), false);
  assert.strictEqual(RULES.showSourceMeta({ statusPerolehan: '4' }), false);
  assert.strictEqual(RULES.showSourceMeta({ statusPerolehan: '' }), false);
});

test('R8: pertanyaan pembangunan butuh data diperoleh dan kategori organization 1-4', () => {
  const item = { statusPerolehan: '1' };
  for (const kategori of ['1', '2', '3', '4']) {
    const s = baseState();
    s.respondentt.kategoriOrganization = kategori;
    assert.strictEqual(RULES.showPembangunan(item, s), true, 'kategori ' + kategori);
  }
  for (const kategori of ['5', '6', '7', '8', '9']) {
    const s = baseState();
    s.respondentt.kategoriOrganization = kategori;
    assert.strictEqual(RULES.showPembangunan(item, s), false, 'kategori ' + kategori);
  }
  const s = baseState();
  assert.strictEqual(RULES.showPembangunan({ statusPerolehan: '3' }, s), false);
});

test('R9: nilai kualitas mengikuti syarat data sudah diperoleh', () => {
  assert.strictEqual(RULES.showQualityScore({ statusPerolehan: '2' }), true);
  assert.strictEqual(RULES.showQualityScore({ statusPerolehan: '4' }), false);
});

test('R10: teks indikator 8 menyebut sarana utama yang dipilih', () => {
  const indikator = DEF.indikator[7];
  assert.strictEqual(indikator.contextual, true);

  const satu = baseState({ channels: ['4'] });
  const teks = RULES.indicatorText(indikator, satu, CONFIG, DEF);
  assert.ok(teks.indexOf('Website Office / AllStats Office') > -1, teks);
  assert.strictEqual(teks.indexOf('{SARANA_UTAMA}'), -1);

  const kosong = baseState({ channels: [] });
  assert.strictEqual(RULES.indicatorText(indikator, kosong, CONFIG, DEF),
    indikator.fallbackText);

  const lainnya = baseState({ channels: ['32'], channelOther: 'Datang ke kecamatan' });
  assert.ok(RULES.indicatorText(indikator, lainnya, CONFIG, DEF)
    .indexOf('Datang ke kecamatan') > -1);
});

test('Sarana utama: tunggal otomatis, ganda ditanyakan, CONFIG bisa mematikannya', () => {
  const tunggal = baseState({ channels: ['8'] });
  assert.strictEqual(RULES.showChannelPrimary(tunggal, CONFIG), false);
  assert.strictEqual(RULES.primaryChannelCode(tunggal, CONFIG), '8');

  const ganda = baseState({ channels: ['2', '8'], channelPrimary: '8' });
  assert.strictEqual(RULES.showChannelPrimary(ganda, CONFIG), true);
  assert.strictEqual(RULES.primaryChannelCode(ganda, CONFIG), '8');

  const off = Object.assign({}, CONFIG, { ASK_SARANA_UTAMA: 'FALSE' });
  const gandaOff = baseState({ channels: ['4', '2'] });
  assert.strictEqual(RULES.showChannelPrimary(gandaOff, off), false);
  assert.strictEqual(RULES.primaryChannelCode(gandaOff, off), '2');
});

test('Langkah Blok III hilang dari navigasi ketika tidak berlaku', () => {
  const ids = RULES.visibleSteps(baseState({ services: ['16'] }), DEF)
    .map((step) => step.id);
  assert.strictEqual(ids.indexOf('kebutuhan'), -1);
  assert.ok(RULES.visibleSteps(baseState({ services: ['1'] }), DEF)
    .map((step) => step.id).indexOf('kebutuhan') > -1);
});

/* ============================================================== validasi */

test('State lengkap lolos validasi tanpa error', () => {
  const errors = RULES.validateAll(baseState(), CONFIG, DEF);
  assert.deepStrictEqual(errors, [], JSON.stringify(errors, null, 2));
});

test('Rating yang terlewat terdeteksi satu per satu', () => {
  const s = baseState();
  delete s.satisfaction.q03;
  s.satisfaction.q11 = '';
  const errors = RULES.validateStep('kepuasan', s, CONFIG, DEF);
  assert.strictEqual(errors.length, 2);
  assert.ok(errors[0].message.indexOf('nomor 3') > -1, errors[0].message);
  assert.ok(errors[1].message.indexOf('nomor 11') > -1, errors[1].message);
});

test('Rating di luar rentang 1-10 ditolak', () => {
  const s = baseState();
  s.satisfaction.q01 = 11;
  s.satisfaction.q02 = 0;
  assert.strictEqual(RULES.validateStep('kepuasan', s, CONFIG, DEF).length, 2);
});

test('E-mail salah format ditolak, dan kosong ditolak karena diputuskan wajib', () => {
  const salah = baseState();
  salah.respondentt.email = 'agung(at)example';
  const errors = RULES.validateStep('identitas', salah, CONFIG, DEF);
  assert.strictEqual(errors.length, 1);
  assert.strictEqual(errors[0].field, 'email');

  const kosong = baseState();
  kosong.respondentt.email = '';
  assert.strictEqual(RULES.validateStep('identitas', kosong, CONFIG, DEF).length, 1);

  const opsional = Object.assign({}, CONFIG, { REQUIRE_EMAIL: 'FALSE' });
  assert.strictEqual(RULES.validateStep('identitas', kosong, opsional, DEF).length, 0);
});

test('Nama dan nomor handphone wajib sesuai keputusan penanggung jawab', () => {
  assert.strictEqual(CONFIG.REQUIRE_NAMA, 'TRUE');
  assert.strictEqual(CONFIG.REQUIRE_EMAIL, 'TRUE');
  assert.strictEqual(CONFIG.REQUIRE_HP, 'TRUE');

  const kosong = baseState();
  kosong.respondentt.nama = '';
  kosong.respondentt.noHp = '';
  const fields = RULES.validateStep('identitas', kosong, CONFIG, DEF).map((e) => e.field);
  assert.ok(fields.indexOf('nama') > -1);
  assert.ok(fields.indexOf('noHp') > -1);
});

test('Opsi Lainnya tanpa isian ditolak', () => {
  const s = baseState();
  s.respondentt.pekerjaan = '7';
  const errors = RULES.validateStep('profil', s, CONFIG, DEF);
  assert.strictEqual(errors.length, 1);
  assert.strictEqual(errors[0].field, 'pekerjaanLain');

  s.respondentt.pekerjaanLain = 'Ibu rumah tangga';
  assert.strictEqual(RULES.validateStep('profil', s, CONFIG, DEF).length, 0);
});

test('Kode di luar daftar resmi ditolak, bukan diterima diam-diam', () => {
  const s = baseState();
  s.respondentt.pendidikan = '99';
  const errors = RULES.validateStep('identitas', s, CONFIG, DEF);
  assert.strictEqual(errors.length, 1);
  assert.ok(errors[0].message.indexOf('tidak dikenali') > -1);
});

test('Sarana utama harus salah satu sarana yang dipilih', () => {
  const s = baseState({ channels: ['1', '2'], channelPrimary: '16' });
  const errors = RULES.validateStep('layanan', s, CONFIG, DEF);
  assert.ok(errors.some((e) => e.field === 'channelPrimary'));
});

test('Blok III yang tidak berlaku tidak pernah memunculkan error', () => {
  const s = baseState({ services: ['16'], dataNeeds: [] });
  assert.deepStrictEqual(RULES.validateStep('kebutuhan', s, CONFIG, DEF), []);
  assert.deepStrictEqual(RULES.validateAll(s, CONFIG, DEF), []);
});

test('Blok III berlaku tapi kosong ditolak sesuai CONFIG minimum', () => {
  const s = baseState({ services: ['1'], dataNeeds: [] });
  const errors = RULES.validateStep('kebutuhan', s, CONFIG, DEF);
  assert.strictEqual(errors.length, 1);
  assert.strictEqual(errors[0].field, 'dataNeeds');

  const bebas = Object.assign({}, CONFIG, { BLOK3_MIN_ITEMS: '0' });
  assert.deepStrictEqual(RULES.validateStep('kebutuhan', s, bebas, DEF), []);
});

test('Metadata sumber wajib hanya ketika data sudah diperoleh', () => {
  const belum = baseState();
  belum.dataNeeds = [{ namaData: 'Data inflasi', statusPerolehan: '4' }];
  assert.deepStrictEqual(RULES.validateStep('kebutuhan', belum, CONFIG, DEF), []);

  const sudah = baseState();
  sudah.dataNeeds = [{ namaData: 'Data inflasi', statusPerolehan: '1' }];
  const errors = RULES.validateStep('kebutuhan', sudah, CONFIG, DEF);
  const fields = errors.map((e) => e.field);
  assert.ok(fields.indexOf('item0.jenisSumber') > -1);
  assert.ok(fields.indexOf('item0.judulSumber') > -1);
  assert.ok(fields.indexOf('item0.tahunSumber') > -1);
  assert.ok(fields.indexOf('item0.nilaiKualitas') > -1);
  assert.ok(fields.indexOf('item0.digunakanPembangunan') > -1);
});

test('Jenis sumber data boleh lebih dari satu', () => {
  const s = baseState();
  s.dataNeeds[0].jenisSumber = ['1', '4', '5'];
  assert.deepStrictEqual(RULES.validateStep('kebutuhan', s, CONFIG, DEF), []);
});

test('Jenis sumber data kosong ditolak, kode asing ditolak', () => {
  const kosong = baseState();
  kosong.dataNeeds[0].jenisSumber = [];
  assert.ok(RULES.validateStep('kebutuhan', kosong, CONFIG, DEF)
    .some((e) => e.field === 'item0.jenisSumber'));

  const asing = baseState();
  asing.dataNeeds[0].jenisSumber = ['4', '99'];
  assert.ok(RULES.validateStep('kebutuhan', asing, CONFIG, DEF)
    .some((e) => e.field === 'item0.jenisSumber'));
});

test('Jenis sumber data bentuk lama (string tunggal) tetap diterima', () => {
  const s = baseState();
  s.dataNeeds[0].jenisSumber = '4';
  assert.deepStrictEqual(RULES.validateStep('kebutuhan', s, CONFIG, DEF), []);
  assert.deepStrictEqual(RULES.toCodeList('4'), ['4']);
  assert.deepStrictEqual(RULES.toCodeList(''), []);
  assert.deepStrictEqual(RULES.toCodeList(['1', '1', ' 4 ']), ['1', '4']);
});

test('Beberapa jenis sumber ditulis sebagai satu kolom kode dan satu kolom label', () => {
  // Titik koma, bukan koma: setValues() akan membaca "1,4" sebagai angka pada spreadsheet
  // berlokal Indonesia.
  assert.strictEqual(RULES.toCodeList(['1', '4']).join(';'), '1;4');
  assert.strictEqual(RULES.labelsOf(DEF.options.jenisSumber, ['1', '4'], '; '),
    'Publikasi; Tabulasi Data');
  assert.strictEqual(RULES.labelsOf(DEF.options.jenisSumber, [], '; '), '');
});

test('Pertanyaan pembangunan tidak diwajibkan untuk kategori organization di luar 1-4', () => {
  const s = baseState();
  s.respondentt.kategoriOrganization = '8';
  s.dataNeeds[0].digunakanPembangunan = '';
  assert.deepStrictEqual(RULES.validateStep('kebutuhan', s, CONFIG, DEF), []);
});

test('Tahun sumber di luar rentang wajar ditolak', () => {
  const s = baseState();
  s.dataNeeds[0].tahunSumber = 1899;
  assert.ok(RULES.validateStep('kebutuhan', s, CONFIG, DEF)
    .some((e) => e.field === 'item0.tahunSumber'));

  s.dataNeeds[0].tahunSumber = DEF.meta.surveyYear + 5;
  assert.ok(RULES.validateStep('kebutuhan', s, CONFIG, DEF)
    .some((e) => e.field === 'item0.tahunSumber'));

  s.dataNeeds[0].tahunSumber = DEF.meta.surveyYear;
  assert.deepStrictEqual(RULES.validateStep('kebutuhan', s, CONFIG, DEF), []);
});

test('Kritik dan saran dibatasi panjangnya', () => {
  const s = baseState({ notes: 'x'.repeat(1001) });
  assert.strictEqual(RULES.validateStep('catatan', s, CONFIG, DEF).length, 1);
  s.notes = 'x'.repeat(1000);
  assert.strictEqual(RULES.validateStep('catatan', s, CONFIG, DEF).length, 0);
});

test('Ringkasan review menandai bagian yang belum lengkap', () => {
  const s = baseState();
  delete s.satisfaction.q05;
  const status = RULES.stepStatus(s, CONFIG, DEF);
  const kepuasan = status.filter((row) => row.id === 'kepuasan')[0];
  assert.strictEqual(kepuasan.complete, false);
  assert.strictEqual(kepuasan.errorCount, 1);
  assert.strictEqual(status.filter((row) => row.id === 'identitas')[0].complete, true);
});

/* ============================================================== utilitas */

test('Bitmask layanan dijumlahkan seperti questionnaire kertas', () => {
  assert.strictEqual(RULES.bitmask(['1', '4', '8']), 13);
  assert.strictEqual(RULES.bitmask(['16']), 16);
  assert.strictEqual(RULES.bitmask([]), 0);
  assert.strictEqual(RULES.bitmask(['1', '2', '4', '8', '16', '32']), 63);
});

test('Nomor handphone dinormalisasi ke satu bentuk', () => {
  assert.strictEqual(RULES.normalizePhone('+62 812-3456-7890'), '081234567890');
  assert.strictEqual(RULES.normalizePhone('62812 3456 7890'), '081234567890');
  assert.strictEqual(RULES.normalizePhone('0812 3456 7890'), '081234567890');
  assert.strictEqual(RULES.normalizePhone('81234567890'), '081234567890');
  assert.strictEqual(RULES.isValidPhone('0812'), false);
  assert.strictEqual(RULES.isValidPhone('081234567890'), true);
});

/* ======================================================== perangkingan cari */

const INSTANSI_CONTOH = [
  { nama_resmi: 'Dinas Pendidikan dan Kebudayaan Kota Sample City', alias: 'Disdikbud Sample City' },
  { nama_resmi: 'Badan Perencanaan Pembangunan Daerah Kota Sample City', alias: 'Bappeda Sample City' },
  { nama_resmi: 'Pemerintah Kota Sample City', alias: 'Pemkot Sample City; Pemkot' }
];

function extract(row) {
  return { primary: row.nama_resmi, aliases: SEARCH.splitAlias(row.alias), extras: [] };
}

test('Pencarian: awalan nama resmi menang atas kecocokan di tengah', () => {
  const hits = SEARCH.rank(INSTANSI_CONTOH, 'dinas', extract, 5);
  assert.strictEqual(hits.length, 1);
  assert.strictEqual(hits[0].nama_resmi, 'Dinas Pendidikan dan Kebudayaan Kota Sample City');
});

test('Pencarian: alias ikut dicocokkan', () => {
  const hits = SEARCH.rank(INSTANSI_CONTOH, 'bappeda', extract, 5);
  assert.strictEqual(hits[0].nama_resmi, 'Badan Perencanaan Pembangunan Daerah Kota Sample City');
});

test('Pencarian: kata yang terpisah tetap ditemukan', () => {
  const hits = SEARCH.rank(INSTANSI_CONTOH, 'sample', extract, 5);
  assert.strictEqual(hits.length, 3);
});

test('Pencarian: query tanpa kecocokan mengembalikan daftar kosong', () => {
  assert.deepStrictEqual(SEARCH.rank(INSTANSI_CONTOH, 'zzzz', extract, 5), []);
  assert.deepStrictEqual(SEARCH.rank(INSTANSI_CONTOH, '', extract, 5), []);
});

/* ================================================= sanitizer sisi server */

const pad2 = (n) => String(n).padStart(2, '0');

/**
 * Memuat berkas server yang murni logika ke dalam konteks vm.
 *
 * Repository.gs sengaja tidak dimuat: penggantinya adalah penampung di bawah, sehingga
 * writeSubmission_ yang sesungguhnya bisa dijalankan tanpa Google dan isi barisnya diperiksa.
 */
function loadServer() {
  const written = {};
  const gagal = { pada: '' };
  const fetchLog = [];
  const fetchBehavior = { mode: 'ok', code: 200, body: '' };
  const cacheStore = new Map();
  const props = { SURVEY_RESPONSE_COUNTER: '0' };
  const lockEvents = [];
  const lockControl = { releaseThrows: false };
  // Urutan efek samping jaringan vs flush spreadsheet. n8n membaca sheet segera setelah
  // menerima sinyal, jadi urutannya bagian dari kontrak, bukan detail implementasi.
  const seq = [];
  let uuidCounter = 0;
  const capture = (sheetName, rows) => {
    if (gagal.pada === sheetName) throw new Error('sheet ' + sheetName + ' gagal ditulis');
    if (!written[sheetName]) written[sheetName] = [];
    for (const row of rows) written[sheetName].push(row);
    return 2;
  };

  const context = {
    SURVEY_DEF,
    RULES,
    console,
      written,
      gagal,
      fetchLog,
      fetchBehavior,
      cacheStore,
      props,
      lockEvents,
      lockControl,
      seq,
      resetWritten: () => { for (const key of Object.keys(written)) delete written[key]; },
    // Penampung pengganti Repository.gs.
    appendRows_: (sheetName, rows) => capture(sheetName, rows),
    appendObjects_: (sheetName, objects) => capture(sheetName, objects),
    Utilities: {
      formatDate: (date, tz, format) => (format.indexOf("'T'") > -1
        ? `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}` +
          `T${pad2(date.getHours())}:${pad2(date.getMinutes())}:${pad2(date.getSeconds())}`
        : `${pad2(date.getDate())}/${pad2(date.getMonth() + 1)}/${date.getFullYear()} ` +
          `${pad2(date.getHours())}:${pad2(date.getMinutes())}`),
      getUuid: () => 'nonce-' + (++uuidCounter),
      computeHmacSha256Signature: (value, key) => {
        const bytes = crypto.createHmac('sha256', key).update(value, 'utf8').digest();
        return Array.from(bytes).map((byte) => (byte > 127 ? byte - 256 : byte));
      }
    },
    CacheService: {
      getScriptCache: () => ({
        get: (key) => (cacheStore.has(key) ? cacheStore.get(key) : null),
        put: (key, value) => { cacheStore.set(key, value); },
        remove: (key) => { cacheStore.delete(key); },
        removeAll: (keys) => keys.forEach((key) => cacheStore.delete(key))
      })
    },
    SpreadsheetApp: { flush: () => { seq.push('flush'); } },
    UrlFetchApp: {
      fetch: (url, params) => {
        seq.push('fetch');
        fetchLog.push({ url, params });
        if (fetchBehavior.mode === 'throw') throw new Error('network failure');
        return {
          getResponseCode: () => fetchBehavior.code,
          getContentText: () => fetchBehavior.body
        };
      }
    },
    PropertiesService: { getScriptProperties: () => ({ getProperty: () => null }) }
  };
  vm.createContext(context);
  for (const file of ['Utils.gs', 'Validation.gs', 'Schema.gs', 'Rekap.gs',
    'WebhookService.gs', 'SubmissionService.gs']) {
    vm.runInContext(fs.readFileSync(path.join(ROOT, 'apps-script', file), 'utf8'),
      context, { filename: file });
  }
  // Dipasang sesudah berkas dimuat: deklarasi fungsi di berkas .gs menimpa properti konteks
  // yang bernama sama, dan versi sungguhannya membuka spreadsheet.
  context.ensureOutputSheets_ = () => null;
  context.getConfig = () => CONFIG;

  // Tiruan Repository.gs seperlunya, di atas penampung `written` yang sama.
  context.findRowByColumn_ = (sheetName, columnName, value) => {
    const rows = written[sheetName] || [];
    for (let i = 0; i < rows.length; i++) {
      if (String(rows[i][columnName]) === String(value)) {
        return Object.assign({}, rows[i], { _rowNumber: i + 2 });
      }
    }
    return null;
  };
  context.updateRow_ = (sheetName, rowNumber, obj) => {
    written[sheetName][rowNumber - 2] = obj;
  };
  context.dihapus = [];
  context.deleteRowsByColumn_ = (sheetName, columnName, value) => {
    context.dihapus.push(sheetName);
    const rows = written[sheetName] || [];
    written[sheetName] = rows.filter((row) => String(row[columnName]) !== String(value));
    return rows.length - written[sheetName].length;
  };
  context.LockService = {
    getScriptLock: () => ({
      waitLock() { lockEvents.push('wait'); },
      releaseLock() {
        lockEvents.push('release');
        if (lockControl.releaseThrows) throw new Error('release failure');
      }
    })
  };

  context.PROP_RESPONSE_COUNTER = 'SURVEY_RESPONSE_COUNTER';
  context.scriptProps_ = () => ({
    getProperty: (key) => (props[key] === undefined ? null : props[key]),
    setProperty: (key, value) => { props[key] = String(value); }
  });

  return context;
}

const server = loadServer();

test('Server membuang field yang tidak dikenal dari payload', () => {
  const jahat = baseState();
  jahat.respondentt.isAdmin = true;
  jahat.hackerField = 'drop table';
  const bersih = server.sanitizePayload_(jahat, CONFIG);
  assert.strictEqual(bersih.respondentt.isAdmin, undefined);
  assert.strictEqual(bersih.hackerField, undefined);
});

test('Server menolak kode yang tidak ada di daftar resmi', () => {
  const s = baseState();
  s.respondentt.pendidikan = '<script>';
  s.services = ['1', '999'];
  const bersih = server.sanitizePayload_(s, CONFIG);
  assert.strictEqual(bersih.respondentt.pendidikan, '');
  // Array dibuat di dalam konteks vm, jadi dibandingkan lewat isinya.
  assert.strictEqual(JSON.stringify(bersih.services), JSON.stringify(['1']));
});

test('Server mengosongkan jawaban yang aturannya menyembunyikan pertanyaannya', () => {
  const s = baseState();
  s.respondentt.disabilitasStatus = '2';
  s.respondentt.disabilitasJenis = '3';
  s.respondentt.pekerjaan = '3';
  s.respondentt.pekerjaanLain = 'sisa jawaban lama';
  s.channels = ['1'];
  s.channelOther = 'sisa jawaban lama';

  const bersih = server.sanitizePayload_(s, CONFIG);
  assert.strictEqual(bersih.respondentt.disabilitasJenis, '');
  assert.strictEqual(bersih.respondentt.pekerjaanLain, '');
  assert.strictEqual(bersih.channelOther, '');
});

test('Server membuang Blok III ketika aturannya tidak berlaku', () => {
  const s = baseState({ services: ['16'] });
  const bersih = server.sanitizePayload_(s, CONFIG);
  assert.strictEqual(JSON.stringify(bersih.dataNeeds), '[]');
});

test('Server membuang metadata sumber ketika data belum diperoleh', () => {
  const s = baseState();
  s.dataNeeds[0].statusPerolehan = '3';
  const bersih = server.sanitizePayload_(s, CONFIG);
  assert.strictEqual(JSON.stringify(bersih.dataNeeds[0].jenisSumber), '[]');
  assert.strictEqual(bersih.dataNeeds[0].judulSumber, '');
  assert.strictEqual(bersih.dataNeeds[0].tahunSumber, '');
  assert.strictEqual(bersih.dataNeeds[0].nilaiKualitas, '');
  assert.strictEqual(bersih.dataNeeds[0].digunakanPembangunan, '');
});

test('Server menyimpan beberapa jenis sumber dan membuang kode yang tidak dikenal', () => {
  const s = baseState();
  s.dataNeeds[0].jenisSumber = ['1', '99', '4', '1'];
  const bersih = server.sanitizePayload_(s, CONFIG);
  assert.strictEqual(JSON.stringify(bersih.dataNeeds[0].jenisSumber), '["1","4"]');
});

test('Server membatasi jumlah baris kebutuhan data', () => {
  const s = baseState();
  s.dataNeeds = [];
  for (let i = 0; i < 30; i++) {
    s.dataNeeds.push({ namaData: 'Data ' + i, statusPerolehan: '3' });
  }
  const bersih = server.sanitizePayload_(s, CONFIG);
  assert.strictEqual(bersih.dataNeeds.length,
    parseInt(CONFIG.BLOK3_MAX_ITEMS, 10));
});

test('Server menetralkan teks yang akan dibaca Sheets sebagai rumus', () => {
  const s = baseState();
  s.notes = '=IMPORTXML("http://contoh","//a")';
  s.respondentt.nama = '+62 bukan rumus';
  const bersih = server.sanitizePayload_(s, CONFIG);
  assert.strictEqual(bersih.notes.charAt(0), "'");
  assert.strictEqual(bersih.respondentt.nama.charAt(0), "'");
});

test('Payload hasil sanitasi tetap lolos validasi', () => {
  const bersih = server.sanitizePayload_(baseState(), CONFIG);
  assert.deepStrictEqual(RULES.validateAll(bersih, CONFIG, DEF), []);
});

/* ======================================================= sheet output */

const CONFIG_PETUGAS = Object.assign({}, CONFIG, {
  KODE_WILAYAH: '7472', PENCACAH: 'Agung Tri Mahmudi', PEMERIKSA: 'Kepala Seksi IPDS'
});

/** Menjalankan writeSubmission_ yang sesungguhnya dan mengembalikan apa yang ditulisnya. */
function jalankanTulis(state, config) {
  const dipakai = config || CONFIG;
  server.resetWritten();
  const bersih = server.sanitizePayload_(state, dipakai);
  server.writeSubmission_(bersih, dipakai, 'SURVEY26-7472-000001', 1);
  return server.written;
}

/** Kolom pertanyaan pada blok FORMULIR. */
function pertanyaanFormulir(ditulis) {
  return ditulis.FORMULIR.map((baris) => baris[1]);
}

function kolomRekap(nama) {
  return server.SCHEMA[server.SHEET.REKAP].indexOf(nama);
}

test('Sheet output menerima satu baris rekap dan satu baris per kebutuhan data', () => {
  const s = baseState();
  s.dataNeeds.push({
    namaData: 'Data inflasi bulanan', masterProductId: '', sourceType: 'MANUAL',
    statusPerolehan: '4', jenisSumber: [], judulSumber: '', tahunSumber: '',
    digunakanPembangunan: '', nilaiKualitas: ''
  });
  const ditulis = jalankanTulis(s);

  assert.strictEqual(ditulis.REKAP.length, 1);
  assert.strictEqual(ditulis.RINCIAN_DATA.length, 2);
  assert.strictEqual(ditulis.REKAP[0].length,
    server.SCHEMA[server.SHEET.REKAP].length);
  assert.strictEqual(ditulis.RINCIAN_DATA[0].length,
    server.SCHEMA[server.SHEET.RINCIAN_DATA].length);
});

test('Rekap berisi label yang terbaca, bukan kode', () => {
  const ditulis = jalankanTulis(baseState());
  const baris = ditulis.REKAP[0];

  assert.strictEqual(baris[kolomRekap('Nomor Respons')], 'SURVEY26-7472-000001');
  assert.strictEqual(baris[kolomRekap('Pekerjaan')], 'ASN/TNI/Polri');
  assert.strictEqual(baris[kolomRekap('Kategori Organization')], 'Pemerintah Daerah');
  assert.strictEqual(baris[kolomRekap('Sarana Utama')],
    'Pelayanan Statistik Terpadu (PST) datang langsung');
  assert.strictEqual(baris[kolomRekap('Jumlah Kebutuhan Data')], 1);
  assert.strictEqual(baris[kolomRekap('Kebutuhan Data')],
    'Jumlah penduduk per kecamatan (Ya, sesuai)');
  // Kontak sengaja tidak ikut ke sheet yang paling sering dibagikan.
  assert.ok(baris.indexOf('081234567890') === -1);
  assert.ok(baris.indexOf('agung@example.com') === -1);
});

test('Rekap menghitung rata-rata kepuasan dan menunjuk indikator terendah', () => {
  const s = baseState();
  s.satisfaction.q03 = 4;
  const baris = jalankanTulis(s).REKAP[0];

  // 15 indikator bernilai 8, satu bernilai 4.
  assert.strictEqual(baris[kolomRekap('Rata-rata Kepuasan')],
    Math.round(((15 * 8 + 4) / 16) * 10) / 10);
  assert.strictEqual(baris[kolomRekap('Nilai Terendah')], 4);
  assert.strictEqual(baris[kolomRekap('Indikator Terendah')].indexOf('3. '), 0);
  assert.ok(baris[kolomRekap('Indikator Terendah')].indexOf('Prosedur') > -1);
});

test('Rincian data memuat semua jenis sumber yang dipilih', () => {
  const s = baseState();
  s.dataNeeds[0].jenisSumber = ['1', '4'];
  const baris = jalankanTulis(s).RINCIAN_DATA[0];
  const kolom = server.SCHEMA[server.SHEET.RINCIAN_DATA];

  assert.strictEqual(baris[kolom.indexOf('Jenis Sumber')], 'Publikasi; Tabulasi Data');
  assert.strictEqual(baris[kolom.indexOf('Status Perolehan')], 'Ya, sesuai');
  assert.strictEqual(baris[kolom.indexOf('Cara Mengisi')], 'Pilih dari daftar produk Office');
});

test('Bangun ulang dari sheet transaksi menghasilkan baris output yang sama persis', () => {
  const s = baseState();
  s.dataNeeds[0].jenisSumber = ['1', '4'];
  s.notes = 'Pelayanan sudah baik';
  const ditulis = jalankanTulis(s, CONFIG_PETUGAS);

  // Jalur kedua: susun ulang state dari baris yang tadi ditulis ke sheet transaksi,
  // lalu bangun barisnya lagi. Kalau kedua jalur pernah berbeda, uji ini yang jatuh.
  const respondent = ditulis.RESPONDEN[0];
  const pulih = server.stateFromSheets_(
    respondent,
    ditulis.LAYANAN_RESPONDEN,
    ditulis.KEPUASAN[0],
    ditulis.KEBUTUHAN_DATA,
    ditulis.CATATAN[0]
  );
  const nomor = String(respondent.response_id);
  const ulang = server.rekapRow_(pulih, CONFIG_PETUGAS, nomor,
    respondent.created_at, respondent.duration_seconds);

  assert.strictEqual(JSON.stringify(ulang), JSON.stringify(ditulis.REKAP[0]));
  assert.strictEqual(
    JSON.stringify(server.rincianRows_(pulih, nomor, respondent.created_at)),
    JSON.stringify(ditulis.RINCIAN_DATA));

  // Petugas diambil dari baris tersimpan; hasilnya harus sama dengan yang tadi ditulis
  // dari CONFIG, karena baris itu memang berasal dari CONFIG yang sama.
  const formulirUlang = server.formulirRows_(pulih, CONFIG_PETUGAS, nomor,
    respondent.created_at, respondent.duration_seconds, {
      kodeWilayah: respondent.kode_wilayah,
      nomorUrut: respondent.nomor_urut,
      pencacah: respondent.pencacah,
      pemeriksa: respondent.pemeriksa
    });
  assert.strictEqual(JSON.stringify(formulirUlang), JSON.stringify(ditulis.FORMULIR));
});

test('FORMULIR memuat seluruh isi questionnaire, bukan ringkasannya', () => {
  const ditulis = jalankanTulis(baseState(), CONFIG_PETUGAS);
  const pertanyaan = pertanyaanFormulir(ditulis);
  const jawaban = ditulis.FORMULIR.map((baris) => String(baris[2]));

  for (const blok of ['BLOK I — KETERANGAN RESPONDEN',
    'BLOK II — KEPUASAN TERHADAP PELAYANAN', 'BLOK III — KEBUTUHAN DATA',
    'BLOK IV — CATATAN', 'KETERANGAN PENCACAHAN']) {
    assert.ok(pertanyaan.includes(blok), 'blok hilang: ' + blok);
  }

  // Keenam belas pernyataan Blok II ditulis utuh, bukan diwakili rata-rata.
  for (const indikator of DEF.indikator) {
    const awalan = indikator.text.slice(0, 30);
    assert.ok(pertanyaan.some((teks) => teks.indexOf(awalan) > -1),
      'pernyataan nomor ' + indikator.no + ' hilang dari FORMULIR');
  }

  assert.ok(jawaban.includes('Agung'));
  assert.ok(jawaban.includes('agung@example.com'));
  assert.ok(jawaban.includes('Agung Tri Mahmudi'));
  assert.ok(jawaban.includes('7472'));

  // Setiap baris blok membawa response numbernya, supaya satu blok bisa dihapus utuh.
  for (const baris of ditulis.FORMULIR) {
    assert.strictEqual(baris[0], 'SURVEY26-7472-000001');
    assert.strictEqual(baris.length, server.SCHEMA[server.SHEET.FORMULIR].length);
  }
});

test('Pertanyaan yang aturannya menyembunyikan tidak muncul di FORMULIR', () => {
  const biasa = pertanyaanFormulir(jalankanTulis(baseState()));
  assert.ok(!biasa.some((t) => t.indexOf('Jenis disabilitas') > -1));
  assert.ok(!biasa.some((t) => t.indexOf('Sebutkan pekerjaan') > -1));

  const s = baseState();
  s.respondentt.disabilitasStatus = '1';
  s.respondentt.disabilitasJenis = '2';
  s.respondentt.pekerjaan = '7';
  s.respondentt.pekerjaanLain = 'Ibu rumah tangga';
  const lengkap = jalankanTulis(s);
  const teks = pertanyaanFormulir(lengkap);
  assert.ok(teks.some((t) => t.indexOf('Jenis disabilitas') > -1));
  assert.ok(teks.some((t) => t.indexOf('Sebutkan pekerjaan') > -1));
  assert.ok(lengkap.FORMULIR.map((b) => String(b[2])).includes('Ibu rumah tangga'));
});

test('FORMULIR menyatakan Blok III tidak berlaku, bukan mengosongkannya diam-diam', () => {
  const ditulis = jalankanTulis(baseState({ services: ['16'] }));
  const pertanyaan = pertanyaanFormulir(ditulis);
  assert.ok(pertanyaan.includes('BLOK III — KEBUTUHAN DATA'));
  assert.ok(pertanyaan.includes('Tidak berlaku untuk respondent ini'));
  assert.ok(!pertanyaan.some((t) => t.indexOf('Data #1') === 0));
});

test('Jawaban berawalan tanda rumus tetap netral setelah dibangun ulang', () => {
  const s = baseState();
  s.respondentt.nama = '+62 bukan rumus';
  s.notes = '=IMPORTXML("http://contoh","//a")';
  const ditulis = jalankanTulis(s, CONFIG_PETUGAS);

  const jawaban = ditulis.FORMULIR.map((baris) => String(baris[2]));
  assert.ok(jawaban.includes("'+62 bukan rumus"));
  assert.ok(jawaban.some((t) => t.indexOf("'=IMPORTXML") === 0));
  // Nomor HP dikunci sebagai teks, kalau tidak nol di depannya hilang.
  assert.ok(jawaban.includes("'081234567890"));

  // Sheets memakan apostrof pengunci saat menulis, jadi pembacaan kembali tidak
  // membawanya. Baris hasil bangun ulang tetap harus sama dengan jalur submit.
  const respondent = Object.assign({}, ditulis.RESPONDEN[0]);
  for (const kolom of ['nama', 'email', 'no_hp']) {
    respondent[kolom] = String(respondent[kolom]).replace(/^'/, '');
  }
  const catatan = Object.assign({}, ditulis.CATATAN[0]);
  catatan.kritik_saran = String(catatan.kritik_saran).replace(/^'/, '');

  const pulih = server.stateFromSheets_(respondent, ditulis.LAYANAN_RESPONDEN,
    ditulis.KEPUASAN[0], ditulis.KEBUTUHAN_DATA, catatan);
  const ulang = server.formulirRows_(pulih, CONFIG_PETUGAS, 'SURVEY26-7472-000001',
    respondent.created_at, respondent.duration_seconds, {
      kodeWilayah: respondent.kode_wilayah, nomorUrut: respondent.nomor_urut,
      pencacah: respondent.pencacah, pemeriksa: respondent.pemeriksa
    });
  assert.strictEqual(JSON.stringify(ulang), JSON.stringify(ditulis.FORMULIR));
});

test('Baris output menolak disusun bila jumlah kolomnya tidak cocok dengan skema', () => {
  const asli = server.SCHEMA[server.SHEET.REKAP];
  server.SCHEMA[server.SHEET.REKAP] = asli.concat(['Kolom Baru']);
  try {
    const bersih = server.sanitizePayload_(baseState(), CONFIG);
    assert.throws(
      () => server.rekapRow_(bersih, CONFIG, 'SURVEY26-7472-000001',
        '2026-08-13T09:00:00', 300),
      /kolom, seharusnya/);
  } finally {
    server.SCHEMA[server.SHEET.REKAP] = asli;
  }
});

test('Kegagalan menulis sheet output tidak menggagalkan kiriman tamu', () => {
  const appendAsli = server.appendRows_;
  const logAsli = server.logError_;
  server.appendRows_ = () => { throw new Error('sheet output rusak'); };
  server.logError_ = () => { /* diamkan; yang diuji adalah kirimannya tetap tersimpan */ };
  try {
    const ditulis = jalankanTulis(baseState());
    assert.strictEqual(ditulis.RESPONDEN.length, 1);
    assert.strictEqual(ditulis.KEPUASAN.length, 1);
    assert.strictEqual(ditulis.REKAP, undefined);
  } finally {
    server.appendRows_ = appendAsli;
    server.logError_ = logAsli;
  }
});

/* ================================ pemulihan setelah tulis gagal di tengah */

function kirim(state) {
  return server.submitSurvey(JSON.parse(JSON.stringify(state)));
}

test('Baris FAILED mencatat response number yang sudah terlanjur diberikan', () => {
  server.resetWritten();
  server.dihapus.length = 0;
  server.logError_ = () => { /* diamkan; kegagalan memang disengaja di sini */ };

  const s = baseState();
  s.meta.submissionUuid = 'uuid-gagal-sekali';
  server.gagal.pada = 'KEPUASAN';
  const hasil = kirim(s);
  server.gagal.pada = '';

  assert.strictEqual(hasil.ok, false);
  assert.strictEqual(hasil.errorCode, 'WRITE_FAILED');

  const log = server.written.SUBMISSION_LOG;
  assert.strictEqual(log.length, 1);
  assert.strictEqual(log[0].status, 'FAILED');
  // Inilah kuncinya: tanpa nomor ini, percobaan ulang tidak tahu apa yang harus dibersihkan.
  assert.ok(log[0].response_id, 'baris FAILED harus membawa response_id');

  // Tulis parsial memang meninggalkan baris yatim di RESPONDEN.
  assert.strictEqual(server.written.RESPONDEN.length, 1);
});

test('Percobaan ulang memakai nomor yang sama dan membersihkan baris yatim', () => {
  const nomorGagal = server.written.SUBMISSION_LOG[0].response_id;
  server.dihapus.length = 0;

  const s = baseState();
  s.meta.submissionUuid = 'uuid-gagal-sekali';
  const hasil = kirim(s);

  assert.strictEqual(hasil.ok, true);
  assert.strictEqual(hasil.duplicate, false);
  assert.strictEqual(hasil.responseId, nomorGagal, 'response number tidak boleh melompat');

  // Pembersihan benar-benar berjalan, termasuk atas sheet output.
  assert.ok(server.dihapus.indexOf('RESPONDEN') > -1);
  assert.ok(server.dihapus.indexOf('FORMULIR') > -1);

  // Satu respondent, bukan dua, untuk satu UUID.
  assert.strictEqual(server.written.RESPONDEN.length, 1);
  assert.strictEqual(server.written.RESPONDEN[0].response_id, nomorGagal);

  // Satu baris log, statusnya berubah, dan sisa pesan error lama ikut dibersihkan.
  const log = server.written.SUBMISSION_LOG;
  assert.strictEqual(log.length, 1);
  assert.strictEqual(log[0].status, 'SUCCESS');
  assert.strictEqual(log[0].error_code, '');
  assert.strictEqual(log[0].error_message, '');
});

test('Kiriman ulang setelah sukses tidak menambah baris apa pun', () => {
  const sebelum = server.written.RESPONDEN.length;
  const s = baseState();
  s.meta.submissionUuid = 'uuid-gagal-sekali';
  const hasil = kirim(s);

  assert.strictEqual(hasil.ok, true);
  assert.strictEqual(hasil.duplicate, true);
  assert.strictEqual(server.written.RESPONDEN.length, sebelum);
  assert.strictEqual(server.written.SUBMISSION_LOG.length, 1);
});

test('Dua kegagalan beruntun tetap menyisakan satu baris log', () => {
  server.resetWritten();
  const s = baseState();
  s.meta.submissionUuid = 'uuid-gagal-dua-kali';

  server.gagal.pada = 'KEPUASAN';
  kirim(s);
  kirim(s);
  server.gagal.pada = '';

  assert.strictEqual(server.written.SUBMISSION_LOG.length, 1);
  assert.strictEqual(server.written.SUBMISSION_LOG[0].status, 'FAILED');
});

/* ============================================== notifikasi webhook */

function resetWebhookTestState() {
  server.resetWritten();
  server.gagal.pada = '';
  server.dihapus.length = 0;
  server.fetchLog.length = 0;
  server.cacheStore.clear();
  server.fetchBehavior.mode = 'ok';
  server.fetchBehavior.code = 200;
  server.fetchBehavior.body = '';
  server.seq.length = 0;
  server.WEBHOOK_SLOW_MS = 3000;
  server.lockEvents.length = 0;
  server.lockControl.releaseThrows = false;
  server.props.SURVEY_RESPONSE_COUNTER = '0';
  server.props.SURVEY_N8N_WEBHOOK_URL = 'https://uat.example.invalid/webhook';
  server.props.SURVEY_N8N_WEBHOOK_KEY = 'uat-header-key';
  server.props.SURVEY_N8N_WEBHOOK_SECRET = 'uat-hmac-secret';
  server.props.SURVEY_WEBHOOK_ENABLED = 'TRUE';
  server.logError_ = () => { /* error delivery diuji tanpa mencetak secret */ };
}

test('Webhook memakai URL dari Script Properties dan payload tepat enam field', () => {
  resetWebhookTestState();
  server.notifyN8n_({ responseId: 'SURVEY26-UAT-000001', uuid: 'uuid-webhook-1', appVersion: '1.0.0' });

  assert.strictEqual(server.fetchLog.length, 1);
  assert.strictEqual(server.fetchLog[0].url, 'https://uat.example.invalid/webhook');
  const request = server.fetchLog[0].params;
  const payload = JSON.parse(request.payload);
  assert.deepStrictEqual(Object.keys(payload).sort(), [
    'app_version', 'event', 'nonce', 'response_id', 'sent_at_epoch_ms', 'submission_uuid'
  ]);
  assert.strictEqual(payload.response_id, 'SURVEY26-UAT-000001');
});

test('Payload webhook tidak memuat PII atau state jawaban', () => {
  resetWebhookTestState();
  server.notifyN8n_({ responseId: 'SURVEY26-UAT-000002', uuid: 'uuid-webhook-2', appVersion: '1.0.0' });
  const body = server.fetchLog[0].params.payload;
  assert.ok(!body.includes('Agung'));
  assert.ok(!body.includes('agung@example.com'));
  assert.ok(!body.includes('081234567890'));
  assert.ok(!body.includes('dataNeeds'));
});

test('Signature HMAC memakai canonical message dan hex lowercase', () => {
  resetWebhookTestState();
  server.notifyN8n_({ responseId: 'SURVEY26-UAT-000003', uuid: 'uuid-webhook-3', appVersion: '1.0.0' });
  const request = server.fetchLog[0].params;
  const payload = JSON.parse(request.payload);
  const canonical = [payload.event, payload.response_id, payload.submission_uuid,
    payload.app_version, String(payload.sent_at_epoch_ms), payload.nonce].join('\n');
  const expected = crypto.createHmac('sha256', 'uat-hmac-secret')
    .update(canonical, 'utf8').digest('hex');
  assert.strictEqual(request.headers['X-survey form-Signature'], expected);
  assert.match(request.headers['X-survey form-Signature'], /^[0-9a-f]{64}$/);
});

test('Authorization bearer key dan opsi POST JSON ikut dikirim', () => {
  resetWebhookTestState();
  server.notifyN8n_({ responseId: 'SURVEY26-UAT-000004', uuid: 'uuid-webhook-4', appVersion: '1.0.0' });
  const request = server.fetchLog[0].params;
  assert.strictEqual(request.method, 'post');
  assert.strictEqual(request.contentType, 'application/json');
  assert.strictEqual(request.headers.Authorization, 'Bearer uat-header-key');
  assert.strictEqual(request.muteHttpExceptions, true);
  assert.strictEqual(request.followRedirects, false);
});

test('Kegagalan HTTP tidak menggagalkan submit dan membuka circuit breaker', () => {
  resetWebhookTestState();
  server.fetchBehavior.code = 500;
  const hasil = kirim(baseState({ meta: {
    startedAt: '2026-08-12T01:00:00.000Z', submissionUuid: 'uuid-webhook-http-fail'
  }}));
  assert.strictEqual(hasil.ok, true);
  assert.strictEqual(server.fetchLog.length, 1);
  assert.ok(server.cacheStore.has('survey_n8n_breaker'));
});

test('Exception UrlFetchApp tidak menggagalkan submit', () => {
  resetWebhookTestState();
  server.fetchBehavior.mode = 'throw';
  const hasil = kirim(baseState({ meta: {
    startedAt: '2026-08-12T01:00:00.000Z', submissionUuid: 'uuid-webhook-fetch-fail'
  }}));
  assert.strictEqual(hasil.ok, true);
  assert.strictEqual(server.written.SUBMISSION_LOG[0].status, 'SUCCESS');
});

test('Circuit breaker melewati fetch berikutnya sampai cache dibersihkan', () => {
  resetWebhookTestState();
  server.fetchBehavior.code = 503;
  server.notifyN8n_({ responseId: 'SURVEY26-UAT-000005', uuid: 'uuid-webhook-5', appVersion: '1.0.0' });
  server.fetchBehavior.code = 200;
  server.notifyN8n_({ responseId: 'SURVEY26-UAT-000006', uuid: 'uuid-webhook-6', appVersion: '1.0.0' });
  assert.strictEqual(server.fetchLog.length, 1);
  server.cacheStore.clear();
  server.notifyN8n_({ responseId: 'SURVEY26-UAT-000007', uuid: 'uuid-webhook-7', appVersion: '1.0.0' });
  assert.strictEqual(server.fetchLog.length, 2);
});

test('URL kosong atau kill switch FALSE menonaktifkan webhook', () => {
  resetWebhookTestState();
  server.props.SURVEY_N8N_WEBHOOK_URL = '';
  server.notifyN8n_({ responseId: 'SURVEY26-UAT-000008', uuid: 'uuid-webhook-8', appVersion: '1.0.0' });
  server.props.SURVEY_N8N_WEBHOOK_URL = 'https://uat.example.invalid/webhook';
  server.props.SURVEY_WEBHOOK_ENABLED = 'FALSE';
  server.notifyN8n_({ responseId: 'SURVEY26-UAT-000009', uuid: 'uuid-webhook-9', appVersion: '1.0.0' });
  assert.strictEqual(server.fetchLog.length, 0);
});

test('Submit baru memanggil webhook setelah lock dilepas', () => {
  resetWebhookTestState();
  const hasil = kirim(baseState({ meta: {
    startedAt: '2026-08-12T01:00:00.000Z', submissionUuid: 'uuid-webhook-order'
  }}));
  assert.strictEqual(hasil.ok, true);
  assert.deepStrictEqual(server.lockEvents, ['wait', 'release']);
  assert.strictEqual(server.fetchLog.length, 1);
});

test('Duplicate tidak memanggil webhook kedua kali', () => {
  resetWebhookTestState();
  const s = baseState({ meta: {
    startedAt: '2026-08-12T01:00:00.000Z', submissionUuid: 'uuid-webhook-duplicate'
  }});
  assert.strictEqual(kirim(s).ok, true);
  assert.strictEqual(kirim(s).duplicate, true);
  assert.strictEqual(server.fetchLog.length, 1);
});

test('Submit gagal tulis tidak memanggil webhook', () => {
  resetWebhookTestState();
  server.gagal.pada = 'KEPUASAN';
  const hasil = kirim(baseState({ meta: {
    startedAt: '2026-08-12T01:00:00.000Z', submissionUuid: 'uuid-webhook-write-fail'
  }}));
  server.gagal.pada = '';
  assert.strictEqual(hasil.ok, false);
  assert.strictEqual(server.fetchLog.length, 0);
});

test('Output turunan gagal tidak menghilangkan webhook setelah transaksi sukses', () => {
  resetWebhookTestState();
  const appendAsli = server.appendRows_;
  server.appendRows_ = (sheetName, rows) => {
    if (sheetName === 'FORMULIR') throw new Error('output gagal');
    return appendAsli(sheetName, rows);
  };
  const hasil = kirim(baseState({ meta: {
    startedAt: '2026-08-12T01:00:00.000Z', submissionUuid: 'uuid-webhook-output-fail'
  }}));
  server.appendRows_ = appendAsli;
  assert.strictEqual(hasil.ok, true);
  assert.strictEqual(server.fetchLog.length, 1);
});

/* ================================= jejak WEBHOOK_LOG (kegagalan tidak boleh diam) */

/** Baris WEBHOOK_LOG terakhir; kosong bila belum ada satu pun. */
function jejakTerakhir() {
  const rows = server.written.WEBHOOK_LOG || [];
  return rows.length ? rows[rows.length - 1] : null;
}

test('Kill switch mati tercatat sebagai skip-disabled tanpa menyentuh jaringan', () => {
  resetWebhookTestState();
  server.props.SURVEY_WEBHOOK_ENABLED = 'FALSE';
  server.notifyN8n_({ responseId: 'SURVEY26-LOG-0001', uuid: 'uuid-log-1', appVersion: '1.0.0' });

  assert.strictEqual(server.fetchLog.length, 0);
  const jejak = jejakTerakhir();
  assert.strictEqual(jejak.phase, 'skip-disabled');
  assert.strictEqual(jejak.response_id, 'SURVEY26-LOG-0001');
  assert.ok(jejak.detail.includes('"FALSE"'));
});

test('Breaker terbuka tercatat sebagai skip-breaker, bukan hilang tanpa jejak', () => {
  resetWebhookTestState();
  server.fetchBehavior.code = 503;
  server.notifyN8n_({ responseId: 'SURVEY26-LOG-0002', uuid: 'uuid-log-2', appVersion: '1.0.0' });
  server.fetchBehavior.code = 200;
  server.notifyN8n_({ responseId: 'SURVEY26-LOG-0003', uuid: 'uuid-log-3', appVersion: '1.0.0' });

  assert.strictEqual(server.fetchLog.length, 1);
  const jejak = jejakTerakhir();
  assert.strictEqual(jejak.phase, 'skip-breaker');
  assert.strictEqual(jejak.response_id, 'SURVEY26-LOG-0003');
  assert.strictEqual(jejak.breaker_before, 'true');
});

test('Penolakan 403 tercatat lengkap dengan kode dan balasannya', () => {
  resetWebhookTestState();
  server.fetchBehavior.code = 403;
  server.fetchBehavior.body = 'Authorization data is wrong!';
  server.notifyN8n_({ responseId: 'SURVEY26-LOG-0004', uuid: 'uuid-log-4', appVersion: '1.0.0' });

  const jejak = jejakTerakhir();
  assert.strictEqual(jejak.phase, 'fetch-non2xx');
  assert.strictEqual(jejak.http_status, '403');
  assert.strictEqual(jejak.breaker_after, 'true');
  assert.ok(jejak.detail.includes('Authorization data is wrong'));
});

test('Sukses 2xx yang lambat tidak membuka circuit breaker', () => {
  resetWebhookTestState();
  // Ambangnya diturunkan, bukan fetch-nya diperlambat: yang diuji aturannya, bukan jamnya.
  server.WEBHOOK_SLOW_MS = -1;
  const hasil = server.notifyN8n_({
    responseId: 'SURVEY26-LOG-0005', uuid: 'uuid-log-5', appVersion: '1.0.0'
  });

  assert.strictEqual(hasil, true);
  assert.strictEqual(jejakTerakhir().phase, 'fetch-slow-ok');
  assert.ok(!server.cacheStore.has('survey_n8n_breaker'));

  // Kiriman berikutnya harus tetap berangkat. Inilah yang dulu diam selama 15 menit.
  server.notifyN8n_({ responseId: 'SURVEY26-LOG-0006', uuid: 'uuid-log-6', appVersion: '1.0.0' });
  assert.strictEqual(server.fetchLog.length, 2);
});

test('Exception fetch tercatat beserta pesan aslinya, bukan "request failed"', () => {
  resetWebhookTestState();
  server.fetchBehavior.mode = 'throw';
  server.notifyN8n_({ responseId: 'SURVEY26-LOG-0007', uuid: 'uuid-log-7', appVersion: '1.0.0' });

  const jejak = jejakTerakhir();
  assert.strictEqual(jejak.phase, 'fetch-throw');
  assert.strictEqual(jejak.detail, 'network failure');
  assert.strictEqual(jejak.breaker_after, 'true');
});

test('Detail jejak menyamarkan query string URL dan nilai bearer', () => {
  resetWebhookTestState();
  server.fetchBehavior.code = 500;
  server.fetchBehavior.body =
    'gagal pada https://n8n.contoh.site/webhook/abc?token=rahasia123 dengan Bearer kunciRahasia';
  server.notifyN8n_({ responseId: 'SURVEY26-LOG-0008', uuid: 'uuid-log-8', appVersion: '1.0.0' });

  const detail = jejakTerakhir().detail;
  assert.ok(!detail.includes('rahasia123'));
  assert.ok(!detail.includes('kunciRahasia'));
  assert.ok(detail.includes('https://n8n.contoh.site/webhook/abc'));
});

test('Sheet WEBHOOK_LOG yang belum ada dibuat sendiri, jejaknya tidak hilang', () => {
  resetWebhookTestState();
  const appendAsli = server.appendObjects_;
  let sheetAda = false;
  const dibuat = [];

  server.appendObjects_ = (sheetName, objects) => {
    if (sheetName === 'WEBHOOK_LOG' && !sheetAda) {
      throw new Error('Sheet "WEBHOOK_LOG" tidak ditemukan.');
    }
    return appendAsli(sheetName, objects);
  };
  server.openSpreadsheet_ = () => ({ tiruan: true });
  server.ensureSheet_ = (ss, name) => { dibuat.push(name); sheetAda = true; };

  server.props.SURVEY_WEBHOOK_ENABLED = 'FALSE';
  server.notifyN8n_({ responseId: 'SURVEY26-LOG-0009', uuid: 'uuid-log-9', appVersion: '1.0.0' });

  server.appendObjects_ = appendAsli;
  assert.deepStrictEqual(dibuat, ['WEBHOOK_LOG']);
  assert.strictEqual(jejakTerakhir().phase, 'skip-disabled');
  assert.strictEqual(jejakTerakhir().response_id, 'SURVEY26-LOG-0009');
});

test('Spreadsheet di-flush sebelum n8n diberi tahu', () => {
  resetWebhookTestState();
  const hasil = kirim(baseState({ meta: {
    startedAt: '2026-08-12T01:00:00.000Z', submissionUuid: 'uuid-webhook-flush'
  }}));
  assert.strictEqual(hasil.ok, true);
  assert.deepStrictEqual(server.seq, ['flush', 'fetch']);
});

test('Release lock gagal melewati webhook tetapi submit tetap sukses', () => {
  resetWebhookTestState();
  server.lockControl.releaseThrows = true;
  const hasil = kirim(baseState({ meta: {
    startedAt: '2026-08-12T01:00:00.000Z', submissionUuid: 'uuid-webhook-release-fail'
  }}));
  assert.strictEqual(hasil.ok, true);
  assert.strictEqual(server.fetchLog.length, 0);
});

/* ============================================== kapasitas kisi spreadsheet */

/** Repository.gs dimuat terpisah: di konteks server, appendRows_ diganti penampung. */
function loadRepository() {
  const context = { SURVEY_DEF, RULES, console, SCHEMA: {}, SHEET: {} };
  vm.createContext(context);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'apps-script', 'Repository.gs'), 'utf8'),
    context, { filename: 'Repository.gs' });
  return context;
}

const repo = loadRepository();

function sheetPalsu(maxRows) {
  return {
    maxRows: maxRows,
    disisipkan: 0,
    getMaxRows() { return this.maxRows; },
    insertRowsAfter(after, howMany) { this.maxRows = after + howMany; this.disisipkan += howMany; }
  };
}

test('Kisi sheet diperluas sebelum penulisan melewati batas barisnya', () => {
  // Satu blok FORMULIR ~54 baris; sheet baru hanya 1000 baris.
  const sheet = sheetPalsu(1000);
  assert.strictEqual(repo.ensureRowCapacity_(sheet, 900), 0, 'belum perlu diperluas');
  assert.strictEqual(sheet.disisipkan, 0);

  repo.ensureRowCapacity_(sheet, 1040);
  assert.ok(sheet.getMaxRows() >= 1040, 'kisi harus memuat baris yang akan ditulis');
  assert.ok(sheet.disisipkan > 0);

  // Ruang dilebihkan, jadi kiriman berikutnya tidak menyisip lagi.
  const setelahnya = sheet.disisipkan;
  repo.ensureRowCapacity_(sheet, 1100);
  assert.strictEqual(sheet.disisipkan, setelahnya);
});

test('Kisi diperluas cukup untuk lonjakan besar sekaligus', () => {
  const sheet = sheetPalsu(1000);
  repo.ensureRowCapacity_(sheet, 9000);
  assert.ok(sheet.getMaxRows() >= 9000);
});

/* ====================================================== keutuhan definisi */

test('Definisi memuat 16 indikator dengan nomor urut 1-16', () => {
  assert.strictEqual(DEF.indikator.length, 16);
  DEF.indikator.forEach((indikator, index) => {
    assert.strictEqual(indikator.no, index + 1);
    assert.strictEqual(indikator.id, 'q' + String(index + 1).padStart(2, '0'));
    assert.ok(indikator.text.length > 10);
  });
});

test('Kode jenis layanan dan sarana mengikuti deret bitmask formulir', () => {
  assert.deepStrictEqual(DEF.options.jenisLayanan.map((o) => o.code),
    ['1', '2', '4', '8', '16']);
  assert.deepStrictEqual(DEF.options.saranaLayanan.map((o) => o.code),
    ['1', '2', '4', '8', '16', '32']);
});

test('Setiap opsi punya kode unik', () => {
  for (const key of Object.keys(DEF.options)) {
    const codes = DEF.options[key].map((o) => o.code);
    assert.strictEqual(new Set(codes).size, codes.length, 'kode ganda pada ' + key);
  }
});

/* ============================================ payload cacat tidak melempar */

test('Rule engine tidak melempar untuk payload kosong atau cacat', () => {
  const cacat = [{}, { meta: {} }, { respondentt: null, services: null }, { dataNeeds: [{}] }];
  for (const payload of cacat) {
    assert.doesNotThrow(() => RULES.showBlockIII(payload));
    assert.doesNotThrow(() => RULES.showDisabilityType(payload));
    assert.doesNotThrow(() => RULES.showChannelPrimary(payload, CONFIG));
    assert.doesNotThrow(() => RULES.primaryChannelCode(payload, CONFIG));
    assert.doesNotThrow(() => RULES.visibleSteps(payload, DEF));
    assert.doesNotThrow(() => RULES.stepStatus(payload, CONFIG, DEF));
    const errors = RULES.validateAll(payload, CONFIG, DEF);
    assert.ok(errors.length > 0, 'payload cacat harus menghasilkan error validasi');
  }
});

test('Payload cacat menghasilkan pesan validasi, bukan pengecualian', () => {
  const errors = RULES.validateAll({}, CONFIG, DEF);
  assert.ok(errors.some((e) => e.field === 'nama'));
  assert.ok(errors.some((e) => e.field === 'services'));
  assert.ok(errors.some((e) => e.field === 'q01'));
});

/* ------------------------------------------------------------------ hasil */

console.log('\n' + passed + ' uji lolos');
if (failures.length > 0) {
  console.error(failures.length + ' uji gagal:\n');
  for (const item of failures) {
    console.error('  x ' + item.name);
    console.error('    ' + item.error.message.split('\n')[0]);
  }
  process.exit(1);
}
process.exit(0);
