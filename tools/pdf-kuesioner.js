'use strict';

/**
 * Merakit HTML questionnaire form 26 terisi. Dijalankan lokal untuk pratinjau, lalu
 * kodenya diangkat ke node "Build HTML documents" setelah tampilannya disetujui.
 *
 * Batasan yang membentuk desain: Gotenberg berjalan tanpa internet, jadi tidak ada
 * webfont. Karakter datang dari perlakuan tipografi, bukan dari huruf khusus.
 */

const fs = require('fs');
const path = require('path');

const j = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const logoSvg = process.argv[3] ? fs.readFileSync(process.argv[3], 'utf8') : '';
const keluaran = process.argv[4] || 'questionnaire.html';

const esc = (v) => String(v === null || v === undefined ? '' : v)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

const text = (v) => esc(v).replace(/\n/g, '<br>');

const wita = (v) => {
  // Nilai created_at dari spreadsheet ("2026-08-18 8:51:54") sudah WITA tetapi tanpa
  // penanda zona, sehingga JavaScript memakainya menurut zona runtime. Server n8n
  // berjalan UTC, jadi tanpa penanda eksplisit stempelnya meleset 8 jam. Nilai yang
  // sudah berzona (akhiran Z atau +07:00) dibiarkan apa adanya.
  const s = typeof v === 'string' ? v.trim() : v;
  const m = typeof s === 'string' && !/(Z|[+-]\d{2}:?\d{2})$/.test(s)
    ? s.match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{1,2}):(\d{2})(?::(\d{2}))?$/) : null;
  const d = m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4] - 8, +m[5], +(m[6] || 0)))
    : new Date(s || Date.now());
  if (Number.isNaN(d.getTime())) return esc(v || '');
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Makassar', dateStyle: 'long', timeStyle: 'short'
  }).format(d).replace('.', ':') + ' WITA';
};

// --- Logo Office: ambil isi <symbol> dari berkas yang sudah dibangun build.js.
function logoInline() {
  if (!logoSvg) return '';
  const m = logoSvg.match(/<symbol id="office-logo" viewBox="([^"]+)">([\s\S]*?)<\/symbol>/);
  if (!m) return '';
  return '<svg class="logo" viewBox="' + m[1] + '" role="img" aria-label="government statistical office">' + m[2] + '</svg>';
}

// --- Blok II: ambil 16 pernyataan dari baris FORMULIR yang sudah dirakit Rekap.gs.
function pernyataanBlok2() {
  const rows = j.currentForm.map((r) => ({ q: String(r.Pertanyaan || ''), a: String(r.Jawaban || '') }));
  const mulai = rows.findIndex((r) => r.q.startsWith('BLOK II'));
  const selesai = rows.findIndex((r) => r.q.startsWith('BLOK III'));
  return rows.slice(mulai + 1, selesai < 0 ? rows.length : selesai)
    .filter((r) => /^\d+\./.test(r.q))
    .map((r) => ({
      nomor: r.q.slice(0, r.q.indexOf('.')),
      teks: r.q.slice(r.q.indexOf('.') + 1).trim(),
      nilai: Number(r.a)
    }));
}

const indikator = pernyataanBlok2();
const nilaiSah = indikator.map((i) => i.nilai).filter((n) => Number.isInteger(n));
const rata = nilaiSah.length ? (nilaiSah.reduce((a, b) => a + b, 0) / nilaiSah.length) : null;
const terendah = nilaiSah.length ? Math.min(...nilaiSah) : null;

// --- Skala 1-10: sepuluh kotak, yang dipilih terisi. Meniru instrumen kertasnya.
function skala(nilai) {
  let out = '<div class="skala" role="img" aria-label="Nilai ' + esc(nilai) + ' dari 10">';
  for (let n = 1; n <= 10; n++) {
    const aktif = n === nilai;
    const alarm = aktif && nilai === terendah && terendah < 10;
    out += '<span class="kotak' + (aktif ? ' kotak--isi' : '') + (alarm ? ' kotak--alarm' : '') + '">' +
      n + '</span>';
  }
  return out + '</div>';
}

function indikatorTerendah() {
  const kena = indikator.filter((i) => i.nilai === terendah);
  if (!kena.length) return '';
  if (kena.length === 1) return 'nomor ' + kena[0].nomor;
  return kena.length + ' indikator: nomor ' + kena.map((i) => i.nomor).join(', ');
}
const kritikAda = !!(j.currentNotes && String(j.currentNotes.kritik_saran || '').trim());

const layanan = (tipe) => j.currentServices.filter((r) => r.group_type === tipe)
  .map((r) => r.option_label).filter(Boolean);

const r = j.respondentt;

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
  return '<header class="kop">' + logoInline() +
    '<div class="kop__teks">' +
    '<div class="kop__survei">form 26 &middot; user-needs survey ' + esc(new Date().getFullYear()) + '</div>' +
    '<div class="kop__kantor">government statistical office Kota Sample City</div>' +
    '</div>' +
    '<div class="kop__nomor"><span>Nomor respons</span><b>' + esc(j.responseId) + '</b></div>' +
    '</header>';
}

const css = `
:root{
  --bps:#38bdf8;            /* biru resmi, diambil dari assets/office-logo.svg */
  --tinta:#10202e;          /* navy gelap, bukan hitam murni: lebih enak dicetak */
  --redup:#5b6b7a;
  --garis:#c9d6e2;          /* garis rambut kebiruan, senada logo */
  --pucat:#eef5fb;
  --alarm:#c1440e;          /* satu-satunya warna peringatan, hanya untuk nilai terendah */
}
@page{ size:A4 portrait; margin:14mm 15mm 16mm; }
@media screen{
  body{ background:#dfe6ec; padding:6mm 0; }
  .halaman{ width:210mm; min-height:297mm; margin:0 auto 6mm; padding:14mm 15mm 16mm;
    background:#fff; box-shadow:0 1mm 5mm rgba(16,32,46,.22); }
}
*{ box-sizing:border-box; }
html,body{ margin:0; padding:0; }
body{
  font-family:'Liberation Serif','DejaVu Serif','Times New Roman',Times,serif;
  color:var(--tinta); font-size:11.5pt; line-height:1.5;
  -webkit-print-color-adjust:exact; print-color-adjust:exact;
}
.sans{ font-family:'Liberation Sans','DejaVu Sans',Arial,Helvetica,sans-serif; }
.halaman{ page-break-after:always; }
.halaman:last-child{ page-break-after:auto; }

/* Kop: logo, identitas, response number. Diulang tiap halaman. */
.kop{ display:flex; align-items:center; gap:4mm; border-bottom:1.6pt solid var(--bps);
  padding-bottom:2.5mm; margin-bottom:6mm; }
.logo{ width:13mm; height:13mm; flex:none; }
.kop__teks{ flex:1; }
.kop__survei{ font-family:'Liberation Sans','DejaVu Sans',Arial,sans-serif;
  font-size:11.5pt; font-weight:700; letter-spacing:.02em; }
.kop__kantor{ font-size:9.5pt; color:var(--redup); }
.kop__nomor{ text-align:right; font-family:'Liberation Sans','DejaVu Sans',Arial,sans-serif; }
.kop__nomor span{ display:block; font-size:7pt; letter-spacing:.14em; text-transform:uppercase; color:var(--redup); }
.kop__nomor b{ font-size:12pt; font-variant-numeric:tabular-nums; letter-spacing:.01em; }

/* Kartu identitas: satu-satunya tempat nama tampil besar. */
.identitas{ break-inside:avoid; page-break-inside:avoid; border-left:3pt solid var(--bps); background:var(--pucat); padding:4mm 5mm; margin-bottom:6mm; }
.identitas__nama{ font-size:16pt; font-weight:700; line-height:1.2; }
.identitas__organization{ font-size:10.5pt; color:var(--redup); margin-top:.5mm; }
.identitas__meta{ font-family:'Liberation Sans','DejaVu Sans',Arial,sans-serif;
  font-size:8.5pt; color:var(--redup); margin-top:2.5mm; font-variant-numeric:tabular-nums; }

/* Ringkasan: yang paling sering dicari admin, cukup satu layar di HP. */
.ringkas{ break-inside:avoid; page-break-inside:avoid; display:grid; grid-template-columns:repeat(3,1fr); gap:0; margin-bottom:6mm;
  border:.7pt solid var(--garis); border-radius:1mm; overflow:hidden; }
.ringkas div{ padding:3.5mm 4mm; border-right:.7pt solid var(--garis); }
.ringkas div:last-child{ border-right:none; }
.ringkas span{ display:block; font-size:8pt; letter-spacing:.1em; text-transform:uppercase;
  color:var(--redup); font-family:'Liberation Sans','DejaVu Sans',Arial,sans-serif; margin-bottom:1mm; }
.ringkas b{ font-size:15pt; font-variant-numeric:tabular-nums; }
.ringkas small{ display:block; font-size:9pt; color:var(--redup); line-height:1.25; margin-top:.5mm; }

/* Penanda blok: kode dan judul, dipisah garis penuh. */
.blok{ break-after:avoid; page-break-after:avoid; display:flex; align-items:baseline; gap:3mm; border-bottom:.8pt solid var(--garis);
  padding-bottom:1.5mm; margin:0 0 3.5mm; }
.blok__kode{ font-family:'Liberation Sans','DejaVu Sans',Arial,sans-serif; font-size:8pt;
  font-weight:700; letter-spacing:.16em; color:var(--bps); }
.blok__judul{ font-family:'Liberation Sans','DejaVu Sans',Arial,sans-serif; font-size:10pt;
  font-weight:700; flex:1; }
.blok__kanan{ font-family:'Liberation Sans','DejaVu Sans',Arial,sans-serif; font-size:9pt;
  color:var(--redup); font-variant-numeric:tabular-nums; }

/* Blok I: pasangan label-isi, garis rambut tipis. */
.data{ width:100%; border-collapse:collapse; }
.data td{ padding:2.4mm 0; border-bottom:.5pt dotted var(--garis); vertical-align:top; }
.data td:first-child{ width:46mm; color:var(--redup); font-size:10pt;
  font-family:'Liberation Sans','DejaVu Sans',Arial,sans-serif; }
.data td:last-child{ font-weight:600; }
.data tr:last-child td{ border-bottom:none; }

/* Blok II, elemen tanda tangan: sepuluh kotak, yang dipilih terisi. */
.indikator{ padding:2.6mm 0; border-bottom:.5pt dotted var(--garis);
  break-inside:avoid; page-break-inside:avoid; }
.indikator__baris{ display:flex; gap:2.5mm; align-items:baseline; margin-bottom:1.8mm; }
.indikator:last-child{ border-bottom:none; }
.indikator__no{ width:7mm; flex:none; text-align:right; font-size:10pt; font-weight:700; color:var(--bps);
  font-family:'Liberation Sans','DejaVu Sans',Arial,sans-serif; font-variant-numeric:tabular-nums; }
.indikator__teks{ flex:1; font-size:10.5pt; line-height:1.35; }
.skala{ display:flex; gap:1.2mm; padding-left:9.5mm; }
.kotak{ width:8.4mm; height:8.4mm; border:.7pt solid var(--garis); border-radius:1mm;
  display:flex; align-items:center; justify-content:center;
  font-family:'Liberation Sans','DejaVu Sans',Arial,sans-serif; font-size:10pt; font-weight:700;
  color:#b6c4d1; font-variant-numeric:tabular-nums; }
.kotak--isi{ background:var(--bps); border-color:var(--bps); color:#fff; }
.kotak--alarm{ background:var(--alarm); border-color:var(--alarm); color:#fff; }
.skala__kepala{ display:flex; gap:.8mm; margin-left:auto; }
.skala__kepala span{ width:5.2mm; text-align:center; font-size:6.5pt; color:var(--redup);
  font-family:'Liberation Sans','DejaVu Sans',Arial,sans-serif; }

/* Blok III: satu catatan per kebutuhan data. */
.kebutuhan{ break-inside:avoid; page-break-inside:avoid;
  border:.6pt solid var(--garis); border-top:2pt solid var(--bps);
  padding:3.5mm 4mm; margin-bottom:3.5mm; }
.kebutuhan__judul{ font-size:11pt; font-weight:700; margin-bottom:2mm; }
.kebutuhan__grid{ display:grid; grid-template-columns:1fr 1fr; gap:1.5mm 6mm; }
.kebutuhan__grid div{ font-size:9pt; }
.kebutuhan__grid span{ display:block; font-size:7.5pt; letter-spacing:.1em; text-transform:uppercase;
  color:var(--redup); font-family:'Liberation Sans','DejaVu Sans',Arial,sans-serif; }

/* Blok IV: satu-satunya suara manusia di dokumen ini, diberi ruang. */
.kutipan{ break-inside:avoid; page-break-inside:avoid; font-size:13pt; line-height:1.5; font-style:italic; padding:2mm 0 2mm 6mm;
  border-left:2pt solid var(--bps); }
.kutipan--kosong{ font-style:normal; font-size:10pt; color:var(--redup); border-left-color:var(--garis); }

.pencacahan{ margin-top:6mm; }
.jejak{ margin-top:8mm; padding-top:2.5mm; border-top:.5pt solid var(--garis);
  font-family:'Liberation Sans','DejaVu Sans',Arial,sans-serif; font-size:7.5pt; color:var(--redup); }
`;

// --- Halaman 1: identitas + Blok I
const hal1 = '<section class="halaman">' + kop() +
  '<div class="identitas">' +
  '<div class="identitas__nama">' + esc(r.nama || '(tanpa nama)') + '</div>' +
  '<div class="identitas__organization">' + esc(r.organization_nama || r.pekerjaan_label || '') + '</div>' +
  '<div class="identitas__meta">' + wita(r.created_at) +
  ' &nbsp;&middot;&nbsp; pengisian ' + esc((Number(r.duration_seconds) / 60).toFixed(1)) + ' menit' +
  ' &nbsp;&middot;&nbsp; ' + esc(r.email || '') + '</div>' +
  '</div>' +
  '<div class="ringkas">' +
  '<div><span>Rata-rata kepuasan</span><b>' + (rata === null ? '-' : rata.toFixed(1).replace('.', ',')) + '</b>' +
    '<small>dari skala 10</small></div>' +
  '<div><span>Indikator terendah</span><b>' + (terendah === null ? '-' : terendah) + '</b>' +
    '<small>' + esc(indikatorTerendah()) + '</small></div>' +
  '<div><span>Kebutuhan data</span><b>' + j.currentNeeds.length + '</b>' +
    '<small>' + (kritikAda ? 'ada kritik dan saran' : 'tanpa kritik dan saran') + '</small></div>' +
  '</div>' +
  blokLabel('BLOK I', 'Keterangan respondent') +
  '<table class="data">' +
  barisBlok1.map(([k, v]) => '<tr><td>' + esc(k) + '</td><td>' + esc(v || '-') + '</td></tr>').join('') +
  '</table></section>';

// --- Halaman 2: Blok II
const kepalaSkala = '<span class="skala__kepala">' +
  Array.from({ length: 10 }, (_, i) => '<span>' + (i + 1) + '</span>').join('') + '</span>';

const hal2 = '<section class="halaman">' + kop() +
  blokLabel('BLOK II', 'Kepuasan terhadap pelayanan',
    'rata-rata ' + (rata === null ? '-' : rata.toFixed(1).replace('.', ',')) + ' dari 10') +
  indikator.map((i) => '<div class="indikator">' +
    '<div class="indikator__baris"><span class="indikator__no">' + esc(i.nomor) + '.</span>' +
    '<span class="indikator__teks">' + esc(i.teks) + '</span></div>' +
    skala(i.nilai) + '</div>').join('') +
  (terendah !== null && terendah < 10
    ? '<p class="jejak">Kotak oranye menandai nilai terendah yang diberikan respondent ini.</p>' : '') +
  '</section>';

// --- Halaman 3: Blok III
const hal3 = '<section class="halaman">' + kop() +
  blokLabel('BLOK III', 'Kebutuhan data', j.currentNeeds.length + ' kebutuhan') +
  (j.currentNeeds.length ? j.currentNeeds.map((k, i) => '<div class="kebutuhan">' +
    '<div class="kebutuhan__judul">' + (i + 1) + '. ' + text(k.nama_data) + '</div>' +
    '<div class="kebutuhan__grid">' +
    '<div><span>Status perolehan</span>' + esc(k.status_perolehan_label || '-') + '</div>' +
    '<div><span>Jenis sumber</span>' + esc(k.jenis_sumber_label || '-') + '</div>' +
    '<div><span>Judul sumber</span>' + esc(k.judul_sumber || '-') + '</div>' +
    '<div><span>Tahun sumber</span>' + esc(k.tahun_sumber || '-') + '</div>' +
    '<div><span>Untuk perencanaan</span>' + esc(k.digunakan_pembangunan_label || '-') + '</div>' +
    '<div><span>Kepuasan kualitas</span>' + esc(k.nilai_kualitas || '-') + ' dari 10</div>' +
    '</div></div>').join('')
    : '<p class="kutipan kutipan--kosong">Respondent tidak mencantumkan kebutuhan data.</p>') +
  '</section>';

// --- Halaman 4: Blok IV + keterangan pencacahan
const kritik = (j.currentNotes && String(j.currentNotes.kritik_saran || '').trim()) || '';
const hal4 = '<section class="halaman">' + kop() +
  blokLabel('BLOK IV', 'Kritik dan saran') +
  (kritik
    ? '<blockquote class="kutipan">&ldquo;' + text(kritik) + '&rdquo;</blockquote>'
    : '<p class="kutipan kutipan--kosong">Respondent tidak menuliskan kritik atau saran.</p>') +
  '<div class="pencacahan">' + blokLabel('', 'Keterangan pencacahan') +
  '<table class="data">' +
  [['Kode wilayah', r.kode_wilayah], ['Nomor urut', r.nomor_urut],
   ['Pencacah', r.pencacah], ['Pemeriksa', r.pemeriksa],
   ['Versi aplikasi', r.app_version]]
    .map(([k, v]) => '<tr><td>' + esc(k) + '</td><td>' + esc(v || '-') + '</td></tr>').join('') +
  '</table></div>' +
  '<p class="jejak">Dokumen ini dihasilkan otomatis dari jawaban respondent. ' +
  'Isinya memuat data pribadi dan hanya untuk keperluan internal regional office.</p>' +
  '</section>';

const html = '<!doctype html><html lang="id"><head><meta charset="utf-8">' +
  '<title>form 26 ' + esc(j.responseId) + '</title><style>' + css + '</style></head><body>' +
  hal1 + hal2 + hal3 + hal4 + '</body></html>';

fs.writeFileSync(keluaran, html);
console.log('ditulis: ' + path.resolve(keluaran));
console.log('ukuran : ' + (html.length / 1024).toFixed(1) + ' KB');
console.log('indikator terbaca: ' + indikator.length + ' (harus 16)');
console.log('nilai terendah   : ' + terendah);
if (indikator.length !== 16) { console.error('JUMLAH INDIKATOR SALAH'); process.exit(1); }
