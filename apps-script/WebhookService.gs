/**
 * Notifikasi best-effort ke pipeline pelaporan n8n.
 *
 * Berkas ini sengaja dibuat terpisah dari SubmissionService agar kontrak jaringan,
 * HMAC, dan circuit breaker dapat diuji tanpa mencampur logika penulisan survei.
 */

var PROP_N8N_WEBHOOK_URL = 'SURVEY_N8N_WEBHOOK_URL';
var PROP_N8N_WEBHOOK_KEY = 'SURVEY_N8N_WEBHOOK_KEY';
var PROP_N8N_WEBHOOK_SECRET = 'SURVEY_N8N_WEBHOOK_SECRET';
var PROP_WEBHOOK_ENABLED = 'SURVEY_WEBHOOK_ENABLED';

var WEBHOOK_EVENT = 'submission.success';
var WEBHOOK_BREAKER_KEY = 'survey_n8n_breaker';

/**
 * 120 detik, bukan 900.
 *
 * Breaker ini melindungi latensi submit, bukan layanan hulu yang rapuh. Jendela 15 menit
 * berarti satu kegagalan membungkam belasan kiriman berikutnya tanpa jejak — persis pola
 * yang membuat jalur ini tampak "kadang jalan, kadang tidak".
 */
var WEBHOOK_BREAKER_TTL = 120;
var WEBHOOK_SLOW_MS = 3000;

function webhookCache_() {
  try {
    return CacheService.getScriptCache();
  } catch (e) {
    return null;
  }
}

function isWebhookCircuitOpen_() {
  var cache = webhookCache_();
  if (!cache) return false;
  try {
    return !!cache.get(WEBHOOK_BREAKER_KEY);
  } catch (e) {
    return false;
  }
}

function openWebhookCircuit_() {
  var cache = webhookCache_();
  if (!cache) return;
  try {
    cache.put(WEBHOOK_BREAKER_KEY, '1', WEBHOOK_BREAKER_TTL);
  } catch (e) {
    // CacheService hanya pelindung latensi, bukan sumber kebenaran.
  }
}

function clearWebhookCircuit_() {
  var cache = webhookCache_();
  if (!cache) return;
  try {
    cache.remove(WEBHOOK_BREAKER_KEY);
  } catch (e) {
    // CacheService boleh gagal tanpa mengubah hasil submit.
  }
}

function hmacHex_(message, secret) {
  var bytes = Utilities.computeHmacSha256Signature(message, secret);
  var out = '';
  for (var i = 0; i < bytes.length; i++) {
    var value = bytes[i] < 0 ? bytes[i] + 256 : bytes[i];
    var hex = value.toString(16);
    out += hex.length === 1 ? '0' + hex : hex;
  }
  return out;
}

function canonicalWebhookMessage_(payload) {
  return [
    payload.event,
    payload.response_id,
    payload.submission_uuid,
    payload.app_version,
    String(payload.sent_at_epoch_ms),
    payload.nonce
  ].join('\n');
}

/**
 * Membuang bagian rahasia dari teks bebas sebelum disimpan.
 *
 * Pesan error UrlFetchApp kerap memuat URL lengkap, dan URL webhook bisa membawa token di
 * query string. Nilai header Authorization juga bisa terbawa pada beberapa bentuk error.
 */
function safeDetail_(value) {
  if (value === undefined || value === null) return '';
  return String(value)
    .replace(/(https?:\/\/[^\s?]+)\?\S*/g, '$1?<disamarkan>')
    .replace(/Bearer\s+\S+/g, 'Bearer <disamarkan>')
    .substring(0, 400);
}

/**
 * Mencatat satu panggilan notifyN8n_ ke sheet WEBHOOK_LOG, termasuk panggilan yang berhenti
 * sebelum sempat mengirim.
 *
 * Punya try/catch sendiri karena pencatatan tidak boleh berkuasa menggagalkan apa pun.
 * Sheet yang belum ada — setupDatabase() belum dijalankan sesudah pemutakhiran — juga
 * berakhir di sini, dan itu tidak mengubah hasil kiriman: jalur submit sudah selesai
 * sepenuhnya sebelum fungsi ini dipanggil.
 */
function logWebhook_(entry) {
  var row = {
    logged_at: nowIso_(),
    response_id: String(entry.responseId || ''),
    submission_uuid: String(entry.uuid || ''),
    phase: String(entry.phase || ''),
    http_status: entry.httpStatus === undefined ? '' : String(entry.httpStatus),
    elapsed_ms: entry.elapsedMs === undefined ? '' : String(entry.elapsedMs),
    breaker_before: String(!!entry.breakerBefore),
    breaker_after: String(!!entry.breakerAfter),
    detail: safeDetail_(entry.detail)
  };

  try {
    appendObjects_(SHEET.WEBHOOK_LOG, [row]);
    return;
  } catch (e) {
    // Kemungkinan terbesar: sheetnya belum ada karena setupDatabase() belum dijalankan
    // sesudah pemutakhiran. Membuatnya sendiri di sini membuat jejak ini tidak bergantung
    // pada satu langkah manual di editor — dan langkah manual yang terlewat persis itulah
    // yang membuat kegagalan webhook tak terlihat selama ini.
  }

  try {
    ensureSheet_(openSpreadsheet_(), SHEET.WEBHOOK_LOG);
    appendObjects_(SHEET.WEBHOOK_LOG, [row]);
  } catch (e2) {
    logError_('logWebhook', e2);
  }
}

/**
 * Mengirim sinyal minimal setelah transaksi dan lock selesai.
 * Fungsi ini tidak pernah melempar error ke jalur submit.
 *
 * Setiap jalan keluar meninggalkan satu baris di WEBHOOK_LOG dengan `phase` yang menyebut
 * cabang mana yang diambil. Sebelumnya seluruh kegagalan hanya masuk console.error, sehingga
 * "tidak ada eksekusi di n8n" tidak bisa dibedakan antara penjaga yang memulangkan lebih
 * awal, permintaan yang ditolak, dan permintaan yang tidak pernah berangkat.
 */
function notifyN8n_(info) {
  var startedAt = new Date().getTime();
  var responseId = String((info && info.responseId) || '');
  var uuid = String((info && info.uuid) || '');
  var breakerBefore = isWebhookCircuitOpen_();

  try {
    var props = scriptProps_();
    var enabled = props.getProperty(PROP_WEBHOOK_ENABLED);
    if (enabled !== 'TRUE') {
      logWebhook_({
        responseId: responseId, uuid: uuid, phase: 'skip-disabled',
        breakerBefore: breakerBefore, breakerAfter: breakerBefore,
        detail: 'SURVEY_WEBHOOK_ENABLED=' + JSON.stringify(enabled)
      });
      return false;
    }

    var url = String(props.getProperty(PROP_N8N_WEBHOOK_URL) || '');
    var key = String(props.getProperty(PROP_N8N_WEBHOOK_KEY) || '');
    var secret = String(props.getProperty(PROP_N8N_WEBHOOK_SECRET) || '');
    if (!url || !key || !secret) {
      logWebhook_({
        responseId: responseId, uuid: uuid, phase: 'skip-missing-props',
        breakerBefore: breakerBefore, breakerAfter: breakerBefore,
        detail: 'url terisi=' + !!url + ' key terisi=' + !!key + ' secret terisi=' + !!secret
      });
      return false;
    }

    if (breakerBefore) {
      logWebhook_({
        responseId: responseId, uuid: uuid, phase: 'skip-breaker',
        breakerBefore: true, breakerAfter: true,
        detail: 'breaker masih terbuka, TTL ' + WEBHOOK_BREAKER_TTL + ' detik'
      });
      return false;
    }

    var payload = {
      event: WEBHOOK_EVENT,
      response_id: responseId,
      submission_uuid: uuid,
      app_version: String(info.appVersion || SURVEY_DEF.meta.appVersion),
      sent_at_epoch_ms: new Date().getTime(),
      nonce: uuid_()
    };

    if (!payload.response_id || !payload.submission_uuid) {
      logWebhook_({
        responseId: responseId, uuid: uuid, phase: 'skip-empty-payload',
        breakerBefore: false, breakerAfter: false,
        detail: 'response_id atau submission_uuid kosong'
      });
      return false;
    }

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
    var code = response.getResponseCode();
    var elapsed = new Date().getTime() - startedAt;
    var body = '';
    try {
      body = String(response.getContentText());
    } catch (e) {
      body = '(balasan tidak terbaca)';
    }

    if (code < 200 || code >= 300) {
      openWebhookCircuit_();
      logWebhook_({
        responseId: responseId, uuid: uuid, phase: 'fetch-non2xx',
        httpStatus: code, elapsedMs: elapsed,
        breakerBefore: false, breakerAfter: true, detail: body
      });
      logError_('notifyN8n.http', new Error('status ' + code));
      return false;
    }

    // Sukses yang lambat tetap sukses. Aturan lama membuka breaker di sini juga, sehingga
    // setiap keberhasilan lambat berubah menjadi pemadaman diam-diam bagi kiriman berikutnya.
    clearWebhookCircuit_();
    logWebhook_({
      responseId: responseId, uuid: uuid,
      phase: elapsed > WEBHOOK_SLOW_MS ? 'fetch-slow-ok' : 'fetch-ok',
      httpStatus: code, elapsedMs: elapsed,
      breakerBefore: false, breakerAfter: false, detail: body
    });
    return true;
  } catch (e) {
    openWebhookCircuit_();
    logWebhook_({
      responseId: responseId, uuid: uuid, phase: 'fetch-throw',
      elapsedMs: new Date().getTime() - startedAt,
      breakerBefore: breakerBefore, breakerAfter: true,
      detail: (e && e.message) ? e.message : String(e)
    });
    logError_('notifyN8n.fetch', new Error('request failed'));
    return false;
  }
}
