import React from "react";
import useShape from "../hooks/useShape";
import PapyDecor, { PAPY_BG } from "./PapyDecor";
import BrandLogo from "./BrandLogo";

// Satuan desain: 1 = 1px pada kanvas desain (lihat .strip-screen di index.css)
const U = (n) => `calc(var(--u) * ${n})`;

/**
 * Layar pemberitahuan bergaya "strip" (logo + kartu kuning/putih + tombol besar), responsif di
 * layar lanskap, tegak, dan persegi. Dipakai mis. untuk "Waktu pembayaran habis".
 */
export default function StripNotice({ title, message, actionLabel, onAction, icon = "↩" }) {
  const shape = useShape();
  const L = {
    landscape: { logo: { left: 757, top: 122, width: 214 }, card: { left: 314, top: 230, w: 1100, h: 700 }, fs: 62, ms: 32, btn: { w: 720, h: 104, fs: 42 } },
    portrait: { logo: { left: 410, top: 150, width: 260 }, card: { left: 60, top: 520, w: 960, h: 780 }, fs: 62, ms: 34, btn: { w: 800, h: 120, fs: 46 } },
    square: { logo: { left: 480, top: 130, width: 240 }, card: { left: 100, top: 290, w: 1000, h: 740 }, fs: 58, ms: 32, btn: { w: 760, h: 108, fs: 44 } },
  }[shape];
  const c = L.card;
  const SERIF = 'var(--t-font-title)';
  return (
    <div className="kiosk-screen strip-screen h-full w-full overflow-hidden" data-shape={shape} style={{ background: PAPY_BG }}>
      <PapyDecor />
      <div className="strip-stage">
        <BrandLogo draggable={false} className="strip-logo" style={{ left: U(L.logo.left), top: U(L.logo.top), width: U(L.logo.width) }} />
        <div style={{ left: U(c.left), top: U(c.top), width: U(c.w), height: U(c.h), boxSizing: "border-box", background: "rgb(var(--t-primary))", padding: U(14), boxShadow: `0 ${U(6)} ${U(14)} rgb(var(--t-shadow) / .3)` }}>
          <div style={{ width: "100%", height: "100%", boxSizing: "border-box", background: "rgb(var(--t-paper))", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: U(30), padding: `0 ${U(48)}`, textAlign: "center" }}>
            <div aria-hidden="true" style={{ width: U(120), height: U(120), borderRadius: "50%", background: "rgb(var(--t-primary))", color: "rgb(var(--t-cream))", fontSize: U(66), display: "flex", alignItems: "center", justifyContent: "center" }}>⏱</div>
            <h2 style={{ margin: 0, fontFamily: SERIF, fontWeight: 400, fontStyle: "normal", color: "rgb(var(--t-primary))", fontSize: U(L.fs + 8), lineHeight: 1.05 }}>{title}</h2>
            {message && <p style={{ margin: 0, fontFamily: SERIF, fontStyle: "italic", color: "rgb(var(--t-ink))", fontSize: U(L.ms + 4), lineHeight: 1.15 }}>{message}</p>}
            <button onClick={onAction} className="papy-btn" style={{ position: "relative", width: U(L.btn.w * 0.62), height: U(L.btn.h * 0.9), fontSize: U(L.btn.fs * 0.9), marginTop: U(10) }}>{actionLabel}</button>
          </div>
        </div>
      </div>
    </div>
  );
}
