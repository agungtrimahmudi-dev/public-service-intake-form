'use strict';

/**
 * Membuat QR code dan poster cetak untuk tautan survei.
 *
 * Jalur cadangan. Yang utama adalah tools/make_qr.py; berkas ini ada supaya QR tetap dapat
 * dibuat di mesin yang belum terpasang Python, tanpa menunggu pemasangan lebih dulu.
 * Tanda-tandanya dan ketiga berkas keluarannya sengaja disamakan dengan versi Python, supaya
 * berkas cetaknya tidak berubah bentuk tergantung siapa yang menjalankan.
 *
 * Menghasilkan tiga berkas sekaligus:
 *   <slug>.png     QR beresolusi tinggi, untuk ditempel di dokumen apa pun
 *   <slug>.svg     QR vektor, untuk dicetak besar tanpa pecah
 *   <slug>.html    poster siap cetak A5, tinggal Ctrl+P dari browser
 *
 * QR yang dihasilkan dibaca ulang oleh pustaka yang BERBEDA dari pembuatnya: dibuat oleh
 * qrcode, dibaca oleh jsQR. Kalau hasil bacanya tidak persis sama dengan URL yang diminta,
 * ketiga berkasnya dihapus dan skrip keluar dengan status gagal. QR yang tidak bisa dipindai
 * tetapi terlihat baik-baik saja adalah kegagalan yang paling mahal: baru ketahuan setelah
 * dicetak, ditempel, dan disebarkan.
 *
 * Contoh:
 *   node tools/buat-qr.js --url "https://script.google.com/macros/s/XXX/exec" --outdir qr --slug survey-2026-baubau
 */

const fs = require('fs');
const path = require('path');
const QRCode = require('qrcode');
const jsQR = require('jsqr');
const { PNG } = require('pngjs');

const POSTER = `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="utf-8">
<title>{judul} — QR</title>
<style>
  @page { size: A5; margin: 12mm; }
  * { box-sizing: border-box; }
  body {
    margin: 0; font-family: "Segoe UI", system-ui, Arial, sans-serif;
    color: #16202c; display: flex; justify-content: center;
  }
  .kartu {
    width: 128mm; padding: 10mm 8mm; text-align: center;
    border: 1.5px solid #dde3ec; border-radius: 6mm;
  }
  .logo { height: 18mm; margin-bottom: 5mm; }
  h1 { font-size: 17pt; color: #0f3057; margin: 0 0 1.5mm; line-height: 1.25; }
  .organization { font-size: 10pt; color: #5a6675; margin: 0 0 6mm; }
  .qr { width: 74mm; height: 74mm; display: block; margin: 0 auto 5mm; }
  .ajakan { font-size: 13pt; font-weight: 600; margin: 0 0 2mm; }
  .keterangan { font-size: 9.5pt; color: #5a6675; margin: 0 0 5mm; line-height: 1.5; }
  .tautan {
    font-size: 7.5pt; color: #5a6675; word-break: break-all;
    border-top: 1px dashed #dde3ec; padding-top: 3mm; margin: 0;
  }
  @media screen {
    body { background: #f4f6fa; padding: 20px; }
    .kartu { background: #fff; }
  }
</style>
</head>
<body>
  <div class="kartu">
    {logo}
    <h1>{judul}</h1>
    <p class="organization">{organization}</p>
    <img class="qr" src="data:image/png;base64,{qr_b64}" alt="QR code menuju formulir survei">
    <p class="ajakan">{ajakan}</p>
    <p class="keterangan">{keterangan}</p>
    <p class="tautan">{url}</p>
  </div>
</body>
</html>
`;

const BAKU = {
  url: '',
  outdir: 'qr',
  slug: 'survei-qr',
  judul: 'user-needs survey 2026',
  organization: 'government statistical office Kota Sample City',
  ajakan: 'Pindai untuk mengisi survei',
  keterangan: 'Pengisian sekitar 5-10 menit. Jawaban Bapak/Ibu dijamin kerahasiaannya ' +
    'sesuai UU No. 16 Tahun 1997 tentang Statistik.',
  logo: path.join('assets', 'office-logo.svg')
};

function bantuan() {
  const baris = ['Membuat QR code, QR vektor, dan poster A5 siap cetak.', '',
    'Pemakaian:', '  node tools/buat-qr.js --url "<URL>" [--outdir qr] [--slug nama-berkas]', '',
    'Tanda yang tersedia:'];
  for (const kunci of Object.keys(BAKU)) {
    const nilai = BAKU[kunci];
    baris.push('  --' + kunci.padEnd(12) + (nilai === '' ? '(wajib diisi)' : String(nilai)));
  }
  baris.push('', 'QR yang dihasilkan dibaca ulang oleh pustaka yang berbeda dari pembuatnya.',
    'Bila hasil bacanya tidak sama dengan URL yang diminta, ketiga berkasnya dihapus.');
  return baris.join('\n') + '\n';
}

function bacaArgumen(argv) {
  const opsi = Object.assign({}, BAKU);
  for (let i = 0; i < argv.length; i++) {
    const nama = argv[i];
    if (nama === '--help' || nama === '-h') { opsi.bantuan = true; return opsi; }
    if (!nama.startsWith('--')) continue;
    const kunci = nama.slice(2);
    if (!Object.prototype.hasOwnProperty.call(opsi, kunci)) {
      throw new Error('Tanda tidak dikenali: ' + nama);
    }
    const nilai = argv[i + 1];
    if (nilai === undefined || nilai.startsWith('--')) {
      throw new Error('Tanda ' + nama + ' tidak diikuti nilai.');
    }
    opsi[kunci] = nilai;
    i++;
  }
  return opsi;
}

function lolosHtml(teks) {
  return String(teks)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;');
}

/**
 * Membaca ulang PNG hasil buatan dengan jsQR, pustaka yang sama sekali berbeda dari
 * pembuatnya. Mencari pola yang sama dengan pustaka yang menulisnya hanya akan
 * membenarkan asumsi sendiri, bukan membuktikan QR-nya terbaca alat lain.
 */
function bacaUlang(pngPath) {
  const png = PNG.sync.read(fs.readFileSync(pngPath));
  const hasil = jsQR(new Uint8ClampedArray(png.data), png.width, png.height);
  return hasil ? hasil.data : '';
}

async function utama() {
  let opsi;
  try {
    opsi = bacaArgumen(process.argv.slice(2));
  } catch (e) {
    process.stderr.write(e.message + '\n');
    return 2;
  }

  if (opsi.bantuan) {
    process.stdout.write(bantuan());
    return 0;
  }

  if (!opsi.url) {
    process.stderr.write('Tanda --url wajib diisi.\n\n' + bantuan());
    return 2;
  }

  fs.mkdirSync(opsi.outdir, { recursive: true });
  const pngPath = path.join(opsi.outdir, opsi.slug + '.png');
  const svgPath = path.join(opsi.outdir, opsi.slug + '.svg');
  const htmlPath = path.join(opsi.outdir, opsi.slug + '.html');

  // Tingkat koreksi Q dan margin 4 modul menyamai versi Python. Skala 20 menghasilkan
  // gambar yang cukup besar untuk dicetak sebesar apa pun tanpa pecah.
  const setelan = {
    errorCorrectionLevel: 'Q',
    margin: 4,
    scale: 20,
    color: { dark: '#0f3057ff', light: '#ffffffff' }
  };

  await QRCode.toFile(pngPath, opsi.url, Object.assign({ type: 'png' }, setelan));
  await QRCode.toFile(svgPath, opsi.url, Object.assign({ type: 'svg' }, setelan));

  const qrB64 = fs.readFileSync(pngPath).toString('base64');
  let logo = '';
  if (opsi.logo && fs.existsSync(opsi.logo)) {
    const logoB64 = fs.readFileSync(opsi.logo).toString('base64');
    logo = '<img class="logo" src="data:image/svg+xml;base64,' + logoB64 +
      '" alt="Lambang government statistical office">';
  }

  const poster = POSTER
    .replace(/\{judul\}/g, lolosHtml(opsi.judul))
    .replace('{organization}', lolosHtml(opsi.organization))
    .replace('{ajakan}', lolosHtml(opsi.ajakan))
    .replace('{keterangan}', lolosHtml(opsi.keterangan))
    .replace('{url}', lolosHtml(opsi.url))
    .replace('{qr_b64}', qrB64)
    .replace('{logo}', logo);
  fs.writeFileSync(htmlPath, poster, 'utf8');

  const terbaca = bacaUlang(pngPath);
  if (terbaca !== opsi.url) {
    for (const p of [pngPath, svgPath, htmlPath]) {
      if (fs.existsSync(p)) fs.unlinkSync(p);
    }
    process.stderr.write(
      'GAGAL: QR terbaca sebagai ' + JSON.stringify(terbaca) +
      ', bukan URL yang diminta. Ketiga berkas dihapus.\n');
    return 1;
  }

  const png = PNG.sync.read(fs.readFileSync(pngPath));
  process.stdout.write('QR ' + png.width + 'x' + png.height + ' piksel\n');
  process.stdout.write('  ' + pngPath + '\n');
  process.stdout.write('  ' + svgPath + '\n');
  process.stdout.write('  ' + htmlPath + '\n');
  process.stdout.write('Diverifikasi ulang dengan jsQR: hasil pindai sama persis dengan URL yang diminta.\n');
  return 0;
}

utama().then(function (kode) {
  process.exit(kode);
}).catch(function (e) {
  process.stderr.write('GAGAL: ' + (e && e.stack ? e.stack : e) + '\n');
  process.exit(1);
});
