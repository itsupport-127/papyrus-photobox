import React from "react";
import bgUrl from "../assets/welcome/bg.jpg";
import topUrl from "../assets/papy/top.png";
import bottomUrl from "../assets/papy/bottom.png";

// Latar layar Pilih Tipe Template (desain Papyrus): kain kotak-kotak + renda merah atas & bawah. Gambar statis, ringan untuk PC booth.
export const PAPY_BG = `#F3EDE3 url(${bgUrl}) center/cover no-repeat`;
const BAND = { position: "absolute", left: 0, width: "100%", height: "auto", pointerEvents: "none", zIndex: 1, userSelect: "none" };

export default function PapyDecor({ top = 0, bottom = 0 }) {
  return (
    <>
      <img aria-hidden="true" alt="" draggable={false} src={topUrl} style={{ ...BAND, top }} />
      <img aria-hidden="true" alt="" draggable={false} src={bottomUrl} style={{ ...BAND, bottom }} />
    </>
  );
}
