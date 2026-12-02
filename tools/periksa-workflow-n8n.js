/**
 * Memeriksa ekspor workflow n8n dan melaporkan penyimpangan yang membuat impor gagal jalan:
 * placeholder tersisa, spreadsheet ID yang tidak seragam antar node, credential ID yang
 * bercabang, node tanpa credential, serta ringkasan webhook dan settings.
 *
 * Hanya membaca; tidak menulis apa pun dan tidak menghubungi jaringan. Aman dijalankan
 * terhadap ekspor produksi.
 *
 * Jalankan:
 *   node tools/periksa-workflow-n8n.js <workflow.json> [workflow-pembanding.json]
 *
 * Status keluar 1 bila ada temuan bertaraf PENTING.
 */

'use strict';

const fs = require('fs');

function muat(berkas) {
  const isi = JSON.parse(fs.readFileSync(berkas, 'utf8'));
  const workflow = Array.isArray(isi) ? isi[0] : isi;
  if (!workflow || !Array.isArray(workflow.nodes)) {
    throw new Error(berkas + ' bukan ekspor workflow n8n yang sah.');
  }
  return workflow;
}

function petakan(workflow) {
  const sheets = [];      // node yang menembak Google Sheets API
  const credential = new Map(); // tipe -> Map(id -> [nama node])
  const tanpaCredential = [];
  const placeholder = new Map();

  const catatPlaceholder = (teks, namaNode) => {
    for (const temuan of String(teks).match(/REPLACE_WITH_[A-Z_]+/g) || []) {
      if (!placeholder.has(temuan)) placeholder.set(temuan, []);
      placeholder.get(temuan).push(namaNode);
    }
  };

  for (const node of workflow.nodes) {
    catatPlaceholder(JSON.stringify(node.parameters || {}), node.name);

    const url = String((node.parameters && node.parameters.url) || '');
    if (url.includes('sheets.googleapis.com')) {
      const id = (url.match(/\/spreadsheets\/([^/?#]+)/) || [])[1] || '(tidak terbaca)';
      const rentang = decodeURIComponent((url.match(/\/values\/([^?#]+)/) || [])[1] || '(tanpa rentang)');
      sheets.push({ node: node.name, id, rentang, method: node.parameters.method || 'GET' });
    }

    const blok = node.credentials || {};
    const tipe = Object.keys(blok);
    if (!tipe.length) {
      const perluCredential = node.parameters && (
        node.parameters.authentication === 'predefinedCredentialType' ||
        node.parameters.authentication === 'headerAuth');
      if (perluCredential) tanpaCredential.push(node.name);
      continue;
    }
    for (const kunci of tipe) {
      const id = blok[kunci].id === undefined ? '(tanpa id, dicocokkan lewat nama)' : String(blok[kunci].id);
      catatPlaceholder(id, node.name);
      if (!credential.has(kunci)) credential.set(kunci, new Map());
      const perTipe = credential.get(kunci);
      if (!perTipe.has(id)) perTipe.set(id, []);
      perTipe.get(id).push(node.name);
    }
  }

  return { sheets, credential, tanpaCredential, placeholder };
}

const [berkas, pembanding] = process.argv.slice(2);
if (!berkas) {
  console.error('Usage: node tools/periksa-workflow-n8n.js <workflow.json> [workflow-pembanding.json]');
  process.exit(2);
}

const workflow = muat(berkas);
const peta = petakan(workflow);
const penting = [];
const catatan = [];

console.log('berkas    : ' + berkas);
console.log('nama      : ' + workflow.name);
console.log('node      : ' + workflow.nodes.length);
console.log('active    : ' + workflow.active);
console.log('timezone  : ' + ((workflow.settings || {}).timezone || '(tidak diset)'));
console.log('errorWf   : ' + ((workflow.settings || {}).errorWorkflow || '(tidak diset)'));

const webhook = workflow.nodes.find((node) => node.type === 'n8n-nodes-base.webhook');
if (webhook) {
  console.log('webhook   : ' + (webhook.parameters.httpMethod || 'GET') + ' /webhook/' + webhook.parameters.path);
  console.log('auth      : ' + (webhook.parameters.authentication || '(tanpa autentikasi)'));
  if (!webhook.parameters.authentication) penting.push('Webhook Trigger tidak memakai autentikasi.');
}

console.log('');
console.log('--- Spreadsheet yang dirujuk (' + peta.sheets.length + ' node) ---');
const perId = new Map();
for (const entri of peta.sheets) {
  if (!perId.has(entri.id)) perId.set(entri.id, []);
  perId.get(entri.id).push(entri);
}
for (const [id, daftar] of perId) {
  console.log('  ' + id + '  (' + daftar.length + ' node)');
  for (const entri of daftar) console.log('      ' + entri.method.padEnd(4) + ' ' + entri.rentang + '   [' + entri.node + ']');
}
if (perId.size > 1) {
  penting.push('Ada ' + perId.size + ' spreadsheet ID berbeda dalam satu workflow; seharusnya seragam.');
}

console.log('');
console.log('--- Credential per tipe ---');
for (const [tipe, perTipe] of peta.credential) {
  console.log('  ' + tipe);
  for (const [id, node] of perTipe) {
    console.log('      ' + id + '  (' + node.length + ' node)');
    if (perTipe.size > 1) console.log('          ' + node.join(', '));
  }
  if (perTipe.size > 1) {
    penting.push('Tipe credential ' + tipe + ' memakai ' + perTipe.size + ' ID berbeda.');
  }
}

if (peta.tanpaCredential.length) {
  penting.push('Node butuh credential tapi tidak punya: ' + peta.tanpaCredential.join(', '));
}

if (peta.placeholder.size) {
  console.log('');
  console.log('--- Placeholder tersisa ---');
  for (const [nama, node] of peta.placeholder) {
    console.log('  ' + nama + '  (' + node.length + 'x)  ' + [...new Set(node)].join(', '));
    penting.push('Placeholder belum terisi: ' + nama + ' pada ' + [...new Set(node)].join(', '));
  }
}

if (pembanding) {
  const lain = muat(pembanding);
  const petaLain = petakan(lain);
  console.log('');
  console.log('--- Beda terhadap ' + pembanding + ' ---');
  const namaSini = new Set(workflow.nodes.map((node) => node.name));
  const namaSana = new Set(lain.nodes.map((node) => node.name));
  const hanyaSini = [...namaSini].filter((nama) => !namaSana.has(nama));
  const hanyaSana = [...namaSana].filter((nama) => !namaSini.has(nama));
  console.log('  node hanya di ' + berkas + '     : ' + (hanyaSini.join(', ') || '(tidak ada)'));
  console.log('  node hanya di ' + pembanding + ' : ' + (hanyaSana.join(', ') || '(tidak ada)'));
  if (hanyaSana.length) catatan.push('Ada node pembanding yang tidak ikut terbawa.');

  const rentangSini = new Set(peta.sheets.map((entri) => entri.method + ' ' + entri.rentang));
  const rentangSana = new Set(petaLain.sheets.map((entri) => entri.method + ' ' + entri.rentang));
  const rentangHilang = [...rentangSana].filter((item) => !rentangSini.has(item));
  console.log('  rentang Sheets yang hilang     : ' + (rentangHilang.join(' | ') || '(tidak ada)'));
  if (rentangHilang.length) penting.push('Rentang Google Sheets hilang dibanding pembanding: ' + rentangHilang.join(' | '));

  for (const nama of [...namaSini].filter((item) => namaSana.has(item))) {
    const sini = workflow.nodes.find((node) => node.name === nama);
    const sana = lain.nodes.find((node) => node.name === nama);
    const kodeSini = (sini.parameters || {}).jsCode;
    const kodeSana = (sana.parameters || {}).jsCode;
    if (kodeSini !== undefined && kodeSini !== kodeSana) {
      console.log('  jsCode berbeda                 : ' + nama);
      catatan.push('jsCode berbeda pada node ' + nama + '.');
    }
  }
}

console.log('');
if (penting.length) {
  console.log('=== TEMUAN PENTING (' + penting.length + ') ===');
  for (const item of penting) console.log('  - ' + item);
}
if (catatan.length) {
  console.log('=== CATATAN (' + catatan.length + ') ===');
  for (const item of catatan) console.log('  - ' + item);
}
if (!penting.length && !catatan.length) console.log('Tidak ada temuan.');

process.exitCode = penting.length ? 1 : 0;
