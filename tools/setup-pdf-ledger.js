/**
 * Membuat atau memvalidasi PDF_LEDGER lewat Google Sheets API.
 *
 * Credential dibaca dari ~/.clasprc.json dan spreadsheet ID dari DEPLOYMENT.local.md;
 * keduanya tidak dicetak dan tidak disalin ke output. Tool ini tidak menghapus data.
 * Jalankan: node tools/setup-pdf-ledger.js
 */

'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const https = require('https');
const { URLSearchParams } = require('url');

const ROOT = path.resolve(__dirname, '..');
const LEDGER = 'PDF_LEDGER';
const HEADERS = [
  'response_id', 'status', 'attempt', 'first_seen_at', 'updated_at', 'processed_at',
  'trigger_source', 'receipt_status', 'receipt_message_id', 'questionnaire_status',
  'questionnaire_file_id', 'questionnaire_file_url', 'report_status', 'report_file_id',
  'report_file_url', 'manager_email_status', 'manager_message_id', 'app_version',
  'error_step', 'error_code', 'error_message', 'execution_id'
];

function request(options, body) {
  return new Promise((resolve, reject) => {
    const req = https.request(options, (res) => {
      let text = '';
      res.setEncoding('utf8');
      res.on('data', (chunk) => { text += chunk; });
      res.on('end', () => {
        let data = null;
        try { data = text ? JSON.parse(text) : {}; } catch (e) { data = { raw: text }; }
        if (res.statusCode < 200 || res.statusCode >= 300) {
          const message = data && data.error && data.error.message
            ? data.error.message : 'HTTP ' + res.statusCode;
          reject(new Error(message));
          return;
        }
        resolve(data);
      });
    });
    req.on('error', reject);
    if (body) req.write(body);
    req.end();
  });
}

function bearerOptions(hostname, requestPath, token, method, contentType) {
  return {
    hostname,
    path: requestPath,
    method: method || 'GET',
    headers: Object.assign({ Authorization: 'Bearer ' + token },
      contentType ? { 'Content-Type': contentType } : {})
  };
}

function readSpreadsheetId() {
  const text = fs.readFileSync(path.join(ROOT, 'DEPLOYMENT.local.md'), 'utf8');
  const match = text.match(/Spreadsheet SURVEY_DATABASE 2026\s*\|\s*https:\/\/docs\.google\.com\/spreadsheets\/d\/([^/]+)/);
  if (!match) throw new Error('Spreadsheet ID tidak ditemukan di DEPLOYMENT.local.md');
  return match[1];
}

async function accessToken() {
  const file = path.join(os.homedir(), '.clasprc.json');
  const config = JSON.parse(fs.readFileSync(file, 'utf8'));
  const token = config.tokens && config.tokens.default;
  if (!token) throw new Error('Token clasp tidak ditemukan');
  if (token.access_token && (!token.expiry_date || token.expiry_date > Date.now() + 60000)) {
    return token.access_token;
  }

  const body = new URLSearchParams({
    client_id: token.client_id,
    client_secret: token.client_secret,
    refresh_token: token.refresh_token,
    grant_type: 'refresh_token'
  }).toString();
  const refreshed = await request({
    hostname: 'oauth2.googleapis.com',
    path: '/token',
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded',
      'Content-Length': Buffer.byteLength(body) }
  }, body);
  return refreshed.access_token;
}

async function main() {
  const token = await accessToken();
  const spreadsheetId = readSpreadsheetId();
  const base = '/v4/spreadsheets/' + encodeURIComponent(spreadsheetId);
  const metadata = await request(bearerOptions(
    'sheets.googleapis.com', base + '?includeGridData=false&fields=sheets(properties(sheetId,title))', token));
  const sheets = (metadata.sheets || []).map((sheet) => sheet.properties);
  let sheet = sheets.find((item) => item.title === LEDGER);

  if (!sheet) {
    const created = await request(bearerOptions(
      'sheets.googleapis.com', base + ':batchUpdate', token, 'POST', 'application/json'),
    JSON.stringify({ requests: [{ addSheet: { properties: { title: LEDGER } } }] }));
    sheet = created.replies[0].addSheet.properties;
    console.log('PDF_LEDGER dibuat.');
  }

  const range = encodeURIComponent(LEDGER + '!A1:V2');
  const values = await request(bearerOptions(
    'sheets.googleapis.com', '/v4/spreadsheets/' + encodeURIComponent(spreadsheetId) +
      '/values/' + range, token));
  const rows = values.values || [];
  if (rows.length > 1) {
    if (rows[0].length !== HEADERS.length || rows[0].some((value, i) => String(value) !== HEADERS[i])) {
      throw new Error('PDF_LEDGER berisi data dengan header yang berbeda; tidak ada perubahan dilakukan.');
    }
    console.log('PDF_LEDGER sudah berisi data; header tervalidasi.');
    return;
  }
  if (rows.length === 1 && (rows[0].length !== HEADERS.length ||
      rows[0].some((value, i) => String(value) !== HEADERS[i]))) {
    throw new Error('PDF_LEDGER memiliki header berbeda; tidak ada perubahan dilakukan.');
  }

  await request(bearerOptions(
    'sheets.googleapis.com', '/v4/spreadsheets/' + encodeURIComponent(spreadsheetId) +
      '/values/' + encodeURIComponent(LEDGER + '!A1:V1') + '?valueInputOption=RAW',
    token, 'PUT', 'application/json'), JSON.stringify({ values: [HEADERS] }));
  console.log('Header PDF_LEDGER tervalidasi dan ditulis.');
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
