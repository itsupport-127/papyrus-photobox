import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, Check, X, RotateCw, Timer } from "lucide-react";
import { LayerContent, LayerBox, containerStyle } from "./TemplatePreview";
import { photoSlotPlan } from "../utils/templatePhotos";
import WelcomeDecor, { WELCOME_BG } from "./WelcomeDecor";
import PapyScrollBar from "./PapyScrollBar";
import BrandLogo from "./BrandLogo";
import { listStickers } from "../services/stickerService";
import { trackPointerDrag } from "../utils/dragGesture";
import useShape from "../hooks/useShape";
import { useTr } from "../i18n";

// Satuan desain: 1 = 1px pada kanvas 1728x1117 (lihat .strip-screen di index.css)
const U = (n) => `calc(var(--u) * ${n})`;
const fit = (ar, maxW, maxH) => (ar >= maxW / maxH ? { w: maxW, h: maxW / ar } : { w: maxH * ar, h: maxH });
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const EDF = 55; // tebal bingkai renda (px desain)
const FRAME_URL = { landscape: "var(--t-img-ed-land)", portrait: "var(--t-img-ed-port)", square: "var(--t-img-ed-sq)" };
// Posisi per bentuk layar (desain Papyrus "stiker"; kanvas landscape 1728x1117). Portrait & square disusun dengan gaya yang sama.
const LAYOUT = {
  landscape: {
    panel: { x: 19, y: 85, w: 1690, h: 1018 }, title: { left: 681, top: 60 }, timer: { left: 1530, top: 18, w: 167, h: 55, fs: 40 },
    preview: { x: 122, y: 168, w: 572, h: 853 },
    pal: { left: 742, top: 176, width: 865, height: 835, r: 190 }, tabs: { left: 795, top: 205, width: 757 },
    grid: { left: 795, top: 240, topTabs: 270, width: 757, bottom: 912 }, cols: 9, cell: 76, gap: 9, bar: { left: 1574 },
    hint: { left: 868, top: 925, width: 622, height: 72, font: 28 }, logo: { left: 70, top: 16, width: 150 }, back: { left: 790, top: 917 }, finish: { left: 1504, top: 917 }, btn: 68,
  },
  square: {
    panel: { x: 15, y: 65, w: 1170, h: 1110 }, title: { left: 468, top: 14 }, timer: { left: 1010, top: 18, w: 167, h: 55, fs: 40 },
    preview: { x: 90, y: 145, w: 300, h: 900 },
    pal: { left: 420, top: 140, width: 700, height: 940, r: 110 }, tabs: { left: 455, top: 170, width: 600 },
    grid: { left: 455, top: 200, topTabs: 232, width: 600, bottom: 980 }, cols: 6, cell: 90, gap: 12, bar: { left: 1075 },
    hint: { left: 530, top: 990, width: 490, height: 70, font: 24 }, logo: { left: 35, top: 12, width: 130 }, back: { left: 450, top: 992 }, finish: { left: 1030, top: 992 }, btn: 66,
  },
  portrait: {
    panel: { x: 10, y: 75, w: 1060, h: 1690 }, title: { left: 408, top: 22 }, timer: { left: 893, top: 18, w: 167, h: 55, fs: 40 },
    preview: { x: 90, y: 160, w: 900, h: 770 },
    pal: { left: 90, top: 950, width: 900, height: 745, r: 120 }, tabs: { left: 125, top: 985, width: 800 },
    grid: { left: 120, top: 990, topTabs: 1030, width: 800, bottom: 1600 }, cols: 8, cell: 92, gap: 8, bar: { left: 944 },
    hint: { left: 200, top: 1612, width: 650, height: 70, font: 28 }, logo: { left: 40, top: 14, width: 140 }, back: { left: 125, top: 1614 }, finish: { left: 880, top: 1614 }, btn: 68,
  },
};
const DEFAULT_W = 20; // lebar stiker baru (% lebar kanvas)

/** Stiker yang sudah ditaruh, tanpa interaksi (dipakai pratinjau di langkah filter). */
export function StickerStatic({ stickers = [] }) {
  return stickers.map((st) => st?.src && (
    <img key={st.id} src={st.src} alt="" draggable={false}
      style={{ position: "absolute", left: `${st.x}%`, top: `${st.y}%`, width: `${st.w}%`, aspectRatio: `${st.ar || 1}`, transform: `translate(-50%, -50%) rotate(${st.rot || 0}deg)`, pointerEvents: "none", zIndex: 6 }} />
  ));
}

/**
 * Halaman "Add sticker" (halaman terpisah setelah filter).
 *  - Seret stiker dari daftar ke bingkai, ATAU ketuk stiker lalu ketuk lokasi di bingkai.
 *  - Stiker di bingkai: seret = pindah, ketuk = pilih; tombol ✕ hapus, pegangan kanan-bawah = ubah ukuran + putar.
 *  - Kategori stiker (kalau admin membuatnya) tampil sebagai tab di atas daftar.
 */
export default function StickerStep({ session, dispatch, photoAssignment, timerText, onBack, onFinish }) {
  const tr = useTr();
  const shape = useShape();
  const L = LAYOUT[shape];
  const PREVIEW_BOX = L.preview, CELL = L.cell;
  const template = session.selectedTemplate;
  const layers = template?.layers ?? [];
  const cw = template?.canvasWidth ?? 1200;
  const ch = template?.canvasHeight ?? 1800;
  const { filter, mirror, stickers } = session.editorState;

  const [lib, setLib] = useState(null); // hasil listStickers()
  const [cat, setCat] = useState("all"); // all | id kategori | none
  const [armed, setArmed] = useState(null); // stiker (dari daftar) yang siap ditaruh dengan ketukan
  const [selectedId, setSelectedId] = useState(null);
  const [drag, setDrag] = useState(null); // { sticker, x, y, over }
  const frameRef = useRef(null);
  const listRef = useRef(null);
  const suppressClick = useRef(false);

  useEffect(() => { let off = false; listStickers().then((d) => !off && setLib(d)); return () => { off = true; }; }, []);

  const frame = fit(cw / ch, PREVIEW_BOX.w, PREVIEW_BOX.h);
  const cats = lib?.categories ?? [];
  const showTabs = cats.length > 0;
  const shown = useMemo(() => {
    const all = lib?.stickers ?? [];
    if (cat === "all") return all;
    if (cat === "none") return all.filter((s) => !s.categoryId);
    return all.filter((s) => s.categoryId === cat);
  }, [lib, cat]);

  const selected = stickers.find((s) => s.id === selectedId) ? selectedId : null;

  const pointInFrame = (cx, cy) => {
    const r = frameRef.current?.getBoundingClientRect();
    if (!r) return null;
    if (cx < r.left || cx > r.right || cy < r.top || cy > r.bottom) return null;
    return { x: ((cx - r.left) / r.width) * 100, y: ((cy - r.top) / r.height) * 100 };
  };

  const place = useCallback((sticker, pt) => {
    const id = `st-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    const ar = sticker.width && sticker.height ? sticker.width / sticker.height : 1;
    dispatch({ type: "ADD_STICKER", payload: { sticker: { id, src: sticker.url, ar, x: clamp(pt.x, 0, 100), y: clamp(pt.y, 0, 100), w: DEFAULT_W, rot: 0 } } });
    setSelectedId(id);
  }, [dispatch]);

  // ---- Seret dari daftar ke bingkai (pointer events: jalan di mouse & layar sentuh) ----
  const beginPaletteDrag = (e, sticker) => {
    trackPointerDrag(e, {
      scrollEl: listRef.current, // geser atas-bawah = scroll daftar, geser jelas ke samping = seret stiker
      onMove: (ev) => setDrag({ sticker, x: ev.clientX, y: ev.clientY, over: !!pointInFrame(ev.clientX, ev.clientY) }),
      onEnd: (ev, released, kind) => {
        suppressClick.current = true;
        setTimeout(() => { suppressClick.current = false; }, 0);
        if (kind === "drag" && released) {
          const pt = pointInFrame(ev.clientX, ev.clientY);
          if (pt) { place(sticker, pt); setArmed(null); } // dilepas di luar bingkai = batal
        }
        setDrag(null);
      },
    });
  };

  // ---- Pindah stiker yang sudah di bingkai ----
  const beginMove = (e, st) => {
    e.stopPropagation();
    setSelectedId(st.id);
    const r = frameRef.current?.getBoundingClientRect();
    if (!r) return;
    const sx = e.clientX, sy = e.clientY, x0 = st.x, y0 = st.y;
    const move = (ev) => dispatch({ type: "UPDATE_STICKER", payload: { id: st.id, patch: {
      x: clamp(x0 + ((ev.clientX - sx) / r.width) * 100, 0, 100), y: clamp(y0 + ((ev.clientY - sy) / r.height) * 100, 0, 100) } } });
    const end = () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", end); window.removeEventListener("pointercancel", end); };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", end);
  };

  // ---- Ubah ukuran + putar lewat pegangan kanan-bawah ----
  const beginResize = (e, st) => {
    e.stopPropagation();
    e.preventDefault();
    const r = frameRef.current?.getBoundingClientRect();
    if (!r) return;
    const cx = r.left + (st.x / 100) * r.width, cy = r.top + (st.y / 100) * r.height;
    const d0 = Math.max(8, Math.hypot(e.clientX - cx, e.clientY - cy));
    const a0 = Math.atan2(e.clientY - cy, e.clientX - cx);
    const w0 = st.w, rot0 = st.rot || 0;
    const move = (ev) => {
      const d = Math.hypot(ev.clientX - cx, ev.clientY - cy);
      const a = Math.atan2(ev.clientY - cy, ev.clientX - cx);
      dispatch({ type: "UPDATE_STICKER", payload: { id: st.id, patch: { w: clamp(w0 * (d / d0), 4, 90), rot: Math.round((rot0 + ((a - a0) * 180) / Math.PI) * 10) / 10 } } });
    };
    const end = () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", end); window.removeEventListener("pointercancel", end); };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", end);
  };

  const remove = (id) => { dispatch({ type: "REMOVE_STICKER", payload: { id } }); setSelectedId(null); };

  useEffect(() => {
    const onKey = (e) => { if ((e.key === "Delete" || e.key === "Backspace") && selected) remove(selected); if (e.key === "Escape") { setArmed(null); setSelectedId(null); } };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  // Ketuk bingkai kosong: taruh stiker yang sedang "siap", atau batalkan pilihan
  const onFrameClick = (e) => {
    if (suppressClick.current) return;
    if (armed) { const pt = pointInFrame(e.clientX, e.clientY); if (pt) place(armed, pt); }
    else setSelectedId(null);
  };

  const onTileClick = (s) => {
    if (suppressClick.current) return;
    setArmed((a) => (a?.id === s.id ? null : s));
    setSelectedId(null);
  };

  const tabTop = L.tabs.top, gridTop = showTabs ? L.grid.topTabs : L.grid.top;

  return (
    <div className="kiosk-screen strip-screen h-full w-full overflow-hidden select-none" data-shape={shape}>
      <div className="absolute inset-0" style={{ background: WELCOME_BG }}><WelcomeDecor /></div>
      <div className="strip-stage">
        {/* Bingkai renda merah + alas krem */}
        <div className="sess-rvframe" style={{ left: U(L.panel.x), top: U(L.panel.y), width: U(L.panel.w), height: U(L.panel.h), backgroundImage: FRAME_URL[shape], zIndex: 0 }} />
        <div className="sess-rvtray" style={{ left: U(L.panel.x + EDF), top: U(L.panel.y + EDF), width: U(L.panel.w - 2 * EDF), height: U(L.panel.h - 2 * EDF), zIndex: 0 }} />
        <div className="sess-red ed-cap" style={{ left: U(L.title.left), top: U(L.title.top), width: U(264), height: U(86), borderRadius: U(36), fontSize: U(62), zIndex: 4, pointerEvents: "none" }}>{tr("Add sticker", { id: "Tambah stiker", en: "Add sticker" }).replace(/\b\w/g, (m) => m.toUpperCase())}</div>
        <BrandLogo draggable={false} className="strip-logo" style={{ left: U(L.logo.left), top: U(L.logo.top), width: U(L.logo.width) }} />
        <div className="pay-timer sess-timer" role="timer" style={{ left: U(L.timer.left), top: U(L.timer.top), width: U(L.timer.w), height: U(L.timer.h), fontSize: U(L.timer.fs), zIndex: 3 }}><Timer aria-hidden="true" strokeWidth={2.6} style={{ width: U(28), height: U(28) }} />{timerText.replace(".", ":")}</div>

        {/* Panel krem tempat daftar stiker */}
        <div style={{ left: U(L.pal.left), top: U(L.pal.top), width: U(L.pal.width), height: U(L.pal.height), borderRadius: U(L.pal.r), background: "#F3EFE4" }} />

        {/* Bingkai template (area tujuan stiker) */}
        <div style={{ left: U(PREVIEW_BOX.x), top: U(PREVIEW_BOX.y), width: U(PREVIEW_BOX.w), height: U(PREVIEW_BOX.h), display: "flex", alignItems: "center", justifyContent: "center" }}>
          <div ref={frameRef} onClick={onFrameClick} className="relative"
            style={{ width: U(frame.w), height: U(frame.h), boxShadow: drag?.over ? "0 0 0 3px rgb(var(--t-primary))" : armed ? "0 0 0 3px #E8777D" : "0 2px 10px rgba(0,0,0,.25)", cursor: armed ? "crosshair" : "default", touchAction: "none" }}>
            {/* Lapisan terpotong: template + stiker (sama dengan hasil akhir yang dipotong tepi kanvas) */}
            <div className="absolute inset-0 overflow-hidden" style={{ ...containerStyle, background: template?.backgroundColor || "#fff" }}>
              {layers.filter((l) => l.visible !== false).map((layer) => {
                const shotIndex = layer.type === "photo-slot" ? photoAssignment.get(layer.id) : undefined;
                return (
                  <LayerBox key={layer.id} layer={layer} canvasWidth={cw}>
                    <LayerContent layer={layer} canvasWidth={cw} canvasHeight={ch}
                      photoUrl={shotIndex !== undefined ? session.shots[shotIndex] : undefined} filterId={filter} mirror={mirror} adjust={session.editorState.adjust?.[photoSlotPlan(layers).indexByLayer.get(layer.id)]} />
                  </LayerBox>
                );
              })}
              {stickers.map((st) => st?.src && (
                <div key={st.id} onPointerDown={(e) => beginMove(e, st)} onClick={(e) => e.stopPropagation()}
                  style={{ position: "absolute", left: `${st.x}%`, top: `${st.y}%`, width: `${st.w}%`, aspectRatio: `${st.ar || 1}`, transform: `translate(-50%, -50%) rotate(${st.rot || 0}deg)`, cursor: "move", touchAction: "none", zIndex: st.id === selected ? 8 : 6 }}>
                  <img src={st.src} alt="" draggable={false} style={{ width: "100%", height: "100%", objectFit: "contain", pointerEvents: "none", display: "block" }} />
                  {st.id === selected && <div style={{ position: "absolute", inset: 0, border: "2px dashed rgb(var(--t-primary))", pointerEvents: "none" }} />}
                </div>
              ))}
            </div>

            {/* Tombol hapus & pegangan ukuran/putar: di lapisan tidak terpotong supaya tetap terlihat di tepi bingkai */}
            {stickers.filter((st) => st?.src && st.id === selected).map((st) => (
              <div key={`ctl-${st.id}`} style={{ position: "absolute", left: `${st.x}%`, top: `${st.y}%`, width: `${st.w}%`, aspectRatio: `${st.ar || 1}`, transform: `translate(-50%, -50%) rotate(${st.rot || 0}deg)`, pointerEvents: "none", zIndex: 9 }}>
                <button type="button" aria-label={tr("Hapus stiker", { id: "Hapus stiker", en: "Remove sticker" })} onPointerDown={(e) => e.stopPropagation()} onClick={(e) => { e.stopPropagation(); remove(st.id); }}
                  style={{ position: "absolute", left: 0, top: 0, width: U(36), height: U(36), transform: "translate(-50%, -50%)", borderRadius: "50%", background: "rgb(var(--t-primary))", border: "2px solid rgb(var(--t-paper))", display: "flex", alignItems: "center", justifyContent: "center", padding: 0, pointerEvents: "auto" }}>
                  <X color="#fff" strokeWidth={3.5} style={{ width: U(20), height: U(20) }} />
                </button>
                <div role="slider" aria-label={tr("Ubah ukuran dan putar", { id: "Ubah ukuran dan putar", en: "Resize and rotate" })} onPointerDown={(e) => beginResize(e, st)}
                  style={{ position: "absolute", right: 0, bottom: 0, width: U(36), height: U(36), transform: "translate(50%, 50%)", borderRadius: "50%", background: "#fff", border: "2px solid rgb(var(--t-primary))", display: "flex", alignItems: "center", justifyContent: "center", cursor: "nwse-resize", touchAction: "none", pointerEvents: "auto" }}>
                  <RotateCw color="rgb(var(--t-primary))" strokeWidth={3} style={{ width: U(20), height: U(20) }} />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Tab kategori (hanya kalau admin membuat kategori) */}
        {showTabs && (
          <div style={{ left: U(L.tabs.left), top: U(tabTop), width: U(L.tabs.width), display: "flex", gap: U(8), flexWrap: "nowrap", overflowX: "auto", scrollbarWidth: "none", zIndex: 2, justifyContent: "space-between", paddingBottom: U(2) }}>
            {[{ id: "all", label: tr("Semua", { id: "Semua", en: "All" }) }, ...cats.map((c) => ({ id: c.id, label: c.label })), ...(lib?.uncategorized ? [{ id: "none", label: tr("Lainnya", { id: "Lainnya", en: "Other" }) }] : [])].map((c) => (
              <button key={c.id} type="button" onClick={() => setCat(c.id)}
                style={{ flex: "1 0 auto", height: U(40), padding: `0 ${U(shape === "square" ? 9 : 14)}`, borderRadius: 9999, border: `${U(2)} solid rgb(var(--t-primary))`, boxSizing: "border-box", fontSize: U(shape === "square" ? 21 : 25), fontFamily: 'var(--t-font-title)', background: cat === c.id ? "rgb(var(--t-primary))" : "transparent", color: cat === c.id ? "rgb(var(--t-cream))" : "rgb(var(--t-primary))", whiteSpace: "nowrap", lineHeight: 1 }}>
                {c.label}
              </button>
            ))}
          </div>
        )}

        {/* Daftar stiker */}
        <div style={{ left: U(L.grid.left), top: U(gridTop), width: U(L.grid.width), height: U(L.grid.bottom - gridTop), overflow: "hidden", zIndex: 2 }}>
          <div ref={listRef} className="ed-list" style={{ position: "absolute", inset: 0, touchAction: "pan-y", overflowY: "auto", overflowX: "hidden", scrollbarWidth: "none" }}>
            <div style={{ display: "grid", gridTemplateColumns: `repeat(${L.cols}, ${U(CELL)})`, columnGap: U(L.gap), rowGap: U(L.gap), padding: `${U(4)} 0` }}>
              {shown.map((s) => (
                <button key={s.id} type="button" title={s.name} aria-label={tr("Stiker {name}", { id: "Stiker {name}", en: "Sticker {name}" }, { name: s.name || "" })} onClick={() => onTileClick(s)} onPointerDown={(e) => beginPaletteDrag(e, s)}
                  style={{ width: U(CELL), height: U(CELL), padding: U(5), border: 0, borderRadius: U(16), boxSizing: "border-box", touchAction: "none",
                    background: armed?.id === s.id ? "rgb(var(--t-primary) / .12)" : "transparent", outline: armed?.id === s.id ? `${U(3)} solid rgb(var(--t-primary))` : "none" }}>
                  <img src={s.url} alt="" draggable={false} style={{ width: "100%", height: "100%", objectFit: "contain", pointerEvents: "none" }} />
                </button>
              ))}
            </div>
            {lib && shown.length === 0 && <p style={{ textAlign: "center", color: "rgb(var(--t-ink))", fontFamily: 'var(--t-font-title)', fontStyle: "italic", fontSize: U(30) }}>{tr("Belum ada stiker di kategori ini.", { id: "Belum ada stiker di kategori ini.", en: "No stickers in this category yet." })}</p>}
          </div>
        </div>

        <PapyScrollBar scrollRef={listRef} deps={shown.length} track={{ left: L.bar.left, top: gridTop - 5, height: L.grid.bottom - gridTop + 10 }} />

        <p className="ed-hint" style={{ left: U(L.hint.left), top: U(L.hint.top), width: U(L.hint.width), height: U(L.hint.height), fontSize: U(L.hint.font), color: "#5B4A45", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <span>{armed ? tr("Ketuk lokasi di foto untuk menaruh stiker", { id: "Ketuk lokasi di foto untuk menaruh stiker", en: "Tap a spot on the photo to place the sticker" }) : tr("Seret stiker ke foto, atau ketuk stiker lalu ketuk lokasinya", { id: "Seret stiker ke foto, atau ketuk stiker lalu ketuk lokasinya", en: "Drag a sticker onto the photo, or tap a sticker then tap a spot" })}</span>
        </p>

        {/* Kembali (ke filter) & selesai */}
        <button type="button" className="sess-red" aria-label={tr("Kembali", { id: "Kembali", en: "Back" })} onClick={onBack}
          style={{ left: U(L.back.left), top: U(L.back.top), width: U(L.btn), height: U(L.btn), padding: 0, zIndex: 4 }}>
          <ChevronLeft color="rgb(var(--t-cream))" strokeWidth={3} style={{ width: U(40), height: U(40) }} />
        </button>
        <button type="button" className="sess-red" aria-label={tr("Selesai", { id: "Selesai", en: "Done" })} onClick={onFinish}
          style={{ left: U(L.finish.left), top: U(L.finish.top), width: U(L.btn), height: U(L.btn), padding: 0, zIndex: 4 }}>
          <Check color="rgb(var(--t-cream))" strokeWidth={3.6} style={{ width: U(40), height: U(40) }} />
        </button>
      </div>

      {drag && (
        <img src={drag.sticker.url} alt="" draggable={false}
          style={{ position: "fixed", left: drag.x, top: drag.y, width: 84, height: 84, objectFit: "contain", transform: "translate(-50%, -50%)", pointerEvents: "none", zIndex: 60, opacity: 0.92, filter: "drop-shadow(0 6px 10px rgba(0,0,0,.35))" }} />
      )}
    </div>
  );
}
