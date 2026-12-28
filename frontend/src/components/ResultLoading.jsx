import React, { useEffect, useState } from "react";
import { useLang } from "../i18n";
import BrandLogo from "./BrandLogo";

// Layar tunggu sebelum hasil akhir (desain Papyrus "loading render"). Sengaja ringan untuk PC booth: hanya opacity/transform (GPU),
// tanpa video, tanpa kanvas; satu timer kecil (2 dtk) yang hanya merender komponen ini, jadi pembuatan Live/GIF tidak terganggu.
// Latar kain kotak-kotak + renda merah dipasang oleh ResultScreen (di belakang panggung); komponen ini hanya isinya.
const U = (n) => `calc(var(--u) * ${n})`;
const SERIF = 'var(--t-font-title)';

const TXT = {
  id: { title: "Foto kamu sedang disiapkan", sub: "Sebentar yaa, hasilnya hampir jadi", foto: "Menyusun Foto", live: "Membuat Live", gif: "Membuat GIF" },
  en: { title: "Getting your photos ready", sub: "Just a moment, almost there", foto: "Putting Photos Together", live: "Making Live Video", gif: "Making GIF" },
};

export default function ResultLoading({ photos, mirror, lang: langProp, steps, CW, CH, P }) {
  const curLang = useLang(); // "legacy" = ikut pengaturan "Bahasa ucapan"; "id" / "en" = bahasa layar tamu (abaikan "both")
  const lang = curLang === "legacy" ? langProp : curLang;
  const [idx, setIdx] = useState(0);
  const n = photos.length;
  useEffect(() => {
    if (n < 2) return undefined;
    const id = setInterval(() => setIdx((i) => (i + 1) % n), 2000);
    return () => clearInterval(id);
  }, [n]);

  // Layar "kamera" mengikuti rasio foto asli (landscape / portrait / persegi) supaya foto pas penuh, tanpa pita hitam.
  const [ratio, setRatio] = useState(371 / 252);
  useEffect(() => {
    if (!photos[0]) return undefined;
    let alive = true; const im = new Image();
    im.onload = () => { if (alive && im.naturalWidth && im.naturalHeight) setRatio(im.naturalWidth / im.naturalHeight); };
    im.src = photos[0];
    return () => { alive = false; };
  }, [photos[0]]); // eslint-disable-line react-hooks/exhaustive-deps
  const scrW = Math.min(371, 252 * ratio), scrH = Math.min(252, 371 / ratio); // muat di kotak 371x252, rasio foto dipertahankan
  const t = TXT[lang === "en" ? "en" : "id"], tEn = TXT.en;
  const s = P(1, 1.2, 0.95);         // skala bagian tengah (desain landscape = 1)
  const cx = CW / 2;
  const cy = P(418, 860, 560);       // pusat "kamera"
  const curStep = steps.findIndex((x) => !x.done); // langkah yang sedang dikerjakan (spinner)

  return (
    <div className="rl-overlay" role="status" aria-live="polite" style={{ position: "absolute", inset: 0, zIndex: 40 }}>
      <BrandLogo draggable={false} className="strip-logo" style={{ position: "absolute", left: U(P(110, 80, 80)), top: U(P(163, 280, 190)), width: U(P(144, 170, 150)) }} />

      {/* "Kamera" merah miring; layarnya memutar foto tamu (utuh, tidak dipotong) */}
      <div className="rl-card" style={{ position: "absolute", left: U(cx - ((scrW + 17) * s) / 2), top: U(cy - (318 * s) / 2), width: U((scrW + 17) * s), height: U(318 * s), borderRadius: U(29 * s), background: "rgb(var(--t-primary))", boxShadow: `0 ${U(10)} ${U(26)} rgb(var(--t-shadow) / .28)` }}>
        <div style={{ position: "absolute", left: U(8.5 * s), top: U((8 + (252 - scrH) / 2) * s), width: U(scrW * s), height: U(scrH * s), borderRadius: U(23 * s), overflow: "hidden", background: "rgb(var(--t-primary-deep))" }}>
          {photos.map((src, i) => (
            <img key={i} src={src} alt="" decoding="async" draggable={false}
              style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", opacity: i === idx ? 1 : 0, transition: "opacity .7s ease", transform: mirror ? "scaleX(-1)" : undefined }} />
          ))}
        </div>
        <div style={{ position: "absolute", left: 0, right: 0, top: U(288 * s - 12), height: U(24), display: "flex", justifyContent: "center", alignItems: "center", gap: U(14 * s) }}>
          <span className="rl-dot" style={{ width: U(8.2 * s), height: U(8.2 * s), animationDelay: "0s" }} />
          <span className="rl-dot" style={{ width: U(16.4 * s), height: U(16.4 * s), animationDelay: ".18s" }} />
          <span className="rl-dot" style={{ width: U(8.2 * s), height: U(8.2 * s), animationDelay: ".36s" }} />
        </div>
      </div>

      <div style={{ position: "absolute", left: 0, width: "100%", top: U(cy + 186 * s), textAlign: "center", color: "rgb(var(--t-primary))", fontFamily: SERIF, padding: `0 ${U(30)}`, boxSizing: "border-box" }}>
        <p style={{ margin: 0, fontSize: U(68 * s), lineHeight: 1.05 }}>{lang === "en" ? tEn.title : t.title}</p>
        <p style={{ margin: 0, marginTop: U(4 * s), fontSize: U(46 * s), lineHeight: 1.05, color: "rgb(var(--t-error))" }}>{lang === "en" ? tEn.sub : t.sub}</p>
        {lang === "both" && <p style={{ margin: 0, marginTop: U(6), fontSize: U(34 * s), lineHeight: 1.05, fontStyle: "italic", opacity: .85 }}>{tEn.title}</p>}
      </div>

      <ul style={{ position: "absolute", left: 0, width: "100%", top: U(cy + 345 * s), margin: 0, padding: `0 ${U(20)}`, boxSizing: "border-box", listStyle: "none", display: "flex", justifyContent: "center", flexWrap: "wrap", gap: `${U(14)} ${U(21)}` }}>
        {steps.map((st, i) => (
          <li key={st.id} className={st.done ? "rl-pill rl-pill--done" : "rl-pill"} style={{ height: U(57 * Math.min(s, 1)), fontSize: U(42 * Math.min(s, 1)) }}>
            <span className={!st.done && i === curStep ? "rl-ring rl-ring--spin" : "rl-ring"}>
              {st.done && <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.2 12.6l3.9 3.9 7.7-8" fill="none" stroke="rgb(var(--t-primary))" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" /></svg>}
            </span>
            {lang === "en" ? tEn[st.id] : t[st.id]}
          </li>
        ))}
      </ul>
    </div>
  );
}
