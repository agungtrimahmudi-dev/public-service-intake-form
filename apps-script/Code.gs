/**
 * Titik masuk Web App.
 *
 * Hanya fungsi di berkas ini dan MasterData.gs yang boleh dipanggil dari browser lewat
 * google.script.run. Tidak ada satu pun yang mengembalikan data respondent.
 */

function doGet(e) {
  var template = HtmlService.createTemplateFromFile('index');
  template.bootstrap = JSON.stringify(getBootstrap());

  return template.evaluate()
    .setTitle(SURVEY_DEF.meta.title)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, viewport-fit=cover')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/** Menyisipkan berkas HTML lain ke dalam template. */
function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}

/**
 * Konfigurasi awal untuk halaman.
 * Isinya hanya knob tampilan; ID spreadsheet dan API key tidak pernah ikut.
 */
function getBootstrap() {
  try {
    return {
      ok: true,
      config: getClientConfig_(),
      serverTime: nowIso_()
    };
  } catch (e) {
    logError_('getBootstrap', e);
    // Survei tetap bisa diisi dengan nilai default meski sheet CONFIG belum siap.
    return {
      ok: false,
      config: SURVEY_DEF.configDefaults,
      serverTime: '',
      warning: 'Konfigurasi server belum siap, aplikasi memakai nilai default.'
    };
  }
}
