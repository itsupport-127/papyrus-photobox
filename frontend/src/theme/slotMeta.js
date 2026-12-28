// Daftar slot tema (TANPA import gambar, supaya bisa dipakai tes & halaman admin).
// Satu sumber kebenaran untuk: nama file di paket tema, ukuran piksel acuan, dan keterangan untuk desainer.
// Backend punya salinan id-nya di backend/themeSlots.js (dijaga sama oleh backend/test/theme-settings.js).

export const THEME_COLORS = [
  { id: "primary", label: "Merah utama", hint: "Tombol, pita, bingkai, angka timer", def: "#C12128" },
  { id: "primaryDeep", label: "Merah tua", hint: "Peringatan timer & teks error pada tombol", def: "#8E1217" },
  { id: "primarySoft", label: "Merah muda", hint: "Isi kotak foto di sesi foto", def: "#D9444B" },
  { id: "cream", label: "Krem", hint: "Teks di atas merah, isi panel, dan isi tombol \"Tidak\" / \"Tidak Setuju\"", def: "#F2EADE" },
  { id: "paper", label: "Kertas", hint: "Latar baki, kotak teks (Izin foto, Ketentuan, QR), kartu", def: "#EAE5D3" },
  { id: "ink", label: "Cokelat tinta", hint: "Teks harga & isi kotak input", def: "#7A2E2A" },
  { id: "error", label: "Merah error", hint: "Pesan kesalahan", def: "#A3201F" },
  { id: "shadow", label: "Warna bayangan", hint: "Bayangan lembut di bawah panel & tombol", def: "#3C0A0A" },
];

export const THEME_FONTS = [
  { id: "title", label: "Font judul", hint: "Judul, tombol, angka hitung mundur, harga (bawaan: Instrument Serif)", stack: '"Instrument Serif", Georgia, serif' },
  { id: "script", label: "Font tulisan tangan", hint: "Teks \"Scan here\" / ucapan di layar hasil (bawaan: Yellowtail)", stack: '"Yellowtail", "Instrument Serif", cursive' },
  { id: "body", label: "Font teks biasa", hint: "Teks kecil, formulir, admin (bawaan: Plus Jakarta Sans)", stack: '"Plus Jakarta Sans Variable", system-ui, sans-serif' },
  { id: "mono", label: "Font angka/kode", hint: "Kode unduh, harga kecil, timer (bawaan: Space Mono)", stack: '"Space Mono", monospace' },
];

// group: urutan tampil. w,h = ukuran piksel acuan (rasio inilah yang dicek; ukuran lebih besar dengan rasio sama = bagus).
// tipe: "png" = wajib PNG transparan, "jpg" = foto/latar (JPG/PNG/WEBP), "any".
export const THEME_SLOTS = [
  { id: "bg", group: "Latar", file: "bg", label: "Kain latar semua layar", w: 2000, h: 1292, type: "jpg", where: "Latar seluruh layar kiosk (kain kotak-kotak)." },
  { id: "lace", group: "Latar", file: "lace", label: "Renda ulang (layar Mulai)", w: 1830, h: 304, type: "png", tile: true, where: "Renda di atas & bawah layar Mulai; diulang ke samping, jadi tepi kiri & kanan harus nyambung." },
  { id: "top", group: "Latar", file: "top", label: "Renda atas", w: 2200, h: 166, type: "png", where: "Pita renda di tepi atas layar-layar pilih/edit." },
  { id: "bottom", group: "Latar", file: "bottom", label: "Renda bawah", w: 2200, h: 181, type: "png", where: "Pita renda di tepi bawah layar-layar pilih/edit." },
  { id: "grain", group: "Latar", file: "grain", label: "Tekstur butiran", w: 600, h: 600, type: "jpg", tile: true, where: "Tekstur halus yang diulang di layar hasil." },

  { id: "startButton", group: "Tombol", file: "start-button", label: "Tombol Mulai", w: 1331, h: 468, type: "png", where: "Tombol besar di layar Mulai." },
  { id: "btn", group: "Tombol", file: "btn", label: "Tombol merah (Back, Lihat semua, dll.)", w: 791, h: 154, type: "png", where: "Latar tombol merah DAN banner judul bertekstur (mis. \"IZIN FOTO\", \"Scan Here\") di layar template, pembayaran, Izin foto, Ketentuan, dll. Dilarik penuh (stretch), jadi jangan menggambar teks di dalamnya." },

  { id: "frameLand", group: "Bingkai panel", file: "frame-land", label: "Bingkai panel (landscape)", w: 2308, h: 942, type: "png", where: "Bingkai renda merah layar Pilih Template & Pembayaran." },
  { id: "framePort", group: "Bingkai panel", file: "frame-port", label: "Bingkai panel (portrait)", w: 1470, h: 1770, type: "png", where: "Sama, untuk layar portrait." },
  { id: "frameSq", group: "Bingkai panel", file: "frame-sq", label: "Bingkai panel (square)", w: 1620, h: 1200, type: "png", where: "Sama, untuk layar square." },

  { id: "edLand", group: "Bingkai editor & stiker", file: "ed-land", label: "Bingkai editor (landscape)", w: 2535, h: 1527, type: "png", where: "Bingkai layar Edit foto & Stiker." },
  { id: "edPort", group: "Bingkai editor & stiker", file: "ed-port", label: "Bingkai editor (portrait)", w: 1590, h: 2535, type: "png", where: "Sama, portrait." },
  { id: "edSq", group: "Bingkai editor & stiker", file: "ed-sq", label: "Bingkai editor (square)", w: 1755, h: 1665, type: "png", where: "Sama, square." },
  { id: "zmLand", group: "Bingkai editor & stiker", file: "zm-land", label: "Bingkai atur foto (landscape)", w: 2319, h: 1417, type: "png", where: "Jendela geser/zoom foto di editor." },
  { id: "zmPort", group: "Bingkai editor & stiker", file: "zm-port", label: "Bingkai atur foto (portrait)", w: 1560, h: 1950, type: "png", where: "Sama, portrait." },
  { id: "zmSq", group: "Bingkai editor & stiker", file: "zm-sq", label: "Bingkai atur foto (square)", w: 1740, h: 1620, type: "png", where: "Sama, square." },

  { id: "camA", group: "Sesi foto", file: "cam-a", label: "Bingkai kamera (lebar)", w: 1762, h: 1057, type: "png", where: "Bingkai di sekeliling tampilan kamera (foto landscape)." },
  { id: "camB", group: "Sesi foto", file: "cam-b", label: "Bingkai kamera (hampir persegi)", w: 1500, h: 1320, type: "png", where: "Bingkai kamera untuk foto portrait/persegi." },
  { id: "rvLand", group: "Sesi foto", file: "rv-land", label: "Bingkai cek foto (landscape)", w: 2193, h: 1315, type: "png", where: "Bingkai layar Cek foto." },
  { id: "rvPort", group: "Sesi foto", file: "rv-port", label: "Bingkai cek foto (portrait)", w: 1440, h: 1995, type: "png", where: "Sama, portrait." },
  { id: "rvSq", group: "Sesi foto", file: "rv-sq", label: "Bingkai cek foto (square)", w: 1500, h: 1440, type: "png", where: "Sama, square." },

  { id: "titleScan", group: "Layar hasil", file: "title-scan", label: "Judul \"Scan here\"", w: 1760, h: 640, type: "png", where: "Judul di atas QR layar hasil." },
  { id: "titleThanks", group: "Layar hasil", file: "title-thanks", label: "Judul \"Terima kasih\"", w: 1560, h: 540, type: "png", where: "Judul ucapan di layar hasil." },

  { id: "logo", brand: true, group: "Merek", file: "logo", label: "Logo", w: 2048, h: 672, type: "png", where: "Logo di layar Mulai & layar lainnya (sama dengan Tampilan > Logo & nama aplikasi)." },
];

export const SLOT_IDS = THEME_SLOTS.map((s) => s.id);
export const COLOR_IDS = THEME_COLORS.map((c) => c.id);
export const FONT_IDS = THEME_FONTS.map((f) => f.id);
