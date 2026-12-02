'use strict';

/**
 * Menjalankan isi node "Build HTML documents" di luar n8n, dengan tiruan
 * this.helpers, untuk membuktikan kodenya benar sebelum didorong ke produksi.
 *
 * Pemeriksaannya dibuat supaya bisa gagal: kalau HTML-nya cacat atau nama berkas
 * binernya bukan index.html, skrip keluar dengan status bukan nol.
 */

const fs = require('fs');

const kode = fs.readFileSync(__dirname + '/node-build-html.js', 'utf8');
const fixture = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const awalan = process.argv[3] || 'hasil';

const helpers = {
  async prepareBinaryData(buffer, fileName, mimeType) {
    return { data: buffer.toString('base64'), fileName, mimeType, fileSize: buffer.length };
  }
};

const $input = { first: () => ({ json: fixture, binary: {} }) };

const jalankan = new Function('$input', 'Buffer', 'helpers',
  'return (async function () {\n' +
  'const self = { helpers };\n' +
  kode.replace(/this\.helpers/g, 'self.helpers') +
  '\n})();');

jalankan($input, Buffer, helpers).then((hasil) => {
  const item = hasil[0];
  let gagal = 0;
  const cek = (ok, pesan) => { console.log((ok ? 'OK  ' : 'X   ') + pesan); if (!ok) gagal++; };

  cek(!!item.json, 'node mengembalikan json');
  cek(!!item.binary.receiptHtml, 'biner receiptHtml ada');
  cek(!!item.binary.questionnaireHtml, 'biner questionnaireHtml ada');
  cek(!item.binary.reportHtml, 'reportHtml sudah tidak dibuat');
  cek(item.binary.receiptHtml.fileName === 'index.html', 'receiptHtml bernama index.html');
  cek(item.binary.questionnaireHtml.fileName === 'index.html', 'questionnaireHtml bernama index.html');

  const terima = Buffer.from(item.binary.receiptHtml.data, 'base64').toString('utf8');
  const questionnaire = Buffer.from(item.binary.questionnaireHtml.data, 'base64').toString('utf8');

  for (const [nama, html] of [['tanda terima', terima], ['questionnaire', questionnaire]]) {
    cek(html.startsWith('<!doctype html>'), nama + ': doctype benar');
    cek(html.trim().endsWith('</html>'), nama + ': html tertutup');
    cek(html.indexOf('undefined') < 0, nama + ': tidak ada "undefined" bocor ke keluaran');
    cek(html.indexOf('[object Object]') < 0, nama + ': tidak ada "[object Object]"');
    cek(html.indexOf('<svg class="logo') >= 0 || html.indexOf('<svg class="logo"') >= 0,
      nama + ': logo Office tertanam');
    cek(html.indexOf(String(fixture.responseId)) >= 0, nama + ': memuat response number');
  }

  cek(questionnaire.indexOf('kotak--isi') >= 0, 'questionnaire: skala terisi dirender');
  cek((questionnaire.match(/class="indikator"/g) || []).length === 16, 'questionnaire: 16 indikator dirender');
  cek(item.json.receiptEmailHtml.indexOf('<ol') >= 0 || !(fixture.currentNeeds || []).length,
    'e-mail memuat daftar lengkap kebutuhan data');
  cek((item.json.receiptEmailHtml.match(/<li/g) || []).length === (fixture.currentNeeds || []).length,
    'e-mail memuat tepat ' + (fixture.currentNeeds || []).length + ' butir kebutuhan data');

  // Sapaan, penutup, dan identitas kantor: e-mail ini dibaca orang luar, bukan catatan sistem.
  cek(item.json.receiptEmailHtml.indexOf('Yth.') >= 0, 'tanda terima: e-mail memuat sapaan');
  cek(item.json.receiptEmailHtml.indexOf('Hormat kami') >= 0, 'tanda terima: e-mail memuat penutup');
  cek(item.json.receiptEmailHtml.indexOf('government statistical office Kota Sample City') >= 0,
    'tanda terima: e-mail memuat identitas kantor');
  cek(!!item.json.managerEmailHtml, 'badan e-mail admin dirakit di Code node');
  cek(String(item.json.managerEmailHtml || '').indexOf(String(fixture.responseId)) >= 0,
    'e-mail admin memuat response number');

  // Em-dash dilarang di seluruh keluaran atas permintaan pemilik.
  const EMD = String.fromCharCode(0x2014), END = String.fromCharCode(0x2013);
  for (const [nama, teks] of [['tanda terima', terima], ['questionnaire', questionnaire],
    ['e-mail tanda terima', item.json.receiptEmailHtml], ['e-mail admin', item.json.managerEmailHtml || '']]) {
    cek(teks.indexOf(EMD) < 0 && teks.indexOf(END) < 0 && teks.indexOf('&mdash;') < 0 &&
      teks.indexOf('&ndash;') < 0, nama + ': tidak memakai em-dash atau en-dash');
  }
  cek(item.json.questionnaireFileName.indexOf('questionnaire') >= 0, 'nama berkas questionnaire masuk akal');

  // Stempel waktu: nilai created_at dari sheet sudah WITA, jadi jam yang tercetak harus
  // sama persis dengan jam masukannya. Tidak ada konversi zona di pemeriksaan ini supaya
  // ia benar-benar bebas dari logika yang diujinya. Jalankan dengan TZ=UTC untuk meniru
  // server n8n — di zona WITA bug pergeseran 8 jam tidak akan pernah terlihat.
  const dibuat = String((fixture.respondentt || {}).created_at || '');
  const mw = dibuat.match(/^\d{4}-\d{2}-\d{2}[T ](\d{1,2}):(\d{2})/);
  if (mw) {
    const jam = ('0' + mw[1]).slice(-2) + '.' + mw[2];
    cek(terima.indexOf('pukul ' + jam + ' WITA') >= 0, 'tanda terima: stempel WITA tidak bergeser (' + jam + ')');
    cek(questionnaire.indexOf('pukul ' + jam + ' WITA') >= 0, 'questionnaire: stempel WITA tidak bergeser (' + jam + ')');
  } else {
    cek(false, 'fixture memuat respondentt.created_at yang bisa dibaca');
  }

  fs.writeFileSync(__dirname + '/' + awalan + '-tanda-terima.html', terima);
  fs.writeFileSync(__dirname + '/' + awalan + '-questionnaire.html', questionnaire);
  console.log('\nHTML ditulis: ' + awalan + '-tanda-terima.html, ' + awalan + '-questionnaire.html');

  if (gagal) { console.error('\n' + gagal + ' PEMERIKSAAN GAGAL'); process.exit(1); }
  console.log('Seluruh pemeriksaan lolos.');
}).catch((e) => {
  console.error('KODE NODE MELEMPAR ERROR: ' + e.message);
  console.error(e.stack.split('\n').slice(0, 4).join('\n'));
  process.exit(1);
});
