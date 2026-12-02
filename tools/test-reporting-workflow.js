'use strict';

const fs = require('fs');
const nodeCrypto = require('crypto');

const file = process.argv[2];
if (!file) throw new Error('Usage: node tools/test-reporting-workflow.js <workflow.json>');

const workflow = JSON.parse(fs.readFileSync(file, 'utf8'));
const names = workflow.nodes.map((node) => node.name);
const nameSet = new Set(names);

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

assert(workflow.name === 'survey form 2026 - Proses Pelaporan', 'workflow name mismatch');
assert(workflow.active === false, 'workflow must be imported inactive');
assert(workflow.settings.errorWorkflow, 'error workflow is missing');
assert(workflow.settings.saveDataSuccessExecution === 'all',
  'saveDataSuccessExecution must be all for response-node executions on n8n 2.34.6');
assert(names.length === nameSet.size, 'node names must be unique');

const required = [
  'Webhook Trigger', 'Authorize Webhook', 'Compute HMAC', 'Verify HMAC', 'Read CONFIG', 'Read PDF_LEDGER',
  'Webhook response', 'Continue after response?',
  'Claim PDF_LEDGER', 'Build report model', 'Build HTML documents', 'Render receipt',
  'Render questionnaire', 'Upload questionnaire PDF',
  'Download existing questionnaire PDF', 'After existing questionnaire download',
  'Send receipt email', 'Send manager email', 'Final result'
];
for (const name of required) assert(nameSet.has(name), 'missing node: ' + name);

// Cabang rekap agregat dibuang 17 Agu 2026: yang dibutuhkan admin adalah questionnaire terisi
// per pengisian, bukan agregasi. Rekap tetap terbaca kapan saja di sheet REKAP.
for (const name of ['Report already complete?', 'Render report', 'Upload report PDF',
  'Keep report render', 'Update PDF_LEDGER - report', 'After report ledger update']) {
  assert(!nameSet.has(name), 'aggregate report branch must stay removed: ' + name);
}
assert(!nameSet.has('Manual UAT Trigger'), 'manual trigger must not depend on environment variables');
assert(!nameSet.has('Valid signature?'), 'response routing must not merge two branches');
assert(!nameSet.has('Finalize webhook rejection'), 'response branch must be terminal');
assert(!nameSet.has('Webhook accepted') && !nameSet.has('Webhook rejected') && !nameSet.has('Webhook source?'),
  'webhook response branches must be consolidated');

const nodeByName = new Map(workflow.nodes.map((node) => [node.name, node]));
assert(nodeByName.get('Webhook Trigger').parameters.responseMode === 'responseNode',
  'webhook must respond through a response node');
assert(nodeByName.get('Webhook Trigger').parameters.authentication === 'headerAuth',
  'webhook must use Header Auth credential');
assert(nodeByName.get('Webhook Trigger').credentials.httpHeaderAuth,
  'webhook Header Auth credential is missing');
assert(String(nodeByName.get('Webhook response').parameters.options.responseCode).includes('$json.valid'),
  'accepted response must be HTTP 202');
assert(nodeByName.get('Webhook response').parameters.options.enableStreaming === false,
  'webhook response streaming must be disabled');
assert(!String(nodeByName.get('Send manager email').parameters.subject).startsWith('= '),
  'manager email subject must be plain text, not a malformed expression');
assert(nodeByName.get('Authorize Webhook').parameters.jsCode.includes('HMAC'),
  'HMAC contract marker is missing');
assert(nodeByName.get('Authorize Webhook').parameters.jsCode.includes('300000'),
  'timestamp replay window is missing');
assert(nodeByName.get('Compute HMAC').parameters.action === 'hmac',
  'Crypto node must compute HMAC');
assert(nodeByName.get('Compute HMAC').parameters.encoding === 'hex',
  'Crypto node must emit hexadecimal HMAC');
assert(nodeByName.get('Compute HMAC').credentials.crypto,
  'Crypto credential is missing');
assert(nodeByName.get('Verify HMAC').parameters.jsCode.includes('computed_signature'),
  'HMAC comparison node is missing');
const verifyOutputs = workflow.connections['Verify HMAC'].main[0].map((connection) => connection.node);
assert(verifyOutputs.includes('Webhook response') && verifyOutputs.includes('Continue after response?'),
  'HMAC verification must fan out to response and processing paths');
const responseUpstreams = [];
for (const [source, details] of Object.entries(workflow.connections)) {
  for (const output of details.main || []) {
    for (const connection of output || []) {
      if (connection.node === 'Webhook response') responseUpstreams.push(source);
    }
  }
}
assert(responseUpstreams.length === 1 && responseUpstreams[0] === 'Verify HMAC',
  'webhook response must not merge IF branches');
assert(!workflow.connections['Webhook response'], 'webhook response must be terminal');
assert(workflow.connections['Continue after response?'].main[0][0].node === 'Read CONFIG',
  'valid processing path must continue to CONFIG');
assert((workflow.connections['Continue after response?'].main[1] || []).length === 0,
  'invalid processing path must stop after the response');
for (const node of workflow.nodes) {
  const code = node.parameters && node.parameters.jsCode;
  if (typeof code === 'string') assert(!code.includes('$env'), node.name + ' must not access $env');
}

// Code node berjalan di task runner tersandbox. Helper yang perlu mendekripsi credential
// tidak tersedia di sana, jadi pemanggilannya gagal saat dijalankan meski kodenya terlihat
// benar — persis yang menjatuhkan "Ensure archive folders". Panggilan berkredensial harus
// memakai node HTTP Request, bukan Code node.
for (const node of workflow.nodes) {
  const code = node.parameters && node.parameters.jsCode;
  if (typeof code !== 'string') continue;
  const tanpaKomentar = code.split('\n').filter((line) => !line.trim().startsWith('//')).join('\n');
  assert(!tanpaKomentar.includes('httpRequestWithAuthentication'),
    node.name + ' must not call credential-backed HTTP helpers from a Code node');
}
assert(!String(nodeByName.get('Send manager email').parameters.sendTo).includes('$env'),
  'manager email must come from workflow data, not $env');
assert(nodeByName.get('Build HTML documents').parameters.jsCode.includes('prepareBinaryData'),
  'HTML binary preparation is missing');

// Gotenberg route /forms/chromium/convert/html menolak kiriman yang berkas utamanya
// bukan "index.html" — HTTP 400 "form file 'index.html' is required". Nama untuk Drive
// diambil dari $json.*FileName, jadi nama biner memang harus tetap index.html.
(function htmlBinariesMustBeNamedIndexHtml() {
  const code = nodeByName.get('Build HTML documents').parameters.jsCode;
  const lines = code.split('\n').filter((line) => line.includes('prepareBinaryData'));
  assert(lines.length === 2, 'expected 2 prepared HTML binaries (receipt + questionnaire), got ' + lines.length);
  for (const line of lines) {
    assert(line.includes("'index.html'"),
      'Gotenberg requires the uploaded HTML to be named index.html, got: ' + line.trim());
  }
})();
assert(nodeByName.get('Build HTML documents').parameters.jsCode.includes('.replace(/\\n/g'),
  'multiline text must be converted to HTML line breaks');
for (const name of ['Render receipt', 'Render questionnaire']) {
  const node = nodeByName.get(name);
  assert(node.parameters.url === 'http://gotenberg:3000/forms/chromium/convert/html',
    name + ' must use internal Gotenberg');
  assert(node.parameters.contentType === 'multipart-form-data', name + ' must upload multipart HTML');
}

// Inti kebutuhannya: admin membaca questionnaire terisi dari PDF, bukan dari spreadsheet.
// Kalau lampirannya salah, seluruh tujuan pipeline ini gagal tanpa error apa pun.
(function adminEmailMustCarryTheFilledQuestionnaire() {
  const admin = nodeByName.get('Send manager email');
  const attachments = admin.parameters.options.attachmentsUi.attachmentsBinary || [];
  assert(attachments.length === 1, 'admin email must carry exactly one attachment');
  assert(attachments[0].property === 'questionnairePdf',
    'admin email must attach the filled questionnaire, got: ' + attachments[0].property);
  assert(String(admin.parameters.subject).includes('Questionnaire terisi'),
    'admin email subject must name the filled questionnaire');
})();

// Jalur "lewati" dipakai saat proses diulang dan questionnairenya sudah pernah dibuat.
// Tanpa mengunduh ulang berkasnya, e-mail admin akan terkirim tanpa lampiran.
(function skipPathMustStillProvideTheAttachment() {
  const unduh = nodeByName.get('Download existing questionnaire PDF');
  assert(unduh.parameters.options.binaryPropertyName === 'questionnairePdf',
    'skip path must download into questionnairePdf');
  assert(String(unduh.parameters.fileId.value).includes('questionnaireFileId'),
    'skip path must download the questionnaire recorded in the ledger');
  const target = workflow.connections['Skip questionnaire rendering'].main[0][0].node;
  assert(target === 'Download existing questionnaire PDF',
    'skip path must fetch the existing PDF, goes to: ' + target);
})();

// Node ini pernah gagal di produksi karena regexnya ditulis /!A(\\d+):V\\d+/ — backslash
// ganda berarti "backslash harfiah lalu d", sehingga tidak pernah cocok dengan keluaran
// Sheets. Diuji dengan menjalankan regexnya terhadap rentang sungguhan, bukan dengan
// mencocokkan teks kodenya, supaya penulisan ulang apa pun tetap tertangkap.
(function ledgerRangeRegexMustMatchRealSheetsOutput() {
  const code = nodeByName.get('Prepare appended ledger').parameters.jsCode;
  const literal = code.match(/\.match\((\/.*?\/)\)/);
  assert(literal, 'Prepare appended ledger must derive the row number from updatedRange');
  const source = literal[1].slice(1, -1);
  const regex = new RegExp(source);
  const contoh = 'PDF_LEDGER!A2:V2';
  const hit = contoh.match(regex);
  assert(hit, 'ledger range regex does not match real Sheets output ' + contoh +
    ' (regex: ' + literal[1] + ')');
  assert(hit[1] === '2', 'ledger range regex must capture the row number, got ' + hit[1]);
})();

for (const [source, details] of Object.entries(workflow.connections)) {
  assert(nameSet.has(source), 'connection source missing: ' + source);
  for (const output of details.main || []) {
    for (const connection of output || []) {
      assert(nameSet.has(connection.node), 'connection target missing: ' + connection.node);
    }
  }
}

console.log('reporting workflow structure valid: ' + names.length + ' nodes');

async function runCodeNode(name, json, env) {
  const code = nodeByName.get(name).parameters.jsCode;
  const execute = new Function('$json', '$env', 'crypto', 'Buffer', 'TextEncoder',
    'return (async () => {\n' + code + '\n})()');
  return execute(json, env, nodeCrypto.webcrypto, Buffer, TextEncoder);
}

async function testWebhookContract() {
  const testSecret = 'test-secret';
  const payload = {
    event: 'submission.success',
    response_id: 'SURVEY26-UAT-000001',
    submission_uuid: 'uuid-uate2e-1',
    app_version: '1.0.0',
    sent_at_epoch_ms: Date.now(),
    nonce: 'nonce-uate2e-1'
  };
  const canonical = [
    payload.event,
    payload.response_id,
    payload.submission_uuid,
    payload.app_version,
    String(payload.sent_at_epoch_ms),
    payload.nonce
  ].join('\n');
  const signature = nodeCrypto.createHmac('sha256', testSecret)
    .update(canonical).digest('hex');
  const envelope = {
    headers: { authorization: 'Bearer test-key', 'x-survey-signature': signature },
    body: payload,
    webhookUrl: 'https://example.invalid/webhook'
  };
  const normalized = await runCodeNode('Normalize Input', envelope, {});
  assert(!Object.prototype.hasOwnProperty.call(normalized[0].json, 'headers'),
    'authorization headers must not flow into workflow data');
  const authorized = await runCodeNode('Authorize Webhook', normalized[0].json, {});
  assert(authorized[0].json.valid === true, 'valid payload was rejected before HMAC');
  const accepted = await runCodeNode('Verify HMAC', {
    ...authorized[0].json,
    computed_signature: signature
  }, {});
  assert(accepted[0].json.valid === true, 'valid HMAC payload was rejected');

  const wrongSignature = await runCodeNode('Verify HMAC', {
    ...authorized[0].json,
    signature: '00',
    computed_signature: signature
  }, {});
  assert(wrongSignature[0].json.http_status === 401, 'wrong HMAC must be HTTP 401');

  const invalidPayload = await runCodeNode('Authorize Webhook', {
    ...normalized[0].json,
    response_id: ''
  }, {});
  assert(invalidPayload[0].json.http_status === 401, 'invalid payload must be HTTP 401');

  const expired = await runCodeNode('Authorize Webhook', {
    ...normalized[0].json,
    sent_at_epoch_ms: Date.now() - 301000
  }, {});
  assert(expired[0].json.http_status === 401, 'expired timestamp must be HTTP 401');
  console.log('reporting webhook contract valid: Header Auth, HMAC, replay window');
}

testWebhookContract().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
