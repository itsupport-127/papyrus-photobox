import React from "react";

// Kartu "memuat / memproses" bergaya Papyrus: kotak krem berbingkai merah + lingkaran putar merah + teks serif.
export default function PapyLoading({ text, className = "" }) {
  return (
    <div className={`flex flex-col items-center ${className}`} role="status" style={{ background: "rgb(var(--t-paper))", border: "max(4px, .7vmin) solid rgb(var(--t-primary))", boxShadow: "0 8px 22px rgb(var(--t-shadow) / .35)", padding: "3.2vmin 6vmin", gap: "2.2vmin", maxWidth: "88%" }}>
      <div className="animate-spin rounded-full" style={{ width: "7.5vmin", height: "7.5vmin", border: "max(5px, .9vmin) solid rgb(var(--t-primary) / .22)", borderTopColor: "rgb(var(--t-primary))" }} />
      <p style={{ margin: 0, fontFamily: 'var(--t-font-title)', fontWeight: 400, fontSize: "clamp(1.6rem, 5vmin, 3.4rem)", color: "rgb(var(--t-primary))", textAlign: "center", lineHeight: 1.1 }}>{text}</p>
    </div>
  );
}
