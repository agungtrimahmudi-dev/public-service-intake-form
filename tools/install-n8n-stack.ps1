<#
    Menyiapkan dan menyalakan n8n, Gotenberg, gerbang penyaring, dan terowongan ngrok
    di komputer kantor.

    Yang dikerjakan skrip ini:
      1. memastikan Docker dan jalur keluar ngrok benar-benar siap sebelum menyentuh apa pun;
      2. membuat folder susunan, docker-compose.yml, Caddyfile, dan .env;
      3. menyalakan seluruh layanan;
      4. membuktikan semuanya hidup, saling terhubung, zona waktunya benar, dan yang
         terbuka ke internet hanya satu alamat webhook.

    Yang TIDAK dikerjakan skrip ini, dan memang harus manual:
      - memasang WSL2 dan Docker Desktop (lihat runbook bagian 02);
      - mendaftar ngrok dan memesan domain statis;
      - menyalin spreadsheet dan project Apps Script ke akun mentor;
      - membuat kredensial Google lewat persetujuan OAuth;
      - mengimpor workflow dan mengisi ID spreadsheet.

    Aman dijalankan berulang. Kunci enkripsi di .env TIDAK PERNAH dibuat ulang bila
    berkasnya sudah ada, karena menggantinya membuat seluruh kredensial tersimpan di dalam
    n8n tidak dapat dibuka lagi.

    Cara menjalankan:
        powershell -ExecutionPolicy Bypass -File pasang-n8n-kantor.ps1 -DomainNgrok contoh.ngrok-free.app -TokenNgrok 2abc...
        powershell -ExecutionPolicy Bypass -File pasang-n8n-kantor.ps1 -TanpaTerowongan
#>

[CmdletBinding()]
param(
    [string]$Folder = 'C:\survey\n8n',
    [string]$VersiN8n = '2.34.6',
    [string]$ZonaWaktu = 'Asia/Makassar',
    [string]$DomainNgrok = '',
    [string]$TokenNgrok = '',
    [string]$JalurWebhook = '/webhook/survey-2026-uat-report',
    [switch]$TanpaTerowongan,
    [switch]$BukaKeJaringan,
    [switch]$HanyaTulisBerkas
)

$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$batas = '-' * 62
$langkah = 0

function Judul($teks) {
    $script:langkah++
    Write-Host ''
    Write-Host ("[{0}] {1}" -f $script:langkah, $teks) -ForegroundColor Cyan
}
function Baik($teks) { Write-Host ("    OK   " + $teks) -ForegroundColor Green }
function Awas($teks) { Write-Host ("    AWAS " + $teks) -ForegroundColor Yellow }
function Mati($teks) {
    Write-Host ("    GAGAL " + $teks) -ForegroundColor Red
    Write-Host ''
    Write-Host 'Pemasangan dihentikan. Tidak ada yang diubah setelah titik ini.' -ForegroundColor Red
    exit 1
}

# Mengembalikan kode status HTTP berapa pun, termasuk 4xx dan 5xx. PowerShell 5.1 melempar
# exception pada status non-2xx, jadi kodenya harus dipungut dari exception. Tanpa ini,
# balasan 401 yang justru kita harapkan malah terbaca sebagai kegagalan.
function KodeHttp($url, $metode, $isi) {
    try {
        if ($isi) {
            $r = Invoke-WebRequest -Uri $url -Method $metode -Body $isi -ContentType 'application/json' -UseBasicParsing -TimeoutSec 25 -ErrorAction Stop
        } else {
            $r = Invoke-WebRequest -Uri $url -Method $metode -UseBasicParsing -TimeoutSec 25 -ErrorAction Stop
        }
        return [int]$r.StatusCode
    } catch {
        $resp = $null
        try { $resp = $_.Exception.Response } catch { }
        if ($resp) { return [int]$resp.StatusCode }
        return -1
    }
}

$pakaiTerowongan = -not $TanpaTerowongan

Write-Host $batas
Write-Host 'PEMASANGAN n8n + Gotenberg + gerbang + terowongan - survey Digital 2026'
Write-Host ("Folder susunan : " + $Folder)
Write-Host ("Versi n8n      : " + $VersiN8n)
Write-Host ("Zona waktu     : " + $ZonaWaktu)
if ($pakaiTerowongan) {
    Write-Host ("Domain ngrok   : " + $(if ($DomainNgrok) { $DomainNgrok } else { '(belum diisi)' }))
} else {
    Write-Host 'Terowongan     : dimatikan lewat -TanpaTerowongan'
}
Write-Host $batas

# --------------------------------------------------------------- 1. Prasyarat
Judul 'Memeriksa Docker'
if ($HanyaTulisBerkas) {
    Awas 'Mode hanya-tulis-berkas: seluruh pemeriksaan Docker dan penyalaan dilewati.'
} else {
    if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
        Mati 'Perintah "docker" tidak ditemukan. Pasang WSL2 dan Docker Desktop lebih dulu, lihat runbook bagian 02.'
    }
    try {
        $serverVersi = (docker version --format '{{.Server.Version}}' 2>$null)
    } catch {
        $serverVersi = ''
    }
    if (-not $serverVersi) {
        Mati 'Docker terpasang tetapi mesinnya belum menyala. Buka Docker Desktop, tunggu statusnya hijau, lalu jalankan skrip ini lagi.'
    }
    Baik ('mesin Docker menyala, versi ' + $serverVersi)

    $osType = (docker version --format '{{.Server.Os}}' 2>$null)
    if ($osType -and $osType -ne 'linux') {
        Mati ('Docker sedang memakai container ' + $osType + '. Seluruh image proyek ini hanya tersedia untuk Linux. Ganti lewat menu "Switch to Linux containers".')
    }
    Baik 'Docker memakai container Linux'
}

# ---------------------------------------------------- 2. Kelengkapan terowongan
Judul 'Memeriksa kelengkapan terowongan'
if ($pakaiTerowongan) {
    if (-not $DomainNgrok) {
        Mati 'Domain ngrok belum diisi. Pesan satu domain statis di dasbor ngrok, lalu jalankan ulang dengan -DomainNgrok <nama>.ngrok-free.app. Untuk memasang tanpa terowongan lebih dulu, tambahkan -TanpaTerowongan.'
    }
    if ($DomainNgrok -match '^https?://') {
        Mati 'Isi -DomainNgrok cukup namanya saja, tanpa https:// di depan.'
    }
    if ((-not $TokenNgrok) -and (-not (Test-Path (Join-Path $Folder '.env')))) {
        Mati 'Authtoken ngrok belum diisi dan belum pernah tersimpan. Salin dari dasbor ngrok, lalu jalankan ulang dengan -TokenNgrok <token>.'
    }
    Baik ('domain terisi: ' + $DomainNgrok)

    # Diperiksa sebelum apa pun dinyalakan. Jaringan kantor yang memblokir ngrok membuat
    # seluruh sisa pemasangan sia-sia, dan lebih baik ketahuan sekarang daripada setelah
    # kredensial Google terpasang.
    if ($HanyaTulisBerkas) {
        Awas 'uji jangkauan ngrok TIDAK dijalankan dalam mode hanya-tulis-berkas'
    } else {
        $jangkau = $false
        try {
            $jangkau = (Test-NetConnection -ComputerName 'connect.ngrok-agent.com' -Port 443 -InformationLevel Quiet -WarningAction SilentlyContinue)
        } catch { }
        if ($jangkau) {
            Baik 'connect.ngrok-agent.com:443 terjangkau'
        } else {
            Mati 'connect.ngrok-agent.com:443 tidak terjangkau. Jaringan kantor memblokir ngrok, atau proxy belum diisi di Docker Desktop. Baca bagian Rencana cadangan pada panduan sebelum melanjutkan.'
        }
    }
} else {
    Awas 'Dipasang tanpa terowongan. Webhook dari Apps Script belum akan bisa masuk.'
}

# ------------------------------------------------------------ 3. Folder kerja
Judul 'Menyiapkan folder susunan'
if (-not (Test-Path $Folder)) {
    New-Item -ItemType Directory -Force -Path $Folder | Out-Null
    Baik ('folder dibuat: ' + $Folder)
} else {
    Baik ('folder sudah ada: ' + $Folder)
}

# ------------------------------------------------------------ 4. Kunci dan token
# Dikerjakan sebelum menulis compose, supaya kunci yang sudah ada dipastikan terbaca lebih
# dulu. Kunci enkripsi lama selalu dipertahankan apa adanya.
Judul 'Menyiapkan kunci enkripsi dan authtoken'
$envPath = Join-Path $Folder '.env'
$kunci = ''
$token = $TokenNgrok

if (Test-Path $envPath) {
    foreach ($baris in (Get-Content $envPath)) {
        if ($baris -match '^\s*N8N_ENCRYPTION_KEY\s*=\s*(.+?)\s*$') { $kunci = $Matches[1] }
        if ($baris -match '^\s*NGROK_AUTHTOKEN\s*=\s*(.+?)\s*$') {
            if (-not $token) { $token = $Matches[1] }
        }
    }
    if (-not $kunci) {
        Mati '.env sudah ada tetapi N8N_ENCRYPTION_KEY tidak terbaca di dalamnya. Jangan biarkan skrip membuat kunci baru; perbaiki berkasnya dulu, karena kunci yang salah membuat seluruh kredensial tersimpan tidak dapat dibuka.'
    }
    Baik 'kunci enkripsi lama terbaca dan dipertahankan'
} else {
    # Diambil satu per satu supaya karakter boleh berulang. "Get-Random -Count 48" atas
    # himpunan 36 karakter mengambil TANPA pengulangan, jadi hasilnya mentok 36 karakter
    # dan tidak pernah ada huruf yang muncul dua kali.
    $abjad = [char[]](([char]'0'..[char]'9') + ([char]'a'..[char]'z'))
    $kunci = -join (1..48 | ForEach-Object { $abjad | Get-Random })
    Baik ('kunci enkripsi baru dibuat, ' + $kunci.Length + ' karakter')
}

$isiEnv = @("N8N_ENCRYPTION_KEY=" + $kunci)
if ($pakaiTerowongan) {
    if (-not $token) { Mati 'Authtoken ngrok tidak ada, baik dari parameter maupun dari .env yang lama.' }
    $isiEnv += ("NGROK_AUTHTOKEN=" + $token)
}
Set-Content -Path $envPath -Value $isiEnv -Encoding ascii
Baik ('.env ditulis: ' + $envPath)

Write-Host ''
Write-Host '    ====================== PENTING ======================' -ForegroundColor Yellow
Write-Host '    Salin isi berkas .env ke penyimpanan rahasia kantor,' -ForegroundColor Yellow
Write-Host '    sebelum melanjutkan. Cadangan basis data tanpa kunci' -ForegroundColor Yellow
Write-Host '    enkripsi ini tidak ada gunanya sama sekali.' -ForegroundColor Yellow
Write-Host '    Jangan menyimpannya di folder proyek atau di Desktop.' -ForegroundColor Yellow
Write-Host '    ====================================================' -ForegroundColor Yellow

# --------------------------------------------------- 5. Berkas gerbang penyaring
Judul 'Menulis Caddyfile'
# Gerbang ini satu-satunya yang menghadap terowongan. Hanya jalur webhook yang diteruskan;
# halaman masuk n8n tidak pernah keluar dari komputer ini.
$caddy = @"
{
	admin off
	auto_https off
}

:8080 {
	@webhook path $JalurWebhook

	handle @webhook {
		reverse_proxy n8n:5678
	}

	handle {
		respond "tidak ada di sini" 404
	}
}
"@
Set-Content -Path (Join-Path $Folder 'Caddyfile') -Value $caddy -Encoding ascii
Baik ('Caddyfile ditulis, yang diteruskan hanya ' + $JalurWebhook)

# --------------------------------------------------- 6. Berkas docker-compose
Judul 'Menulis docker-compose.yml'
$port = if ($BukaKeJaringan) { '5678:5678' } else { '127.0.0.1:5678:5678' }
if ($BukaKeJaringan) {
    Awas 'Halaman n8n akan dapat dibuka dari komputer lain di jaringan kantor. Pastikan kata sandi pemilik kuat.'
}

# N8N_EDITOR_BASE_URL sengaja tetap localhost supaya alamat balikan OAuth Google menunjuk ke
# localhost, bukan ke alamat publik. WEBHOOK_URL yang mengurus alamat webhook produksi yang
# ditampilkan n8n.
$barisPublik = ''
if ($pakaiTerowongan) {
    $barisPublik = "      - WEBHOOK_URL=https://$DomainNgrok/" + [Environment]::NewLine
}

$layananTerowongan = ''
if ($pakaiTerowongan) {
    $layananTerowongan = @"

  gerbang:
    image: caddy:2-alpine
    restart: unless-stopped
    depends_on:
      - n8n
    volumes:
      - ./Caddyfile:/etc/caddy/Caddyfile:ro
    networks:
      - luar

  terowongan:
    image: ngrok/ngrok:latest
    restart: unless-stopped
    depends_on:
      - gerbang
    command: http --url=https://$DomainNgrok gerbang:8080
    environment:
      - NGROK_AUTHTOKEN=`${NGROK_AUTHTOKEN}
    networks:
      - luar
"@
}

$compose = @"
services:
  n8n:
    image: n8nio/n8n:$VersiN8n
    restart: unless-stopped
    ports:
      - "$port"
    environment:
      - GENERIC_TIMEZONE=$ZonaWaktu
      - TZ=$ZonaWaktu
      - N8N_HOST=localhost
      - N8N_PORT=5678
      - N8N_PROTOCOL=http
      - N8N_SECURE_COOKIE=false
      - N8N_EDITOR_BASE_URL=http://localhost:5678/
$barisPublik      - N8N_ENCRYPTION_KEY=`${N8N_ENCRYPTION_KEY}
    volumes:
      - n8n_data:/home/node/.n8n
    networks:
      - luar
      - render

  gotenberg:
    image: gotenberg/gotenberg:8
    restart: unless-stopped
    mem_limit: 512m
    networks:
      - render
$layananTerowongan

volumes:
  n8n_data:

networks:
  luar:
  render:
    internal: true
"@
Set-Content -Path (Join-Path $Folder 'docker-compose.yml') -Value $compose -Encoding utf8
Baik 'docker-compose.yml ditulis'

if ($HanyaTulisBerkas) {
    Write-Host ''
    Write-Host $batas
    Write-Host 'BERKAS DITULIS. Tidak ada layanan yang disentuh.' -ForegroundColor Green
    Write-Host $batas
    Write-Host ''
    Write-Host 'Periksa isinya, lalu jalankan ulang tanpa -HanyaTulisBerkas untuk menyalakan:'
    Write-Host ('  ' + (Join-Path $Folder 'docker-compose.yml'))
    Write-Host ('  ' + (Join-Path $Folder 'Caddyfile'))
    Write-Host ('  ' + (Join-Path $Folder '.env'))
    Write-Host ''
    exit 0
}

# ------------------------------------------------------------- 7. Menyalakan
Judul 'Mengunduh image dan menyalakan layanan'
Push-Location $Folder
try {
    docker compose up -d
    if ($LASTEXITCODE -ne 0) { Mati 'docker compose up gagal. Baca pesan di atas; penyebab tersering adalah proxy kantor yang belum diisi di Docker Desktop.' }
    Baik 'seluruh layanan diminta menyala'

    # ------------------------------------------------------- 8. Pembuktian
    Judul 'Membuktikan hasilnya'

    Start-Sleep -Seconds 8
    $ps = (docker compose ps --format '{{.Service}} {{.State}}' 2>$null) -join '; '
    Write-Host ('    status: ' + $ps)
    $wajib = @('n8n', 'gotenberg')
    if ($pakaiTerowongan) { $wajib += @('gerbang', 'terowongan') }
    foreach ($svc in $wajib) {
        if ($ps -notmatch ($svc + '\s+running')) {
            Mati ('Layanan ' + $svc + ' tidak berstatus running. Jalankan "docker compose logs ' + $svc + '" untuk melihat sebabnya.')
        }
    }
    Baik ('seluruh layanan berstatus running: ' + ($wajib -join ', '))

    # Sambungan n8n ke Gotenberg. Seluruh pembuatan PDF bergantung pada ini, jadi diperiksa
    # sungguhan lewat permintaan HTTP, bukan disimpulkan dari status container.
    $cekSehat = 'require("http").get("http://gotenberg:3000/health",function(r){console.log("HTTP "+r.statusCode);process.exit(r.statusCode===200?0:1)}).on("error",function(e){console.log("GAGAL "+e.message);process.exit(1)})'
    $hasil = (docker compose exec -T n8n node -e $cekSehat 2>&1) -join ' '
    if ($LASTEXITCODE -ne 0) {
        Mati ('n8n tidak dapat menghubungi Gotenberg lewat jaringan dalam. Balasan: ' + $hasil)
    }
    Baik ('n8n menghubungi Gotenberg: ' + $hasil.Trim())

    # Zona waktu. Salah zona membuat jadwal berjalan pada jam yang keliru tanpa error.
    $offset = ((docker compose exec -T n8n date +%z 2>$null) -join '').Trim()
    if ($offset -eq '+0800') {
        Baik ('zona waktu container benar: ' + $offset + ' (WITA)')
    } else {
        Mati ('zona waktu container ' + $offset + ', seharusnya +0800. Periksa TZ dan GENERIC_TIMEZONE di docker-compose.yml.')
    }
}
finally {
    Pop-Location
}

# ------------------------------------------------- 9. Pembuktian sisi internet
if ($pakaiTerowongan) {
    Judul 'Membuktikan jalur publik'

    $alamatWebhook = 'https://' + $DomainNgrok + $JalurWebhook
    $alamatAkar = 'https://' + $DomainNgrok + '/'

    # Terowongan butuh waktu mendaftar ke ngrok. Dicoba berulang, bukan sekali lalu menyerah.
    $kode = -1
    for ($i = 1; $i -le 10; $i++) {
        $kode = KodeHttp $alamatWebhook 'POST' '{}'
        if ($kode -ne -1) { break }
        Write-Host ('    menunggu terowongan naik, percobaan ' + $i + ' dari 10')
        Start-Sleep -Seconds 6
    }

    if ($kode -eq -1) {
        Mati ('Alamat publik tidak menjawab sama sekali. Jalankan "docker compose logs terowongan". Bila lognya mengeluh pada tanda --url, ubah perintah layanan terowongan menjadi: http --domain=' + $DomainNgrok + ' gerbang:8080')
    }
    if ($kode -eq 404) {
        Mati ('Alamat publik menjawab 404. Gerbang tidak meneruskan ke n8n. Periksa jalur pada Caddyfile, harus persis ' + $JalurWebhook)
    }
    if ($kode -ne 401) {
        Mati ('Alamat webhook menjawab ' + $kode + ', seharusnya 401. Yang diharapkan penolakan, karena header auth memang sengaja tidak dikirim. Kode lain berarti ada yang tidak pada tempatnya; jangan lanjut sebelum jelas sebabnya.')
    }
    Baik 'webhook publik menjawab 401 tanpa header auth, persis seperti seharusnya'

    $kodeAkar = KodeHttp $alamatAkar 'GET' $null
    if ($kodeAkar -ne 404) {
        Mati ('Halaman akar menjawab ' + $kodeAkar + ', seharusnya 404. Bila yang muncul halaman masuk n8n, panel administrasi sedang terbuka ke seluruh internet. HENTIKAN, perbaiki Caddyfile, lalu jalankan ulang.')
    }
    Baik 'halaman akar menjawab 404, editor n8n tidak terbuka ke internet'
}

# ---------------------------------------------------------- 10. Langkah manual
Write-Host ''
Write-Host $batas
Write-Host 'SELESAI. Layanan hidup dan terbukti saling terhubung.' -ForegroundColor Green
if ($pakaiTerowongan) {
    Write-Host ('Alamat webhook: https://' + $DomainNgrok + $JalurWebhook) -ForegroundColor Green
}
Write-Host $batas
Write-Host ''
Write-Host 'Yang masih harus dikerjakan dengan tangan, ikuti PANDUAN-BESOK.md:'
Write-Host '  1. Salin spreadsheet dan project Apps Script ke akun mentor'
Write-Host '  2. Buka http://localhost:5678 lalu buat akun pemilik'
Write-Host '  3. Buat kredensial Google Sheets, Drive, dan Gmail'
Write-Host '  4. Impor workflow dan ganti seluruh REPLACE_WITH_...'
Write-Host '  5. Isi CONFIG pada spreadsheet salinan'
Write-Host '  6. Arahkan SURVEY_N8N_WEBHOOK_URL ke alamat di atas'
Write-Host '  7. Uji asap dan verifikasi dari empat sumber'
Write-Host ''
Write-Host 'Perintah yang sering dipakai sesudah ini:'
Write-Host ("  cd " + $Folder)
Write-Host '  docker compose ps                 # status seluruh layanan'
Write-Host '  docker compose logs -f n8n        # membaca log n8n'
Write-Host '  docker compose logs terowongan    # bila alamat publik bermasalah'
Write-Host '  docker compose restart n8n        # menyalakan ulang n8n saja'
Write-Host ''
