/**
 * Mengisi placeholder REPLACE_WITH_* pada ekspor workflow n8n sehingga siap diimpor.
 *
 * Nilai dibaca dari berkas .env di luar folder project (--env) dan/atau flag --set.
 * Tidak ada rahasia yang dibutuhkan: spreadsheet ID dan credential ID hanyalah penunjuk,
 * bukan kunci. Tool ini tidak pernah mencetak isi berkas .env selain nama variabelnya.
 *
 * Bersifat fail-closed: bila masih ada REPLACE_WITH_ tersisa di hasil, berkas keluaran
 * tidak ditulis dan proses keluar dengan status bukan nol.
 *
 * Jalankan:
 *   node tools/rakit-workflow-n8n.js <input.json> <output.json> [--env=PATH]
 *        [--set KEY=VALUE ...] [--by-name] [--tanpa-error-workflow]
 */

'use strict';

const fs = require('fs');

const PENANDA = 'REPLACE_WITH_';

// Setiap placeholder, variabel yang mengisinya, dan berapa kali ia muncul di ekspor utuh.
const PETA = [
  { placeholder: 'REPLACE_WITH_SURVEY_DATABASE_SPREADSHEET_ID', variabel: 'SURVEY_SPREADSHEET_ID', harapan: 13 },
  { placeholder: 'REPLACE_WITH_GOOGLE_SHEETS_CREDENTIAL_ID', variabel: 'N8N_CRED_GOOGLE_SHEETS_ID', harapan: 13 },
  { placeholder: 'REPLACE_WITH_GOOGLE_DRIVE_CREDENTIAL_ID', variabel: 'N8N_CRED_GOOGLE_DRIVE_ID', harapan: 2 },
  { placeholder: 'REPLACE_WITH_GMAIL_CREDENTIAL_ID', variabel: 'N8N_CRED_GMAIL_ID', harapan: 2 },
  { placeholder: 'REPLACE_WITH_WEBHOOK_HEADER_CREDENTIAL_ID', variabel: 'N8N_CRED_WEBHOOK_HEADER_ID', harapan: 1 },
  { placeholder: 'REPLACE_WITH_CRYPTO_CREDENTIAL_ID', variabel: 'N8N_CRED_CRYPTO_ID', harapan: 1 }
];

function baca(argv) {
  const posisi = [];
  const opsi = { set: {} };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--by-name') { opsi.byName = true; continue; }
    if (arg === '--tanpa-error-workflow') { opsi.tanpaErrorWorkflow = true; continue; }
    if (arg === '--set') {
      const pasangan = argv[++i];
      if (!pasangan) throw new Error('--set membutuhkan KEY=VALUE');
      const batas = pasangan.indexOf('=');
      if (batas < 1) throw new Error('Format --set harus KEY=VALUE: ' + pasangan);
      opsi.set[pasangan.slice(0, batas).trim()] = pasangan.slice(batas + 1).trim();
      continue;
    }
    const cocok = arg.match(/^--([a-z-]+)=(.*)$/);
    if (cocok) { opsi[cocok[1]] = cocok[2]; continue; }
    if (arg.startsWith('--')) throw new Error('Opsi tidak dikenal: ' + arg);
    posisi.push(arg);
  }
  return { posisi, opsi };
}

function bacaEnv(berkas) {
  const nilai = {};
  const teks = fs.readFileSync(berkas, 'utf8');
  for (const baris of teks.split(/\r?\n/)) {
    const bersih = baris.trim();
    if (!bersih || bersih.startsWith('#')) continue;
    const batas = bersih.indexOf('=');
    if (batas < 1) continue;
    const kunci = bersih.slice(0, batas).trim();
    let isi = bersih.slice(batas + 1).trim();
    if ((isi.startsWith('"') && isi.endsWith('"')) || (isi.startsWith("'") && isi.endsWith("'"))) {
      isi = isi.slice(1, -1);
    }
    nilai[kunci] = isi;
  }
  return nilai;
}

// Menerima ID mentah maupun URL penuh yang ditempel dari address bar.
function bersihkanId(mentah, variabel) {
  const isi = String(mentah || '').trim();
  if (!isi) return '';
  const sheet = isi.match(/\/spreadsheets\/d\/([a-zA-Z0-9_-]+)/);
  if (sheet) return sheet[1];
  const credential = isi.match(/\/credentials\/([a-zA-Z0-9_-]+)/);
  if (credential) return credential[1];
  const workflow = isi.match(/\/workflow\/([a-zA-Z0-9_-]+)/);
  if (workflow) return workflow[1];
  if (!/^[a-zA-Z0-9_-]+$/.test(isi)) {
    throw new Error(variabel + ' bukan ID yang sah (mengandung karakter di luar huruf, angka, - dan _): ' + isi);
  }
  if (isi.startsWith(PENANDA)) {
    throw new Error(variabel + ' masih berisi placeholder.');
  }
  return isi;
}

const { posisi, opsi } = baca(process.argv.slice(2));
const [masukan, keluaran] = posisi;
if (!masukan || !keluaran) {
  console.error('Usage: node tools/rakit-workflow-n8n.js <input.json> <output.json> ' +
    '[--env=PATH] [--set KEY=VALUE] [--by-name] [--tanpa-error-workflow]');
  process.exit(2);
}

const dariEnv = opsi.env ? bacaEnv(opsi.env) : {};
const sumber = Object.assign({}, dariEnv, opsi.set);
if (opsi.env) {
  console.log('env       : ' + opsi.env + ' (' + Object.keys(dariEnv).length + ' variabel terbaca)');
}

let teks = fs.readFileSync(masukan, 'utf8');
const laporan = [];
const kurang = [];

for (const entri of PETA) {
  const jumlah = teks.split(entri.placeholder).length - 1;
  const nilai = bersihkanId(sumber[entri.variabel], entri.variabel);
  if (!nilai) {
    if (jumlah > 0) kurang.push({ ...entri, jumlah });
    continue;
  }
  if (jumlah === 0) {
    laporan.push({ ...entri, jumlah, nilai, catatan: 'tidak ada di berkas masukan' });
    continue;
  }
  teks = teks.split(entri.placeholder).join(nilai);
  laporan.push({ ...entri, jumlah, nilai, catatan: jumlah === entri.harapan ? '' : 'jumlah di luar dugaan' });
}

let workflow = JSON.parse(teks);
if (Array.isArray(workflow)) workflow = workflow[0];

// Workflow ID dan webhook ID dibiarkan dibuat n8n saat impor. URL webhook ditentukan
// oleh `path` pada Webhook Trigger, bukan oleh webhookId, sehingga aman dihilangkan.
const idWorkflow = bersihkanId(sumber.N8N_WORKFLOW_ID, 'N8N_WORKFLOW_ID');
if (idWorkflow) workflow.id = idWorkflow;
else if (String(workflow.id || '').startsWith(PENANDA)) delete workflow.id;

for (const node of workflow.nodes || []) {
  if (String(node.webhookId || '').startsWith(PENANDA)) delete node.webhookId;
  if (opsi.byName && node.credentials) {
    for (const kunci of Object.keys(node.credentials)) delete node.credentials[kunci].id;
  }
}

const idErrorWorkflow = bersihkanId(sumber.N8N_ERROR_WORKFLOW_ID, 'N8N_ERROR_WORKFLOW_ID');
const settings = workflow.settings || {};
if (idErrorWorkflow) settings.errorWorkflow = idErrorWorkflow;
else if (String(settings.errorWorkflow || '').startsWith(PENANDA)) {
  if (opsi.tanpaErrorWorkflow) delete settings.errorWorkflow;
  else kurang.push({ variabel: 'N8N_ERROR_WORKFLOW_ID', placeholder: 'REPLACE_WITH_ERROR_WORKFLOW_ID', jumlah: 1 });
}
workflow.settings = settings;

const hasil = JSON.stringify(workflow, null, 2) + '\n';

for (const entri of laporan) {
  const ekor = entri.catatan ? '  <-- ' + entri.catatan : '';
  console.log('terisi    : ' + entri.variabel.padEnd(28) + String(entri.jumlah).padStart(2) + 'x' + ekor);
}
if (opsi.byName) console.log('mode      : --by-name, field id pada credential dihapus');

// Gerbang fail-closed: satu placeholder tersisa berarti berkas tidak boleh ditulis.
const tersisa = [...new Set(hasil.match(/REPLACE_WITH_[A-Z_]+/g) || [])];
if (tersisa.length) {
  console.error('');
  console.error('GAGAL: masih ada placeholder yang belum terisi, berkas keluaran tidak ditulis.');
  for (const entri of kurang) {
    console.error('  ' + entri.placeholder + ' (' + entri.jumlah + 'x) -> isi variabel ' + entri.variabel);
  }
  for (const sisa of tersisa) {
    if (!kurang.some((entri) => entri.placeholder === sisa)) console.error('  ' + sisa + ' -> tidak ada di peta');
  }
  process.exit(1);
}

fs.writeFileSync(keluaran, hasil);
console.log('');
console.log('ditulis   : ' + keluaran);
console.log('node      : ' + (workflow.nodes || []).length);
console.log('timezone  : ' + (workflow.settings.timezone || '(tidak diset)'));
console.log('active    : ' + workflow.active);
