import React, { useEffect, useRef, useState } from "react";
import { shapeOf } from "../hooks/useShape";
import PapyDecor, { PAPY_BG } from "./PapyDecor";
import BrandLogo from "./BrandLogo";

/** Isi teks pengingat: {shots}, {retakes}, {frames}, {seconds} diganti angka sebenarnya. */
export function fillReminder(text, vars) {
  return String(text ?? "").replace(/\{(\w+)\}/g, (m, k) => (vars[k] !== undefined ? vars[k] : m));
}

/** Item bawaan untuk mode non-foto (GIF / Boomerang / Video). Mode foto memakai daftar yang diedit admin. */
export function builtinItems(mode, s) {
  const countdown = { text: "Countdown will start after this", sub: "Hitung mundur langsung dimulai setelah ini" };
  if (mode === "gif") return [{ text: `You will get ${s.gif?.frames ?? 4} snapshots for your GIF`, sub: `Kamu akan mendapat ${s.gif?.frames ?? 4} foto untuk GIF-mu` }, countdown];
  if (mode === "boomerang") return [{ text: `We will record ${s.boomerang?.seconds ?? 3} seconds of movement`, sub: `Kami merekam gerakanmu selama ${s.boomerang?.seconds ?? 3} detik — bergeraklah!` }, countdown];
  if (mode === "video") return [{ text: `Your video lasts up to ${s.video?.seconds ?? 15} seconds`, sub: `Videomu berdurasi maksimal ${s.video?.seconds ?? 15} detik` }, countdown];
  return [];
}

// Satuan desain: 1 = 1px pada kanvas 1728x1117, dihitung dari ukuran WADAH (container query) sehingga
// sama-sama benar di layar booth penuh dan di kotak pratinjau admin.
const U = (n) => `calc(var(--u) * ${n})`;

/** "00.08" untuk 8 detik */
export const fmtReminderTimer = (sec) => `${String(Math.floor(sec / 60)).padStart(2, "0")}.${String(sec % 60).padStart(2, "0")}`;

/**
 * Tampilan layar pengingat (dipakai layar booth DAN pratinjau di Admin) — desain Papyrus "informasi":
 * kain kotak-kotak + renda merah, tiap pengingat = kotak krem berbingkai merah (judul serif + teks miring), tombol NEXT.
 * `timerText` = pil hitung mundur (opsional), `onNext` = ketuk NEXT (tanpa ini tombol hanya tampil, mis. di pratinjau admin).
 * Warna panel/teks dari admin dipakai hanya kalau sudah diubah dari bawaan lama (kuning/hitam); selain itu warna tema Papyrus.
 */
export default function ReminderView({ reminder, items, vars, timerText, onNext, className = "" }) {
  const custom = !!reminder.backgroundImage;
  const ref = useRef(null);
  const [shape, setShape] = useState("landscape");
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const measure = () => setShape(shapeOf(el.clientWidth || 1, el.clientHeight || 1));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const portrait = shape === "portrait";
  const SW = portrait ? 1080 : shape === "square" ? 1200 : 1728, SH = portrait ? 1800 : shape === "square" ? 1200 : 1117;
  const L = {
    landscape: { logo: { left: 110, top: 163, width: 144 }, panel: { left: 224, width: 1281, top: 120, h: 880 }, title: 67, sub: 31, row: 138, timer: { left: 1470, top: 140 }, next: { left: 1364, top: 872 } },
    square: { logo: { left: 70, top: 58, width: 144 }, panel: { left: 100, width: 1000, top: 150, h: 800 }, title: 48, sub: 24, row: 130, timer: { left: 1000, top: 150 }, next: { left: 882, top: 1000 } },
    portrait: { logo: { left: 90, top: 200, width: 170 }, panel: { left: 90, width: 900, top: 330, h: 1180 }, title: 44, sub: 24, row: 130, timer: { left: 820, top: 150 }, next: { left: 754, top: 1600 } },
  }[shape];
  const oldDefault = (c, d) => !c || String(c).toUpperCase() === d;
  const panelBg = oldDefault(reminder.panelColor, "#FDB62B") ? "rgb(var(--t-paper))" : reminder.panelColor;
  const titleColor = oldDefault(reminder.textColor, "#111111") ? "rgb(var(--t-primary))" : reminder.textColor;
  const subColor = oldDefault(reminder.textColor, "#111111") ? "rgb(var(--t-error))" : reminder.textColor;
  const SERIF = 'var(--t-font-title)';
  return (
    <div
      ref={ref}
      className={`relative w-full h-full overflow-hidden ${className}`}
      style={{ containerType: "size", background: custom ? `url(${reminder.backgroundImage}) center/cover no-repeat` : PAPY_BG }}
    >
      {!custom && <PapyDecor />}
      <div className="rem-stage" style={{ "--sw": SW, "--sh": SH, "--u": `min(calc(100cqw / ${SW}), calc(100cqh / ${SH}))` }}>
        {(reminder.logoImage || !custom) && (
          reminder.logoImage
            ? <img src={reminder.logoImage} alt="" draggable={false} className="rem-logo" style={{ left: U(L.logo.left), top: U(L.logo.top), width: U(L.logo.width), height: U(70), objectFit: "contain" }} />
            : <BrandLogo draggable={false} className="strip-logo" style={{ left: U(L.logo.left), top: U(L.logo.top), width: U(L.logo.width) }} />
        )}

        <div style={{ left: U(L.panel.left), top: U(L.panel.top), width: U(L.panel.width), height: U(L.panel.h), display: "flex", alignItems: "center", pointerEvents: "none" }}>
          <div style={{ width: "100%", boxSizing: "border-box", background: "rgb(var(--t-primary))", padding: U(12), display: "flex", flexDirection: "column", gap: U(10), boxShadow: `0 ${U(6)} ${U(14)} rgb(var(--t-shadow) / .28)` }}>
            {items.map((it, i) => (
              <div key={i} style={{ background: panelBg, minHeight: U(L.row), boxSizing: "border-box", padding: `${U(8)} ${U(30)}`, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", textAlign: "center" }}>
                <p style={{ margin: 0, fontFamily: SERIF, fontWeight: 400, lineHeight: 1.02, color: titleColor, fontSize: U(L.title) }}>{fillReminder(it.text, vars)}</p>
                {it.sub && <p style={{ margin: `${U(4)} 0 0`, fontFamily: SERIF, fontStyle: "italic", fontWeight: 400, lineHeight: 1.1, color: subColor, fontSize: U(L.sub) }}>{fillReminder(it.sub, vars)}</p>}
              </div>
            ))}
          </div>
        </div>

        {timerText && <div className="pay-timer rem-timer" role="timer" style={{ left: U(L.timer.left), top: U(L.timer.top), width: U(161), height: U(56), fontSize: U(38) }}>{timerText}</div>}
        <button type="button" className="papy-btn" onClick={onNext ? (e) => { e.stopPropagation(); onNext(); } : undefined} tabIndex={onNext ? 0 : -1}
          style={{ left: U(L.next.left), top: U(L.next.top), width: U(248), height: U(87), fontSize: U(34), pointerEvents: onNext ? "auto" : "none" }}>NEXT</button>
      </div>
    </div>
  );
}
