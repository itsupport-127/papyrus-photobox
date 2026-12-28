import React from "react";
import appConfig from "../config/appConfig";
import useShape from "../hooks/useShape";
import PapyDecor, { PAPY_BG } from "../components/PapyDecor";
import BrandLogo from "../components/BrandLogo";
import { useTr } from "../i18n";

const U = (n) => `calc(var(--u) * ${n})`;

/** Persetujuan ketentuan (desain Papyrus). Menolak = sesi dibatalkan (belum ada pembayaran/foto yang terpakai). */
export default function DisclaimerScreen({ dispatch }) {
  const tr = useTr();
  const shape = useShape();
  const d = appConfig.settings?.general?.disclaimer ?? {};
  const CW = shape === "portrait" ? 1080 : shape === "square" ? 1200 : 1728;
  const L = {
    landscape: { stampTop: 195, logo: { left: 110, top: 163, width: 144 }, boxH: 420, pw: 1000 },
    square: { stampTop: 150, logo: { left: 70, top: 58, width: 144 }, boxH: 470, pw: 900 },
    portrait: { stampTop: 420, logo: { left: 90, top: 200, width: 170 }, boxH: 620, pw: 900 },
  }[shape];
  const header = d.header || tr("Setuju dengan ketentuan?", { id: "Setuju dengan ketentuan?", en: "Agree to the terms?" });
  const text = d.text || "";
  const boxTop = L.stampTop + 130 + 45, x0 = CW / 2 - L.pw / 2;
  const by = boxTop + L.boxH + 55, bw = 330, bh = 90, gap = 40;
  const fs = text.length <= 160 ? 38 : text.length <= 320 ? 32 : 27;
  return (
    <div className="kiosk-screen strip-screen h-full w-full overflow-hidden" data-shape={shape} style={{ background: PAPY_BG }}>
      <PapyDecor />
      <div className="strip-stage">
        <BrandLogo draggable={false} className="strip-logo" style={{ left: U(L.logo.left), top: U(L.logo.top), width: U(L.logo.width) }} />
        <h2 className="papy-stamp" style={{ left: U(CW / 2 - 335), top: U(L.stampTop), width: U(670), height: U(130), fontSize: U(header.length > 22 ? 54 : header.length > 18 ? 62 : 70) }}>{header}</h2>
        <div className="papy-box" style={{ left: U(x0), top: U(boxTop), width: U(L.pw), height: U(L.boxH), borderWidth: U(12), padding: `${U(34)} ${U(56)}`, overflowY: "auto" }}>
          <p className="papy-note" style={{ fontSize: U(fs), textAlign: text.length > 200 ? "left" : "center", whiteSpace: "pre-line", minHeight: "100%", display: "flex", alignItems: "center", justifyContent: text.length > 200 ? "flex-start" : "center" }}>{text}</p>
        </div>
        <button type="button" className="papy-btn papy-btn--ghost" onClick={() => dispatch({ type: "DISCLAIMER_DECLINE" })} style={{ left: U(CW / 2 - bw - gap / 2), top: U(by), width: U(bw), height: U(bh), fontSize: U(36), padding: 0 }}>{tr("Tidak Setuju", { id: "Tidak Setuju", en: "Decline" })}</button>
        <button type="button" className="papy-btn" onClick={() => dispatch({ type: "DISCLAIMER_ACCEPT" })} style={{ left: U(CW / 2 + gap / 2), top: U(by), width: U(bw), height: U(bh), fontSize: U(36), padding: 0 }}>{tr("Setuju", { id: "Setuju", en: "Agree" })}</button>
      </div>
    </div>
  );
}
