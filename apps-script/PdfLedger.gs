/**
 * Menyiapkan ledger pelaporan yang dikelola n8n.
 *
 * Fungsi berakhiran garis bawah agar tidak menjadi RPC dari browser anonim. Ia dijalankan
 * satu kali dari editor/Apps Script API setelah memastikan workbook yang aktif benar.
 */

var PDF_LEDGER_SHEET = 'PDF_LEDGER';
var PDF_LEDGER_HEADERS = [
  'response_id', 'status', 'attempt', 'first_seen_at', 'updated_at', 'processed_at',
  'trigger_source', 'receipt_status', 'receipt_message_id', 'questionnaire_status',
  'questionnaire_file_id', 'questionnaire_file_url', 'report_status', 'report_file_id',
  'report_file_url', 'manager_email_status', 'manager_message_id', 'app_version',
  'error_step', 'error_code', 'error_message', 'execution_id'
];

function setupPdfLedger_() {
  var ss = openSpreadsheet_();
  var sheet = ss.getSheetByName(PDF_LEDGER_SHEET);
  if (!sheet) sheet = ss.insertSheet(PDF_LEDGER_SHEET);

  var current = sheet.getLastColumn() > 0
    ? sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0]
    : [];
  var hasRows = sheet.getLastRow() > 1;
  if (hasRows && current.length !== PDF_LEDGER_HEADERS.length) {
    throw new Error('PDF_LEDGER memiliki data dan header berbeda; migrasi manual diperlukan.');
  }
  if (hasRows) {
    for (var i = 0; i < PDF_LEDGER_HEADERS.length; i++) {
      if (String(current[i] || '').trim() !== PDF_LEDGER_HEADERS[i]) {
        throw new Error('PDF_LEDGER memiliki data dan urutan header berbeda.');
      }
    }
    return 'PDF_LEDGER sudah ada dan header tervalidasi.';
  }

  sheet.getRange(1, 1, 1, PDF_LEDGER_HEADERS.length).setValues([PDF_LEDGER_HEADERS]);
  sheet.getRange(1, 1, 1, PDF_LEDGER_HEADERS.length)
    .setFontWeight('bold')
    .setBackground('#1f3864')
    .setFontColor('#ffffff');
  sheet.setFrozenRows(1);
  return 'PDF_LEDGER dibuat dengan ' + PDF_LEDGER_HEADERS.length + ' kolom.';
}
