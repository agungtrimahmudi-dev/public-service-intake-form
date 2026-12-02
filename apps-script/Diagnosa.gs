/**
 * Diagnosa sementara jalur webhook. Menulis hasilnya ke sheet DIAG supaya bisa
 * dibaca dari luar tanpa membuka log eksekusi.
 *
 * Sengaja tidak pernah mencetak isi key atau secret — hanya panjang karakternya,
 * cukup untuk memastikan terisi tanpa membocorkan nilainya.
 *
 * BERKAS SEMENTARA. Hapus setelah jalur webhook terbukti jalan.
 */
function diagnosaWebhook() {
  var props = scriptProps_();
  var enabled = props.getProperty(PROP_WEBHOOK_ENABLED);
  var url = props.getProperty(PROP_N8N_WEBHOOK_URL);
  var key = props.getProperty(PROP_N8N_WEBHOOK_KEY);
  var secret = props.getProperty(PROP_N8N_WEBHOOK_SECRET);

  var baris = [
    ['diperiksa', new Date().toISOString()],
    ['daftar nama properti', props.getKeys().sort().join(' | ')],
    ['SURVEY_WEBHOOK_ENABLED mentah', JSON.stringify(enabled)],
    ['cocok persis "TRUE"', String(enabled === 'TRUE')],
    ['URL terisi', JSON.stringify(url)],
    ['KEY panjang karakter', String((key || '').length)],
    ['SECRET panjang karakter', String((secret || '').length)],
    ['circuit breaker terbuka', String(isWebhookCircuitOpen_())],
    ['lolos seluruh penjaga', String(enabled === 'TRUE' && !!url && !!key && !!secret &&
      !isWebhookCircuitOpen_())]
  ];

  tulisDiag_(baris, 1);
  return baris;
}

/**
 * Menjalankan diagnosa kirim dengan penjaga produksi tetap menyala.
 *
 * Fungsi terpisah karena tombol Run di editor Apps Script memanggil tanpa argumen, sehingga
 * `diagnosaKirimWebhook(true)` tidak bisa dijalankan langsung dari sana.
 */
function diagnosaKirimWebhookApaAdanya() {
  return diagnosaKirimWebhook(true);
}

/**
 * Mengirim satu permintaan sungguhan ke n8n dan mencatat kode HTTP beserta balasannya.
 *
 * Dua mode, dan perbedaannya menentukan apa yang dibuktikan:
 *
 *   `apaAdanya !== true` (bawaan) — circuit breaker dibersihkan dulu dan kill switch
 *   diabaikan. Ini menguji jaringan, URL, kunci, dan HMAC; berguna, tetapi **tidak bisa**
 *   mereproduksi kegagalan produksi karena justru mematikan dua penjaga yang paling mungkin
 *   jadi penyebabnya.
 *
 *   `apaAdanya === true` — menjalankan penjaga yang sama persis dengan `notifyN8n_`. Inilah
 *   yang menjawab "kenapa produksi diam padahal diagnosa 202".
 *
 * Payloadnya memakai response_id bertanda DIAG supaya mudah dibedakan dan dibersihkan.
 */
function diagnosaKirimWebhook(apaAdanya) {
  var props = scriptProps_();
  var breakerAwal = isWebhookCircuitOpen_();
  var enabled = props.getProperty(PROP_WEBHOOK_ENABLED);
  var mode = apaAdanya === true ? 'apa adanya (penjaga produksi menyala)'
    : 'paksa (breaker dibersihkan, kill switch diabaikan)';

  if (apaAdanya === true) {
    if (enabled !== 'TRUE') {
      return tulisDiagKirim_(mode, breakerAwal, [
        ['kode HTTP', 'TIDAK DIKIRIM — kill switch mati'],
        ['lama respons ms', '0'],
        ['melebihi ambang 3000 ms', ''],
        ['balasan n8n', 'SURVEY_WEBHOOK_ENABLED=' + JSON.stringify(enabled)],
        ['response_id diagnosa', '']
      ]);
    }
    if (breakerAwal) {
      return tulisDiagKirim_(mode, breakerAwal, [
        ['kode HTTP', 'TIDAK DIKIRIM — circuit breaker terbuka'],
        ['lama respons ms', '0'],
        ['melebihi ambang 3000 ms', ''],
        ['balasan n8n', 'breaker terbuka; TTL ' + WEBHOOK_BREAKER_TTL + ' detik'],
        ['response_id diagnosa', '']
      ]);
    }
  } else {
    clearWebhookCircuit_();
  }

  var url = String(props.getProperty(PROP_N8N_WEBHOOK_URL) || '');
  var key = String(props.getProperty(PROP_N8N_WEBHOOK_KEY) || '');
  var secret = String(props.getProperty(PROP_N8N_WEBHOOK_SECRET) || '');

  var payload = {
    event: WEBHOOK_EVENT,
    response_id: 'SURVEY26-DIAG-' + new Date().getTime(),
    submission_uuid: 'diag-' + uuid_(),
    app_version: SURVEY_DEF.meta.appVersion,
    sent_at_epoch_ms: new Date().getTime(),
    nonce: uuid_()
  };

  var mulai = new Date().getTime();
  var baris;
  try {
    var response = UrlFetchApp.fetch(url, {
      method: 'post',
      contentType: 'application/json',
      payload: JSON.stringify(payload),
      muteHttpExceptions: true,
      followRedirects: false,
      validateHttpsCertificates: true,
      headers: {
        Authorization: 'Bearer ' + key,
        'X-survey form-Signature': hmacHex_(canonicalWebhookMessage_(payload), secret)
      }
    });
    var elapsed = new Date().getTime() - mulai;
    baris = [
      ['kode HTTP', String(response.getResponseCode())],
      ['lama respons ms', String(elapsed)],
      ['melebihi ambang 3000 ms', String(elapsed > WEBHOOK_SLOW_MS)],
      ['balasan n8n', safeDetail_(response.getContentText())],
      ['response_id diagnosa', payload.response_id]
    ];
  } catch (e) {
    baris = [
      ['kode HTTP', 'PERMINTAAN GAGAL SEBELUM DAPAT BALASAN'],
      ['lama respons ms', String(new Date().getTime() - mulai)],
      ['melebihi ambang 3000 ms', ''],
      ['balasan n8n', safeDetail_(e && e.message ? e.message : e)],
      ['response_id diagnosa', payload.response_id]
    ];
  }

  return tulisDiagKirim_(mode, breakerAwal, baris);
}

/**
 * Menulis blok hasil pengiriman ke DIAG mulai baris 12.
 *
 * Dua baris kepala menyebut mode dan keadaan breaker sebelum kirim. Tanpa keduanya, hasil
 * "202" tidak bisa dibedakan dari hasil yang penjaganya memang sengaja dimatikan — dan
 * kekaburan itulah yang membuat penelusuran sebelumnya berputar.
 */
function tulisDiagKirim_(mode, breakerAwal, baris) {
  var lengkap = [
    ['percobaan kirim', new Date().toISOString()],
    ['mode', mode],
    ['circuit breaker sebelum kirim', String(breakerAwal)]
  ].concat(baris);
  tulisDiag_(lengkap, 12);
  return lengkap;
}

function tulisDiag_(baris, mulaiBaris) {
  var ss = openSpreadsheet_();
  var sheet = ss.getSheetByName('DIAG');
  if (!sheet) sheet = ss.insertSheet('DIAG');
  if (mulaiBaris === 1) sheet.clear();
  sheet.getRange(mulaiBaris, 1, baris.length, 2).setValues(baris);
}
