import React from "react";
import bgUrl from "../assets/welcome/bg.jpg";
import laceUrl from "../assets/welcome/lace.png";

// Latar layar Start (desain Papyrus): kain kotak-kotak + renda atas & bawah. Gambar statis (tanpa filter/animasi) supaya ringan di PC booth.
export const WELCOME_BG = `#F3EDE3 url(${bgUrl}) center/cover no-repeat`;
const LACE = { position: "absolute", left: 0, right: 0, height: "13.6%", backgroundImage: `url(${laceUrl})`, backgroundRepeat: "repeat-x", backgroundSize: "auto 100%", pointerEvents: "none", zIndex: 1 };

export default function WelcomeDecor() {
  return (
    <>
      <div aria-hidden="true" style={{ ...LACE, top: "-0.7%", transform: "scaleY(-1)" }} />
      <div aria-hidden="true" style={{ ...LACE, bottom: "-0.7%" }} />
    </>
  );
}
