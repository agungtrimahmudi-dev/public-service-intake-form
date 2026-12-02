/**
 * Validasi sisi server.
 *
 * Web App ini dibuka tanpa login, jadi payload yang masuk diperlakukan sebagai kiriman
 * pihak yang tidak dikenal. Langkahnya dua:
 *   1. sanitizePayload_ membangun ulang state dari nol, hanya memungut field yang dikenal.
 *      Apa pun yang dikirim di luar daftar itu hilang, bukan sekadar diabaikan.
 *   2. RULES.validateAll menjalankan aturan yang sama persis dengan yang dipakai UI.
 */

function pickCode_(list, value) {
  var opt = RULES.findOption(list, RULES.trim(value));
  return opt ? opt.code : '';
}

function pickCodes_(list, values) {
  var out = [];
  if (!values || !values.length) return out;
  for (var i = 0; i < values.length; i++) {
    var code = pickCode_(list, values[i]);
    if (code && out.indexOf(code) === -1) out.push(code);
  }
  return out;
}

function pickRating_(value) {
  var n = parseInt(value, 10);
  if (isNaN(n)) return '';
  if (n < SURVEY_DEF.ratingScale.min || n > SURVEY_DEF.ratingScale.max) return '';
  return n;
}

function sanitizePayload_(payload, config) {
  payload = payload || {};
  var opts = SURVEY_DEF.options;
  var r = payload.respondentt || {};
  var maxNote = RULES.intConfig(config, 'KRITIK_MAX_CHARS', 1000);
  var maxItems = RULES.intConfig(config, 'BLOK3_MAX_ITEMS', 10);

  var state = {
    respondentt: {
      nama: cleanText_(r.nama, 150),
      email: cleanText_(r.email, 150),
      noHp: RULES.normalizePhone(r.noHp),
      jenisKelamin: pickCode_(opts.jenisKelamin, r.jenisKelamin),
      pendidikan: pickCode_(opts.pendidikan, r.pendidikan),
      umur: pickCode_(opts.umur, r.umur),
      disabilitasStatus: pickCode_(opts.disabilitasStatus, r.disabilitasStatus),
      disabilitasJenis: pickCode_(opts.disabilitasJenis, r.disabilitasJenis),
      pekerjaan: pickCode_(opts.pekerjaan, r.pekerjaan),
      pekerjaanLain: cleanText_(r.pekerjaanLain, 150),
      organizationId: cleanText_(r.organizationId, 50),
      organizationNama: cleanText_(r.organizationNama, 200),
      kategoriOrganization: pickCode_(opts.kategoriOrganization, r.kategoriOrganization),
      kategoriOrganizationLain: cleanText_(r.kategoriOrganizationLain, 150),
      pemanfaatan: pickCode_(opts.pemanfaatan, r.pemanfaatan),
      pemanfaatanLain: cleanText_(r.pemanfaatanLain, 150)
    },
    services: pickCodes_(opts.jenisLayanan, payload.services),
    channels: pickCodes_(opts.saranaLayanan, payload.channels),
    channelOther: cleanText_(payload.channelOther, 150),
    channelPrimary: pickCode_(opts.saranaLayanan, payload.channelPrimary),
    satisfaction: {},
    dataNeeds: [],
    notes: cleanText_(payload.notes, maxNote),
    meta: {
      submissionUuid: cleanText_((payload.meta || {}).submissionUuid, 60),
      startedAt: cleanText_((payload.meta || {}).startedAt, 40),
      appVersion: SURVEY_DEF.meta.appVersion
    }
  };

  // Jenis disabilitas yang tersisa dari jawaban sebelumnya dibuang, bukan dibiarkan
  // ikut tersimpan.
  if (!RULES.showDisabilityType(state)) state.respondentt.disabilitasJenis = '';
  if (!RULES.showJobOther(state)) state.respondentt.pekerjaanLain = '';
  if (!RULES.showKategoriOther(state)) state.respondentt.kategoriOrganizationLain = '';
  if (!RULES.showPemanfaatanOther(state)) state.respondentt.pemanfaatanLain = '';
  if (!RULES.showChannelOther(state)) state.channelOther = '';
  if (state.channelPrimary && !RULES.has(state.channels, state.channelPrimary)) {
    state.channelPrimary = '';
  }

  var answers = payload.satisfaction || {};
  for (var i = 0; i < SURVEY_DEF.indikator.length; i++) {
    var id = SURVEY_DEF.indikator[i].id;
    state.satisfaction[id] = pickRating_(answers[id]);
  }

  if (RULES.showBlockIII(state)) {
    var items = payload.dataNeeds || [];
    for (var j = 0; j < items.length && j < maxItems; j++) {
      var item = items[j] || {};
      var clean = {
        namaData: cleanText_(item.namaData, 250),
        masterProductId: cleanText_(item.masterProductId, 50),
        sourceType: RULES.trim(item.sourceType) || 'MANUAL',
        statusPerolehan: pickCode_(opts.statusPerolehan, item.statusPerolehan),
        jenisSumber: [],
        judulSumber: '',
        tahunSumber: '',
        digunakanPembangunan: '',
        nilaiKualitas: ''
      };
      if (RULES.showSourceMeta(clean)) {
        clean.jenisSumber = pickCodes_(opts.jenisSumber,
          RULES.toCodeList(item.jenisSumber));
        clean.judulSumber = cleanText_(item.judulSumber, 250);
        var tahun = parseInt(item.tahunSumber, 10);
        clean.tahunSumber = isNaN(tahun) ? '' : tahun;
        clean.nilaiKualitas = pickRating_(item.nilaiKualitas);
      }
      if (RULES.showPembangunan(clean, state)) {
        clean.digunakanPembangunan =
          pickCode_(opts.digunakanPembangunan, item.digunakanPembangunan);
      }
      state.dataNeeds.push(clean);
    }
  }

  return state;
}
