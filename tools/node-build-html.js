const j = $input.first().json;
const r = j.respondentt;

const esc = (v) => String(v === null || v === undefined ? '' : v)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

// Teks bebas dari respondent bisa berisi baris baru; harus jadi <br> di PDF.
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
  }).format(d) + ' WITA';
};

// Logo Office resmi, ditanam karena Gotenberg berjalan tanpa akses internet.
const LOGO_VIEWBOX = '0 0 1381 1070';
const LOGO_BODY = "<g><path fill=\"#38bdf8\" opacity=\"1.0\" d=\" M 268.5 0.0 L 452.7 0.0 C 458.6 1.2 463.7 6.0 465.0 12.0 C 466.5 17.5 464.6 23.1 463.4 28.5 C 452.3 76.0 441.2 123.4 430.3 170.9 C 429.0 171.6 427.8 172.3 426.5 172.9 L 425.7 173.3 C 425.6 173.3 425.3 173.5 425.1 173.5 C 422.9 174.5 420.7 175.5 418.5 176.4 C 418.2 176.6 417.5 177.0 417.1 177.1 L 416.6 177.3 C 416.6 177.4 416.4 177.5 416.3 177.5 C 414.1 178.4 411.8 179.4 409.6 180.4 C 409.5 180.5 409.4 180.5 409.3 180.5 L 407.6 181.3 C 407.5 181.4 407.4 181.5 407.3 181.5 L 405.5 182.3 C 405.2 182.5 404.4 182.9 404.1 183.1 L 403.6 183.3 C 403.6 183.4 403.4 183.4 403.3 183.5 C 400.4 184.7 397.5 186.1 394.6 187.4 C 394.5 187.5 394.3 187.5 394.3 187.6 L 393.8 187.8 C 393.5 188.0 392.7 188.3 392.4 188.5 L 390.6 189.3 C 390.5 189.4 390.3 189.5 390.2 189.5 L 388.5 190.3 C 388.5 190.3 388.3 190.4 388.2 190.5 L 386.5 191.2 C 386.5 191.3 386.3 191.4 386.2 191.4 L 384.6 192.2 C 384.5 192.2 384.3 192.3 384.2 192.3 L 383.0 192.9 C 382.5 193.2 381.4 193.7 380.9 194.0 C 379.9 194.4 378.8 194.9 377.8 195.4 C 377.6 195.5 377.3 195.6 377.2 195.7 C 376.0 196.2 374.8 196.8 373.6 197.4 C 373.5 197.4 373.4 197.5 373.3 197.5 C 371.4 198.6 369.5 199.5 367.6 200.4 C 367.5 200.5 367.4 200.5 367.3 200.6 L 366.8 200.8 C 366.5 201.0 365.8 201.4 365.5 201.6 C 363.0 202.8 360.6 204.0 358.2 205.2 C 356.9 205.3 355.5 205.7 354.9 207.0 C 350.6 208.9 346.5 211.1 342.4 213.3 C 342.0 213.5 341.4 213.9 341.0 214.1 L 340.6 214.3 C 340.5 214.4 340.3 214.5 340.3 214.5 L 339.8 214.8 C 339.5 215.0 338.7 215.3 338.4 215.5 L 336.6 216.4 C 336.5 216.4 336.4 216.5 336.3 216.5 L 334.7 217.4 C 334.6 217.4 334.5 217.5 334.4 217.6 C 330.9 219.5 327.3 221.4 323.8 223.3 C 323.6 223.3 323.3 223.5 323.1 223.6 C 318.4 226.1 313.8 228.8 309.1 231.3 C 302.2 234.9 295.6 238.9 289.0 242.9 C 295.8 240.1 302.3 236.6 308.8 233.1 C 315.9 229.4 323.2 226.1 330.4 222.6 C 330.4 222.5 330.6 222.5 330.6 222.4 L 332.3 221.6 C 332.4 221.5 332.6 221.5 332.7 221.4 L 334.4 220.6 C 334.4 220.6 334.6 220.5 334.7 220.5 L 336.3 219.7 C 336.4 219.6 336.6 219.6 336.6 219.5 C 340.1 217.9 343.7 216.3 347.2 214.7 C 347.3 214.6 347.6 214.4 347.8 214.4 C 351.3 212.8 354.8 211.1 358.3 209.5 C 358.4 209.5 358.5 209.4 358.6 209.4 L 360.3 208.6 C 360.4 208.6 360.5 208.5 360.6 208.5 L 361.9 207.9 C 362.4 207.7 363.5 207.2 364.0 206.9 C 365.1 206.5 366.2 206.0 367.3 205.6 C 367.4 205.5 367.6 205.4 367.7 205.4 C 368.7 204.9 369.8 204.4 370.9 204.0 C 371.4 203.7 372.5 203.2 373.0 203.0 C 376.5 201.6 379.9 199.9 383.4 198.5 C 383.8 198.3 384.5 197.9 384.8 197.8 L 385.3 197.6 C 385.4 197.5 385.5 197.5 385.6 197.4 C 386.2 197.2 387.5 196.7 388.2 196.5 C 388.3 196.4 388.5 196.4 388.5 196.3 C 389.7 195.9 390.8 195.4 391.9 194.9 C 392.4 194.7 393.5 194.2 394.0 193.9 C 395.7 193.3 397.3 192.7 399.0 192.0 C 399.5 191.7 400.6 191.2 401.1 191.0 L 402.3 190.6 C 402.4 190.5 402.5 190.5 402.6 190.5 L 403.8 190.0 C 404.4 189.7 405.4 189.2 406.0 188.9 L 407.4 188.5 C 407.8 188.3 408.5 188.0 408.8 187.8 L 409.3 187.6 C 409.4 187.5 409.5 187.4 409.6 187.4 L 410.0 187.2 C 410.8 186.9 412.3 186.4 413.1 186.1 L 414.3 185.7 C 414.4 185.6 414.6 185.6 414.6 185.5 L 415.9 185.1 C 416.5 184.8 417.5 184.3 418.0 184.0 L 418.9 184.0 C 419.4 183.8 420.4 183.2 420.9 182.9 C 421.9 182.6 422.9 182.3 423.9 182.0 C 424.4 181.7 425.5 181.2 426.0 180.9 L 427.6 180.4 C 427.7 181.2 427.6 182.1 427.4 182.9 C 418.9 219.6 410.4 256.2 401.8 292.8 C 401.4 296.9 400.3 300.8 399.5 304.8 C 398.2 310.8 399.7 317.5 404.3 321.6 C 407.9 325.1 413.1 326.2 417.9 326.1 C 487.9 326.1 557.9 326.1 628.0 326.1 C 632.1 326.1 636.5 325.8 640.4 327.6 C 645.4 329.6 649.1 334.5 649.9 339.9 C 651.0 346.0 648.5 352.0 647.4 357.9 C 624.4 456.6 601.4 555.3 578.4 653.9 C 576.2 664.5 567.8 673.4 557.5 676.3 C 552.7 677.6 547.8 677.2 542.9 677.2 C 452.4 677.3 362.0 677.2 271.5 677.3 C 271.3 674.3 271.4 671.3 271.4 668.3 C 296.2 662.8 321.2 654.4 341.5 638.6 C 357.9 626.1 370.1 608.1 375.2 588.2 C 392.0 516.1 408.8 444.1 425.5 372.1 C 427.2 365.2 424.7 357.2 418.6 353.4 C 414.0 350.4 408.2 350.6 402.9 350.6 C 352.6 350.6 302.3 350.7 252.0 350.6 C 250.4 350.8 248.6 350.3 247.1 350.9 C 218.5 375.6 191.3 402.0 166.7 430.7 C 142.3 459.0 120.4 489.7 103.0 522.8 C 82.6 561.7 68.4 604.7 67.8 649.0 C 67.0 691.2 80.5 733.5 105.6 767.4 C 128.2 798.3 159.1 822.4 192.5 840.7 C 228.6 860.2 267.7 873.9 307.7 883.1 C 307.6 883.9 307.4 885.4 307.3 886.2 C 303.6 901.3 300.2 916.6 296.6 931.7 C 270.4 928.2 244.4 922.7 218.9 915.8 C 183.4 906.0 148.7 892.7 116.8 874.2 C 84.1 855.2 54.3 830.3 33.2 798.7 C 9.1 763.3 -2.1 719.6 0.9 677.0 C 3.7 633.8 19.0 592.3 39.7 554.7 C 59.0 519.9 83.0 488.0 109.6 458.5 C 145.4 418.5 186.1 383.1 228.8 350.7 C 216.3 350.6 203.7 350.7 191.2 350.6 C 185.1 350.6 178.9 347.3 176.2 341.6 C 173.7 336.8 174.1 331.1 175.5 326.0 C 199.2 224.7 222.7 123.3 246.4 22.0 C 248.8 11.2 257.9 2.6 268.5 0.0 Z\" /><path fill=\"#38bdf8\" opacity=\"1.0\" d=\" M 1171.9 697.8 C 1177.2 694.7 1182.2 690.7 1187.8 688.1 C 1170.3 701.4 1151.8 713.4 1133.4 725.4 C 1034.3 788.5 926.4 837.3 814.8 873.6 C 717.3 905.1 616.4 926.9 514.3 936.0 C 514.4 935.2 514.7 933.6 514.8 932.8 C 517.4 922.4 519.7 911.9 522.2 901.5 C 580.3 899.1 638.3 892.4 695.5 881.7 C 783.1 865.4 869.0 840.3 952.0 807.9 C 1028.4 777.9 1102.4 741.5 1171.9 697.8 Z\" /></g><g><path fill=\"#a78bfa\" opacity=\"1.0\" d=\" M 785.5 0.0 L 1068.0 0.0 C 1068.0 2.8 1068.1 5.7 1067.8 8.5 C 1052.1 12.0 1036.5 16.9 1022.0 24.0 C 1007.6 30.9 994.4 40.6 984.2 53.0 C 1042.2 54.5 1100.3 60.8 1156.5 75.5 C 1198.2 86.6 1239.0 102.2 1275.6 125.3 C 1307.5 145.5 1336.0 171.9 1355.1 204.7 C 1369.8 229.5 1378.4 257.7 1381.0 286.4 L 1381.0 317.7 C 1378.0 357.0 1365.0 395.1 1346.9 429.9 C 1328.0 466.1 1303.7 499.2 1276.8 529.8 C 1226.1 587.2 1166.1 635.8 1102.6 678.3 C 1101.2 679.2 1099.8 680.3 1098.1 680.6 C 1098.5 679.9 1099.0 679.3 1099.6 678.9 C 1145.3 644.4 1188.3 606.1 1225.9 562.9 C 1252.5 532.2 1276.4 499.1 1294.9 462.9 C 1313.4 426.6 1326.5 386.9 1328.3 346.0 C 1329.4 319.2 1325.5 292.0 1315.8 266.9 C 1302.8 232.1 1279.2 201.8 1250.5 178.3 C 1219.9 153.0 1184.0 134.8 1146.8 121.1 C 1089.1 100.3 1028.1 90.1 967.0 86.0 C 954.6 139.5 942.1 193.0 929.7 246.5 C 925.1 266.6 919.9 286.6 916.2 306.8 C 915.4 313.3 918.3 320.4 924.2 323.7 C 928.6 326.4 934.0 326.1 939.0 326.1 C 1008.9 326.1 1078.9 326.1 1148.9 326.1 C 1153.9 325.9 1159.2 327.4 1162.7 331.2 C 1167.3 335.9 1168.1 343.0 1166.5 349.1 C 1143.0 449.8 1119.6 550.5 1096.1 651.1 C 1094.3 665.3 1081.6 677.6 1067.0 677.2 C 1009.3 677.2 951.7 677.3 894.0 677.2 C 888.9 677.3 883.6 675.6 880.2 671.6 C 876.1 667.1 875.3 660.5 876.8 654.7 C 898.7 560.5 920.7 466.3 942.6 372.1 C 944.2 365.2 941.8 357.2 935.6 353.4 C 930.7 350.1 924.6 350.7 919.0 350.7 C 849.3 350.7 779.6 350.7 710.0 350.6 C 705.0 350.8 699.7 349.4 696.2 345.7 C 691.6 341.2 690.5 334.1 692.1 328.1 C 710.1 250.6 728.2 173.2 746.2 95.7 C 637.2 111.4 530.2 140.3 427.6 180.4 L 426.0 180.9 C 425.5 181.2 424.4 181.7 423.9 182.0 C 422.9 182.3 421.9 182.6 420.9 182.9 L 420.1 182.8 C 419.8 183.1 419.2 183.7 418.9 184.0 L 418.0 184.0 C 417.5 184.3 416.5 184.8 415.9 185.1 L 414.6 185.5 C 414.6 185.6 414.4 185.6 414.3 185.7 L 413.1 186.1 C 412.3 186.4 410.8 186.9 410.0 187.2 L 409.6 187.4 C 409.5 187.4 409.4 187.5 409.3 187.6 L 408.8 187.8 C 408.5 188.0 407.8 188.3 407.4 188.5 L 406.0 188.9 C 405.4 189.2 404.4 189.7 403.8 190.0 L 402.6 190.5 C 402.5 190.5 402.4 190.5 402.3 190.6 L 401.1 191.0 C 400.6 191.2 399.5 191.7 399.0 192.0 C 397.3 192.7 395.7 193.3 394.0 193.9 L 393.2 193.7 C 392.8 194.0 392.2 194.6 391.9 194.9 C 390.8 195.4 389.7 195.9 388.5 196.3 C 388.5 196.4 388.3 196.4 388.2 196.5 C 387.5 196.7 386.2 197.2 385.6 197.4 C 385.5 197.5 385.4 197.5 385.3 197.6 L 384.8 197.8 C 384.5 197.9 383.8 198.3 383.4 198.5 C 379.9 199.9 376.5 201.6 373.0 203.0 L 372.1 202.8 C 371.8 203.1 371.2 203.7 370.9 204.0 C 369.8 204.4 368.7 204.9 367.7 205.4 C 367.6 205.4 367.4 205.5 367.3 205.6 C 366.2 206.0 365.1 206.5 364.0 206.9 L 363.1 206.7 C 362.8 207.0 362.2 207.6 361.9 207.9 L 360.6 208.5 C 360.5 208.5 360.4 208.6 360.3 208.6 L 358.6 209.4 C 358.5 209.4 358.4 209.5 358.3 209.5 C 354.8 211.1 351.3 212.8 347.8 214.4 C 347.6 214.4 347.3 214.6 347.2 214.7 C 343.7 216.3 340.1 217.9 336.6 219.5 C 336.6 219.6 336.4 219.6 336.3 219.7 L 334.7 220.5 C 334.6 220.5 334.4 220.6 334.4 220.6 L 332.7 221.4 C 332.6 221.5 332.4 221.5 332.3 221.6 L 330.6 222.4 C 330.6 222.5 330.4 222.5 330.4 222.6 C 323.2 226.1 315.9 229.4 308.8 233.1 L 307.2 233.2 C 307.7 232.7 308.6 231.8 309.1 231.3 C 313.8 228.8 318.4 226.1 323.1 223.6 C 323.3 223.5 323.6 223.3 323.8 223.3 C 327.3 221.4 330.9 219.5 334.4 217.6 C 334.5 217.5 334.6 217.4 334.7 217.4 L 336.3 216.5 C 336.4 216.5 336.5 216.4 336.6 216.4 L 338.4 215.5 C 338.7 215.3 339.5 215.0 339.8 214.8 L 340.3 214.5 C 340.3 214.5 340.5 214.4 340.6 214.3 L 341.0 214.1 C 341.4 213.9 342.0 213.5 342.4 213.3 C 346.5 211.1 350.6 208.9 354.9 207.0 C 356.4 208.0 357.9 206.7 358.2 205.2 C 360.6 204.0 363.0 202.8 365.5 201.6 C 365.8 201.4 366.5 201.0 366.8 200.8 L 367.3 200.6 C 367.4 200.5 367.5 200.5 367.6 200.4 C 369.5 199.5 371.4 198.6 373.3 197.5 C 373.4 197.5 373.5 197.4 373.6 197.4 C 374.8 196.8 376.0 196.2 377.2 195.7 C 377.3 195.6 377.6 195.5 377.8 195.4 C 378.8 194.9 379.9 194.4 380.9 194.0 L 381.8 194.2 C 382.1 193.8 382.7 193.2 383.0 192.9 L 384.2 192.3 C 384.3 192.3 384.5 192.2 384.6 192.2 L 386.2 191.4 C 386.3 191.4 386.5 191.3 386.5 191.2 L 388.2 190.5 C 388.3 190.4 388.5 190.3 388.5 190.3 L 390.2 189.5 C 390.3 189.5 390.5 189.4 390.6 189.3 L 392.4 188.5 C 392.7 188.3 393.5 188.0 393.8 187.8 L 394.3 187.6 C 394.3 187.5 394.5 187.5 394.6 187.4 C 397.5 186.1 400.4 184.7 403.3 183.5 C 403.4 183.4 403.6 183.4 403.6 183.3 L 404.1 183.1 C 404.4 182.9 405.2 182.5 405.5 182.3 L 407.3 181.5 C 407.4 181.5 407.5 181.4 407.6 181.3 L 409.3 180.5 C 409.4 180.5 409.5 180.5 409.6 180.4 C 411.8 179.4 414.1 178.4 416.3 177.5 C 416.4 177.5 416.6 177.4 416.6 177.3 L 417.1 177.1 C 417.5 177.0 418.2 176.6 418.5 176.4 C 420.7 175.5 422.9 174.5 425.1 173.5 C 425.3 173.5 425.6 173.3 425.7 173.3 L 426.5 172.9 C 530.6 127.4 639.8 93.3 751.6 72.8 C 755.5 55.8 759.4 38.9 763.4 22.0 C 765.9 11.2 774.9 2.6 785.5 0.0 Z\" /></g><g><path fill=\"#22d3ee\" opacity=\"1.0\" d=\" M 425.1 173.5 C 425.3 173.5 425.6 173.3 425.7 173.3 C 425.6 173.3 425.3 173.5 425.1 173.5 Z\" /><path fill=\"#22d3ee\" opacity=\"1.0\" d=\" M 417.1 177.1 C 417.5 177.0 418.2 176.6 418.5 176.4 C 418.2 176.6 417.5 177.0 417.1 177.1 Z\" /><path fill=\"#22d3ee\" opacity=\"1.0\" d=\" M 416.3 177.5 C 416.4 177.5 416.6 177.4 416.6 177.3 C 416.6 177.4 416.4 177.5 416.3 177.5 Z\" /><path fill=\"#22d3ee\" opacity=\"1.0\" d=\" M 409.3 180.5 C 409.4 180.5 409.5 180.5 409.6 180.4 C 409.5 180.5 409.4 180.5 409.3 180.5 Z\" /><path fill=\"#22d3ee\" opacity=\"1.0\" d=\" M 407.3 181.5 C 407.4 181.5 407.5 181.4 407.6 181.3 C 407.5 181.4 407.4 181.5 407.3 181.5 Z\" /><path fill=\"#22d3ee\" opacity=\"1.0\" d=\" M 423.9 182.0 C 424.4 181.7 425.5 181.2 426.0 180.9 C 425.5 181.2 424.4 181.7 423.9 182.0 Z\" /><path fill=\"#22d3ee\" opacity=\"1.0\" d=\" M 404.1 183.1 C 404.4 182.9 405.2 182.5 405.5 182.3 C 405.2 182.5 404.4 182.9 404.1 183.1 Z\" /><path fill=\"#22d3ee\" opacity=\"1.0\" d=\" M 403.3 183.5 C 403.4 183.4 403.6 183.4 403.6 183.3 C 403.6 183.4 403.4 183.4 403.3 183.5 Z\" /><path fill=\"#22d3ee\" opacity=\"1.0\" d=\" M 418.9 184.0 C 419.2 183.7 419.8 183.1 420.1 182.8 L 420.9 182.9 C 420.4 183.2 419.4 183.8 418.9 184.0 Z\" /><path fill=\"#22d3ee\" opacity=\"1.0\" d=\" M 415.9 185.1 C 416.5 184.8 417.5 184.3 418.0 184.0 C 417.5 184.3 416.5 184.8 415.9 185.1 Z\" /><path fill=\"#22d3ee\" opacity=\"1.0\" d=\" M 414.3 185.7 C 414.4 185.6 414.6 185.6 414.6 185.5 C 414.6 185.6 414.4 185.6 414.3 185.7 Z\" /><path fill=\"#22d3ee\" opacity=\"1.0\" d=\" M 410.0 187.2 C 410.8 186.9 412.3 186.4 413.1 186.1 C 412.3 186.4 410.8 186.9 410.0 187.2 Z\" /><path fill=\"#22d3ee\" opacity=\"1.0\" d=\" M 394.3 187.6 C 394.3 187.5 394.5 187.5 394.6 187.4 C 394.5 187.5 394.3 187.5 394.3 187.6 Z\" /><path fill=\"#22d3ee\" opacity=\"1.0\" d=\" M 409.3 187.6 C 409.4 187.5 409.5 187.4 409.6 187.4 C 409.5 187.4 409.4 187.5 409.3 187.6 Z\" /><path fill=\"#22d3ee\" opacity=\"1.0\" d=\" M 392.4 188.5 C 392.7 188.3 393.5 188.0 393.8 187.8 C 393.5 188.0 392.7 188.3 392.4 188.5 Z\" /><path fill=\"#22d3ee\" opacity=\"1.0\" d=\" M 407.4 188.5 C 407.8 188.3 408.5 188.0 408.8 187.8 C 408.5 188.0 407.8 188.3 407.4 188.5 Z\" /><path fill=\"#22d3ee\" opacity=\"1.0\" d=\" M 390.2 189.5 C 390.3 189.5 390.5 189.4 390.6 189.3 C 390.5 189.4 390.3 189.5 390.2 189.5 Z\" /><path fill=\"#22d3ee\" opacity=\"1.0\" d=\" M 403.8 190.0 C 404.4 189.7 405.4 189.2 406.0 188.9 C 405.4 189.2 404.4 189.7 403.8 190.0 Z\" /><path fill=\"#22d3ee\" opacity=\"1.0\" d=\" M 388.2 190.5 C 388.3 190.4 388.5 190.3 388.5 190.3 C 388.5 190.3 388.3 190.4 388.2 190.5 Z\" /><path fill=\"#22d3ee\" opacity=\"1.0\" d=\" M 402.3 190.6 C 402.4 190.5 402.5 190.5 402.6 190.5 C 402.5 190.5 402.4 190.5 402.3 190.6 Z\" /><path fill=\"#22d3ee\" opacity=\"1.0\" d=\" M 386.2 191.4 C 386.3 191.4 386.5 191.3 386.5 191.2 C 386.5 191.3 386.3 191.4 386.2 191.4 Z\" /><path fill=\"#22d3ee\" opacity=\"1.0\" d=\" M 399.0 192.0 C 399.5 191.7 400.6 191.2 401.1 191.0 C 400.6 191.2 399.5 191.7 399.0 192.0 Z\" /><path fill=\"#22d3ee\" opacity=\"1.0\" d=\" M 384.2 192.3 C 384.3 192.3 384.5 192.2 384.6 192.2 C 384.5 192.2 384.3 192.3 384.2 192.3 Z\" /><path fill=\"#22d3ee\" opacity=\"1.0\" d=\" M 380.9 194.0 C 381.4 193.7 382.5 193.2 383.0 192.9 C 382.7 193.2 382.1 193.8 381.8 194.2 L 380.9 194.0 Z\" /><path fill=\"#22d3ee\" opacity=\"1.0\" d=\" M 391.9 194.9 C 392.2 194.6 392.8 194.0 393.2 193.7 L 394.0 193.9 C 393.5 194.2 392.4 194.7 391.9 194.9 Z\" /><path fill=\"#22d3ee\" opacity=\"1.0\" d=\" M 377.2 195.7 C 377.3 195.6 377.6 195.5 377.8 195.4 C 377.6 195.5 377.3 195.6 377.2 195.7 Z\" /><path fill=\"#22d3ee\" opacity=\"1.0\" d=\" M 388.2 196.5 C 388.3 196.4 388.5 196.4 388.5 196.3 C 388.5 196.4 388.3 196.4 388.2 196.5 Z\" /><path fill=\"#22d3ee\" opacity=\"1.0\" d=\" M 373.3 197.5 C 373.4 197.5 373.5 197.4 373.6 197.4 C 373.5 197.4 373.4 197.5 373.3 197.5 Z\" /><path fill=\"#22d3ee\" opacity=\"1.0\" d=\" M 385.3 197.6 C 385.4 197.5 385.5 197.5 385.6 197.4 C 385.5 197.5 385.4 197.5 385.3 197.6 Z\" /><path fill=\"#22d3ee\" opacity=\"1.0\" d=\" M 383.4 198.5 C 383.8 198.3 384.5 197.9 384.8 197.8 C 384.5 197.9 383.8 198.3 383.4 198.5 Z\" /><path fill=\"#22d3ee\" opacity=\"1.0\" d=\" M 367.3 200.6 C 367.4 200.5 367.5 200.5 367.6 200.4 C 367.5 200.5 367.4 200.5 367.3 200.6 Z\" /><path fill=\"#22d3ee\" opacity=\"1.0\" d=\" M 365.5 201.6 C 365.8 201.4 366.5 201.0 366.8 200.8 C 366.5 201.0 365.8 201.4 365.5 201.6 Z\" /><path fill=\"#22d3ee\" opacity=\"1.0\" d=\" M 370.9 204.0 C 371.2 203.7 371.8 203.1 372.1 202.8 L 373.0 203.0 C 372.5 203.2 371.4 203.7 370.9 204.0 Z\" /><path fill=\"#22d3ee\" opacity=\"1.0\" d=\" M 354.9 207.0 C 355.5 205.7 356.9 205.3 358.2 205.2 C 357.9 206.7 356.4 208.0 354.9 207.0 Z\" /><path fill=\"#22d3ee\" opacity=\"1.0\" d=\" M 367.3 205.6 C 367.4 205.5 367.6 205.4 367.7 205.4 C 367.6 205.4 367.4 205.5 367.3 205.6 Z\" /><path fill=\"#22d3ee\" opacity=\"1.0\" d=\" M 361.9 207.9 C 362.2 207.6 362.8 207.0 363.1 206.7 L 364.0 206.9 C 363.5 207.2 362.4 207.7 361.9 207.9 Z\" /><path fill=\"#22d3ee\" opacity=\"1.0\" d=\" M 360.3 208.6 C 360.4 208.6 360.5 208.5 360.6 208.5 C 360.5 208.5 360.4 208.6 360.3 208.6 Z\" /><path fill=\"#22d3ee\" opacity=\"1.0\" d=\" M 358.3 209.5 C 358.4 209.5 358.5 209.4 358.6 209.4 C 358.5 209.4 358.4 209.5 358.3 209.5 Z\" /><path fill=\"#22d3ee\" opacity=\"1.0\" d=\" M 341.0 214.1 C 341.4 213.9 342.0 213.5 342.4 213.3 C 342.0 213.5 341.4 213.9 341.0 214.1 Z\" /><path fill=\"#22d3ee\" opacity=\"1.0\" d=\" M 340.3 214.5 C 340.3 214.5 340.5 214.4 340.6 214.3 C 340.5 214.4 340.3 214.5 340.3 214.5 Z\" /><path fill=\"#22d3ee\" opacity=\"1.0\" d=\" M 347.2 214.7 C 347.3 214.6 347.6 214.4 347.8 214.4 C 347.6 214.4 347.3 214.6 347.2 214.7 Z\" /><path fill=\"#22d3ee\" opacity=\"1.0\" d=\" M 338.4 215.5 C 338.7 215.3 339.5 215.0 339.8 214.8 C 339.5 215.0 338.7 215.3 338.4 215.5 Z\" /><path fill=\"#22d3ee\" opacity=\"1.0\" d=\" M 336.3 216.5 C 336.4 216.5 336.5 216.4 336.6 216.4 C 336.5 216.4 336.4 216.5 336.3 216.5 Z\" /><path fill=\"#22d3ee\" opacity=\"1.0\" d=\" M 334.4 217.6 C 334.5 217.5 334.6 217.4 334.7 217.4 C 334.6 217.4 334.5 217.5 334.4 217.6 Z\" /><path fill=\"#22d3ee\" opacity=\"1.0\" d=\" M 336.3 219.7 C 336.4 219.6 336.6 219.6 336.6 219.5 C 336.6 219.6 336.4 219.6 336.3 219.7 Z\" /><path fill=\"#22d3ee\" opacity=\"1.0\" d=\" M 334.4 220.6 C 334.4 220.6 334.6 220.5 334.7 220.5 C 334.6 220.5 334.4 220.6 334.4 220.6 Z\" /><path fill=\"#22d3ee\" opacity=\"1.0\" d=\" M 332.3 221.6 C 332.4 221.5 332.6 221.5 332.7 221.4 C 332.6 221.5 332.4 221.5 332.3 221.6 Z\" /><path fill=\"#22d3ee\" opacity=\"1.0\" d=\" M 330.4 222.6 C 330.4 222.5 330.6 222.5 330.6 222.4 C 330.6 222.5 330.4 222.5 330.4 222.6 Z\" /><path fill=\"#22d3ee\" opacity=\"1.0\" d=\" M 323.1 223.6 C 323.3 223.5 323.6 223.3 323.8 223.3 C 323.6 223.3 323.3 223.5 323.1 223.6 Z\" /><path fill=\"#22d3ee\" opacity=\"1.0\" d=\" M 289.0 242.9 C 295.6 238.9 302.2 234.9 309.1 231.3 C 308.6 231.8 307.7 232.7 307.2 233.2 L 308.8 233.1 C 302.3 236.6 295.8 240.1 289.0 242.9 Z\" /><path fill=\"#22d3ee\" opacity=\"1.0\" d=\" M 675.5 414.9 C 678.2 401.9 690.5 391.4 703.9 391.7 C 761.6 391.7 819.2 391.7 876.9 391.7 C 882.9 391.5 889.2 394.1 892.4 399.5 C 895.3 404.1 895.4 409.9 894.1 415.0 C 870.4 516.6 846.7 618.3 823.0 719.9 C 820.2 732.7 808.1 743.0 794.9 742.8 C 726.6 742.9 658.3 742.8 589.9 742.9 C 584.1 742.9 578.0 742.3 572.4 744.5 C 563.5 747.9 556.2 755.7 554.0 765.0 C 543.3 810.5 532.8 856.0 522.2 901.5 C 519.7 911.9 517.4 922.4 514.8 932.8 C 506.4 970.0 497.5 1007.0 489.0 1044.1 C 486.9 1057.7 474.8 1069.3 460.9 1069.4 C 403.0 1069.5 345.0 1069.4 287.0 1069.4 C 281.9 1069.5 276.6 1067.8 273.2 1063.8 C 269.1 1059.2 268.3 1052.6 269.8 1046.8 C 278.8 1008.5 287.6 970.1 296.6 931.7 C 300.2 916.6 303.6 901.3 307.3 886.2 C 318.3 838.0 329.7 790.0 340.8 741.8 C 343.4 728.9 355.5 718.2 368.8 718.3 C 439.9 718.2 510.9 718.3 581.9 718.3 C 592.3 718.5 602.1 712.1 607.1 703.2 C 609.5 699.3 610.3 694.8 611.4 690.5 C 632.8 598.6 654.1 506.8 675.5 414.9 Z\" /></g>";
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
    .filter((x) => /^\d+\./.test(x.q))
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

const cssQuestionnaire = `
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

const questionnaireHtml = '<!doctype html><html lang="id"><head><meta charset="utf-8">' +
  '<title>form 26 ' + esc(j.responseId) + '</title><style>' + cssQuestionnaire + '</style></head><body>' +
  hal1 + hal2 + hal3 + hal4 + '</body></html>';

// ---------------------------------------------------------- Tanda terima
const cssTerima = `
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

const receiptHtml = '<!doctype html><html lang="id"><head><meta charset="utf-8">' +
  '<title>Tanda terima ' + esc(j.responseId) + '</title><style>' + cssTerima + '</style></head><body>' +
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
}];