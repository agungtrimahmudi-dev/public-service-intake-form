<#
    Audit kesiapan komputer kantor untuk menjalankan n8n dan Gotenberg.

    Dijalankan sendiri oleh pemasang di komputer sasaran, lalu seluruh keluarannya
    disalin dan dikirimkan kembali untuk diperiksa. Skrip ini hanya membaca; tidak
    memasang, mengubah, atau menghapus apa pun.

    Cara menjalankan:
        powershell -ExecutionPolicy Bypass -File audit-komputer-kantor.ps1

    Sebagian pemeriksaan menuntut hak administrator. Bila dijalankan tanpa hak itu,
    barisnya ditandai "perlu admin" dan sisanya tetap berjalan.
#>

$ErrorActionPreference = 'Continue'
$batas = '-' * 62

function Tulis($label, $nilai) {
    Write-Output ($label.PadRight(30) + ': ' + $nilai)
}

Write-Output $batas
Write-Output 'AUDIT KOMPUTER KANTOR - survey Digital 2026'
Write-Output ('Dijalankan ' + (Get-Date -Format 'yyyy-MM-dd HH:mm:ss') + ' zona ' + [System.TimeZoneInfo]::Local.Id)
Write-Output $batas

# --- Identitas dan sistem operasi -------------------------------------------
$os = Get-CimInstance Win32_OperatingSystem
$cs = Get-CimInstance Win32_ComputerSystem
Tulis 'Nama komputer' $env:COMPUTERNAME
Tulis 'Pengguna' $env:USERNAME
Tulis 'Windows' ($os.Caption + ' build ' + $os.BuildNumber)
Tulis 'Arsitektur' $os.OSArchitecture

$adm = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
Tulis 'Sesi ini administrator' $(if ($adm) { 'YA' } else { 'TIDAK' })

# --- Perangkat keras ---------------------------------------------------------
$cpu = Get-CimInstance Win32_Processor | Select-Object -First 1
Tulis 'CPU' ($cpu.Name.Trim() + ' (' + $cpu.NumberOfCores + ' core)')
Tulis 'RAM terpasang' ([math]::Round($cs.TotalPhysicalMemory / 1GB, 1).ToString() + ' GB')
Tulis 'RAM bebas saat ini' ([math]::Round($os.FreePhysicalMemory / 1MB, 1).ToString() + ' GB')
$c = Get-PSDrive C
Tulis 'Disk C bebas' ([math]::Round($c.Free / 1GB, 1).ToString() + ' GB dari ' + [math]::Round(($c.Free + $c.Used) / 1GB, 1).ToString() + ' GB')

# --- Virtualisasi, syarat mati bagi Docker -----------------------------------
Tulis 'Virtualisasi firmware' $cpu.VirtualizationFirmwareEnabled
Tulis 'Hypervisor aktif' $cs.HypervisorPresent
foreach ($fitur in @('VirtualMachinePlatform', 'Microsoft-Windows-Subsystem-Linux')) {
    if ($adm) {
        try {
            $f = Get-WindowsOptionalFeature -Online -FeatureName $fitur -ErrorAction Stop
            Tulis ('Fitur ' + $fitur) $f.State
        } catch {
            Tulis ('Fitur ' + $fitur) 'tidak terbaca'
        }
    } else {
        Tulis ('Fitur ' + $fitur) 'perlu admin'
    }
}

# --- WSL dan Docker ----------------------------------------------------------
$wsl = Get-Command wsl -ErrorAction SilentlyContinue
if ($wsl) {
    $distro = ''
    try { $distro = ((wsl -l -q 2>$null) -join ', ').Trim() } catch { }
    if ($distro) { Tulis 'Distro WSL' $distro } else { Tulis 'Distro WSL' 'wsl.exe ada, distro belum dipasang' }
} else {
    Tulis 'Distro WSL' 'wsl.exe tidak ada'
}

$mesinJalan = $false
$dockerCli = Get-Command docker -ErrorAction SilentlyContinue
if ($dockerCli) {
    $v = ''
    try { $v = (docker --version) } catch { }
    Tulis 'Docker CLI' $v
    try {
        $info = docker info --format '{{.ServerVersion}} / {{.OSType}}' 2>$null
        if ($info) { $mesinJalan = $true; Tulis 'Mesin Docker' $info } else { Tulis 'Mesin Docker' 'CLI ada tetapi mesin belum menyala' }
    } catch { Tulis 'Mesin Docker' 'CLI ada tetapi mesin belum menyala' }
} else {
    Tulis 'Docker CLI' 'BELUM ADA'
}

# Docker Desktop tidak selalu berada di Program Files, dan pada sebagian pemasangan
# berkasnya tidak terbaca sama sekali. Satu jalur berkas saja menghasilkan laporan
# "belum terpasang" pada komputer yang Docker-nya justru sedang melayani.
$ddJalur = @(
    (Join-Path $env:ProgramFiles 'Docker\Docker\Docker Desktop.exe'),
    (Join-Path ${env:ProgramFiles(x86)} 'Docker\Docker\Docker Desktop.exe'),
    (Join-Path $env:LOCALAPPDATA 'Docker\Docker Desktop.exe')
) | Where-Object { $_ -and (Test-Path $_) }
$ddDistro = $false
try { $ddDistro = (((wsl -l -q 2>$null) -join ' ') -match 'docker-desktop') } catch { }
if ($ddJalur) {
    Tulis 'Docker Desktop' 'terpasang'
} elseif ($ddDistro -or $mesinJalan) {
    Tulis 'Docker Desktop' 'terpasang, terbaca dari distro WSL atau mesin yang melayani'
} else {
    Tulis 'Docker Desktop' 'belum terpasang'
}

# --- Jaringan keluar ---------------------------------------------------------
# Yang penting bukan "ada internet", melainkan ketiga tujuan ini terjangkau.
foreach ($tujuan in @('hub.docker.com', 'sheets.googleapis.com', 'gmail.googleapis.com', 'www.googleapis.com')) {
    $ok = $false
    try { $ok = (Test-NetConnection -ComputerName $tujuan -Port 443 -InformationLevel Quiet -WarningAction SilentlyContinue) } catch { }
    Tulis ('Jangkau ' + $tujuan) $(if ($ok) { 'bisa' } else { 'TIDAK BISA' })
}

$proxy = (Get-ItemProperty 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Internet Settings' -ErrorAction SilentlyContinue)
if ($proxy -and $proxy.ProxyEnable -eq 1) {
    Tulis 'Proxy sistem' ('AKTIF: ' + $proxy.ProxyServer)
} else {
    Tulis 'Proxy sistem' 'tidak aktif'
}

# --- Perilaku menyala --------------------------------------------------------
# Menentukan apakah pelaporan bisa jalan di luar jam kerja.
try {
    $skema = (powercfg /getactivescheme) -replace '.*\(', '' -replace '\).*', ''
    Tulis 'Skema daya aktif' $skema
} catch { Tulis 'Skema daya aktif' 'tidak terbaca' }
Tulis 'Nyala sejak' ($os.LastBootUpTime.ToString('yyyy-MM-dd HH:mm'))
Tulis 'Sudah menyala selama' ([math]::Round(((Get-Date) - $os.LastBootUpTime).TotalHours, 1).ToString() + ' jam')

Write-Output $batas
Write-Output 'PENILAIAN CEPAT'
Write-Output $batas

$halangan = @()
# Win32_Processor.VirtualizationFirmwareEnabled berbalik menjadi False begitu sebuah
# hypervisor mengambil alih perangkat kerasnya. Jadi flag itu hanya bermakna bila tidak ada
# hypervisor DAN mesin Docker tidak melayani. Tanpa dua syarat tambahan ini, komputer yang
# Docker-nya sudah jalan justru dilaporkan "virtualisasi mati di BIOS", dan pemasang dikirim
# menyalakan sesuatu yang sebenarnya sudah menyala.
$virtSiap = $cpu.VirtualizationFirmwareEnabled -or $cs.HypervisorPresent -or $mesinJalan
if (-not $virtSiap) { $halangan += 'Virtualisasi tampak mati. Nyalakan SVM atau VT-x di BIOS, lalu jalankan ulang audit ini.' }
if ((-not $cpu.VirtualizationFirmwareEnabled) -and $virtSiap) {
    Write-Output 'Catatan: VirtualizationFirmwareEnabled terbaca False karena hypervisor sudah aktif. Itu wajar, bukan masalah.'
}
if ([math]::Round($cs.TotalPhysicalMemory / 1GB, 1) -lt 8) { $halangan += 'RAM di bawah 8 GB. Pembuatan PDF berisiko gagal saat komputer sedang dipakai.' }
if ([math]::Round($c.Free / 1GB, 1) -lt 15) { $halangan += 'Disk bebas di bawah 15 GB. Image Docker saja memakan sekitar 2 GB.' }
if (-not $adm) { $halangan += 'Skrip ini dijalankan tanpa hak administrator, jadi status fitur Windows belum terbaca. Jalankan ulang sebagai administrator untuk melengkapinya.' }

if ($halangan.Count -eq 0) {
    Write-Output 'Tidak ada halangan yang terbaca. Lanjutkan ke bagian 02 runbook.'
} else {
    foreach ($h in $halangan) { Write-Output ('- ' + $h) }
}

Write-Output $batas
Write-Output 'Salin SELURUH keluaran di atas, dari baris pertama, lalu kirimkan untuk diperiksa.'
Write-Output 'Tidak ada kata sandi, kunci, atau data respondent di dalamnya.'
Write-Output $batas
