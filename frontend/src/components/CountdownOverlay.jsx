import React from "react";
import appConfig from "../config/appConfig";

/** Angka hitung mundur besar di tengah layar (warna dari Admin > Tampilan > Countdown Color). */
export default function CountdownOverlay({ count, label }) {
  const color = appConfig.settings?.display?.capture?.countdownColor ?? "#FFFFFF";
  const shown = color; // putih (atau warna dari Admin), tanpa latar merah supaya foto tetap terlihat
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
      <span key={count} className="leading-none animate-[pop_0.9s_ease-out]" style={{ color: shown, fontFamily: '"Instrument Serif", Georgia, serif', fontWeight: 400, fontSize: "clamp(8rem, 38vmin, 26rem)", textShadow: "0 3px 6px rgba(0,0,0,.6), 0 4px 30px rgba(0,0,0,.6)" }}>
        {count}
      </span>
      {label && <span className="mt-4" style={{ color: "#fff", fontFamily: '"Instrument Serif", Georgia, serif', fontSize: "clamp(1.6rem, 4.6vmin, 3rem)", textShadow: "0 2px 6px rgba(0,0,0,.7)" }}>{label}</span>}
      <style>{`@keyframes pop{0%{transform:scale(1.6);opacity:0}30%{opacity:1}100%{transform:scale(1);opacity:.9}}`}</style>
    </div>
  );
}
