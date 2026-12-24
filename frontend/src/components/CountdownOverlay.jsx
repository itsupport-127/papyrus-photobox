import React from "react";
import appConfig from "../config/appConfig";

/** Angka hitung mundur besar di tengah layar (warna dari Admin > Tampilan > Countdown Color). */
export default function CountdownOverlay({ count, label }) {
  const color = appConfig.settings?.display?.capture?.countdownColor ?? "#FFFFFF";
  const shown = String(color).toUpperCase() === "#FFFFFF" ? "#F2EADE" : color; // putih bawaan -> krem tema Papyrus
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
      <span key={count} className="leading-none animate-[pop_0.9s_ease-out]" style={{ color: shown, fontFamily: '"Instrument Serif", Georgia, serif', fontWeight: 400, fontSize: "clamp(8rem, 38vmin, 26rem)", WebkitTextStroke: "0.025em #C12128", paintOrder: "stroke fill", textShadow: "0 6px 0 #C12128, 0 4px 30px rgba(0,0,0,.5)" }}>
        {count}
      </span>
      {label && <span className="mt-4 rounded-full px-8 py-2" style={{ background: "#C12128", color: "#F2EADE", fontFamily: '"Instrument Serif", Georgia, serif', fontSize: "clamp(1.4rem, 4.2vmin, 2.8rem)", boxShadow: "0 4px 10px rgba(60,10,10,.35)" }}>{label}</span>}
      <style>{`@keyframes pop{0%{transform:scale(1.6);opacity:0}30%{opacity:1}100%{transform:scale(1);opacity:.9}}`}</style>
    </div>
  );
}
