import React, { useEffect, useRef, useState } from "react";
import { useTr } from "../i18n";

const U = (n) => `calc(var(--u) * ${n})`;
const THUMB_H = 74;

/**
 * Penggulung gaya Papyrus (jalur krem + gagang merah beralur) untuk daftar yang bisa digulung atas-bawah.
 * Gagang bisa diseret; ketuk jalur = lompat ke posisi itu. Tidak tampil kalau daftar muat tanpa gulir.
 * Dirender sebagai elemen absolut langsung di dalam panggung (.strip-stage).
 */
export default function PapyScrollBar({ scrollRef, track, deps }) {
  const tr = useTr();
  const [st, setSt] = useState({ scrollable: false, pos: 0 });
  const trackRef = useRef(null);
  const drag = useRef(false);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return undefined;
    const calc = () => {
      const max = el.scrollHeight - el.clientHeight;
      setSt({ scrollable: max > 4, pos: max > 0 ? Math.min(1, Math.max(0, el.scrollTop / max)) : 0 });
    };
    calc();
    el.addEventListener("scroll", calc, { passive: true });
    const ro = new ResizeObserver(calc);
    ro.observe(el);
    return () => { el.removeEventListener("scroll", calc); ro.disconnect(); };
  }, [scrollRef, deps]);

  if (!st.scrollable) return null;

  // Posisi pointer -> posisi gulir (gagang berpusat di pointer)
  const seek = (e) => {
    const el = scrollRef.current, tk = trackRef.current;
    if (!el || !tk) return;
    const r = tk.getBoundingClientRect();
    const th = (THUMB_H / track.height) * r.height;
    const p = Math.min(1, Math.max(0, (e.clientY - r.top - th / 2) / Math.max(1, r.height - th)));
    el.scrollTop = p * (el.scrollHeight - el.clientHeight);
  };
  const thumbTop = st.pos * (track.height - THUMB_H);
  return (
    <div ref={trackRef} role="scrollbar" aria-orientation="vertical" aria-label={tr("Gulung daftar foto", { id: "Gulung daftar foto", en: "Scroll photo list" })}
      aria-valuenow={Math.round(st.pos * 100)} aria-valuemin={0} aria-valuemax={100}
      onPointerDown={(e) => { drag.current = true; e.currentTarget.setPointerCapture?.(e.pointerId); seek(e); }}
      onPointerMove={(e) => { if (drag.current) seek(e); }}
      onPointerUp={() => { drag.current = false; }} onPointerCancel={() => { drag.current = false; }}
      style={{ left: U(track.left), top: U(track.top), width: U(22), height: U(track.height), borderRadius: U(11), background: "#F6F6F2", touchAction: "none", cursor: "pointer", zIndex: 3 }}>
      {/* bagian di bawah gagang = sisa daftar */}
      <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, top: U(thumbTop + THUMB_H / 2), borderRadius: U(11), background: "#E8BCBE", pointerEvents: "none" }} />
      <div style={{ position: "absolute", left: U(-4), width: U(30), top: U(thumbTop), height: U(THUMB_H), borderRadius: U(15), background: "rgb(var(--t-primary))", boxShadow: "0 calc(var(--u) * 2) calc(var(--u) * 4) rgb(var(--t-shadow) / .3)", pointerEvents: "none", overflow: "hidden" }}>
        {Array.from({ length: 9 }, (_, i) => (
          <span key={i} style={{ position: "absolute", left: 0, width: "100%", top: U(6 + i * 7), height: U(5), borderRadius: U(2.5), background: "#C04D52" }} />
        ))}
      </div>
    </div>
  );
}
