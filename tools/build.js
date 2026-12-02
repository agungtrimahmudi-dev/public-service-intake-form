/**
 * Menyalin berkas shared/ ke target Apps Script, lalu merakit preview lokal.
 *
 * Definisi survei dan rule engine ditulis sekali di shared/. Berkas ini menyalinnya ke:
 *   - apps-script/*.gs         supaya dieksekusi server-side oleh Apps Script;
 *   - apps-script/shared_*.html supaya dieksekusi di browser lewat include();
 *   - preview/index.html        satu halaman utuh yang bisa dibuka tanpa Google.
 *
 * Menyalin, bukan menerjemahkan. Begitu berkas ini mulai mengubah isi shared/, satu
 * sumber kebenaran itu hilang.
 *
 * Jalankan: node tools/build.js
 */

'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const SHARED = path.join(ROOT, 'shared');
const GAS = path.join(ROOT, 'apps-script');
const PREVIEW = path.join(ROOT, 'preview');

const BANNER = [
  '/* DIHASILKAN OLEH tools/build.js - JANGAN DIEDIT LANGSUNG.',
  '   Sumber: shared/%SRC%',
  '   Ubah berkas sumbernya, lalu jalankan: node tools/build.js */',
  ''
].join('\n');

function read(file) {
  return fs.readFileSync(file, 'utf8');
}

function write(file, content) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content, 'utf8');
  console.log('  tulis ' + path.relative(ROOT, file));
}

function banner(sourceName) {
  return BANNER.replace('%SRC%', sourceName);
}

/* ------------------------------------------------------- salin ke Apps Script */

const SHARED_FILES = [
  { src: 'survey-def.js', gas: 'SurveyDef.gs', html: 'shared_def.html' },
  { src: 'rules.js', gas: 'Rules.gs', html: 'shared_rules.html' },
  // SEARCH hanya dipakai server-side; tidak perlu dikirim ke browser.
  { src: 'search.js', gas: 'Search.gs', html: null }
];

function buildShared() {
  console.log('Menyalin shared/ ke apps-script/');
  for (const item of SHARED_FILES) {
    const source = read(path.join(SHARED, item.src));
    write(path.join(GAS, item.gas), banner(item.src) + source);
    if (item.html) {
      write(path.join(GAS, item.html),
        '<script>\n' + banner(item.src) + source + '</script>\n');
    }
  }
}

/**
 * Mengubah lambang Office menjadi satu <symbol> yang bisa dipanggil berulang.
 *
 * Disisipkan sekali per halaman, lalu dipakai lewat <use> di header dan halaman depan.
 * Kalau SVG-nya ditempel dua kali, 20 KB yang sama ikut terkirim dua kali.
 */
function buildLogo() {
  const source = read(path.join(ROOT, 'assets', 'office-logo.svg'));

  const viewBox = (source.match(/viewBox="([^"]+)"/) || [])[1];
  if (!viewBox) throw new Error('assets/office-logo.svg tidak punya viewBox');

  const body = source
    .replace(/<\?xml[\s\S]*?\?>/, '')
    .replace(/<!DOCTYPE[\s\S]*?>/, '')
    .replace(/^[\s\S]*?<svg[^>]*>/, '')
    .replace(/<\/svg>\s*$/, '')
    // Berkas sumber memberi id berisi tanda pagar pada <g>; id itu tidak dipakai dan
    // tidak valid sebagai id HTML, jadi dibuang supaya tidak bentrok di halaman.
    .replace(/\s+id="#[^"]*"/g, '')
    .trim();

  write(path.join(GAS, 'logo.html'),
    '<!-- ' + banner('../assets/office-logo.svg').replace(/\/\*|\*\//g, '').trim() + ' -->\n' +
    '<svg xmlns="http://www.w3.org/2000/svg" style="position:absolute;width:0;height:0;' +
    'overflow:hidden" aria-hidden="true" focusable="false">\n' +
    '<symbol id="office-logo" viewBox="' + viewBox + '">\n' + body + '\n</symbol>\n</svg>\n');
}

function buildSampleData() {
  const raw = JSON.parse(read(path.join(ROOT, 'data', 'sample', 'master-sample.json')));
  const clean = {};
  for (const key of Object.keys(raw)) {
    if (key.charAt(0) === '_') continue;
    clean[key] = raw[key];
  }
  write(path.join(GAS, 'SampleData.gs'),
    banner('../data/sample/master-sample.json') +
    'var SAMPLE_DATA = ' + JSON.stringify(clean, null, 2) + ';\n');
  return clean;
}

/* ---------------------------------------------------------------- preview lokal */

/** Menyisipkan isi berkas HTML sebagai pengganti scriptlet include() Apps Script. */
function inlineIncludes(html) {
  return html.replace(/<\?!=\s*include\('([^']+)'\);?\s*\?>/g, (match, name) => {
    const file = path.join(GAS, name + '.html');
    if (!fs.existsSync(file)) {
      throw new Error('include("' + name + '") menunjuk berkas yang tidak ada: ' + file);
    }
    return read(file);
  });
}

function buildPreview(sample) {
  console.log('Merakit preview/index.html');
  let html = read(path.join(GAS, 'index.html'));

  // Di Web App, meta viewport dipasang Code.gs lewat addMetaTag(); pemanggilan itu tidak
  // ikut berjalan saat preview dirakit. Tanpa penyisipan ini, preview yang dibuka dari HP
  // dirender memakai lebar virtual desktop, tampilannya mengecil, dan aplikasi terlihat
  // seolah tidak responsif padahal Web App-nya baik-baik saja.
  html = html.replace('<meta charset="utf-8">',
    '<meta charset="utf-8">\n  <meta name="viewport" content="' + extractViewport() + '">');

  const defaults = extractConfigDefaults();
  html = html.replace('<?!= bootstrap ?>', JSON.stringify({
    ok: true,
    config: defaults,
    serverTime: new Date().toISOString(),
    preview: true
  }));

  html = inlineIncludes(html);

  const mock = read(path.join(__dirname, 'preview-mock.js'))
    .replace('/*__SAMPLE_DATA__*/null', JSON.stringify(sample))
    .replace('/*__SEARCH_SRC__*/', read(path.join(SHARED, 'search.js')));

  html = html.replace('</body>',
    '<script>\n/* Mock google.script.run untuk preview lokal. Tidak ikut ke Apps Script. */\n' +
    mock + '\n</script>\n</body>');

  write(path.join(PREVIEW, 'index.html'), html);
}

/**
 * Mengambil isi meta viewport dari Code.gs.
 *
 * Nilainya sengaja tidak ditulis ulang di sini. Kalau preview memakai salinan sendiri, cepat
 * atau lambat keduanya berbeda, dan preview akan membohongi hasil uji tampilan.
 */
function extractViewport() {
  const code = read(path.join(GAS, 'Code.gs'));
  const found = code.match(/addMetaTag\(\s*'viewport'\s*,\s*'([^']+)'\s*\)/);
  if (!found) {
    throw new Error('Code.gs tidak lagi memasang meta viewport lewat addMetaTag(). ' +
      'Perbarui tools/build.js sebelum preview dipakai menguji tampilan.');
  }
  return found[1];
}

/** Membaca configDefaults dari shared/survey-def.js tanpa menjalankan Apps Script. */
function extractConfigDefaults() {
  const sandbox = {};
  const source = read(path.join(SHARED, 'survey-def.js'));
  const fn = new Function('module', source + '\nreturn SURVEY_DEF;');
  const def = fn({ exports: {} });
  Object.assign(sandbox, def.configDefaults);
  return sandbox;
}

/* -------------------------------------------------------------------- jalankan */

function main() {
  buildShared();
  buildLogo();
  const sample = buildSampleData();
  buildPreview(sample);
  console.log('\nSelesai. Buka preview/index.html di browser untuk mencoba alurnya.');
}

main();
