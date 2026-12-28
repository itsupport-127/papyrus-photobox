import React from "react";
import appConfig from "../config/appConfig";
import useCountdown from "../hooks/useCountdown";
import useShape from "../hooks/useShape";
import PapyDecor, { PAPY_BG } from "../components/PapyDecor";
import BrandLogo from "../components/BrandLogo";
import { useTr } from "../i18n";

const U = (n) => `calc(var(--u) * ${n})`;

// Izin foto = bit: 1 = boleh dibagikan di sosmed, 2 = boleh dipajang di mading / toko. 3 = keduanya, 0 = tidak boleh.
const OPTIONS = [
  { value: 3, label: "Keduanya" },
  { value: 1, label: "Sosmed saja" },
  { value: 2, label: "Mading saja" },
  { value: 0, label: "Tidak", ghost: true },
];
const DEFAULT_TEXT = "Hai kak! Fotonya boleh kami bagikan di sosmed atau dipajang di mading toko? Pilih yang kakak nyaman ya.";

/**
 * Izin foto (desain Papyrus) — tampil SETELAH pembayaran, SEBELUM layar pengingat / sesi foto (Admin > Umum > Izin Foto).
 * Pilihan: Keduanya / Sosmed saja / Mading saja / Tidak. Folder sesi ditandai & yang diizinkan disalin ke folder khusus content creator.
 * Timer habis = Tidak (lebih aman untuk privasi).
 */
export default function ConsentScreen({ dispatch }) {
  const tr = useTr();
  const shape = useShape();
  const c = appConfig.settings?.general?.consent ?? {};
  const secs = c.seconds || 20;
  const answer = (consent) => dispatch({ type: "CONSENT_DONE", payload: { consent } });
  const { remaining } = useCountdown(secs, () => answer(0), true);
  const mm = String(Math.floor(remaining / 60)).padStart(2, "0"), ss = String(remaining % 60).padStart(2, "0");

  const CW = shape === "portrait" ? 1080 : shape === "square" ? 1200 : 1728;
  const text = c.text || tr(DEFAULT_TEXT, { id: DEFAULT_TEXT, en: "Hi! May we share your photos on social media or display them in our store? Choose what you're comfortable with." });
  const title = c.title || tr("IZIN FOTO", { id: "IZIN FOTO", en: "PHOTO PERMISSION" });
  const OPT_EN = { 3: "Both", 1: "Social media only", 2: "Notice board only", 0: "No" };
  const L = {
    landscape: { stampTop: 195, timer: { left: 1470, top: 140 }, logo: { left: 110, top: 163, width: 144 } },
    square: { stampTop: 150, timer: { left: 1000, top: 150 }, logo: { left: 70, top: 58, width: 144 } },
    portrait: { stampTop: 420, timer: { left: 820, top: 150 }, logo: { left: 90, top: 200, width: 170 } },
  }[shape];
  const pw = shape === "landscape" ? 900 : 820, x0 = CW / 2 - pw / 2, border = 12;
  // Huruf mengecil & kotak memanjang mengikuti panjang kalimat, supaya teks tidak pernah terpotong
  const padX = 56, len = text.length;
  const fs = len <= 50 ? 52 : len <= 90 ? 46 : len <= 140 ? 40 : len <= 200 ? 36 : 30;
  const cpl = Math.max(8, Math.floor((pw - border * 2 - padX * 2) / (fs * 0.46)));
  const lines = Math.ceil(len / cpl) + (len > 60 ? 1 : 0); // +1 baris cadangan (kata panjang turun baris)
  const ph = Math.max(230, Math.round(lines * fs * 1.25 + 110));
  const boxTop = L.stampTop + 130 + 45;
  const row = shape === "landscape"; // landscape: 4 tombol sebaris; lainnya: 2x2
  const bw = row ? 300 : 380, bh = 90, gap = row ? 30 : 26;
  const by = boxTop + ph + 55;
  const pos = (i) => row
    ? { left: CW / 2 - (4 * bw + 3 * gap) / 2 + i * (bw + gap), top: by }
    : { left: CW / 2 - (2 * bw + gap) / 2 + (i % 2) * (bw + gap), top: by + Math.floor(i / 2) * (bh + gap) };

  return (
    <div className="kiosk-screen strip-screen h-full w-full overflow-hidden" data-shape={shape} style={{ background: PAPY_BG }}>
      <PapyDecor />
      <div className="strip-stage">
        <BrandLogo draggable={false} className="strip-logo" style={{ left: U(L.logo.left), top: U(L.logo.top), width: U(L.logo.width) }} />
        <h2 className="papy-stamp" style={{ left: U(CW / 2 - 335), top: U(L.stampTop), width: U(670), height: U(130), fontSize: U(title.length > 22 ? 54 : title.length > 18 ? 62 : 70) }}>{title}</h2>

        <div className="papy-box" style={{ left: U(x0), top: U(boxTop), width: U(pw), height: U(ph), borderWidth: U(border), display: "flex", alignItems: "center", justifyContent: "center", padding: `0 ${U(padX)}` }}>
          <p className="papy-note" style={{ fontSize: U(fs) }}>{text}</p>
        </div>

        <div className="pay-timer" role="timer" style={{ left: U(L.timer.left), top: U(L.timer.top), width: U(161), height: U(56), fontSize: U(38) }}>{mm}.{ss}</div>

        {OPTIONS.map((o, i) => (
          <button key={o.value} type="button" className={`papy-btn${o.ghost ? " papy-btn--ghost" : ""}`} onClick={() => answer(o.value)}
            style={{ left: U(pos(i).left), top: U(pos(i).top), width: U(bw), height: U(bh), fontSize: U(row ? 36 : 40), padding: 0 }}>{tr(o.label, { id: o.label, en: OPT_EN[o.value] })}</button>
        ))}
      </div>
    </div>
  );
}
