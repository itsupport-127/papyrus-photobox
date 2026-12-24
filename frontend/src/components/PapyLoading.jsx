import React from "react";

// Kartu "memuat / memproses" bergaya Papyrus: kotak krem berbingkai merah + lingkaran putar merah + teks serif.
export default function PapyLoading({ text, className = "" }) {
  return (
    <div className={`flex flex-col items-center ${className}`} role="status" style={{ background: "#EAE5D3", border: "max(4px, .7vmin) solid #C12128", boxShadow: "0 8px 22px rgba(60,10,10,.35)", padding: "3.2vmin 6vmin", gap: "2.2vmin", maxWidth: "88%" }}>
      <div className="animate-spin rounded-full" style={{ width: "7.5vmin", height: "7.5vmin", border: "max(5px, .9vmin) solid rgba(193,33,40,.22)", borderTopColor: "#C12128" }} />
      <p style={{ margin: 0, fontFamily: '"Instrument Serif", Georgia, serif', fontWeight: 400, fontSize: "clamp(1.6rem, 5vmin, 3.4rem)", color: "#C12128", textAlign: "center", lineHeight: 1.1 }}>{text}</p>
    </div>
  );
}
