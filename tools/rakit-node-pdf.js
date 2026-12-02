'use strict';

/**
 * Merakit isi node "Build HTML documents" dari kedua generator lokal yang sudah
 * disetujui tampilannya, lalu menuliskannya ke repo.
 *
 * Dirakit oleh skrip, bukan diketik ulang, supaya HTML yang sudah dinilai di
 * pratinjau benar-benar sama dengan yang dipakai di produksi.
 */

const fs = require('fs');

const SCRATCH = __dirname;
const FIXTURES = __dirname + '/../data/fixtures';
const REPO = process.argv[2];
if (!REPO) throw new Error('Usage: node rakit-node-html.js <workflow.json>');

const bacaBagian = (berkas, awal, akhir) => {
  const s = fs.readFileSync(berkas, 'utf8');
  const i = s.indexOf(awal);
  if (i < 0) throw new Error('penanda awal hilang di ' + berkas + ': ' + awal);
  const k = akhir ? s.indexOf(akhir, i) : s.length;
  if (akhir && k < 0) throw new Error('penanda akhir hilang di ' + berkas + ': ' + akhir);
  return s.slice(i, k).trimEnd();
};

const logo = fs.readFileSync(FIXTURES + '/office-mark.svg', 'utf8').trim();

// CSS dan perakitan HTML dari kedua generator, apa adanya.
const cssQuestionnaire = bacaBagian(SCRATCH + '/pdf-questionnaire.js', 'const css = `', '// --- Halaman 1');
const htmlQuestionnaire = bacaBagian(SCRATCH + '/pdf-questionnaire.js', '// --- Halaman 1', 'const html =');
const cssTerima = bacaBagian(SCRATCH + '/pdf-tanda-terima.js', 'const css = `', '// Tanda terima adalah bukti');
const daftarTerima = bacaBagian(SCRATCH + '/pdf-tanda-terima.js', '// Tanda terima adalah bukti', 'const html =');
const bodyTerima = bacaBagian(SCRATCH + '/pdf-tanda-terima.js', "const html = '<!doctype", 'fs.writeFileSync');

const kode = `const j = $input.first().json;
const r = j.respondentt;

const esc = (v) => String(v === null || v === undefined ? '' : v)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

// Teks bebas dari respondent bisa berisi baris baru; harus jadi <br> di PDF.
const text = (v) => esc(v).replace(/\\n/g, '<br>');

const wita = (v) => {
  // Nilai created_at dari spreadsheet ("2026-08-18 8:51:54") sudah WITA tetapi tanpa
  // penanda zona, sehingga JavaScript memakainya menurut zona runtime. Server n8n
  // berjalan UTC, jadi tanpa penanda eksplisit stempelnya meleset 8 jam. Nilai yang
  // sudah berzona (akhiran Z atau +07:00) dibiarkan apa adanya.
  const s = typeof v === 'string' ? v.trim() : v;
  const m = typeof s === 'string' && !/(Z|[+-]\\d{2}:?\\d{2})$/.test(s)
    ? s.match(/^(\\d{4})-(\\d{2})-(\\d{2})[T ](\\d{1,2}):(\\d{2})(?::(\\d{2}))?$/) : null;
  const d = m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4] - 8, +m[5], +(m[6] || 0)))
    : new Date(s || Date.now());
  if (Number.isNaN(d.getTime())) return esc(v || '');
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Makassar', dateStyle: 'long', timeStyle: 'short'
  }).format(d) + ' WITA';
};

// Logo Office resmi, ditanam karena Gotenberg berjalan tanpa akses internet.
const LOGO_VIEWBOX = '0 0 1381 1070';
const LOGO_BODY = ${JSON.stringify(logo)};
function logoInline(kelas) {
  return '<svg class="' + (kelas || 'logo') + '" viewBox="' + LOGO_VIEWBOX + '">' + LOGO_BODY + '</svg>';
}

const layanan = (t) => (j.currentServices || []).filter((x) => x.group_type === t)
  .map((x) => x.option_label).filter(Boolean);

// ---------------------------------------------------------------- Blok II
function pernyataanBlok2() {
  const rows = (j.currentForm || []).map((x) => ({ q: String(x.Pertanyaan || ''), a: String(x.Jawaban || '') }));
  const mulai = rows.findIndex((x) => x.q.indexOf('BLOK II') === 0);
  const selesai = rows.findIndex((x) => x.q.indexOf('BLOK III') === 0);
  return rows.slice(mulai + 1, selesai < 0 ? rows.length : selesai)
    .filter((x) => /^\\d+\\./.test(x.q))
    .map((x) => ({
      nomor: x.q.slice(0, x.q.indexOf('.')),
      teks: x.q.slice(x.q.indexOf('.') + 1).trim(),
      nilai: Number(x.a)
    }));
}
const indikator = pernyataanBlok2();
const nilaiSah = indikator.map((x) => x.nilai).filter((n) => Number.isInteger(n));
const rata = nilaiSah.length ? (nilaiSah.reduce((a, b) => a + b, 0) / nilaiSah.length) : null;
const terendah = nilaiSah.length ? Math.min.apply(null, nilaiSah) : null;

function skala(nilai) {
  let out = '<div class="skala">';
  for (let n = 1; n <= 10; n++) {
    const aktif = n === nilai;
    const alarm = aktif && nilai === terendah && terendah < 10;
    out += '<span class="kotak' + (aktif ? ' kotak--isi' : '') + (alarm ? ' kotak--alarm' : '') + '">' + n + '</span>';
  }
  return out + '</div>';
}
function indikatorTerendah() {
  const kena = indikator.filter((x) => x.nilai === terendah);
  if (!kena.length) return '';
  if (kena.length === 1) return 'nomor ' + kena[0].nomor;
  return kena.length + ' indikator: nomor ' + kena.map((x) => x.nomor).join(', ');
}
const kritikAda = !!(j.currentNotes && String(j.currentNotes.kritik_saran || '').trim());

const barisBlok1 = [
  ['Jenis kelamin', r.jenis_kelamin_label],
  ['Pendidikan tertinggi', r.pendidikan_label],
  ['Umur', r.umur_label],
  ['Penyandang disabilitas', r.disabilitas_status_label],
  ['Pekerjaan utama', r.pekerjaan_label],
  ['Organization', r.organization_nama],
  ['Kategori organization', r.kategori_organization_label],
  ['Pemanfaatan hasil', r.pemanfaatan_label],
  ['Jenis layanan', layanan('JENIS_LAYANAN').join('; ')],
  ['Sarana yang dipakai', layanan('SARANA_LAYANAN').join('; ')],
  ['Sarana utama', r.sarana_utama_label]
];

function blokLabel(kode, judul, kanan) {
  return '<div class="blok">' +
    '<span class="blok__kode">' + esc(kode) + '</span>' +
    '<span class="blok__judul">' + esc(judul) + '</span>' +
    (kanan ? '<span class="blok__kanan">' + kanan + '</span>' : '') +
    '</div>';
}
function kop() {
  return '<header class="kop">' + logoInline('logo') +
    '<div class="kop__teks">' +
    '<div class="kop__survei">form 26 &middot; user-needs survey ' + new Date().getFullYear() + '</div>' +
    '<div class="kop__kantor">government statistical office Kota Sample City</div>' +
    '</div>' +
    '<div class="kop__nomor"><span>Nomor respons</span><b>' + esc(j.responseId) + '</b></div>' +
    '</header>';
}

${cssQuestionnaire.replace('const css = `', 'const cssQuestionnaire = `')}

${htmlQuestionnaire}

const questionnaireHtml = '<!doctype html><html lang="id"><head><meta charset="utf-8">' +
  '<title>form 26 ' + esc(j.responseId) + '</title><style>' + cssQuestionnaire + '</style></head><body>' +
  hal1 + hal2 + hal3 + hal4 + '</body></html>';

// ---------------------------------------------------------- Tanda terima
${cssTerima.replace('const css = `', 'const cssTerima = `')}

${daftarTerima}

${bodyTerima.replace("const html = '<!doctype", "const receiptHtml = '<!doctype").replace(/cssTerima \+ /g, 'cssTerima + ').replace(/' \+ css \+ '/g, "' + cssTerima + '")}

// --------------------------------------------------------------- keluaran
const receiptFileName = 'survey form-' + j.responseId + '-tanda-terima';
const questionnaireFileName = 'survey form-' + j.responseId + '-questionnaire';
const receiptSubject = '[UAT survey form] Tanda terima ' + j.responseId;

// Daftar lengkap kebutuhan data dikirim di badan e-mail: tidak ada batas tata letak
// di sini, sedangkan PDF sengaja dibatasi tiga supaya dijamin satu halaman.
const GAYA_EMAIL = 'font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.6;color:#222222';
const GAYA_LABEL = 'padding:3px 14px 3px 0;color:#555555;vertical-align:top;white-space:nowrap';
const GAYA_NILAI = 'padding:3px 0;vertical-align:top';

// Pasangan label-nilai dirakit sebagai tabel, bukan deretan <p>, supaya klien e-mail tidak
// menyisipkan baris kosong di antara setiap keterangan.
const barisEmail = (pasangan) => '<table cellpadding="0" cellspacing="0" style="margin:14px 0"><tbody>' +
  pasangan.filter((p) => p[1]).map((p) => '<tr><td style="' + GAYA_LABEL + '">' + esc(p[0]) +
    '</td><td style="' + GAYA_NILAI + '">' + p[1] + '</td></tr>').join('') +
  '</tbody></table>';

const daftarEmail = (j.currentNeeds || []).length
  ? '<p style="margin:16px 0 6px"><b>Data yang Anda cari (' + j.currentNeeds.length + ')</b></p>' +
    '<ol style="margin:0;padding-left:22px">' +
    j.currentNeeds.map((k) => '<li style="margin-bottom:5px">' + esc(k.nama_data) +
      '<br><span style="color:#555555">Status: ' +
      esc(k.status_perolehan_label || 'tidak dicatat') + '</span></li>').join('') +
    '</ol>'
  : '';

const receiptEmailHtml = '<div style="' + GAYA_EMAIL + '">' +
  '<p>Yth. ' + esc(r.nama || 'Bapak/Ibu') + ',</p>' +
  '<p>Terima kasih. Pengisian user-needs survey 2026 pada government statistical office ' +
  'Kota Sample City telah kami terima.</p>' +
  barisEmail([
    ['Nomor respons', '<b>' + esc(j.responseId) + '</b>'],
    ['Waktu pengisian', wita(r.created_at)]
  ]) +
  daftarEmail +
  '<p style="margin-top:16px">Tanda terima resmi terlampir sebagai berkas PDF. Simpan nomor ' +
  'respons di atas bila Anda perlu menghubungi petugas mengenai pengisian ini.</p>' +
  '<p style="margin-top:22px;color:#555555">Hormat kami,<br>' +
  'Pelayanan Statistik Terpadu<br>government statistical office Kota Sample City</p>' +
  '</div>';

// Badan e-mail admin ikut dirakit di sini, bukan di ekspresi node Gmail, supaya isinya
// bisa diuji di luar n8n. Tautan arsip Drive ditambahkan node Gmail karena URL-nya baru
// diketahui setelah unggahan selesai.
const managerEmailHtml = '<div style="' + GAYA_EMAIL + '">' +
  '<p>Ada pengisian survey form Digital baru.</p>' +
  barisEmail([
    ['Nomor respons', '<b>' + esc(j.responseId) + '</b>'],
    ['Nama pengisi', esc(r.nama || '')],
    ['Organization', esc(r.organization_nama || '')],
    ['Waktu pengisian', wita(r.created_at)],
    ['Rata-rata kepuasan', rata === null ? '-' : esc(rata.toFixed(1).replace('.', ',')) + ' dari 10'],
    ['Kebutuhan data', String((j.currentNeeds || []).length)]
  ]) +
  '<p>Questionnaire terisi terlampir sebagai berkas PDF.</p>' +
  '</div>';

return [{
  json: {
    ...j,
    receiptFileName,
    questionnaireFileName,
    receiptSubject,
    receiptEmailHtml,
    managerEmailHtml
  },
  binary: {
    receiptHtml: await this.helpers.prepareBinaryData(Buffer.from(receiptHtml, 'utf8'), 'index.html', 'text/html'),
    questionnaireHtml: await this.helpers.prepareBinaryData(Buffer.from(questionnaireHtml, 'utf8'), 'index.html', 'text/html')
  }
}];`;

// --- Tulis ke repo.
const w = JSON.parse(fs.readFileSync(REPO, 'utf8'));
const node = w.nodes.find((n) => n.name === 'Build HTML documents');
if (!node) throw new Error('Node "Build HTML documents" tidak ada.');
const sebelum = node.parameters.jsCode.length;
node.parameters.jsCode = kode;
fs.writeFileSync(REPO, JSON.stringify(w, null, 2) + '\n');
fs.writeFileSync(SCRATCH + '/node-build-html.js', kode);

console.log('kode node: ' + sebelum + ' -> ' + kode.length + ' karakter (' + (kode.length / 1024).toFixed(1) + ' KB)');
console.log('salinan untuk diperiksa: node-build-html.js');
