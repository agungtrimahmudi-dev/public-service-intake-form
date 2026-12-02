"""Membuat QR code dan poster cetak untuk tautan survei.

Menghasilkan tiga berkas sekaligus:
  <slug>.png     QR beresolusi tinggi, untuk ditempel di dokumen apa pun
  <slug>.svg     QR vektor, untuk dicetak besar tanpa pecah
  <slug>.html    poster siap cetak A5, tinggal Ctrl+P dari browser

QR yang dihasilkan langsung dibaca ulang oleh decoder yang berbeda dari pembuatnya. Kalau
hasil bacaannya tidak persis sama dengan URL yang diminta, berkasnya dihapus dan skrip
keluar dengan status gagal. QR yang tidak bisa dipindai tetapi terlihat baik-baik saja
adalah kegagalan yang paling mahal: baru ketahuan setelah dicetak dan ditempel.

Contoh:
    py tools/make_qr.py --url "https://script.google.com/macros/s/XXX/exec" --outdir qr

Butuh: pip install "qrcode[pil]" zxing-cpp
"""

import argparse
import html
import os
import sys

try:
    import qrcode
    import qrcode.image.svg
    from qrcode.constants import ERROR_CORRECT_Q
except ImportError:
    sys.exit('Modul qrcode belum terpasang. Jalankan: pip install "qrcode[pil]"')

try:
    import zxingcpp
    from PIL import Image
except ImportError:
    zxingcpp = None


POSTER = """<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="utf-8">
<title>{judul} — QR</title>
<style>
  @page {{ size: A5; margin: 12mm; }}
  * {{ box-sizing: border-box; }}
  body {{
    margin: 0; font-family: "Segoe UI", system-ui, Arial, sans-serif;
    color: #16202c; display: flex; justify-content: center;
  }}
  .kartu {{
    width: 128mm; padding: 10mm 8mm; text-align: center;
    border: 1.5px solid #dde3ec; border-radius: 6mm;
  }}
  .logo {{ height: 18mm; margin-bottom: 5mm; }}
  h1 {{ font-size: 17pt; color: #0f3057; margin: 0 0 1.5mm; line-height: 1.25; }}
  .organization {{ font-size: 10pt; color: #5a6675; margin: 0 0 6mm; }}
  .qr {{ width: 74mm; height: 74mm; display: block; margin: 0 auto 5mm; }}
  .ajakan {{ font-size: 13pt; font-weight: 600; margin: 0 0 2mm; }}
  .keterangan {{ font-size: 9.5pt; color: #5a6675; margin: 0 0 5mm; line-height: 1.5; }}
  .tautan {{
    font-size: 7.5pt; color: #5a6675; word-break: break-all;
    border-top: 1px dashed #dde3ec; padding-top: 3mm; margin: 0;
  }}
  @media screen {{
    body {{ background: #f4f6fa; padding: 20px; }}
    .kartu {{ background: #fff; }}
  }}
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
"""


def buat_png(url, path, ukuran_kotak=20, batas=4):
    qr = qrcode.QRCode(error_correction=ERROR_CORRECT_Q, box_size=ukuran_kotak, border=batas)
    qr.add_data(url)
    qr.make(fit=True)
    img = qr.make_image(fill_color='#0f3057', back_color='white').convert('RGB')
    img.save(path)
    return qr.version, img.size


def buat_svg(url, path, batas=4):
    factory = qrcode.image.svg.SvgPathImage
    qr = qrcode.QRCode(error_correction=ERROR_CORRECT_Q, border=batas, image_factory=factory)
    qr.add_data(url)
    qr.make(fit=True)
    qr.make_image().save(path)


def buat_poster(url, path, png_path, judul, organization, ajakan, keterangan, logo_svg):
    import base64
    with open(png_path, 'rb') as f:
        qr_b64 = base64.b64encode(f.read()).decode('ascii')

    logo = ''
    if logo_svg and os.path.exists(logo_svg):
        with open(logo_svg, 'rb') as f:
            logo_b64 = base64.b64encode(f.read()).decode('ascii')
        logo = ('<img class="logo" src="data:image/svg+xml;base64,' + logo_b64 +
                '" alt="Lambang government statistical office">')

    with open(path, 'w', encoding='utf-8') as f:
        f.write(POSTER.format(
            judul=html.escape(judul), organization=html.escape(organization),
            ajakan=html.escape(ajakan), keterangan=html.escape(keterangan),
            url=html.escape(url), qr_b64=qr_b64, logo=logo))


def verifikasi(png_path, url):
    """Baca ulang QR dengan decoder lain. Mengembalikan teks hasil baca, atau None."""
    if zxingcpp is None:
        return None
    hasil = zxingcpp.read_barcodes(Image.open(png_path))
    if not hasil:
        return ''
    return hasil[0].text


def main():
    ap = argparse.ArgumentParser(description='Membuat QR code dan poster cetak.')
    ap.add_argument('--url', required=True, help='Tautan yang dikodekan ke dalam QR')
    ap.add_argument('--outdir', default='qr', help='Folder keluaran')
    ap.add_argument('--slug', default='survei-qr', help='Nama dasar berkas keluaran')
    ap.add_argument('--judul', default='user-needs survey 2026')
    ap.add_argument('--organization', default='government statistical office Kota Sample City')
    ap.add_argument('--ajakan', default='Pindai untuk mengisi survei')
    ap.add_argument('--keterangan',
                    default='Pengisian sekitar 5-10 menit. Jawaban Bapak/Ibu dijamin '
                            'kerahasiaannya sesuai UU No. 16 Tahun 1997 tentang Statistik.')
    ap.add_argument('--logo', default=os.path.join('assets', 'office-logo.svg'),
                    help='Lambang untuk poster; kosongkan untuk tanpa lambang')
    args = ap.parse_args()

    os.makedirs(args.outdir, exist_ok=True)
    png_path = os.path.join(args.outdir, args.slug + '.png')
    svg_path = os.path.join(args.outdir, args.slug + '.svg')
    html_path = os.path.join(args.outdir, args.slug + '.html')

    versi, ukuran = buat_png(args.url, png_path)
    buat_svg(args.url, svg_path)
    buat_poster(args.url, html_path, png_path, args.judul, args.organization,
                args.ajakan, args.keterangan, args.logo)

    terbaca = verifikasi(png_path, args.url)
    if terbaca is None:
        print('PERINGATAN: zxing-cpp tidak terpasang, QR tidak diverifikasi ulang.',
              file=sys.stderr)
    elif terbaca != args.url:
        for p in (png_path, svg_path, html_path):
            if os.path.exists(p):
                os.remove(p)
        print('GAGAL: QR terbaca sebagai ' + repr(terbaca) +
              ', bukan URL yang diminta. Berkas dihapus.', file=sys.stderr)
        return 1

    print('QR versi %d, %dx%d piksel' % (versi, ukuran[0], ukuran[1]))
    print('  ' + png_path)
    print('  ' + svg_path)
    print('  ' + html_path)
    if terbaca is not None:
        print('Diverifikasi: hasil pindai sama persis dengan URL yang diminta.')
    return 0


if __name__ == '__main__':
    sys.exit(main())
