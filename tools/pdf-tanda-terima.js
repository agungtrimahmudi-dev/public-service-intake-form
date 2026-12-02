'use strict';

/**
 * Tanda terima untuk respondent. A4 satu halaman.
 *
 * A5 sempat dicoba dan gagal: jumlah item bisa dibatasi, tetapi panjang tiap nama data
 * dan daftar sarana tidak, sehingga kasus terburuk meluber ke halaman kedua.
 *
 * Pusatnya response number: itu satu-satunya isi yang benar-benar dipakai respondent
 * kalau nanti menghubungi petugas. Nilai kepuasan sengaja tidak ditampilkan ulang -
 * itu angka yang baru saja dia beri sendiri, tidak menambah apa pun untuknya.
 */

const fs = require('fs');
const path = require('path');

const j = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const logoSvg = process.argv[3] ? fs.readFileSync(process.argv[3], 'utf8') : '';
const keluaran = process.argv[4] || 'tanda-terima.html';

const esc = (v) => String(v === null || v === undefined ? '' : v)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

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
  }).format(d) + ' WITA';
};

function logoInline() {
  if (!logoSvg) return '';
  const m = logoSvg.match(/<symbol id="office-logo" viewBox="([^"]+)">([\s\S]*?)<\/symbol>/);
  return m ? '<svg class="logo" viewBox="' + m[1] + '">' + m[2] + '</svg>' : '';
}

const r = j.respondentt;
const layanan = (t) => j.currentServices.filter((x) => x.group_type === t)
  .map((x) => x.option_label).filter(Boolean).join('; ') || '-';

const css = `
:root{ --bps:#38bdf8; --tinta:#10202e; --redup:#5b6b7a; --garis:#c9d6e2; --pucat:#eef5fb; }
@page{ size:A4 portrait; margin:16mm 18mm; }
@media screen{
  body{ background:#dfe6ec; padding:6mm 0; }
  .lembar{ width:210mm; min-height:297mm; margin:0 auto; padding:16mm 18mm;
    background:#fff; box-shadow:0 1mm 5mm rgba(16,32,46,.22); }
}
*{ box-sizing:border-box; }
html,body{ margin:0; padding:0; }
body{ font-family:'Liberation Serif','DejaVu Serif','Times New Roman',Times,serif;
  color:var(--tinta); font-size:11pt; line-height:1.5;
  -webkit-print-color-adjust:exact; print-color-adjust:exact; }

.kop{ display:flex; align-items:center; gap:3.5mm; border-bottom:1.6pt solid var(--bps);
  padding-bottom:2.5mm; margin-bottom:7mm; }
.logo{ width:12mm; height:12mm; flex:none; }
.kop b{ display:block; font-family:'Liberation Sans','DejaVu Sans',Arial,sans-serif;
  font-size:11pt; letter-spacing:.02em; }
.kop span{ font-size:9.5pt; color:var(--redup); }

.eyebrow{ font-family:'Liberation Sans','DejaVu Sans',Arial,sans-serif; font-size:8pt;
  font-weight:700; letter-spacing:.2em; text-transform:uppercase; color:var(--bps); }
h1{ font-size:18pt; line-height:1.2; margin:1.5mm 0 5mm; font-weight:700; }

/* Nomor respons: satu-satunya hal yang benar-benar dipakai respondent nanti. */
.nomor{ border:.8pt solid var(--garis); border-left:3.5pt solid var(--bps);
  background:var(--pucat); padding:4mm 5mm; margin-bottom:5.5mm; }
.nomor span{ display:block; font-family:'Liberation Sans','DejaVu Sans',Arial,sans-serif;
  font-size:7.5pt; letter-spacing:.16em; text-transform:uppercase; color:var(--redup); }
.nomor b{ display:block; font-family:'Liberation Sans','DejaVu Sans',Arial,sans-serif;
  font-size:21pt; font-weight:700; letter-spacing:.03em; font-variant-numeric:tabular-nums;
  margin-top:1mm; }

.rincian{ width:100%; border-collapse:collapse; margin-bottom:5.5mm; }
.rincian td{ padding:1.6mm 0; border-bottom:.5pt dotted var(--garis); vertical-align:top; }
.rincian td:first-child{ width:30mm; color:var(--redup); font-size:9.5pt;
  font-family:'Liberation Sans','DejaVu Sans',Arial,sans-serif; }
.rincian tr:last-child td{ border-bottom:none; }

.judul-kecil{ font-family:'Liberation Sans','DejaVu Sans',Arial,sans-serif; font-size:8pt;
  font-weight:700; letter-spacing:.16em; text-transform:uppercase; color:var(--bps);
  border-bottom:.8pt solid var(--garis); padding-bottom:1.5mm; margin-bottom:3mm; }
.cari{ margin:0 0 6mm; padding:0; list-style:none; }
.cari li{ padding:1.5mm 0; border-bottom:.5pt dotted var(--garis); }
.cari li:last-child{ border-bottom:none; }
.cari b{ display:block; font-size:10.5pt; line-height:1.3; }
.cari__sisa{ font-family:'Liberation Sans','DejaVu Sans',Arial,sans-serif; font-size:9pt; color:var(--redup); }
.cari small{ font-family:'Liberation Sans','DejaVu Sans',Arial,sans-serif; font-size:9pt;
  color:var(--redup); }

.penutup{ font-size:10pt; margin:0 0 0; }
.jejak{ margin-top:4.5mm; padding-top:2.5mm; border-top:.5pt solid var(--garis);
  font-family:'Liberation Sans','DejaVu Sans',Arial,sans-serif; font-size:7.5pt;
  color:var(--redup); line-height:1.35; }
`;

// Tanda terima adalah bukti pengisian, bukan laporan. Daftar dibatasi tiga supaya
// tingginya punya batas atas dan A5 dijamin satu halaman berapa pun jawabannya.
// Daftar lengkapnya dikirim di badan e-mail, yang tidak punya batas tata letak.
const BATAS_DAFTAR = 3;
const tampil = j.currentNeeds.slice(0, BATAS_DAFTAR);
const sisa = j.currentNeeds.length - tampil.length;
const daftarCari = j.currentNeeds.length
  ? '<div class="judul-kecil">Data yang Anda cari</div><ul class="cari">' +
    tampil.map((k) => '<li><b>' + esc(k.nama_data) + '</b><small>' +
      esc(k.status_perolehan_label || 'status tidak dicatat') + '</small></li>').join('') +
    (sisa > 0 ? '<li class="cari__sisa">dan ' + sisa + ' kebutuhan data lainnya, ' +
      'selengkapnya ada di e-mail ini</li>' : '') +
    '</ul>'
  : '';

const html = '<!doctype html><html lang="id"><head><meta charset="utf-8">' +
  '<title>Tanda terima ' + esc(j.responseId) + '</title><style>' + css + '</style></head><body>' +
  '<div class="lembar">' +
  '<header class="kop">' + logoInline() +
  '<div><b>government statistical office</b><span>Kota Sample City</span></div></header>' +
  '<div class="eyebrow">Tanda terima</div>' +
  '<h1>user-needs survey ' + esc(new Date().getFullYear()) + '</h1>' +
  '<div class="nomor"><span>Nomor respons</span><b>' + esc(j.responseId) + '</b></div>' +
  '<table class="rincian">' +
  '<tr><td>Diterima</td><td>' + wita(r.created_at) + '</td></tr>' +
  '<tr><td>Atas nama</td><td>' + esc(r.nama || '-') + '</td></tr>' +
  '<tr><td>Layanan</td><td>' + layanan('JENIS_LAYANAN') + '</td></tr>' +
  '<tr><td>Sarana</td><td>' + layanan('SARANA_LAYANAN') + '</td></tr>' +
  '</table>' +
  daftarCari +
  '<p class="penutup">Terima kasih sudah meluangkan waktu mengisi survei ini. ' +
  'Masukan Anda dipakai regional office untuk memperbaiki pelayanan dan menyusun ' +
  'data yang benar-benar dibutuhkan.</p>' +
  '<p class="jejak">Simpan response number di atas bila Anda perlu menghubungi petugas ' +
  'mengenai pengisian ini. Dokumen ini adalah bukti pengisian survei, bukan publikasi ' +
  'statistik resmi. Jawaban Anda dirahasiakan sesuai Undang-Undang Statistik.</p>' +
  '</div></body></html>';

fs.writeFileSync(keluaran, html);
console.log('ditulis: ' + path.resolve(keluaran));
console.log('kebutuhan data tercantum: ' + j.currentNeeds.length);
