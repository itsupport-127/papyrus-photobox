import React, { useRef, useState } from "react";
import { useTr } from "../i18n";
import { ChevronLeft, Trash2, ZoomIn, Timer } from "lucide-react";
import SlotGestureLayer from "../components/SlotGestureLayer";
import PhotoAdjustModal from "../components/PhotoAdjustModal";
import { LayerContent, LayerBox, containerStyle } from "../components/TemplatePreview";
import WelcomeDecor, { WELCOME_BG } from "../components/WelcomeDecor";
import BrandLogo from "../components/BrandLogo";
import PapyScrollBar from "../components/PapyScrollBar";
import StickerStep, { StickerStatic } from "../components/StickerStep";
import { photoSlotPlan } from "../utils/templatePhotos";
import { getFilterOptions } from "../utils/filters";
import FilteredImg from "../components/FilteredImg";
import { trackPointerDrag } from "../utils/dragGesture";
import appConfig from "../config/appConfig";
import useCountdown from "../hooks/useCountdown";
import useShape from "../hooks/useShape";

// Satuan desain: 1 = 1px pada kanvas 1728x1117 (lihat .strip-screen di index.css)
const U = (n) => `calc(var(--u) * ${n})`;
const fit = (ar, maxW, maxH) => (ar >= maxW / maxH ? { w: maxW, h: maxW / ar } : { w: maxH * ar, h: maxH });
const EDF = 55; // tebal bingkai renda (px desain)
const FRAME_URL = { landscape: "var(--t-img-ed-land)", portrait: "var(--t-img-ed-port)", square: "var(--t-img-ed-sq)" };

// Posisi per bentuk layar (desain Papyrus). Landscape = desain "pilih foto / filter" (kanvas 1728x1117);
// portrait (1080x1800) & square (1200x1200) memakai susunan yang sama, disesuaikan ruangnya.
const LAYOUT = {
  landscape: {
    panel: { x: 19, y: 85, w: 1690, h: 1018 }, logo: { left: 789, top: 22, width: 149 }, timer: { left: 1530, top: 18, w: 167, h: 55, fs: 40 },
    preview: { x: 160, y: 228, w: 379, h: 565 },
    listBg: { left: 593, top: 179, width: 332, height: 808, r: 30 }, list: { left: 617, top: 255, width: 244, height: 696 }, tile: { w: 244, h: 162.7, gap: 27 }, bar: { left: 885, top: 195, height: 770 },
    trash: { left: 160, top: 827, size: 66 }, adj: { left: 253, top: 829, width: 282, height: 64, font: 44, label: "Zoom/Geser" },
    hint: { left: 150, top: 913, width: 390, font: 29 },
    glass: { left: 973, top: 254, width: 638, height: 673, r: 150 },
    mirror: { left: 1126, top: 327, scale: 1 },
    filters: { left: 1044, top: 351, width: 496, height: 444, r: 109, cols: 3, centers: [109, 248, 386], r0: 69, step: 180, circle: 112, iw: 140, font: 25 },
    next: { left: 1221, top: 832 }, nextLocked: { left: 1199, top: 913 }, lock: { cx: 1292, cy: 597, w: 130 },
  },
  square: {
    panel: { x: 15, y: 65, w: 1170, h: 1110 }, logo: { left: 525, top: 6, width: 150 }, timer: { left: 1010, top: 18, w: 167, h: 55, fs: 40 },
    preview: { x: 85, y: 140, w: 290, h: 700 },
    listBg: { left: 395, top: 140, width: 290, height: 900, r: 30 }, list: { left: 417, top: 160, width: 215, height: 860 }, tile: { w: 215, h: 143.3, gap: 22 }, bar: { left: 647, top: 155, height: 870 },
    trash: { left: 85, top: 860, size: 66 }, adj: { left: 163, top: 861, width: 212, height: 64, font: 38, label: "Zoom/Geser" },
    hint: { left: 80, top: 945, width: 310, font: 24 },
    glass: { left: 710, top: 140, width: 400, height: 900, r: 110 },
    mirror: { left: 769, top: 170, scale: 0.85 },
    filters: { left: 730, top: 260, width: 360, height: 560, r: 70, cols: 3, centers: [65, 180, 295], r0: 30, step: 165, circle: 92, iw: 110, font: 21 },
    next: { left: 839, top: 850 }, nextLocked: { left: 817, top: 980 }, lock: { cx: 910, cy: 540, w: 120 },
  },
  portrait: {
    panel: { x: 10, y: 75, w: 1060, h: 1690 }, logo: { left: 450, top: 14, width: 180 }, timer: { left: 893, top: 18, w: 167, h: 55, fs: 40 },
    preview: { x: 75, y: 150, w: 440, h: 640 },
    listBg: { left: 535, top: 150, width: 376, height: 690, r: 30 }, list: { left: 559, top: 170, width: 300, height: 650 }, tile: { w: 300, h: 200, gap: 24 }, bar: { left: 871, top: 165, height: 660 },
    trash: { left: 75, top: 808, size: 66 }, adj: { left: 153, top: 810, width: 362, height: 64, font: 44, label: "Zoom/Geser" },
    hint: { left: 75, top: 890, width: 860, font: 28 },
    glass: { left: 75, top: 955, width: 930, height: 740, r: 110 },
    mirror: { left: 375, top: 985, scale: 1 },
    filters: { left: 100, top: 1065, width: 880, height: 430, r: 80, cols: 4, centers: [110, 330, 550, 770], r0: 30, step: 190, circle: 112, iw: 150, font: 25 },
    next: { left: 469, top: 1560 }, nextLocked: { left: 447, top: 1630 }, lock: { cx: 540, cy: 1280, w: 150 },
  },
};

/**
 * Tahap 6: Pilih & Edit Foto (desain "Edit frame"), 3 langkah di satu layar:
 *  1. "pick"     : pilih foto dari daftar (scroll atas-bawah, di samping bingkai template) untuk mengisi bingkai.
 *                  Foto di bingkai bisa dilepas: klik foto lalu tombol hapus, atau seret foto ke tombol hapus.
 *                  Mirror & filter masih buram/terkunci. Setelah bingkai penuh muncul tombol NEXT.
 *  2. "style"    : Mirror/No Mirror + filter terbuka. Tombol kembali -> langkah 1, NEXT -> langkah 3.
 *  3. "stickers" : tambah stiker. Tombol kembali -> langkah 2, NEXT -> hasil.
 * Pratinjau template di kiri memakai renderer yang sama dengan composeImage (apa yang dilihat = hasil akhir).
 */
export default function EditorScreen({ session, dispatch }) {
  const tr = useTr();
  const shape = useShape();
  const portrait = shape === "portrait";
  const L = LAYOUT[shape];
  const PREVIEW_BOX = L.preview, TILE = L.tile;
  const { remaining } = useCountdown(appConfig.timers.editor, () => dispatch({ type: "FINISH_EDITOR", payload: { autofill: true } }), true);
  const timerText = `${String(Math.floor(remaining / 60)).padStart(2, "0")}.${String(remaining % 60).padStart(2, "0")}`;

  const [phaseRaw, setPhase] = useState("pick"); // pick | style | stickers
  const [selectedSlotRaw, setSelectedSlot] = useState(null); // nomor slot terisi yang dipilih (untuk hapus / diganti)
  const [drag, setDrag] = useState(null); // { shot, fromSlot, x, y, overTrash, overSlot }
  const trashRef = useRef(null);
  const listRef = useRef(null);
  const suppressClick = useRef(false);
  const pinching = useRef(false); // sedang cubit dua jari di bingkai (seretan satu jari dibatalkan)
  const [filterCat, setFilterCat] = useState(null); // null = otomatis | all | none (tanpa kategori) | nama kategori filter
  const [adjSlot, setAdjSlot] = useState(null); // nomor slot yang sedang di-zoom / digeser (jendela Zoom / Geser), null = tertutup

  const template = session.selectedTemplate;
  const layers = template?.layers ?? [];
  const cw = template?.canvasWidth ?? 1200;
  const ch = template?.canvasHeight ?? 1800;
  const plan = photoSlotPlan(layers);
  const requiredSlots = plan.count || 1;
  // chosen[n] = indeks foto di slot n, atau null kalau slot kosong
  const chosen = Array.from({ length: requiredSlots }, (_, i) => session.photosForTemplate[i] ?? null);
  const filled = chosen.filter((v) => v != null).length;
  // "Penuh" = semua foto yang ADA sudah dipasang. Kalau sesi berakhir lebih awal (waktu habis) fotonya lebih sedikit dari slot,
  // slot sisanya dibiarkan kosong — tanpa ini tombol NEXT tidak pernah muncul dan tamu terjebak menunggu timer editor.
  const full = filled >= Math.max(1, Math.min(requiredSlots, session.shots.length));
  const { filter, mirror } = session.editorState;
  const stickersOn = appConfig.settings?.general?.editorStickers !== false;
  const mirrorChoice = appConfig.settings?.general?.mirrorChoice !== false;
  // Turunan: pilihan yang slotnya sudah kosong diabaikan; bingkai tidak penuh -> kembali ke langkah 1
  const selectedSlot = selectedSlotRaw != null && chosen[selectedSlotRaw] != null ? selectedSlotRaw : null;
  const phase = full ? phaseRaw : "pick";

  const photoAssignment = new Map();
  plan.slots.forEach((l) => photoAssignment.set(l.id, session.photosForTemplate[plan.indexByLayer.get(l.id)] ?? undefined));

  const frame = fit(cw / ch, PREVIEW_BOX.w, PREVIEW_BOX.h);
  const allFilterOptions = getFilterOptions();
  // Kategori filter (dibuat admin): tab di atas daftar filter. "No Filter" selalu tampil.
  const filterCats = [...new Set(allFilterOptions.map((f) => f.category).filter(Boolean))];
  const hasUncat = allFilterOptions.some((f) => f.id !== "none" && !f.category);
  const showFilterTabs = filterCats.length > 0;
  // Banyak filter (>25): buka di kategori pertama supaya layar tidak berat menggambar ratusan pratinjau sekaligus
  const autoFilterCat = filterCats.length && allFilterOptions.length > 25 ? filterCats[0] : "all";
  const curFilterCat = filterCat === "all" || filterCat === "none" || filterCats.includes(filterCat) ? filterCat : autoFilterCat;
  const filterOptions = !showFilterTabs || curFilterCat === "all" ? allFilterOptions
    : allFilterOptions.filter((f) => f.id === "none" || (curFilterCat === "none" ? !f.category : f.category === curFilterCat));
  const TABTOP = shape === "landscape" ? 42 : 14; // landscape: tombol Mirror menumpang di tepi atas kotak filter, jadi tab diturunkan
  const FTAB = showFilterTabs ? TABTOP + 44 : 0; // tinggi area tab di dalam panel filter
  const R0 = showFilterTabs ? 0 : L.filters.r0; // awal baris filter (kalau ada tab, daftar dimulai di bawah tab)
  const swatchPhoto = session.shots[chosen.find((v) => v != null)] ?? session.shots[0];

  const removeSlot = (slot) => {
    dispatch({ type: "REMOVE_PHOTO_FROM_TEMPLATE", payload: { slot } });
    setSelectedSlot(null);
  };
  const assign = (slot, shot) => {
    dispatch({ type: "ASSIGN_PHOTO", payload: { slot, shot } });
    setSelectedSlot(null);
  };

  // ---- Seret foto: dari daftar ATAU dari slot di bingkai. Tujuan: slot mana pun (isi / ganti / tukar) atau tombol hapus.
  //      Dilepas di tempat lain = batal, foto kembali & tidak ada yang berubah. ----
  const overTrash = (x, y) => {
    const r = trashRef.current?.getBoundingClientRect();
    if (!r) return false;
    const m = 18;
    return x >= r.left - m && x <= r.right + m && y >= r.top - m && y <= r.bottom + m;
  };
  const slotAt = (x, y) => {
    for (const el of document.elementsFromPoint(x, y)) if (el.dataset?.slot !== undefined) return Number(el.dataset.slot);
    return null;
  };
  const startDrag = (e, shot, fromSlot) => {
    if (phase !== "pick" || shot == null) return;
    const info = (ev) => ({ shot, fromSlot, x: ev.clientX, y: ev.clientY, overTrash: overTrash(ev.clientX, ev.clientY), overSlot: slotAt(ev.clientX, ev.clientY) });
    trackPointerDrag(e, {
      scrollEl: fromSlot == null ? listRef.current : null, // dari daftar: geser atas-bawah = scroll, geser jelas ke samping = seret
      onMove: (ev) => { if (!pinching.current) setDrag(info(ev)); },
      onEnd: (ev, released, kind) => {
        suppressClick.current = true;
        setTimeout(() => { suppressClick.current = false; }, 0);
        if (kind === "drag" && released && !pinching.current) {
          const d = info(ev);
          const at = chosen.indexOf(shot);
          if (d.overTrash) { if (at >= 0) removeSlot(at); }
          else if (d.overSlot != null) assign(d.overSlot, shot);
        }
        setDrag(null);
      },
    });
  };

  const onTileClick = (shot) => {
    if (suppressClick.current || phase !== "pick") return;
    const pos = chosen.indexOf(shot);
    if (pos >= 0) { setSelectedSlot((s) => (s === pos ? null : pos)); return; } // foto terpakai: pilih slotnya
    if (selectedSlot != null) { assign(selectedSlot, shot); return; } // ada slot terpilih: ganti isinya
    if (!full) { dispatch({ type: "TOGGLE_PHOTO_FOR_TEMPLATE", payload: { shotIndex: shot } }); setSelectedSlot(null); } // isi slot kosong berikutnya
  };

  const locked = phase === "pick";

  // Langkah 3: halaman terpisah "Add sticker"
  if (phase === "stickers") {
    return <StickerStep session={session} dispatch={dispatch} photoAssignment={photoAssignment} timerText={timerText}
      onBack={() => setPhase("style")} onFinish={() => dispatch({ type: "FINISH_EDITOR" })} />;
  }

  return (
    <div className="kiosk-screen strip-screen h-full w-full overflow-hidden select-none" data-shape={shape}>
      <div className="absolute inset-0" style={{ background: WELCOME_BG }}><WelcomeDecor /></div>

      <div className="strip-stage">
        <BrandLogo draggable={false} className="strip-logo" style={{ left: U(L.logo.left), top: U(L.logo.top), width: U(L.logo.width) }} />
        {/* Bingkai renda merah + alas krem */}
        <div className="sess-rvframe" style={{ left: U(L.panel.x), top: U(L.panel.y), width: U(L.panel.w), height: U(L.panel.h), backgroundImage: FRAME_URL[shape], zIndex: 0 }} />
        <div className="sess-rvtray" style={{ left: U(L.panel.x + EDF), top: U(L.panel.y + EDF), width: U(L.panel.w - 2 * EDF), height: U(L.panel.h - 2 * EDF), zIndex: 0 }} />
        <div className="pay-timer sess-timer" role="timer" style={{ left: U(L.timer.left), top: U(L.timer.top), width: U(L.timer.w), height: U(L.timer.h), fontSize: U(L.timer.fs), zIndex: 3 }}><Timer aria-hidden="true" strokeWidth={2.6} style={{ width: U(28), height: U(28) }} />{timerText.replace(".", ":")}</div>

        {/* Pratinjau template (bingkai) */}
        <div style={{ left: U(PREVIEW_BOX.x), top: U(PREVIEW_BOX.y), width: U(PREVIEW_BOX.w), height: U(PREVIEW_BOX.h), display: "flex", alignItems: "center", justifyContent: "center" }}>
          <div className="relative overflow-hidden" style={{ ...containerStyle, width: U(frame.w), height: U(frame.h), background: template?.backgroundColor || "#fff", boxShadow: "0 2px 10px rgba(0,0,0,.25)" }}>
            {layers.filter((l) => l.visible !== false).map((layer) => {
              const shotIndex = layer.type === "photo-slot" ? photoAssignment.get(layer.id) : undefined;
              return (
                <LayerBox key={layer.id} layer={layer} canvasWidth={cw}>
                  <LayerContent layer={layer} canvasWidth={cw} canvasHeight={ch}
                    photoUrl={shotIndex !== undefined ? session.shots[shotIndex] : undefined}
                    filterId={filter} mirror={mirror} adjust={layer.type === "photo-slot" ? session.editorState.adjust?.[plan.indexByLayer.get(layer.id)] : undefined} />
                </LayerBox>
              );
            })}

            {/* Area sentuh tiap slot: ketuk = pilih, seret = pindah/tukar, dan jadi tujuan lepas foto */}
            {phase === "pick" && plan.slots.map((layer) => {
              const idx = plan.indexByLayer.get(layer.id);
              const shot = chosen[idx];
              const isOver = drag?.overSlot === idx;
              return (
                (() => {
                  const hitStyle = {
                    position: "absolute", left: `${layer.xPct}%`, top: `${layer.yPct}%`, width: `${layer.widthPct}%`, height: `${layer.heightPct}%`,
                    transform: layer.rotation ? `rotate(${layer.rotation}deg)` : undefined, touchAction: "none", cursor: shot != null ? "grab" : "default", boxSizing: "border-box",
                    outline: isOver ? "4px solid rgb(var(--t-primary))" : selectedSlot === idx ? "3px solid rgb(var(--t-primary))" : drag ? "2px dashed rgba(255,255,255,.9)" : "none", outlineOffset: -3,
                    background: isOver ? "rgb(var(--t-primary) / .22)" : "transparent", zIndex: 5,
                  };
                  const onClick = () => { if (!suppressClick.current && shot != null) setSelectedSlot((s) => (s === idx ? null : idx)); };
                  return shot != null ? (
                    <SlotGestureLayer key={`hit-${layer.id}`} data-slot={idx} label={tr("Foto {n}", { id: "Foto {n}", en: "Photo {n}" }, { n: idx + 1 })} pan={false}
                      url={session.shots[shot]} adj={session.editorState.adjust?.[idx]}
                      onChange={(adj) => dispatch({ type: "SET_PHOTO_ADJUST", payload: { slot: idx, adj } })}
                      onSingleDown={(e) => startDrag(e, shot, idx)}
                      onPinchStart={() => { pinching.current = true; suppressClick.current = true; setDrag(null); }}
                      onGestureEnd={() => setTimeout(() => { pinching.current = false; suppressClick.current = false; }, 60)}
                      onClick={onClick} style={hitStyle} />
                  ) : <div key={`hit-${layer.id}`} data-slot={idx} style={hitStyle} />;
                })()
              );
            })}

            {/* Langkah 2: cubit dua jari = zoom, geser satu jari = pindahkan foto, ketuk = buka Zoom / Geser (penggeser & tombol) */}
            {phase === "style" && plan.slots.map((layer) => {
              const idx = plan.indexByLayer.get(layer.id);
              return chosen[idx] != null && (
                <SlotGestureLayer key={`adj-${layer.id}`} label={tr("Zoom / geser foto {n}", { id: "Zoom / geser foto {n}", en: "Zoom / pan photo {n}" }, { n: idx + 1 })} url={session.shots[chosen[idx]]} adj={session.editorState.adjust?.[idx]}
                  onChange={(adj) => dispatch({ type: "SET_PHOTO_ADJUST", payload: { slot: idx, adj } })} onTap={() => setAdjSlot(idx)}
                  style={{ position: "absolute", left: `${layer.xPct}%`, top: `${layer.yPct}%`, width: `${layer.widthPct}%`, height: `${layer.heightPct}%`, transform: layer.rotation ? `rotate(${layer.rotation}deg)` : undefined, zIndex: 5 }} />
              );
            })}

            {/* Stiker yang sudah ditaruh (diatur di halaman Add sticker) */}
            <StickerStatic stickers={session.editorState.stickers} />
          </div>
        </div>

        {/* Daftar foto (scroll atas-bawah) di dekat bingkai */}
        <div className="ed-listbg" style={{ left: U(L.listBg.left), top: U(L.listBg.top), width: U(L.listBg.width), height: U(L.listBg.height), borderRadius: U(L.listBg.r) }} />
        <div style={{ left: U(L.list.left), top: U(L.list.top), width: U(L.list.width), height: U(L.list.height), overflow: "hidden", zIndex: 2 }}>
          <div ref={listRef} className="ed-list" style={{ position: "absolute", inset: 0, touchAction: "pan-y", overflowY: "auto", overflowX: "hidden", padding: 0, display: "flex", flexDirection: "column", alignItems: "center", gap: U(TILE.gap), scrollbarWidth: "none" }}>
            {session.shots.map((shot, i) => {
              const pos = chosen.indexOf(i);
              const used = pos >= 0;
              const dim = !used && phase !== "pick";
              return (
                <button key={i} type="button" onClick={() => onTileClick(i)} onPointerDown={(e) => startDrag(e, i, null)}
                  aria-label={used ? tr("Foto {n}, ada di bingkai posisi {p}", { id: "Foto {n}, ada di bingkai posisi {p}", en: "Photo {n}, in frame position {p}" }, { n: i + 1, p: pos + 1 }) : tr("Pilih foto {n}", { id: "Pilih foto {n}", en: "Select photo {n}" }, { n: i + 1 })}
                  style={{
                    position: "relative", flex: "none", width: U(TILE.w), height: "auto", padding: 0, border: 0, borderRadius: 0, overflow: "hidden", background: "#ddd", display: "block", lineHeight: 0,
                    touchAction: "none", opacity: drag?.shot === i ? 0.4 : dim ? 0.45 : 1,
                    outline: selectedSlot === pos && used ? `${U(6)} solid rgb(var(--t-primary))` : used ? `${U(4)} solid rgb(var(--t-primary) / .75)` : "none", outlineOffset: U(-4),
                  }}>
                  {/* Foto ditampilkan UTUH (tidak dipotong): tinggi mengikuti rasio asli hasil jepretan, sesuai pengaturan kamera/bingkai yang dipakai */}
                  <img src={shot} alt="" draggable={false} style={{ display: "block", width: "100%", height: "auto", aspectRatio: `auto ${TILE.w} / ${TILE.h}`, pointerEvents: "none", transform: mirror ? "scaleX(-1)" : undefined }} />
                  {used && (
                    <span style={{ position: "absolute", top: U(8), left: U(8), width: U(40), height: U(40), borderRadius: "50%", background: "rgb(var(--t-primary))", border: `${U(2)} solid rgb(var(--t-paper))`, color: "rgb(var(--t-cream))", fontFamily: 'var(--t-font-title)', fontSize: U(28), lineHeight: 1, display: "flex", alignItems: "center", justifyContent: "center" }}>{pos + 1}</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Penggulung daftar foto (gagang merah beralur) */}
        <PapyScrollBar scrollRef={listRef} deps={session.shots.length} track={L.bar} />

        {/* ===== Panel kanan: panel merah (mirror + filter) ===== */}
        <div className="ed-glass" style={{ left: U(L.glass.left), top: U(L.glass.top), width: U(L.glass.width), height: U(L.glass.height), borderRadius: U(L.glass.r) }} />
        <div style={{ left: 0, top: 0, width: "100%", height: "100%", pointerEvents: locked ? "none" : "auto", filter: locked ? `blur(${U(9)})` : "none", transition: "filter .25s ease" }} aria-hidden={locked}>
          {/* Filter */}
          <div style={{ position: "absolute", left: U(L.filters.left), top: U(L.filters.top), width: U(L.filters.width), height: U(L.filters.height), borderRadius: U(L.filters.r), background: "#CF3F45", overflow: "hidden" }}>
            {/* Kategori filter buatan admin */}
            {showFilterTabs && (
              <div style={{ position: "absolute", left: U(L.filters.r * 0.55), right: U(L.filters.r * 0.55), top: U(TABTOP), height: U(40), display: "flex", alignItems: "center", gap: U(8), overflowX: "auto", scrollbarWidth: "none", touchAction: "pan-x", zIndex: 2 }}>
                {[{ id: "all", label: tr("Semua", { id: "Semua", en: "All" }) }, ...filterCats.map((c) => ({ id: c, label: c })), ...(hasUncat ? [{ id: "none", label: tr("Lainnya", { id: "Lainnya", en: "Other" }) }] : [])].map((c) => (
                  <button key={c.id} type="button" tabIndex={locked ? -1 : 0} onClick={() => setFilterCat(c.id)}
                    style={{ flex: "none", height: U(40), padding: `0 ${U(20)}`, borderRadius: 9999, border: `${U(2)} solid rgb(var(--t-cream))`, fontSize: U(26), fontFamily: 'var(--t-font-title)', background: curFilterCat === c.id ? "rgb(var(--t-cream))" : "transparent", color: curFilterCat === c.id ? "rgb(var(--t-primary))" : "rgb(var(--t-cream))", whiteSpace: "nowrap", lineHeight: 1 }}>{c.label}</button>
                ))}
              </div>
            )}
            <div className="ed-list" style={{ position: "absolute", left: 0, right: 0, bottom: 0, top: U(FTAB), overflowY: "auto", overflowX: "hidden", touchAction: "pan-y", scrollbarWidth: "none" }}>
              <div style={{ position: "relative", height: U(R0 + (Math.ceil(filterOptions.length / L.filters.cols) - 1) * L.filters.step + L.filters.circle + 8 + L.filters.font * 2.3 + 40) }}>
                {filterOptions.map((f, i) => {
                  const cx = L.filters.centers[i % L.filters.cols];
                  const top = R0 + Math.floor(i / L.filters.cols) * L.filters.step;
                  const on = filter === f.id;
                  return (
                    <button key={f.id} type="button" tabIndex={locked ? -1 : 0} onClick={() => dispatch({ type: "SET_FILTER", payload: { filter: f.id } })} aria-pressed={on}
                      style={{ position: "absolute", left: U(cx - L.filters.iw / 2), top: U(top), width: U(L.filters.iw), padding: 0, border: 0, background: "transparent", display: "flex", flexDirection: "column", alignItems: "center" }}>
                      <span style={{ marginTop: U(8), width: U(L.filters.circle), height: U(L.filters.circle), borderRadius: "50%", overflow: "hidden", display: "block", background: "#ccc", boxShadow: on ? `0 0 0 ${U(5)} rgb(var(--t-cream))` : "none" }}>
                        {swatchPhoto && <FilteredImg src={swatchPhoto} filterId={f.id} maxSide={260} mirror={mirror} style={{ width: "100%", height: "100%", objectFit: "cover" }} />}
                      </span>
                      <span style={{ marginTop: U(8), fontSize: U(L.filters.font), lineHeight: 1.05, color: "rgb(var(--t-cream))", fontFamily: 'var(--t-font-title)', textAlign: "center", padding: `0 ${U(4)}`, textDecoration: on ? "underline" : "none", textUnderlineOffset: U(4) }}>{f.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
            {filterOptions.length > L.filters.cols * 2 && <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: U(38), background: "linear-gradient(transparent, rgba(207,63,69,.97) 60%)", pointerEvents: "none", display: "flex", alignItems: "flex-end", justifyContent: "center", paddingBottom: U(3), fontSize: U(20), color: "rgb(var(--t-cream))", fontFamily: 'var(--t-font-title)', fontStyle: "italic" }}>{tr("Geser untuk filter lainnya ▾", { id: "Geser untuk filter lainnya ▾", en: "Scroll for more filters ▾" })}</div>}
          </div>
          {/* Mirror / No Mirror */}
          <div style={{ display: mirrorChoice ? undefined : "none", position: "absolute", left: U(L.mirror.left), top: U(L.mirror.top), width: U(331), height: U(57), borderRadius: 9999, background: "rgb(var(--t-paper))", overflow: "hidden", transform: L.mirror.scale !== 1 ? `scale(${L.mirror.scale})` : undefined, transformOrigin: "left top" }}>
            <div style={{ position: "absolute", top: U(2), height: U(53), borderRadius: 9999, background: "rgb(var(--t-primary))", transition: "left .2s ease, width .2s ease", left: mirror ? U(2) : U(148), width: mirror ? U(146) : U(181) }} />
            <button type="button" tabIndex={locked ? -1 : 0} onClick={() => dispatch({ type: "SET_MIRROR", payload: { mirror: true } })} style={toggleText(2, 146, mirror)}>{tr("Mirror", { id: "Mirror", en: "Mirror" })}</button>
            <button type="button" tabIndex={locked ? -1 : 0} onClick={() => dispatch({ type: "SET_MIRROR", payload: { mirror: false } })} style={toggleText(148, 181, !mirror)}>{tr("No Mirror", { id: "Tanpa Mirror", en: "No Mirror" })}</button>
          </div>

        </div>
        {/* Langkah 1: panel buram + gembok hati sampai bingkai penuh */}
        {locked && (
          <div style={{ left: U(L.glass.left), top: U(L.glass.top), width: U(L.glass.width), height: U(L.glass.height), borderRadius: U(L.glass.r), background: "rgba(255,255,255,.16)", border: `${U(2)} solid rgba(255,255,255,.45)`, boxSizing: "border-box", pointerEvents: "none" }}>
            <svg aria-hidden="true" viewBox="0 0 120 130" style={{ position: "absolute", left: U(L.lock.cx - L.glass.left - L.lock.w / 2), top: U(L.lock.cy - L.glass.top - (L.lock.w * 1.083) / 2), width: U(L.lock.w), height: U(L.lock.w * 1.083), overflow: "visible" }}>
              <defs>
                <linearGradient id="lkBody" x1="0.15" y1="0" x2="0.85" y2="1"><stop offset="0" stopColor="#FCE6E7" /><stop offset="1" stopColor="#EDB6BA" /></linearGradient>
                <linearGradient id="lkShackle" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#FADADC" /><stop offset="1" stopColor="#EBB3B7" /></linearGradient>
                <filter id="lkShadow" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="3" stdDeviation="3" floodColor="rgb(var(--t-primary-deep))" floodOpacity=".25" /></filter>
              </defs>
              <g filter="url(#lkShadow)" opacity=".96">
                <path d="M31 66V40a29 29 0 0 1 58 0v26" fill="none" stroke="url(#lkShackle)" strokeWidth="13" strokeLinecap="round" />
                <path d="M60 121C30 99 8 81 8 57 8 41 20 31 34 31c12 0 21 6 26 14 5-8 14-14 26-14 14 0 26 10 26 26 0 24-22 42-52 64z" fill="url(#lkBody)" />
                <path d="M20 52c2-10 9-16 18-17" fill="none" stroke="#fff" strokeOpacity=".55" strokeWidth="4" strokeLinecap="round" />
                <circle cx="60" cy="67" r="4" fill="#E0636A" /><rect x="58" y="68" width="4" height="13" rx="2" fill="#E0636A" />
              </g>
            </svg>
          </div>
        )}

        {/* NEXT: muncul setelah bingkai penuh. Langkah 1 = pil merah di bawah panel; langkah 2 = pil krem di dalam panel */}
        {full && phase === "pick" && (
          <button type="button" className="sess-red ed-cap" onClick={() => setPhase("style")}
            style={{ left: U(L.nextLocked.left), top: U(L.nextLocked.top), width: U(186), height: U(60), fontSize: U(54), zIndex: 5 }}>{tr("Next", { id: "Lanjut", en: "Next" })}</button>
        )}
        {full && phase === "style" && (
          <button type="button" className="ed-next ed-cap" onClick={() => (stickersOn ? setPhase("stickers") : dispatch({ type: "FINISH_EDITOR" }))}
            style={{ left: U(L.next.left), top: U(L.next.top), width: U(142), height: U(54), fontSize: U(46) }}>{tr("Next", { id: "Lanjut", en: "Next" })}</button>
        )}

        {/* Kiri bawah: hapus (langkah 1) / kembali (langkah 2) */}
        {phase === "pick" ? (
          <button ref={trashRef} type="button" className="sess-red" aria-label={tr("Hapus foto dari bingkai", { id: "Hapus foto dari bingkai", en: "Remove photo from frame" })}
            disabled={selectedSlot === null} onClick={() => selectedSlot !== null && removeSlot(selectedSlot)}
            style={{ left: U(L.trash.left), top: U(L.trash.top), width: U(L.trash.size), height: U(L.trash.size), padding: 0, zIndex: 4,
              opacity: selectedSlot === null && !drag ? 0.55 : 1, transform: drag?.overTrash ? "scale(1.25)" : undefined, background: drag?.overTrash ? "rgb(var(--t-primary-deep))" : undefined, transition: "transform .12s, opacity .15s" }}>
            <Trash2 color="rgb(var(--t-cream))" strokeWidth={2.4} style={{ width: U(32), height: U(32) }} />
          </button>
        ) : (
          <button type="button" className="sess-red" aria-label={tr("Kembali", { id: "Kembali", en: "Back" })} onClick={() => setPhase("pick")}
            style={{ left: U(L.trash.left), top: U(L.trash.top), width: U(L.trash.size), height: U(L.trash.size), padding: 0, zIndex: 4 }}>
            <ChevronLeft color="rgb(var(--t-cream))" strokeWidth={3} style={{ width: U(38), height: U(38) }} />
          </button>
        )}

        {/* Zoom / Geser foto di dalam slot (langkah 1 & 2) */}
        {filled > 0 && (
          <button type="button" className="sess-red" onClick={() => setAdjSlot(selectedSlot ?? chosen.findIndex((v) => v != null))}
            style={{ left: U(L.adj.left), top: U(L.adj.top), width: U(L.adj.width), height: U(L.adj.height), fontSize: U(L.adj.font), padding: `0 ${U(10)}`, overflow: "hidden", gap: U(10), zIndex: 4 }}>
            <ZoomIn color="rgb(var(--t-cream))" strokeWidth={2.6} style={{ width: U(L.adj.font - 8), height: U(L.adj.font - 8), flex: "none" }} /> {tr(L.adj.label, { id: L.adj.label, en: L.adj.label.replace("Geser", "Pan") })}
          </button>
        )}

        {/* Petunjuk singkat */}
        <p className="ed-hint" style={{ left: U(L.hint.left), top: U(L.hint.top), width: U(L.hint.width), fontSize: U(L.hint.font) }}>
          {tr("{a}/{b} foto terpilih", { id: "{a}/{b} foto terpilih", en: "{a}/{b} photos selected" }, { a: filled, b: requiredSlots })}
          <em>{phase === "style" ? tr(" — cubit dua jari untuk zoom", { id: " — cubit dua jari untuk zoom", en: " — pinch with two fingers to zoom" }) : full ? tr(" — seret untuk tukar, cubit dua jari untuk zoom", { id: " — seret untuk tukar, cubit dua jari untuk zoom", en: " — drag to swap, pinch with two fingers to zoom" }) : tr(" — ketuk atau seret foto ke bingkai", { id: " — ketuk atau seret foto ke bingkai", en: " — tap or drag a photo into the frame" })}</em>
        </p>
      </div>

      {adjSlot != null && (
        <PhotoAdjustModal
          slots={plan.slots.filter((l, i, arr) => chosen[plan.indexByLayer.get(l.id)] != null && arr.findIndex((o) => plan.indexByLayer.get(o.id) === plan.indexByLayer.get(l.id)) === i).map((l) => {
            const n = plan.indexByLayer.get(l.id);
            const rad = l.shapeKind === "circle" ? "50%" : l.shapeKind === "rounded" ? "12%" : 0;
            return { n, aspect: (l.widthPct * cw) / (l.heightPct * ch), url: session.shots[chosen[n]], radius: rad };
          }).sort((a, b) => a.n - b.n)}
          startSlot={adjSlot} adjust={session.editorState.adjust} filterId={filter} mirror={mirror}
          onChange={(slot, adj) => dispatch({ type: "SET_PHOTO_ADJUST", payload: { slot, adj } })}
          onClose={() => setAdjSlot(null)} />
      )}

      {/* Foto yang sedang diseret */}
      {drag && (
        <img src={session.shots[drag.shot]} alt="" draggable={false}
          style={{ position: "fixed", left: drag.x, top: drag.y, width: 110, height: "auto", maxHeight: 170, aspectRatio: "auto 3 / 2", objectFit: "contain", transform: `translate(-50%, -50%)${mirror ? " scaleX(-1)" : ""}`, borderRadius: 8, border: "3px solid rgb(var(--t-primary))", boxShadow: "0 6px 18px rgba(0,0,0,.35)", pointerEvents: "none", zIndex: 60, opacity: 0.92 }} />
      )}
    </div>
  );
}

function toggleText(left, width, on) {
  return {
    position: "absolute", top: 0, height: "100%", left: `calc(var(--u) * ${left})`, width: `calc(var(--u) * ${width})`, background: "transparent", border: 0, padding: 0,
    color: on ? "rgb(var(--t-cream))" : "#A9A28C", fontFamily: 'var(--t-font-title)', fontWeight: 400, fontSize: "calc(var(--u) * 44)", lineHeight: 1, whiteSpace: "nowrap", transition: "color .2s",
  };
}
