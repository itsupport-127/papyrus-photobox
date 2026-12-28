# Format Tema Papyrus

Tema = **kulit** aplikasi per event. Yang bisa diganti: warna, font, dan gambar. Yang TIDAK bisa diganti (dan tidak perlu): posisi, ukuran, dan urutan elemen. Semuanya tetap, jadi desain apa pun tidak akan menggeser tata letak, di layar landscape, portrait, maupun square.

## Cara kerja (3 langkah)
1. Admin > **Tema** > **Unduh paket contoh** (isinya tema Papyrus bawaan, sudah memakai nama berkas yang benar).
2. Desainer mengganti isi berkas. **Nama berkas jangan diubah.** Berkas yang tidak diganti boleh dihapus (otomatis memakai bawaan). Zip ulang.
3. Admin > **Tema** > **Impor paket (.zip)** > baca peringatan > **Simpan**. Tombol **Bawaan** / **Kembalikan semua ke bawaan** selalu bisa dipakai.

## Isi paket
```
theme.json            nama + warna
images/<nama>.png     gambar per slot (tabel di bawah)
fonts/<peran>.woff2   title / script / body / mono  (.woff2, .woff, .ttf, .otf)
```

Contoh `theme.json`:
```json
{ "format": 1, "name": "Wedding Dina & Raka",
  "colors": { "primary": "#1A7F5A", "cream": "#FFF8E7", "paper": "#E3F1E8", "ink": "#0E4D36" } }
```
Warna harus `#RRGGBB`. Warna yang tidak ditulis = warna Papyrus.

## Warna
| Id | Nama | Dipakai untuk | Bawaan |
|---|---|---|---|
| `primary` | Merah utama | Tombol, pita, bingkai, angka timer | `#C12128` |
| `primaryDeep` | Merah tua | Peringatan timer & teks error pada tombol | `#8E1217` |
| `primarySoft` | Merah muda | Isi kotak foto di sesi foto | `#D9444B` |
| `cream` | Krem | Teks di atas merah, isi panel, dan isi tombol "Tidak" / "Tidak Setuju" | `#F2EADE` |
| `paper` | Kertas | Latar baki, kotak teks (Izin foto, Ketentuan, QR), kartu | `#EAE5D3` |
| `ink` | Cokelat tinta | Teks harga & isi kotak input | `#7A2E2A` |
| `error` | Merah error | Pesan kesalahan | `#A3201F` |
| `shadow` | Warna bayangan | Bayangan lembut di bawah panel & tombol | `#3C0A0A` |

## Font
| Peran | Dipakai untuk | Bawaan |
|---|---|---|
| `title` | Judul, tombol, angka hitung mundur, harga (bawaan: Instrument Serif) | |
| `script` | Teks "Scan here" / ucapan di layar hasil (bawaan: Yellowtail) | |
| `body` | Teks kecil, formulir, admin (bawaan: Plus Jakarta Sans) | |
| `mono` | Kode unduh, harga kecil, timer (bawaan: Space Mono) | |

Catatan font: tata letak dibuat untuk Instrument Serif yang **sempit**. Font yang jauh lebih lebar membuat teks tombol/pil bisa terpotong. Pilih font yang lebarnya mirip, lalu **uji di 3 bentuk layar**. Pastikan lisensi font mengizinkan dipasang di aplikasi.

## Gambar (slot)
Rasio (lebar:tinggi) HARUS sama dengan acuan; ukuran lebih besar boleh (lebih tajam), lebih kecil dari ±60% acuan akan diberi peringatan "buram". Admin memberi peringatan bila rasio meleset, tetapi tetap bisa disimpan.

| Berkas (images/…) | Slot | Acuan (px) | Jenis | Dipakai untuk |
|---|---|---|---|---|
| `bg.jpg` | Kain latar semua layar | 2000×1292 | JPG/PNG | Latar seluruh layar kiosk (kain kotak-kotak). |
| `lace.png` | Renda ulang (layar Mulai) (diulang) | 1830×304 | PNG transparan | Renda di atas & bawah layar Mulai; diulang ke samping, jadi tepi kiri & kanan harus nyambung. |
| `top.png` | Renda atas | 2200×166 | PNG transparan | Pita renda di tepi atas layar-layar pilih/edit. |
| `bottom.png` | Renda bawah | 2200×181 | PNG transparan | Pita renda di tepi bawah layar-layar pilih/edit. |
| `grain.jpg` | Tekstur butiran (diulang) | 600×600 | JPG/PNG | Tekstur halus yang diulang di layar hasil. |
| `start-button.png` | Tombol Mulai | 1331×468 | PNG transparan | Tombol besar di layar Mulai. |
| `btn.png` | Tombol merah (Back, Lihat semua, dll.) | 791×154 | PNG transparan | Latar tombol merah DAN banner judul bertekstur (mis. "IZIN FOTO", "Scan Here") di layar template, pembayaran, Izin foto, Ketentuan, dll. Dilarik penuh (stretch), jadi jangan menggambar teks di dalamnya. |
| `frame-land.png` | Bingkai panel (landscape) | 2308×942 | PNG transparan | Bingkai renda merah layar Pilih Template & Pembayaran. |
| `frame-port.png` | Bingkai panel (portrait) | 1470×1770 | PNG transparan | Sama, untuk layar portrait. |
| `frame-sq.png` | Bingkai panel (square) | 1620×1200 | PNG transparan | Sama, untuk layar square. |
| `ed-land.png` | Bingkai editor (landscape) | 2535×1527 | PNG transparan | Bingkai layar Edit foto & Stiker. |
| `ed-port.png` | Bingkai editor (portrait) | 1590×2535 | PNG transparan | Sama, portrait. |
| `ed-sq.png` | Bingkai editor (square) | 1755×1665 | PNG transparan | Sama, square. |
| `zm-land.png` | Bingkai atur foto (landscape) | 2319×1417 | PNG transparan | Jendela geser/zoom foto di editor. |
| `zm-port.png` | Bingkai atur foto (portrait) | 1560×1950 | PNG transparan | Sama, portrait. |
| `zm-sq.png` | Bingkai atur foto (square) | 1740×1620 | PNG transparan | Sama, square. |
| `cam-a.png` | Bingkai kamera (lebar) | 1762×1057 | PNG transparan | Bingkai di sekeliling tampilan kamera (foto landscape). |
| `cam-b.png` | Bingkai kamera (hampir persegi) | 1500×1320 | PNG transparan | Bingkai kamera untuk foto portrait/persegi. |
| `rv-land.png` | Bingkai cek foto (landscape) | 2193×1315 | PNG transparan | Bingkai layar Cek foto. |
| `rv-port.png` | Bingkai cek foto (portrait) | 1440×1995 | PNG transparan | Sama, portrait. |
| `rv-sq.png` | Bingkai cek foto (square) | 1500×1440 | PNG transparan | Sama, square. |
| `title-scan.png` | Judul "Scan here" | 1760×640 | PNG transparan | Judul di atas QR layar hasil. |
| `title-thanks.png` | Judul "Terima kasih" | 1560×540 | PNG transparan | Judul ucapan di layar hasil. |
| `logo.png` | Logo | 2048×672 | PNG transparan | Logo di layar Mulai & layar lainnya (sama dengan Tampilan > Logo & nama aplikasi). |

Format yang diterima: PNG, JPG, WEBP. Maksimal 15 MB per gambar. Font maksimal 4 MB.

## Aturan agar tata letak tidak bergeser
- **Pertahankan area dalam bingkai.** Bingkai (frame/ed/zm/rv/cam) punya "lubang" tempat isi (template, foto, kamera) muncul. Posisi lubang ditentukan kode; jaga agar lubang di gambar baru berada di tempat yang sama dengan paket contoh (buka paket contoh di Photoshop/Figma, pakai sebagai alas, jangan geser lubangnya).
- **Tebal bingkai boleh berbeda,** tapi jangan sampai menutup isi. Bagian bingkai yang menjorok ke dalam lubang akan menutupi template/foto.
- **Latar & renda diulang** (`lace`, `grain`): tepi kiri dan kanan harus nyambung.
- **Tombol (`btn`, `start-button`) dilarik penuh** mengikuti ukuran tombol; teks ditulis kode di atasnya, jadi jangan menggambar teks di dalamnya.
- **Judul (`title-scan`, `title-thanks`) berisi tulisan di gambar** — silakan diganti kata-katanya, tetapi pertahankan rasio.
- Warna teks di atas merah memakai `cream`, di atas krem memakai `ink`/`primary`. Pastikan kontras cukup setelah warna diganti.
- Ilustrasi dekorasi kecil (ikon metode bayar, ikon kategori) belum menjadi bagian tema.

## Peta layar: apa yang berubah di mana
| Layar | Warna & gambar tema yang tampil |
|---|---|
| Mulai | `bg`, `lace`, `start-button`, logo, `primary`/`cream` |
| Pilih template | `bg`, `top`/`bottom`, `frame-*`, `btn`, `paper`, `ink` |
| Pembayaran & voucher | `bg`, `top`/`bottom`, `btn` (banner judul & tombol), kotak `paper`+`primary`, `ink` |
| **Izin foto & Ketentuan** | `bg`, `top`/`bottom`, `btn` (banner judul & tombol utama), kotak `paper` berbingkai `primary`, teks `ink`; tombol "Tidak" / "Tidak Setuju" = latar `cream`, bingkai & teks `primary` |
| Pengingat | `bg`, `top`/`bottom`, `btn` (tombol NEXT), kotak `paper`+`primary`, teks `primary` |
| Sesi foto & Cek foto | `cam-a`/`cam-b`, `rv-*`, `btn`, `primarySoft` (kotak foto) |
| Edit foto & Stiker | `ed-*`, `zm-*`, `top`/`bottom`, `btn` |
| Hasil | `grain`, `title-scan`, `title-thanks`, `primary`, `cream` |

## Batas yang perlu diketahui
- Tema diterapkan saat aplikasi kiosk memuat pengaturan; kiosk yang sedang terbuka mengambilnya setelah dimuat ulang (F5) atau sesi berikutnya.
- Logo juga bisa diatur di Pengaturan > Tampilan; keduanya memakai sumber yang sama.
- Ikon jendela aplikasi (.exe), favicon, dan template/stiker/filter dikelola di tempat masing-masing, bukan di Tema.
