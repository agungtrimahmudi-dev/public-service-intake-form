/**
 * Penulisan satu submit ke spreadsheet.
 *
 * Tiga hal yang dijaga di sini, karena tidak ada lapisan lain yang bisa menjaganya:
 *
 *   Idempotency. Satu `submission_uuid` hanya boleh menghasilkan satu response_id.
 *   Browser boleh mengirim ulang sebanyak apa pun; kiriman kedua mendapat jawaban yang
 *   sama dengan yang pertama, tanpa baris baru.
 *
 *   Penomoran. Nomor urut diambil dari Script Properties di dalam LockService, bukan dari
 *   jumlah baris sheet, supaya dua submit bersamaan tidak mendapat nomor yang sama.
 *
 *   Kebersihan saat gagal. Submit yang mati di tengah meninggalkan baris anak tanpa induk.
 *   Percobaan ulang membersihkannya lebih dulu, lalu menulis ulang dari awal.
 */

var LOCK_TIMEOUT_MS = 30000;
var VALID_SOURCE_TYPES = ['MASTER_PRODUK', 'MASTER_BUKU', 'EKSTERNAL', 'MANUAL'];

function submitSurvey(payload) {
  var startedProcessing = new Date().getTime();
  var config, state, uuid;

  try {
    config = getConfig();
    state = sanitizePayload_(payload, config);
  } catch (e) {
    logError_('submitSurvey.sanitize', e);
    return {
      ok: false,
      errorCode: 'SANITIZE_FAILED',
      message: 'Jawaban tidak dapat diproses. Silakan coba kirim ulang.'
    };
  }

  uuid = state.meta.submissionUuid;
  if (!uuid) {
    return {
      ok: false,
      errorCode: 'MISSING_UUID',
      message: 'Sesi pengisian tidak lengkap. Muat ulang halaman, jawaban Anda masih ' +
               'tersimpan di perangkat ini.'
    };
  }

  var errors = RULES.validateAll(state, config, SURVEY_DEF);
  if (errors.length > 0) {
    return {
      ok: false,
      errorCode: 'VALIDATION_FAILED',
      message: 'Ada isian yang belum lengkap.',
      errors: errors
    };
  }

  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(LOCK_TIMEOUT_MS);
  } catch (e) {
    logError_('submitSurvey.lock', e);
    return {
      ok: false,
      errorCode: 'BUSY',
      message: 'Sistem sedang sibuk. Silakan tekan Kirim sekali lagi dalam beberapa detik.'
    };
  }

  // Dideklarasikan di luar try supaya jalur kegagalan bisa mencatat nomor yang sudah
  // terlanjur diberikan. Tanpa itu baris FAILED kehilangan jejaknya, dan percobaan ulang
  // tidak punya cara mengetahui baris mana yang harus dibersihkan.
  var existing = null;
  var responseId = '';
  var submitResult = null;
  var webhookSeed = null;
  var lockReleased = false;

  try {
    existing = findRowByColumn_(SHEET.SUBMISSION_LOG, 'submission_uuid', uuid);

    if (existing && String(existing.status) === 'SUCCESS') {
      submitResult = {
        ok: true,
        duplicate: true,
        responseId: String(existing.response_id),
        message: 'Jawaban Anda sudah tersimpan sebelumnya.'
      };
    } else {
      var nomorUrut;
      if (existing && existing.response_id) {
        // Percobaan ulang setelah kegagalan: pakai nomor yang sudah pernah diberikan, dan
        // buang baris yatim yang ditinggalkan tulis parsial sebelumnya.
        responseId = String(existing.response_id);
        nomorUrut = '';
        cleanupPartialWrite_(responseId);
      } else {
        var generated = nextResponseId_(config);
        responseId = generated.responseId;
        nomorUrut = generated.nomorUrut;
      }

      writeSubmission_(state, config, responseId, nomorUrut);

      writeSubmissionLog_(existing, {
        submission_uuid: uuid,
        response_id: responseId,
        received_at: nowIso_(),
        status: 'SUCCESS',
        error_code: '',
        error_message: '',
        app_version: state.meta.appVersion,
        durasi_proses_ms: new Date().getTime() - startedProcessing
      });

      submitResult = {
        ok: true,
        duplicate: false,
        responseId: responseId,
        message: 'Survei berhasil dikirim.'
      };
      webhookSeed = {
        responseId: responseId,
        uuid: uuid,
        appVersion: state.meta.appVersion
      };
    }

  } catch (e) {
    logError_('submitSurvey.write', e);
    try {
      writeSubmissionLog_(existing, {
        submission_uuid: uuid,
        response_id: responseId,
        received_at: nowIso_(),
        status: 'FAILED',
        error_code: 'WRITE_FAILED',
        error_message: String(e).substring(0, 400),
        app_version: state.meta.appVersion,
        durasi_proses_ms: new Date().getTime() - startedProcessing
      });
    } catch (logErr) {
      logError_('submitSurvey.logFailure', logErr);
    }
    submitResult = {
      ok: false,
      errorCode: 'WRITE_FAILED',
      message: 'Jawaban belum berhasil dikirim. Data Anda masih tersimpan di perangkat ini.'
    };
  } finally {
    try {
      lock.releaseLock();
      lockReleased = true;
    } catch (e) {
      logError_('submitSurvey.releaseLock', new Error('release failed'));
    }
  }

  if (webhookSeed && lockReleased) {
    try {
      // n8n membaca sheet beberapa ratus milidetik setelah menerima sinyal, sedangkan Apps
      // Script menahan tulisan di buffer dan UrlFetchApp tidak menjamin flush lebih dulu.
      // Celahnya sempit, tetapi akibatnya berupa "RESPONDEN tidak ditemukan" yang menyesatkan.
      SpreadsheetApp.flush();
      notifyN8n_(webhookSeed);
    } catch (e) {
      logError_('submitSurvey.notify', new Error('notification failed'));
    }
  }

  return submitResult;
}

/**
 * Satu UUID hanya boleh punya satu baris di SUBMISSION_LOG.
 *
 * Sebelumnya jalur kegagalan selalu menambah baris baru, sehingga satu kiriman yang gagal
 * dua kali meninggalkan dua baris — dan `findRowByColumn_` hanya mengambil yang pertama,
 * jadi baris berikutnya tidak pernah terbaca lagi.
 */
function writeSubmissionLog_(existing, row) {
  if (existing) {
    updateRow_(SHEET.SUBMISSION_LOG, existing._rowNumber, row);
  } else {
    appendObjects_(SHEET.SUBMISSION_LOG, [row]);
  }
}

function cleanupPartialWrite_(responseId) {
  for (var i = 0; i < TRANSACTION_SHEETS.length; i++) {
    var name = TRANSACTION_SHEETS[i];
    if (name === SHEET.SUBMISSION_LOG) continue;
    deleteRowsByColumn_(name, 'response_id', responseId);
  }
  // Sheet output memakai judul kolom berbahasa manusia, jadi kuncinya bukan response_id.
  for (var j = 0; j < OUTPUT_SHEETS.length; j++) {
    deleteRowsByColumn_(OUTPUT_SHEETS[j], 'Nomor Respons', responseId);
  }
}

function writeSubmission_(state, config, responseId, nomorUrut) {
  var opts = SURVEY_DEF.options;
  var r = state.respondentt;
  var now = nowIso_();
  var startedAt = state.meta.startedAt || '';
  var duration = '';
  if (startedAt) {
    var start = new Date(startedAt).getTime();
    if (!isNaN(start)) duration = Math.round((new Date().getTime() - start) / 1000);
  }

  var saranaUtama = RULES.primaryChannelCode(state, config);
  var blok3 = RULES.showBlockIII(state);

  appendObjects_(SHEET.RESPONDEN, [{
    response_id: responseId,
    submission_uuid: state.meta.submissionUuid,
    created_at: now,
    started_at: startedAt,
    completed_at: now,
    duration_seconds: duration,
    nama: r.nama,
    email: r.email,
    no_hp: r.noHp ? "'" + r.noHp : '',
    jenis_kelamin_code: r.jenisKelamin,
    jenis_kelamin_label: RULES.labelOf(opts.jenisKelamin, r.jenisKelamin),
    pendidikan_code: r.pendidikan,
    pendidikan_label: RULES.labelOf(opts.pendidikan, r.pendidikan),
    umur_code: r.umur,
    umur_label: RULES.labelOf(opts.umur, r.umur),
    disabilitas_status_code: r.disabilitasStatus,
    disabilitas_status_label: RULES.labelOf(opts.disabilitasStatus, r.disabilitasStatus),
    disabilitas_jenis_code: r.disabilitasJenis,
    disabilitas_jenis_label: RULES.labelOf(opts.disabilitasJenis, r.disabilitasJenis),
    pekerjaan_code: r.pekerjaan,
    pekerjaan_label: RULES.labelOf(opts.pekerjaan, r.pekerjaan),
    pekerjaan_lain: r.pekerjaanLain,
    organization_id: r.organizationId,
    organization_nama: r.organizationNama,
    kategori_organization_code: r.kategoriOrganization,
    kategori_organization_label: RULES.labelOf(opts.kategoriOrganization, r.kategoriOrganization),
    kategori_organization_lain: r.kategoriOrganizationLain,
    pemanfaatan_code: r.pemanfaatan,
    pemanfaatan_label: RULES.labelOf(opts.pemanfaatan, r.pemanfaatan),
    pemanfaatan_lain: r.pemanfaatanLain,
    jenis_layanan_bitmask: RULES.bitmask(state.services),
    sarana_layanan_bitmask: RULES.bitmask(state.channels),
    sarana_utama_code: saranaUtama,
    sarana_utama_label: RULES.labelOf(opts.saranaLayanan, saranaUtama),
    sarana_lain: state.channelOther,
    blok3_ditampilkan: blok3 ? 'YA' : 'TIDAK',
    jumlah_kebutuhan_data: state.dataNeeds.length,
    kode_wilayah: RULES.trim(config.KODE_WILAYAH),
    nomor_urut: nomorUrut,
    pencacah: RULES.trim(config.PENCACAH),
    pemeriksa: RULES.trim(config.PEMERIKSA),
    app_version: state.meta.appVersion
  }]);

  var layanan = [];
  for (var i = 0; i < state.services.length; i++) {
    layanan.push({
      id: responseId + '-L' + (i + 1),
      response_id: responseId,
      group_type: 'JENIS_LAYANAN',
      option_code: state.services[i],
      option_label: RULES.labelOf(opts.jenisLayanan, state.services[i]),
      other_text: '',
      created_at: now
    });
  }
  for (var j = 0; j < state.channels.length; j++) {
    var code = state.channels[j];
    var opt = RULES.findOption(opts.saranaLayanan, code);
    layanan.push({
      id: responseId + '-S' + (j + 1),
      response_id: responseId,
      group_type: 'SARANA_LAYANAN',
      option_code: code,
      option_label: RULES.labelOf(opts.saranaLayanan, code),
      other_text: (opt && opt.other) ? state.channelOther : '',
      created_at: now
    });
  }
  appendObjects_(SHEET.LAYANAN_RESPONDEN, layanan);

  var kepuasan = { response_id: responseId, created_at: now };
  for (var k = 0; k < SURVEY_DEF.indikator.length; k++) {
    var id = SURVEY_DEF.indikator[k].id;
    kepuasan[id] = state.satisfaction[id];
  }
  appendObjects_(SHEET.KEPUASAN, [kepuasan]);

  if (state.dataNeeds.length > 0) {
    var needs = [];
    for (var n = 0; n < state.dataNeeds.length; n++) {
      var item = state.dataNeeds[n];
      var sourceType = VALID_SOURCE_TYPES.indexOf(item.sourceType) > -1
        ? item.sourceType : 'MANUAL';
      needs.push({
        kebutuhan_id: responseId + '-D' + (n + 1),
        response_id: responseId,
        urutan: n + 1,
        nama_data: item.namaData,
        master_product_id: item.masterProductId,
        status_perolehan_code: item.statusPerolehan,
        status_perolehan_label: RULES.labelOf(opts.statusPerolehan, item.statusPerolehan),
        // Pemisah titik koma, bukan koma: setValues() menafsirkan string seperti ketikan
        // pengguna, dan "1,4" akan terbaca sebagai angka 1,4 pada spreadsheet berlokal
        // Indonesia. Titik koma tidak pernah menjadi bagian angka di lokal mana pun.
        jenis_sumber_code: RULES.toCodeList(item.jenisSumber).join(';'),
        jenis_sumber_label: RULES.labelsOf(opts.jenisSumber, item.jenisSumber, '; '),
        judul_sumber: item.judulSumber,
        tahun_sumber: item.tahunSumber,
        digunakan_pembangunan_code: item.digunakanPembangunan,
        digunakan_pembangunan_label:
          RULES.labelOf(opts.digunakanPembangunan, item.digunakanPembangunan),
        nilai_kualitas: item.nilaiKualitas,
        source_type: sourceType,
        created_at: now
      });
    }
    appendObjects_(SHEET.KEBUTUHAN_DATA, needs);
  }

  if (RULES.trim(state.notes)) {
    appendObjects_(SHEET.CATATAN, [{
      response_id: responseId,
      kritik_saran: state.notes,
      panjang_karakter: RULES.trim(state.notes).length,
      created_at: now
    }]);
  }

  // Sheet output turunan. Jawaban tamu sudah tersimpan utuh di atas, jadi kegagalan di sini
  // dicatat dan dilewati, bukan dilempar: lebih baik rekap tertinggal satu baris — yang
  // bisa ditambal rebuildOutput() — daripada tamu diberi tahu kirimannya gagal.
  try {
    writeOutputRows_(state, config, responseId, now, duration, {
      kodeWilayah: RULES.trim(config.KODE_WILAYAH),
      nomorUrut: nomorUrut,
      pencacah: RULES.trim(config.PENCACAH),
      pemeriksa: RULES.trim(config.PEMERIKSA)
    });
  } catch (e) {
    logError_('writeSubmission.output', e);
  }
}
