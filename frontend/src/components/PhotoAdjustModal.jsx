import React, { useEffect, useRef, useState } from "react";
import { Minus, Plus } from "lucide-react";
import { PAPY_BG } from "./PapyDecor";
import topUrl from "../assets/papy/top.png";
import bottomUrl from "../assets/papy/bottom.png";
import useShape from "../hooks/useShape";
import zmLandUrl from "../assets/papy/zm-land.png";
import zmPortUrl from "../assets/papy/zm-port.png";
import zmSqUrl from "../assets/papy/zm-sq.png";
import { useTr } from "../i18n";
import FilteredImg from "./FilteredImg";
import AdjustedPhoto from "./AdjustedPhoto";
import { ADJ_MAX, clampAdjust, isNeutral, overflowFrac } from "../utils/photoAdjust";

const U = (n) => `calc(var(--u) * ${n})`;
const ZFR = 50; // tebal bingkai renda
const FRAME = { landscape: zmLandUrl, portrait: zmPortUrl, square: zmSqUrl };
// Tata letak per bentuk layar (desain Papyrus "Zoom & geser foto"; kanvas landscape 1728x1117).
// stacked = judul & nomor slot di dua baris (portrait / square)
const ZM = {
  landscape: { band: { top: -68, bottom: -75 }, fr: { x: 91, y: 84, w: 1546, h: 945 }, cx: 864, stacked: false, titleTop: 167, titleFont: 60, circ: 66, circTop: 167, cv: { top: 252, w: 882, h: 495 }, hint: { top: 765, w: 1340, fs: 21 }, sl: { top: 809, track: 491 }, btn: { top: 881, bl: 187, br: 1542 } },
  portrait: { band: { top: -30, bottom: -30 }, fr: { x: 20, y: 240, w: 1040, h: 1300 }, cx: 540, stacked: true, titleTop: 325, titleFont: 56, circ: 58, circTop: 402, cv: { top: 485, w: 880, h: 640 }, hint: { top: 1145, w: 860, fs: 24 }, sl: { top: 1255, track: 480 }, btn: { top: 1380, bl: 110, br: 970 } },
  square: { band: { top: -50, bottom: -55 }, fr: { x: 20, y: 60, w: 1160, h: 1080 }, cx: 600, stacked: true, titleTop: 125, titleFont: 52, circ: 56, circTop: 195, cv: { top: 275, w: 800, h: 430 }, hint: { top: 730, w: 900, fs: 22 }, sl: { top: 835, track: 420 }, btn: { top: 965, bl: 130, br: 1070 } },
};

/**
 * Jendela "Zoom / Geser": tamu memperbesar dan menggeser foto di dalam slot template.
 *  - geser foto dengan jari / mouse, cubit dua jari atau roda mouse untuk zoom, atau tombol − / + dan penggeser
 *  - bisa pindah antar slot lewat nomor di atas; hasilnya tersimpan per slot (editorState.adjust)
 * @param slots   [{ n, aspect, url, radius }]  slot yang punya foto (n = nomor slot)
 */
export default function PhotoAdjustModal({ slots, startSlot, adjust, filterId, mirror, onChange, onClose }) {
  const tr = useTr();
  const shape = useShape();
  const Z = ZM[shape];
  const [cur, setCur] = useState(() => (slots.some((s) => s.n === startSlot) ? startSlot : slots[0]?.n));
  const slot = slots.find((s) => s.n === cur) ?? slots[0];
  const [photoAR, setPhotoAR] = useState(null);
  const [a, setA] = useState({ z: 1, tx: 0, ty: 0 });
  const [full, setFull] = useState(true); // bawaan: foto utuh + bingkai slot (area gelap di luar bingkai = terpotong); tombol untuk melihat hasil di slot
  const boxRef = useRef(null);
  const pts = useRef(new Map());
  const gest = useRef(null);
  const live = useRef(a); live.current = a;

  // Muat foto untuk tahu rasio aslinya (batas geser bergantung padanya)
  useEffect(() => {
    if (!slot) return undefined;
    let dead = false;
    setPhotoAR(null);
    const im = new Image();
    im.onload = () => { if (!dead) setPhotoAR(im.naturalWidth / (im.naturalHeight || 1)); };
    im.src = slot.url;
    return () => { dead = true; };
  }, [slot?.url]); // eslint-disable-line react-hooks/exhaustive-deps

  // Ganti slot -> muat pengaturan tersimpan slot itu
  useEffect(() => { setA(adjust?.[cur] ? { z: adjust[cur].z || 1, tx: adjust[cur].tx || 0, ty: adjust[cur].ty || 0 } : { z: 1, tx: 0, ty: 0 }); }, [cur]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!slot) return null;
  const AR = slot.aspect || 1;
  const pAR = photoAR || AR;
  const cwF = pAR > AR ? pAR / AR : 1, chF = pAR > AR ? 1 : AR / pAR;
  const clamp = (v) => clampAdjust(v, AR, pAR);
  const commit = (v) => onChange(cur, isNeutral(v) ? null : v);
  const apply = (v, save = false) => { const c = clamp(v); setA(c); if (save) commit(c); return c; };
  const setZoom = (z, save) => apply({ ...live.current, z }, save);

  const down = (e) => {
    e.currentTarget.setPointerCapture?.(e.pointerId);
    pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const r = boxRef.current.getBoundingClientRect();
    if (pts.current.size === 2) {
      const [p, q] = [...pts.current.values()];
      gest.current = { mode: "pinch", d0: Math.hypot(p.x - q.x, p.y - q.y) || 1, z0: live.current.z };
    } else gest.current = { mode: "pan", x0: e.clientX, y0: e.clientY, tx0: live.current.tx, ty0: live.current.ty, w: r.width, h: r.height };
  };
  const move = (e) => {
    if (!pts.current.has(e.pointerId) || !gest.current) return;
    pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const g = gest.current;
    if (g.mode === "pinch" && pts.current.size >= 2) {
      const [p, q] = [...pts.current.values()];
      apply({ ...live.current, z: g.z0 * (Math.hypot(p.x - q.x, p.y - q.y) / g.d0) });
    } else if (g.mode === "pan") {
      const dx = (e.clientX - g.x0) / g.w, dy = (e.clientY - g.y0) / g.h;
      if (full) apply({ ...live.current, tx: g.tx0 - dx * live.current.z * cwF, ty: g.ty0 - dy * live.current.z * chF });
      else apply({ ...live.current, tx: g.tx0 + dx, ty: g.ty0 + dy });
    }
  };
  const up = (e) => {
    pts.current.delete(e.pointerId);
    if (pts.current.size === 0) { gest.current = null; commit(live.current); }
    else if (pts.current.size === 1) { // dari cubit kembali ke geser satu jari
      const [p] = [...pts.current.values()], r = boxRef.current.getBoundingClientRect();
      gest.current = { mode: "pan", x0: p.x, y0: p.y, tx0: live.current.tx, ty0: live.current.ty, w: r.width, h: r.height };
    }
  };
  const wheel = (e) => setZoom(live.current.z * Math.exp(-e.deltaY * 0.0015), true);

  const { fx, fy } = overflowFrac(a.z, AR, pAR);
  // Bingkai slot di atas foto utuh (pecahan lebar/tinggi foto)
  const wF = 1 / (a.z * cwF), hF = 1 / (a.z * chF);
  const winL = 0.5 - a.tx / (a.z * cwF) - wF / 2, winT = 0.5 - a.ty / (a.z * chF) - hF / 2;
  const canPan = fx > 0.001 || fy > 0.001;
  const pct = Math.max(0, Math.min(1, (a.z - 1) / Math.max(0.01, ADJ_MAX - 1))) * 100;
  const sl = Z.sl, sLeft = Z.cx - (67 + 17 + sl.track + 18 + 67) / 2;
  const boxW = `min(${U(Z.cv.w)}, calc(${U(Z.cv.h)} * ${full ? pAR : AR}))`;

  return (
    <div className="absolute inset-0 z-50" style={{ background: PAPY_BG }} role="dialog" aria-label={tr("Zoom dan geser foto", { id: "Zoom dan geser foto", en: "Zoom and pan photo" })}>
      {/* Pita renda merah atas & bawah: hanya sebagian terlihat (sesuai desain) supaya tidak menabrak bingkai */}
      <img aria-hidden="true" alt="" draggable={false} src={topUrl} style={{ position: "absolute", left: 0, width: "100%", height: "auto", top: U(Z.band.top), zIndex: 1, pointerEvents: "none" }} />
      <img aria-hidden="true" alt="" draggable={false} src={bottomUrl} style={{ position: "absolute", left: 0, width: "100%", height: "auto", bottom: U(Z.band.bottom), zIndex: 1, pointerEvents: "none" }} />
      <div className="strip-stage">
        <div className="sess-rvframe" style={{ left: U(Z.fr.x), top: U(Z.fr.y), width: U(Z.fr.w), height: U(Z.fr.h), backgroundImage: `url(${FRAME[shape]})`, zIndex: 0 }} />
        <div className="sess-rvtray" style={{ left: U(Z.fr.x + ZFR), top: U(Z.fr.y + ZFR), width: U(Z.fr.w - 2 * ZFR), height: U(Z.fr.h - 2 * ZFR), zIndex: 0 }} />

        {/* Judul + nomor slot */}
        {Z.stacked ? (
          <>
            <p className="zm-title" style={{ left: 0, width: "100%", top: U(Z.titleTop), fontSize: U(Z.titleFont), textAlign: "center" }}>{tr("Zoom & geser foto", { id: "Zoom & geser foto", en: "Zoom & pan photo" })}</p>
            {slots.length > 1 && <SlotDots slots={slots} cur={cur} setCur={setCur} size={Z.circ} style={{ left: 0, width: "100%", top: U(Z.circTop) }} />}
          </>
        ) : (
          <div style={{ left: 0, width: "100%", top: U(Z.titleTop), height: U(Z.circ), display: "flex", alignItems: "center", justifyContent: "center", gap: U(20), zIndex: 2 }}>
            <p className="zm-title" style={{ position: "static", fontSize: U(Z.titleFont) }}>{tr("Zoom & geser foto", { id: "Zoom & geser foto", en: "Zoom & pan photo" })}</p>
            {slots.length > 1 && <SlotDots slots={slots} cur={cur} setCur={setCur} size={Z.circ} style={{ position: "static" }} />}
          </div>
        )}

        {/* Jendela slot: persis bentuk slot di template — atau, kalau "Lihat seluruh foto" aktif, foto utuh dengan bingkai slot */}
        <div style={{ left: U(Z.cx - Z.cv.w / 2), top: U(Z.cv.top), width: U(Z.cv.w), height: U(Z.cv.h), display: "flex", alignItems: "center", justifyContent: "center", zIndex: 2 }}>
          {full ? (
            <div ref={boxRef} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onWheel={wheel}
              style={{ position: "relative", overflow: "hidden", aspectRatio: String(pAR), width: boxW, maxHeight: "100%", background: "#222", touchAction: "none", cursor: "grab", userSelect: "none" }}>
              <FilteredImg src={slot.url} filterId={filterId} mirror={mirror} style={{ width: "100%", height: "100%", objectFit: "fill", display: "block", pointerEvents: "none" }} />
              <div style={{ position: "absolute", left: `${winL * 100}%`, top: `${winT * 100}%`, width: `${wF * 100}%`, height: `${hF * 100}%`, boxSizing: "border-box", border: "2px solid rgba(255,255,255,.9)", boxShadow: "0 0 0 9999px rgba(0,0,0,.5)", pointerEvents: "none" }} />
            </div>
          ) : (
            <div ref={boxRef} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onWheel={wheel}
              style={{ position: "relative", overflow: "hidden", aspectRatio: String(AR), width: boxW, maxHeight: "100%", background: "#222", borderRadius: slot.radius || 0, border: "3px solid #C12128", touchAction: "none", cursor: canPan ? "grab" : "default", userSelect: "none" }}>
              <AdjustedPhoto url={slot.url} slotAR={AR} adj={a} radius={0} mirror={mirror} filterId={filterId} />
            </div>
          )}
        </div>

        <p className="zm-hint" style={{ left: U(Z.cx - Z.hint.w / 2), width: U(Z.hint.w), top: U(Z.hint.top), fontSize: U(Z.hint.fs) }}>
          {full ? tr("Bagian terang (bingkai putih) masuk slot · bagian gelap terpotong · geser bingkai dengan jari, zoom dengan tombol +/− atau cubit", { id: "Bagian terang (bingkai putih) masuk slot · bagian gelap terpotong · geser bingkai dengan jari, zoom dengan tombol +/− atau cubit", en: "The bright part (white frame) goes in the slot · the dark part is cropped · drag the frame with your finger, zoom with the +/− buttons or pinch" }) : tr("Geser foto dengan jari, zoom dengan tombol +/− atau cubit · ini hasil yang masuk slot", { id: "Geser foto dengan jari, zoom dengan tombol +/− atau cubit · ini hasil yang masuk slot", en: "Drag the photo with your finger, zoom with the +/− buttons or pinch · this is what goes in the slot" })}
        </p>

        {/* Penggeser zoom */}
        <button type="button" className="zm-round" aria-label={tr("Perkecil", { id: "Perkecil", en: "Zoom out" })} onClick={() => setZoom(live.current.z - 0.25, true)} style={{ left: U(sLeft), top: U(sl.top) }}><Minus strokeWidth={4} style={{ width: U(30), height: U(30) }} /></button>
        <input type="range" className="zm-range" min={1} max={ADJ_MAX} step={0.01} value={a.z} aria-label={tr("Zoom", { id: "Zoom", en: "Zoom" })} onChange={(e) => setZoom(Number(e.target.value))} onPointerUp={() => commit(live.current)} onKeyUp={() => commit(live.current)}
          style={{ left: U(sLeft + 84), top: U(sl.top + 33.5 - 15), width: U(sl.track), height: U(30), background: `linear-gradient(to right, #C12128 0 ${pct}%, #D6D0B0 ${pct}% 100%) center / 100% ${U(12)} no-repeat` }} />
        <button type="button" className="zm-round" aria-label={tr("Perbesar", { id: "Perbesar", en: "Zoom in" })} onClick={() => setZoom(live.current.z + 0.25, true)} style={{ left: U(sLeft + 84 + sl.track + 18), top: U(sl.top) }}><Plus strokeWidth={4} style={{ width: U(30), height: U(30) }} /></button>

        {/* Tombol bawah */}
        <button type="button" className="zm-pill zm-pill--o" disabled={isNeutral(a)} onClick={() => { setA({ z: 1, tx: 0, ty: 0 }); onChange(cur, null); }} style={{ left: U(Z.btn.bl), top: U(Z.btn.top), width: U(150) }}>{tr("Reset", { id: "Reset", en: "Reset" })}</button>
        <button type="button" className="zm-pill" onClick={() => setFull((v) => !v)} style={{ left: U(Z.cx - 142.5), top: U(Z.btn.top), width: U(285) }}>
          {full ? tr("Lihat hasil di slot", { id: "Lihat hasil di slot", en: "See result in slot" }) : tr("Lihat seluruh foto", { id: "Lihat seluruh foto", en: "See whole photo" })}
        </button>
        <button type="button" className="zm-pill" onClick={() => { commit(live.current); onClose(); }} style={{ left: U(Z.btn.br - 150), top: U(Z.btn.top), width: U(150) }}>{tr("Selesai", { id: "Selesai", en: "Done" })}</button>
      </div>
    </div>
  );
}

// Nomor slot (lingkaran): yang dipilih terisi merah
function SlotDots({ slots, cur, setCur, size, style }) {
  return (
    <div style={{ display: "flex", gap: `calc(var(--u) * ${size * 0.2})`, justifyContent: "center", alignItems: "center", zIndex: 2, ...style }}>
      {slots.map((s) => (
        <button key={s.n} type="button" onClick={() => setCur(s.n)} aria-pressed={s.n === cur}
          style={{ width: U(size), height: U(size), borderRadius: "50%", border: `${U(3)} solid #C12128`, background: s.n === cur ? "#C12128" : "transparent", color: s.n === cur ? "#F2EADE" : "#C12128", fontFamily: '"Instrument Serif", Georgia, serif', fontSize: U(size * 0.7), lineHeight: 1, padding: 0 }}>{s.n + 1}</button>
      ))}
    </div>
  );
}
