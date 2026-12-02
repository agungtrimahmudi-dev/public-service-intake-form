'use strict';

const fs = require('fs');

const [inputPath, outputPath, ...rawOptions] = process.argv.slice(2);
if (!inputPath || !outputPath) {
  throw new Error(
    'Usage: node tools/update-reporting-workflow.js <input.json> <output.json> ' +
    '[--header-credential-id=ID] [--crypto-credential-id=ID] [--sheets-credential-id=ID]'
  );
}

function readOptions(args) {
  const options = {};
  for (const arg of args) {
    const match = arg.match(/^--([a-z-]+)=(.+)$/);
    if (!match) throw new Error('Invalid option: ' + arg);
    options[match[1]] = match[2];
  }
  return options;
}

const options = readOptions(rawOptions);
const headerCredentialId = options['header-credential-id'] || 'REPLACE_WITH_WEBHOOK_HEADER_CREDENTIAL_ID';
const cryptoCredentialId = options['crypto-credential-id'] || 'REPLACE_WITH_CRYPTO_CREDENTIAL_ID';

const exported = JSON.parse(fs.readFileSync(inputPath, 'utf8'));
const workflow = Array.isArray(exported) ? exported[0] : exported;
if (workflow.name !== 'survey form 2026 - Proses Pelaporan') {
  throw new Error('Unexpected workflow name.');
}

const nodes = new Map(workflow.nodes.map((node) => [node.name, node]));
const requireNode = (name) => {
  const node = nodes.get(name);
  if (!node) throw new Error('Missing node: ' + name);
  return node;
};

const webhook = requireNode('Webhook Trigger');
const readLedger = requireNode('Read PDF_LEDGER');
const authorize = requireNode('Authorize Webhook');
const validateConfig = requireNode('Validate UAT configuration');
const sendManager = requireNode('Send manager email');
const responseNode = nodes.get('Webhook response') || nodes.get('Webhook accepted');
const continueNode = nodes.get('Continue after response?') || nodes.get('Webhook source?');
if (!responseNode) throw new Error('Missing webhook response node.');
if (!continueNode) throw new Error('Missing post-response routing node.');

webhook.parameters = {
  ...webhook.parameters,
  authentication: 'headerAuth'
};
webhook.credentials = {
  ...(webhook.credentials || {}),
  httpHeaderAuth: {
    id: headerCredentialId,
    name: 'survey form UAT Webhook Header'
  }
};

authorize.parameters.jsCode = `const input = $json;

function invalid(httpStatus, error) {
  return [{ json: { ...input, valid: false, http_status: httpStatus, auth_error: error } }];
}

if (!input.is_webhook) {
  return [{ json: { ...input, valid: true, auth_mode: 'manual', http_status: 202 } }];
}

const timestamp = Number(input.sent_at_epoch_ms);
if (input.event !== 'submission.success' || !input.response_id || !input.submission_uuid ||
    !input.app_version || !input.nonce || !Number.isFinite(timestamp)) {
  return invalid(401, 'invalid_payload');
}
if (Math.abs(Date.now() - timestamp) > 300000) return invalid(401, 'timestamp_expired');

// HMAC is computed by the Crypto credential node after payload validation.
return [{ json: { ...input, valid: true, auth_mode: 'hmac', http_status: 202 } }];`;

const normalize = requireNode('Normalize Input');
normalize.parameters.jsCode = `const envelope = $json || {};
const headers = envelope.headers || {};
const header = (name) => String(headers[name] || headers[name.toLowerCase()] || '');
const hasWebhookShape = !!(envelope.headers &&
  (Object.prototype.hasOwnProperty.call(envelope, 'body') || envelope.webhookUrl));
const isWebhook = hasWebhookShape;
const incoming = isWebhook && envelope.body && typeof envelope.body === 'object'
  ? envelope.body
  : envelope;

if (!isWebhook && !incoming.response_id) {
  throw new Error('Payload manual tidak memiliki response_id.');
}

return [{
  json: {
    event: String(incoming.event || ''),
    response_id: String(incoming.response_id || ''),
    submission_uuid: String(incoming.submission_uuid || ''),
    app_version: String(incoming.app_version || ''),
    sent_at_epoch_ms: Number(incoming.sent_at_epoch_ms),
    nonce: String(incoming.nonce || ''),
    signature: isWebhook ? header('X-survey form-Signature').toLowerCase() : '',
    is_webhook: isWebhook,
    trigger_source: isWebhook ? 'uat-webhook' : 'uat-manual'
  }
}];`;

const computeHmac = {
  parameters: {
    action: 'hmac',
    binaryData: false,
    type: 'SHA256',
    value: "={{ [$json.event, $json.response_id, $json.submission_uuid, $json.app_version, String($json.sent_at_epoch_ms), $json.nonce].join('\\n') }}",
    dataPropertyName: 'computed_signature',
    encoding: 'hex'
  },
  id: '7c9d9d95-7b61-4a8d-9e1c-6bf8c0a1d8e2',
  name: 'Compute HMAC',
  type: 'n8n-nodes-base.crypto',
  typeVersion: 2,
  position: [-880, 100],
  credentials: {
    crypto: {
      id: cryptoCredentialId,
      name: 'survey form UAT Webhook HMAC'
    }
  }
};

const verifyHmac = {
  parameters: {
    jsCode: `const input = $json;

function invalid(httpStatus, error) {
  return [{ json: { ...input, valid: false, http_status: httpStatus, auth_error: error } }];
}

if (!input.valid || !input.is_webhook) return [{ json: input }];

const supplied = String(input.signature || '').toLowerCase();
const expected = String(input.computed_signature || '').toLowerCase();
if (!/^[0-9a-f]{64}$/.test(supplied) || !/^[0-9a-f]{64}$/.test(expected) ||
    supplied.length !== expected.length) {
  return invalid(401, 'invalid_signature');
}

let difference = 0;
for (let i = 0; i < expected.length; i++) {
  difference |= supplied.charCodeAt(i) ^ expected.charCodeAt(i);
}
if (difference !== 0) return invalid(401, 'invalid_signature');
return [{ json: { ...input, valid: true, http_status: 202, auth_error: '' } }];`
  },
  id: 'e0be5f55-1836-4f23-9c54-dce5b8bc7df4',
  name: 'Verify HMAC',
  type: 'n8n-nodes-base.code',
  typeVersion: 2,
  position: [-640, 100]
};

const readConfig = JSON.parse(JSON.stringify(readLedger));
readConfig.id = 'd4cc8a38-8d6d-4c58-9d92-5ef8f4e1c0b9';
readConfig.name = 'Read CONFIG';
readConfig.position = [80, -140];
readConfig.parameters.url = String(readConfig.parameters.url || '')
  .replace(/\/values\/[^?]+/, '/values/CONFIG!A:B');
if (!readConfig.parameters.url.includes('/values/CONFIG!A:B')) {
  throw new Error('Could not derive CONFIG URL from Read PDF_LEDGER.');
}
if (options['sheets-credential-id']) {
  readConfig.credentials = {
    googleSheetsOAuth2Api: {
      id: options['sheets-credential-id'],
      name: 'Google Sheets account'
    }
  };
}

validateConfig.parameters.jsCode = `const values = $json.values || [];
const config = {};
for (const row of values.slice(1)) {
  const key = String(row[0] || '').trim();
  if (key) config[key] = String(row[1] || '').trim();
}

const input = $('Normalize Input').first().json;
const managerEmail = String(config.SURVEY_UAT_MANAGER_EMAIL || '').trim();
const runMode = String(config.SURVEY_UAT_RUN_MODE || 'UAT').trim().toUpperCase();
if (runMode !== 'UAT') throw new Error('CONFIG SURVEY_UAT_RUN_MODE harus bernilai UAT.');
if (!managerEmail || !managerEmail.includes('@')) {
  throw new Error('CONFIG SURVEY_UAT_MANAGER_EMAIL belum dikonfigurasi.');
}
return [{ json: { ...input, manager_email: managerEmail, run_mode: runMode } }];`;

sendManager.parameters.sendTo = '={{ $json.manager_email }}';

responseNode.name = 'Webhook response';
responseNode.parameters = {
  respondWith: 'json',
  responseBody: "={{ JSON.stringify({ accepted: $json.valid === true, event: $json.event || '', response_id: $json.response_id || '', error: $json.auth_error || '' }) }}",
  options: {
    responseCode: "={{ $json.valid === true ? 202 : ($json.http_status || 401) }}",
    enableStreaming: false
  }
};

continueNode.name = 'Continue after response?';
continueNode.parameters.conditions.conditions[0].leftValue = '={{ $json.valid }}';

workflow.nodes = workflow.nodes.filter((node) =>
  !['Manual UAT Trigger', 'Valid signature?', 'Webhook rejected', 'Finalize webhook rejection'].includes(node.name));
const upsertNode = (node) => {
  const index = workflow.nodes.findIndex((existing) => existing.name === node.name);
  if (index >= 0) workflow.nodes[index] = node;
  else workflow.nodes.push(node);
};
upsertNode(computeHmac);
upsertNode(verifyHmac);
upsertNode(readConfig);

const connection = (node) => ({ node, type: 'main', index: 0 });
workflow.connections['Authorize Webhook'] = { main: [[connection('Compute HMAC')]] };
workflow.connections['Compute HMAC'] = { main: [[connection('Verify HMAC')]] };
workflow.connections['Verify HMAC'] = {
  main: [[connection('Webhook response'), connection('Continue after response?')]]
};
delete workflow.connections['Webhook response'];
workflow.connections['Continue after response?'] = {
  main: [[connection('Read CONFIG')], []]
};
workflow.connections['Read CONFIG'] = { main: [[connection('Validate UAT configuration')]] };
delete workflow.connections['Manual UAT Trigger'];
delete workflow.connections['Valid signature?'];
delete workflow.connections['Webhook accepted'];
delete workflow.connections['Webhook rejected'];
delete workflow.connections['Webhook source?'];
delete workflow.connections['Finalize webhook rejection'];

workflow.active = false;
workflow.settings = {
  ...(workflow.settings || {}),
  saveDataSuccessExecution: 'all',
  timezone: 'Asia/Makassar'
};

fs.writeFileSync(outputPath, JSON.stringify(workflow, null, 2) + '\n');
console.log('updated reporting workflow: ' + workflow.nodes.length + ' nodes');
