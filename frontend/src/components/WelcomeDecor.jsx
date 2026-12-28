import React from "react";

// Latar layar Start (desain Papyrus): kain kotak-kotak + renda atas & bawah. Gambar statis (tanpa filter/animasi) supaya ringan di PC booth.
export const WELCOME_BG = "#F3EDE3 var(--t-img-bg) center/cover no-repeat";
const LACE = { position: "absolute", left: 0, right: 0, height: "13.6%", backgroundImage: "var(--t-img-lace)", backgroundRepeat: "repeat-x", backgroundSize: "auto 100%", pointerEvents: "none", zIndex: 1 };

export default function WelcomeDecor() {
  return (
    <>
      <div aria-hidden="true" style={{ ...LACE, top: "-0.7%", transform: "scaleY(-1)" }} />
      <div aria-hidden="true" style={{ ...LACE, bottom: "-0.7%" }} />
    </>
  );
}
