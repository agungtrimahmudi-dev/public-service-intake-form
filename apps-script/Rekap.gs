/**
 * Lapisan output: REKAP dan RINCIAN_DATA.
 *
 * Sheet transaksi dioptimalkan untuk ditulis mesin, bukan dibaca orang. Berkas ini
 * menyusun bentuk bacanya, dengan dua aturan yang menjaganya tetap benar:
 *
 *   Satu penyusun baris. Baik penulisan saat tamu menekan Kirim maupun pembangunan ulang
 *   memakai fungsi yang sama, atas bentuk state yang sama. Pembangunan ulang menyusun
 *   kembali state itu dari sheet transaksi, bukan memetakan kolom ke kolom sendiri —
 *   sehingga tidak ada dua versi aturan yang bisa berbeda diam-diam.
 *
 *   Turunan, bukan sumber kebenaran. Kedua sheet boleh dihapus, diurutkan ulang, atau
 *   diberi filter oleh petugas. rebuildOutput() akan menuliskannya kembali utuh dari
 *   sheet transaksi.
 *
 * Kegagalan di sini tidak boleh menggagalkan kiriman tamu: pemanggilnya menangkap error
 * dan hanya mencatatnya ke log.
 */

var SOURCE_TYPE_LABEL = {
  MASTER_PRODUK: 'Pilih dari daftar produk Office',
  MASTER_BUKU: 'Pilih dari daftar buku',
  EKSTERNAL: 'Pilih dari katalog luar',
  MANUAL: 'Ketik sendiri'
};

/** Waktu di sheet transaksi disimpan sebagai ISO; yang dibaca petugas bukan itu. */
function displayTime_(iso) {
  var text = RULES.trim(iso);
  if (!text) return '';
  var date = new Date(text);
  if (isNaN(date.getTime())) return text;
  return Utilities.formatDate(date, APP_TIMEZONE, 'dd/MM/yyyy HH:mm');
}

/**
 * Nomor handphone harus tetap teks. Tanpa apostrof, setValues() membaca 081234567890
 * sebagai angka dan membuang nol di depannya. Idempotent: apostrof yang sudah ada —
 * misalnya pada nilai yang dibaca kembali dari sheet — tidak ditumpuk.
 */
function phoneCell_(value) {
  var text = RULES.trim(value).replace(/^'+/, '');
  return text ? "'" + text : '';
}

function minutesFromSeconds_(seconds) {
  var n = parseInt(seconds, 10);
  if (isNaN(n) || n <= 0) return '';
  return Math.round(n / 6) / 10;
}

/** Rata-rata 16 indikator, mengabaikan yang tidak terisi. */
function averageSatisfaction_(state) {
  var answers = (state && state.satisfaction) || {};
  var total = 0;
  var counted = 0;
  for (var i = 0; i < SURVEY_DEF.indikator.length; i++) {
    var value = parseInt(answers[SURVEY_DEF.indikator[i].id], 10);
    if (isNaN(value)) continue;
    total += value;
    counted += 1;
  }
  if (counted === 0) return '';
  return Math.round((total / counted) * 10) / 10;
}

/**
 * Indikator dengan nilai terendah — pintu masuk perbaikan layanan, dan satu-satunya angka
 * pada rekap yang menunjuk langsung ke pertanyaannya. Teks indikator ditulis utuh, termasuk
 * penyisipan sarana utama pada nomor 8, supaya kolomnya bisa dibaca tanpa membuka questionnaire.
 */
function lowestIndicator_(state, config) {
  var answers = (state && state.satisfaction) || {};
  var lowest = null;
  for (var i = 0; i < SURVEY_DEF.indikator.length; i++) {
    var indikator = SURVEY_DEF.indikator[i];
    var value = parseInt(answers[indikator.id], 10);
    if (isNaN(value)) continue;
    if (lowest === null || value < lowest.value) {
      lowest = { value: value, indikator: indikator };
    }
  }
  if (!lowest) return { nilai: '', teks: '' };
  return {
    nilai: lowest.value,
    teks: lowest.indikator.no + '. ' +
      RULES.indicatorText(lowest.indikator, state, config, SURVEY_DEF)
  };
}

/** Ringkasan kebutuhan data untuk satu sel; satu baris teks per kebutuhan. */
function dataNeedsSummary_(state) {
  var opts = SURVEY_DEF.options;
  var items = (state && state.dataNeeds) || [];
  var lines = [];
  for (var i = 0; i < items.length; i++) {
    var status = RULES.labelOf(opts.statusPerolehan, items[i].statusPerolehan);
    lines.push(items[i].namaData + (status ? ' (' + status + ')' : ''));
  }
  return lines.join('\n');
}

/** Menolak baris yang tidak sepanjang skemanya, supaya kolom tidak pernah bergeser diam. */
function checkRowWidth_(sheetName, row) {
  var expected = SCHEMA[sheetName].length;
  if (row.length !== expected) {
    throw new Error('Baris ' + sheetName + ' berisi ' + row.length + ' kolom, seharusnya ' +
      expected + '. Perbarui penyusun baris di Rekap.gs mengikuti SCHEMA.');
  }
  return row;
}

function rekapRow_(state, config, responseId, createdAt, durationSeconds) {
  var opts = SURVEY_DEF.options;
  var r = state.respondentt || {};
  var terendah = lowestIndicator_(state, config);
  var saranaUtama = RULES.primaryChannelCode(state, config);
  var saranaLayanan = RULES.labelsOf(opts.saranaLayanan, state.channels, '; ');
  if (RULES.showChannelOther(state) && RULES.trim(state.channelOther)) {
    saranaLayanan += ' (' + RULES.trim(state.channelOther) + ')';
  }

  return checkRowWidth_(SHEET.REKAP, [
    responseId,
    displayTime_(createdAt),
    minutesFromSeconds_(durationSeconds),
    r.nama,
    RULES.labelOf(opts.jenisKelamin, r.jenisKelamin),
    RULES.labelOf(opts.umur, r.umur),
    RULES.labelOf(opts.pendidikan, r.pendidikan),
    RULES.showDisabilityType(state)
      ? RULES.labelOf(opts.disabilitasJenis, r.disabilitasJenis)
      : RULES.labelOf(opts.disabilitasStatus, r.disabilitasStatus),
    RULES.labelOf(opts.pekerjaan, r.pekerjaan) +
      (RULES.showJobOther(state) && r.pekerjaanLain ? ' (' + r.pekerjaanLain + ')' : ''),
    r.organizationNama,
    RULES.labelOf(opts.kategoriOrganization, r.kategoriOrganization) +
      (RULES.showKategoriOther(state) && r.kategoriOrganizationLain
        ? ' (' + r.kategoriOrganizationLain + ')' : ''),
    RULES.labelOf(opts.pemanfaatan, r.pemanfaatan) +
      (RULES.showPemanfaatanOther(state) && r.pemanfaatanLain
        ? ' (' + r.pemanfaatanLain + ')' : ''),
    RULES.labelsOf(opts.jenisLayanan, state.services, '; '),
    saranaLayanan,
    RULES.labelOf(opts.saranaLayanan, saranaUtama),
    averageSatisfaction_(state),
    terendah.nilai,
    terendah.teks,
    (state.dataNeeds || []).length,
    dataNeedsSummary_(state),
    state.notes
  ]);
}

/* ------------------------------------------------------ questionnaire terisi */

/**
 * Menyusun satu blok FORMULIR: questionnaire form 26 yang sudah terisi, urutan dan bunyi
 * pertanyaannya mengikuti kertas.
 *
 * Pertanyaan yang aturannya menyembunyikan — jenis disabilitas, isian Lainnya, seluruh
 * Blok III — memang tidak muncul di sini, sama seperti petugas melewatinya di kertas.
 * Yang muncul tapi tak terjawab ditulis apa adanya sebagai sel kosong, bukan diisi tanda
 * apa pun yang bisa disalahbaca sebagai jawaban.
 */
function formulirRows_(state, config, responseId, createdAt, durationSeconds, petugas) {
  var opts = SURVEY_DEF.options;
  var r = state.respondentt || {};
  var rows = [];
  petugas = petugas || {};

  function baris(pertanyaan, jawaban) {
    rows.push(checkRowWidth_(SHEET.FORMULIR, [
      responseId,
      pertanyaan,
      jawaban === undefined || jawaban === null ? '' : jawaban
    ]));
  }

  /**
   * Teks bebas dinetralkan di sini, bukan diandalkan sudah bersih dari hulu. Nilai yang
   * datang dari jalur submit sudah lewat sanitizer, tetapi yang datang dari pembangunan
   * ulang dibaca kembali dari sheet tanpa apostrof penguncinya — dan jawaban seperti
   * "+62 sekian" akan dibaca Sheets sebagai rumus kalau dibiarkan.
   */
  function teks(value) {
    return cleanText_(value);
  }

  baris('', '');
  baris(SURVEY_DEF.meta.formCode + ' — ' + SURVEY_DEF.meta.title,
    responseId + '  ·  ' + displayTime_(createdAt));
  baris(SURVEY_DEF.meta.subtitle, '');

  baris('BLOK I — KETERANGAN RESPONDEN', '');
  baris('1. Nama lengkap', teks(r.nama));
  baris('2. E-mail', teks(r.email));
  baris('3. Nomor handphone', phoneCell_(r.noHp));
  baris('4. Jenis kelamin', RULES.labelOf(opts.jenisKelamin, r.jenisKelamin));
  baris('5. Pendidikan tertinggi yang ditamatkan',
    RULES.labelOf(opts.pendidikan, r.pendidikan));
  baris('6. Umur', RULES.labelOf(opts.umur, r.umur));
  baris('7. Apakah Anda penyandang disabilitas atau pendamping penyandang disabilitas?',
    RULES.labelOf(opts.disabilitasStatus, r.disabilitasStatus));
  if (RULES.showDisabilityType(state)) {
    baris('     Jenis disabilitas yang Anda miliki atau dampingi',
      RULES.labelOf(opts.disabilitasJenis, r.disabilitasJenis));
  }
  baris('8. Pekerjaan utama', RULES.labelOf(opts.pekerjaan, r.pekerjaan));
  if (RULES.showJobOther(state)) {
    baris('     Sebutkan pekerjaan Anda', teks(r.pekerjaanLain));
  }
  baris('     Nama organization atau tempat bekerja', teks(r.organizationNama));
  baris('9. Kategori organization', RULES.labelOf(opts.kategoriOrganization, r.kategoriOrganization));
  if (RULES.showKategoriOther(state)) {
    baris('     Sebutkan kategori organization', teks(r.kategoriOrganizationLain));
  }
  baris('10. Pemanfaatan utama hasil kunjungan',
    RULES.labelOf(opts.pemanfaatan, r.pemanfaatan));
  if (RULES.showPemanfaatanOther(state)) {
    baris('     Sebutkan pemanfaatannya', teks(r.pemanfaatanLain));
  }
  baris('11. Jenis layanan yang digunakan',
    RULES.labelsOf(opts.jenisLayanan, state.services, '; '));
  baris('12. Sarana yang digunakan untuk memperoleh layanan Office',
    RULES.labelsOf(opts.saranaLayanan, state.channels, '; '));
  if (RULES.showChannelOther(state)) {
    baris('     Sebutkan sarana lainnya', teks(state.channelOther));
  }
  baris('     Sarana yang paling sering digunakan',
    RULES.labelOf(opts.saranaLayanan, RULES.primaryChannelCode(state, config)));

  baris('BLOK II — KEPUASAN TERHADAP PELAYANAN',
    'Skala ' + SURVEY_DEF.ratingScale.min + ' sampai ' + SURVEY_DEF.ratingScale.max);
  var answers = state.satisfaction || {};
  for (var i = 0; i < SURVEY_DEF.indikator.length; i++) {
    var indikator = SURVEY_DEF.indikator[i];
    baris(indikator.no + '. ' +
      RULES.indicatorText(indikator, state, config, SURVEY_DEF),
      answers[indikator.id]);
  }

  baris('BLOK III — KEBUTUHAN DATA', '');
  if (!RULES.showBlockIII(state)) {
    baris('Tidak berlaku untuk respondent ini',
      'Blok III hanya diisi bila jenis layanan yang dipakai bukan sekadar rekomendasi ' +
      'kegiatan statistik.');
  } else {
    var items = state.dataNeeds || [];
    for (var n = 0; n < items.length; n++) {
      var item = items[n];
      baris('Data #' + (n + 1), teks(item.namaData));
      baris('     (3) Apakah data tersebut sudah diperoleh?',
        RULES.labelOf(opts.statusPerolehan, item.statusPerolehan));
      if (RULES.showSourceMeta(item)) {
        baris('     (4) Jenis sumber data',
          RULES.labelsOf(opts.jenisSumber, item.jenisSumber, '; '));
        baris('     (5) Judul sumber data', teks(item.judulSumber));
        baris('     (6) Tahun sumber data', item.tahunSumber);
      }
      if (RULES.showPembangunan(item, state)) {
        baris('     (7) Digunakan untuk perencanaan dan evaluasi pembangunan nasional ' +
          'atau daerah?',
          RULES.labelOf(opts.digunakanPembangunan, item.digunakanPembangunan));
      }
      if (RULES.showQualityScore(item)) {
        baris('     (8) Seberapa puas Anda terhadap kualitas data ini?', item.nilaiKualitas);
      }
    }
  }

  baris('BLOK IV — CATATAN', '');
  baris('Kritik dan saran', teks(state.notes));

  baris('KETERANGAN PENCACAHAN', '');
  baris('Kode wilayah', petugas.kodeWilayah);
  baris('Nomor urut', petugas.nomorUrut);
  baris('Pencacah', petugas.pencacah);
  baris('Pemeriksa', petugas.pemeriksa);
  baris('Waktu pengisian', displayTime_(createdAt));
  baris('Lama pengisian (menit)', minutesFromSeconds_(durationSeconds));

  return rows;
}

function rincianRows_(state, responseId, createdAt) {
  var opts = SURVEY_DEF.options;
  var r = state.respondentt || {};
  var items = state.dataNeeds || [];
  var waktu = displayTime_(createdAt);
  var rows = [];

  for (var i = 0; i < items.length; i++) {
    var item = items[i];
    rows.push(checkRowWidth_(SHEET.RINCIAN_DATA, [
      responseId,
      waktu,
      r.nama,
      r.organizationNama,
      i + 1,
      item.namaData,
      RULES.labelOf(opts.statusPerolehan, item.statusPerolehan),
      RULES.labelsOf(opts.jenisSumber, item.jenisSumber, '; '),
      item.judulSumber,
      item.tahunSumber,
      RULES.labelOf(opts.digunakanPembangunan, item.digunakanPembangunan),
      item.nilaiKualitas,
      SOURCE_TYPE_LABEL[item.sourceType] || SOURCE_TYPE_LABEL.MANUAL
    ]));
  }
  return rows;
}

/**
 * Sheet output boleh dihapus petugas, dan spreadsheet yang dibuat sebelum lapisan ini ada
 * belum memilikinya. Keduanya dibuatkan di sini supaya tidak ada langkah manual yang harus
 * diingat lebih dulu.
 */
function ensureOutputSheets_() {
  var ss = openSpreadsheet_();
  for (var i = 0; i < OUTPUT_SHEETS.length; i++) {
    var baru = !ss.getSheetByName(OUTPUT_SHEETS[i]);
    var sheet = ensureSheet_(ss, OUTPUT_SHEETS[i]);
    if (baru && OUTPUT_SHEETS[i] === SHEET.FORMULIR) styleFormulir_(sheet);
  }
  return ss;
}

/**
 * FORMULIR dibaca sebagai teks, bukan tabel: kolom penanda disembunyikan, kolom pertanyaan
 * dibuat selebar kalimat, dan pembungkusan teks dinyalakan supaya pernyataan Blok II yang
 * panjang tidak terpotong. Hanya dijalankan sekali, saat sheet-nya pertama dibuat.
 */
function styleFormulir_(sheet) {
  sheet.hideColumns(1);
  sheet.setColumnWidth(2, 560);
  sheet.setColumnWidth(3, 280);
  sheet.getRange(1, 2, sheet.getMaxRows(), 2).setWrap(true).setVerticalAlignment('top');
}

/** Dipanggil dari jalur submit, sesudah sheet transaksi ditulis. */
function writeOutputRows_(state, config, responseId, createdAt, durationSeconds, petugas) {
  ensureOutputSheets_();
  appendRows_(SHEET.FORMULIR,
    formulirRows_(state, config, responseId, createdAt, durationSeconds, petugas));
  appendRows_(SHEET.REKAP,
    [rekapRow_(state, config, responseId, createdAt, durationSeconds)]);
  var rincian = rincianRows_(state, responseId, createdAt);
  if (rincian.length > 0) appendRows_(SHEET.RINCIAN_DATA, rincian);
}

/* ------------------------------------------------------- pembangunan ulang */

function indexByResponseId_(rows) {
  var map = {};
  for (var i = 0; i < rows.length; i++) {
    var key = String(rows[i].response_id || '');
    if (!key) continue;
    if (!map[key]) map[key] = [];
    map[key].push(rows[i]);
  }
  return map;
}

/**
 * Menyusun kembali bentuk state dari sheet transaksi.
 *
 * Sheet menyimpan kode di samping labelnya, jadi state ini bisa dipulihkan utuh dan
 * dialirkan ke penyusun baris yang sama dengan yang dipakai jalur submit.
 */
function stateFromSheets_(respondent, layanan, kepuasan, kebutuhan, catatan) {
  var services = [];
  var channels = [];
  for (var i = 0; i < layanan.length; i++) {
    var code = String(layanan[i].option_code || '');
    if (!code) continue;
    if (String(layanan[i].group_type) === 'JENIS_LAYANAN') services.push(code);
    else channels.push(code);
  }

  var satisfaction = {};
  if (kepuasan) {
    for (var k = 0; k < SURVEY_DEF.indikator.length; k++) {
      var id = SURVEY_DEF.indikator[k].id;
      satisfaction[id] = kepuasan[id];
    }
  }

  var needs = kebutuhan.slice().sort(function (a, b) {
    return (parseInt(a.urutan, 10) || 0) - (parseInt(b.urutan, 10) || 0);
  });
  var dataNeeds = [];
  for (var n = 0; n < needs.length; n++) {
    dataNeeds.push({
      namaData: String(needs[n].nama_data || ''),
      masterProductId: String(needs[n].master_product_id || ''),
      sourceType: String(needs[n].source_type || 'MANUAL'),
      statusPerolehan: String(needs[n].status_perolehan_code || ''),
      jenisSumber: RULES.toCodeList(String(needs[n].jenis_sumber_code || '').split(';')),
      judulSumber: needs[n].judul_sumber,
      tahunSumber: needs[n].tahun_sumber,
      digunakanPembangunan: String(needs[n].digunakan_pembangunan_code || ''),
      nilaiKualitas: needs[n].nilai_kualitas
    });
  }

  return {
    respondentt: {
      nama: respondent.nama,
      email: respondent.email,
      noHp: respondent.no_hp,
      jenisKelamin: String(respondent.jenis_kelamin_code || ''),
      pendidikan: String(respondent.pendidikan_code || ''),
      umur: String(respondent.umur_code || ''),
      disabilitasStatus: String(respondent.disabilitas_status_code || ''),
      disabilitasJenis: String(respondent.disabilitas_jenis_code || ''),
      pekerjaan: String(respondent.pekerjaan_code || ''),
      pekerjaanLain: respondent.pekerjaan_lain,
      organizationId: respondent.organization_id,
      organizationNama: respondent.organization_nama,
      kategoriOrganization: String(respondent.kategori_organization_code || ''),
      kategoriOrganizationLain: respondent.kategori_organization_lain,
      pemanfaatan: String(respondent.pemanfaatan_code || ''),
      pemanfaatanLain: respondent.pemanfaatan_lain
    },
    services: services,
    channels: channels,
    channelOther: respondent.sarana_lain,
    channelPrimary: String(respondent.sarana_utama_code || ''),
    satisfaction: satisfaction,
    dataNeeds: dataNeeds,
    notes: catatan ? catatan.kritik_saran : '',
    meta: {}
  };
}

function clearSheetBody_(ss, name) {
  var sheet = ss.getSheetByName(name);
  if (!sheet) return;
  var lastRow = sheet.getLastRow();
  if (lastRow > 1) sheet.deleteRows(2, lastRow - 1);
}

/**
 * Menulis ulang REKAP dan RINCIAN_DATA dari seluruh isi sheet transaksi.
 *
 * Jalankan dari editor Apps Script setelah menambal data lama, setelah menghapus baris
 * secara manual, atau kapan pun kedua sheet itu dicurigai tidak sinkron. Aman diulang.
 */
function rebuildOutput() {
  var ss = ensureOutputSheets_();
  var config = getConfig();

  var respondent = readSheet_(SHEET.RESPONDEN);
  var layanan = indexByResponseId_(readSheet_(SHEET.LAYANAN_RESPONDEN));
  var kepuasan = indexByResponseId_(readSheet_(SHEET.KEPUASAN));
  var kebutuhan = indexByResponseId_(readSheet_(SHEET.KEBUTUHAN_DATA));
  var catatan = indexByResponseId_(readSheet_(SHEET.CATATAN));

  var formulirRows = [];
  var rekapRows = [];
  var rincianRows = [];

  for (var i = 0; i < respondent.length; i++) {
    var row = respondent[i];
    var responseId = String(row.response_id || '');
    if (!responseId) continue;

    var catatanRows = catatan[responseId] || [];
    var kepuasanRows = kepuasan[responseId] || [];
    var state = stateFromSheets_(
      row,
      layanan[responseId] || [],
      kepuasanRows.length ? kepuasanRows[0] : null,
      kebutuhan[responseId] || [],
      catatanRows.length ? catatanRows[0] : null
    );

    // Nama petugas diambil dari baris yang tersimpan, bukan dari CONFIG saat ini: petugas
    // bisa berganti, dan membangun ulang tidak boleh menulis ulang riwayat.
    formulirRows = formulirRows.concat(
      formulirRows_(state, config, responseId, row.created_at, row.duration_seconds, {
        kodeWilayah: row.kode_wilayah,
        nomorUrut: row.nomor_urut,
        pencacah: row.pencacah,
        pemeriksa: row.pemeriksa
      }));
    rekapRows.push(
      rekapRow_(state, config, responseId, row.created_at, row.duration_seconds));
    rincianRows = rincianRows.concat(rincianRows_(state, responseId, row.created_at));
  }

  clearSheetBody_(ss, SHEET.FORMULIR);
  clearSheetBody_(ss, SHEET.REKAP);
  clearSheetBody_(ss, SHEET.RINCIAN_DATA);
  if (formulirRows.length) appendRows_(SHEET.FORMULIR, formulirRows);
  if (rekapRows.length) appendRows_(SHEET.REKAP, rekapRows);
  if (rincianRows.length) appendRows_(SHEET.RINCIAN_DATA, rincianRows);

  var pesan = 'FORMULIR: ' + rekapRows.length + ' tamu. REKAP: ' + rekapRows.length +
    ' baris. RINCIAN_DATA: ' + rincianRows.length + ' baris.';
  console.log(pesan);
  return pesan;
}
