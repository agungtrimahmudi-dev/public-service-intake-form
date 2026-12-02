# Menjalankan susunan pelaporan survey form 2026 di komputer kantor

Tiga berkas, satu folder, satu perintah. Yang disunting hanya `.env`; `docker-compose.yml`
dan `Caddyfile` tidak perlu disentuh sama sekali.

## Apa yang dinyalakan

| Layanan | Perannya | Terlihat dari luar |
|---|---|---|
| `n8n` | menjalankan workflow pelaporan | tidak, hanya `127.0.0.1:5678` |
| `gotenberg` | mengubah HTML jadi PDF | tidak, jaringan internal tanpa port |
| `gerbang` | penyaring jalur, Caddy | tidak langsung, hanya lewat terowongan |
| `terowongan` | agen ngrok, memegang domain statis | ya, satu alamat saja |

Yang terbuka ke internet cuma `POST /webhook/survey-2026-uat-report`. Segala alamat lain
dibalas 404, termasuk halaman masuk n8n — itu panel administrasi dan tidak boleh terjangkau
dari luar.

## Prasyarat

Docker Desktop terpasang, menyala, dan memakai container Linux. Periksa dengan:

```
docker version --format "{{.Server.Version}} {{.Server.Os}}"
```

Harus menyebut sebuah versi dan kata `linux`. Kalau perintahnya menggantung atau kosong,
mesin Dockernya belum menyala.

---

## 1. Buat foldernya dan salin tiga berkas

```
C:\survey form\n8n\
  docker-compose.yml
  Caddyfile
  .env
```

`docker-compose.yml` dan `Caddyfile` disalin apa adanya dari flashdisk. `.env` dibuat pada
langkah berikutnya.

## 2. Siapkan .env

Salin `env.contoh` menjadi `.env` di folder yang sama, lalu isi ketiga nilainya.

**PowerShell**

```powershell
cd C:\survey form\n8n
Copy-Item env.contoh .env
notepad .env
```

**bash**

```bash
cd /c/survey form/n8n
cp env.contoh .env
```

## 3. Buat kunci enkripsi

Dibuat sekali seumur hidup susunan ini. Menggantinya membuat seluruh kredensial Google yang
tersimpan di dalam n8n tidak dapat dibuka lagi, dan cadangan basis data tanpa kunci ini tidak
ada gunanya.

**PowerShell**

```powershell
-join (1..48 | ForEach-Object { '0123456789abcdefghijklmnopqrstuvwxyz'[(Get-Random -Maximum 36)] })
```

**bash**

```bash
LC_ALL=C tr -dc 'a-z0-9' < /dev/urandom | head -c 48; echo
```

Tempel hasilnya ke `N8N_ENCRYPTION_KEY=` di `.env`, lalu **salin juga ke penyimpanan rahasia
kantor**, di luar komputer ini. Jangan ke Desktop, jangan ke folder proyek.

Isi juga `NGROK_DOMAIN` (tanpa `https://` di depan) dan `NGROK_AUTHTOKEN` dari dasbor ngrok.

## 4. Nyalakan

```
docker compose up -d
```

Berjalan sama di PowerShell maupun bash. Unduhan pertama memakan beberapa menit.

Bila salah satu nilai `.env` masih kosong, perintah ini **berhenti** dan menyebut nama
nilainya. Itu memang disengaja — lebih baik gagal terang-terangan daripada menyalakan susunan
setengah jadi yang baru ketahuan rusak saat ada respondent mengisi.

---

## 5. Buktikan, lima hal

Jangan lanjut ke pemasangan n8n sebelum kelimanya lulus. Semuanya bisa gagal; itu gunanya.

### a. Keempat layanan hidup

```
docker compose ps
```

Keempatnya harus berstatus `running`. Yang berstatus `restarting` berarti mati berulang —
baca sebabnya dengan `docker compose logs <nama layanan>`.

### b. n8n dapat menghubungi Gotenberg

Seluruh pembuatan PDF bergantung pada sambungan ini, jadi diperiksa sungguhan lewat
permintaan HTTP, bukan disimpulkan dari status container.

```
docker compose exec -T n8n node -e 'require("http").get("http://gotenberg:3000/health",r=>{console.log("HTTP "+r.statusCode);process.exit(r.statusCode===200?0:1)}).on("error",e=>{console.log("GAGAL "+e.message);process.exit(1)})'
```

Harus mencetak `HTTP 200`.

### c. Zona waktunya benar

```
docker compose exec -T n8n date +%z
```

Harus `+0800`. Zona yang salah membuat stempel waktu PDF dan jadwal meleset berjam-jam tanpa
pernah memunculkan pesan galat.

### d. Webhook publik menjawab 401

Dipanggil tanpa header auth, jadi penolakan adalah jawaban yang benar. Yang dibuktikan di
sini: terowongan hidup, gerbang meneruskan, dan n8n menerima.

**PowerShell**

```powershell
$dom = '<isi NGROK_DOMAIN>'
try {
  [int](Invoke-WebRequest "https://$dom/webhook/survey-2026-uat-report" -Method POST -Body '{}' `
        -ContentType 'application/json' -UseBasicParsing).StatusCode
} catch { [int]$_.Exception.Response.StatusCode }
```

**bash**

```bash
DOM='<isi NGROK_DOMAIN>'
curl -s -o /dev/null -w '%{http_code}\n' -X POST -H 'Content-Type: application/json' \
     -d '{}' "https://$DOM/webhook/survey-2026-uat-report"
```

- `401` — benar, lanjut.
- `404` — gerbang tidak meneruskan. Jalur pada `Caddyfile` harus persis
  `/webhook/survey-2026-uat-report`.
- tidak menjawab sama sekali — baca `docker compose logs terowongan`. Bila lognya mengeluh
  pada tanda `--url`, agen ngrok pada image itu masih versi lama; ganti `--url=https://...`
  menjadi `--domain=...` pada layanan `terowongan`.

### e. Halaman akar menjawab 404

Ini pemeriksaan yang paling penting dan paling sering dilewat.

**PowerShell**

```powershell
try { [int](Invoke-WebRequest "https://$dom/" -UseBasicParsing).StatusCode }
catch { [int]$_.Exception.Response.StatusCode }
```

**bash**

```bash
curl -s -o /dev/null -w '%{http_code}\n' "https://$DOM/"
```

Harus `404`. **Bila yang muncul halaman masuk n8n, hentikan semuanya** — panel administrasi
sedang terbuka ke seluruh internet. Periksa `Caddyfile`, pastikan `docker compose ps`
menunjukkan `gerbang` hidup, dan pastikan terowongan menunjuk `gerbang:8080`, bukan
`n8n:5678`.

Ulangi pemeriksaan ini sekali lagi dari HP dengan data seluler, WiFi kantor dimatikan.
Jaringan kantor kadang menjawab berbeda dari internet luar.

---

## Perintah harian

```
docker compose ps                  # status keempat layanan
docker compose logs -f n8n         # membaca log n8n
docker compose logs terowongan     # bila alamat publik bermasalah
docker compose restart n8n         # menyalakan ulang n8n saja
docker compose down                # mematikan, data tetap aman di volume
docker compose up -d               # menyalakan lagi
```

`docker compose down` **tidak** menghapus data; workflow dan kredensial tinggal di volume
`n8n_data`. Yang menghapus data adalah `docker compose down -v`, dan tanda `-v` itu tidak
pernah dibutuhkan di sini.

## Mencadangkan

```powershell
New-Item -ItemType Directory -Force C:\survey form\backup | Out-Null
docker run --rm -v n8n_n8n_data:/data -v "C:/survey form/backup:/backup" `
  alpine tar czf "/backup/n8n-$(Get-Date -Format yyyyMMdd).tar.gz" -C /data .
Get-ChildItem C:\survey form\backup | Select-Object Name,Length,LastWriteTime
```

Perhatikan tanda kutip dan garis miring maju pada jalur Windows. Tanpa kutip, PowerShell
membaca titik dua pada `C:\` sebagai pemisah dan perintahnya gagal dengan pesan yang
menyesatkan.

Nama volume mengikuti nama folder susunan: folder `n8n` menghasilkan `n8n_n8n_data`. Pastikan
dengan `docker volume ls` bila perintah di atas mengeluh volumenya tidak ditemukan.

Cadangan itu tidak ada gunanya tanpa kunci enkripsi dari `.env`. Simpan keduanya, di tempat
yang berbeda.
