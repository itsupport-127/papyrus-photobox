// Umpan balik admin: toast (pengganti alert & tanda "Tersimpan") dan dialog konfirmasi (pengganti window.confirm).
//   toast("Tersimpan");  toast("Gagal: ...", { tone: "error" });
//   if (!(await confirmBox("Hapus template ini?", { okLabel: "Hapus", danger: true }))) return;
// confirm() bawaan browser tampil jelek & memblokir seluruh jendela; dialog ini memakai gaya aplikasi dan bisa dengan Enter / Esc.
import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";

const TONES = {
  ok: { bar: "bg-[#719262]", icon: "✓", text: "text-[#3F5A35]" },
  info: { bar: "bg-[#C12128]", icon: "i", text: "text-[#7A2E2A]" },
  warn: { bar: "bg-[#E0A800]", icon: "!", text: "text-[#3A2E00]" },
  error: { bar: "bg-[#C12128]", icon: "×", text: "text-[#8E1217]" },
};

let toasts = [], nextId = 1, listener = null;
const emit = () => listener && listener([...toasts]);

function ToastHost() {
  const [list, setList] = useState([]);
  useEffect(() => { listener = setList; setList([...toasts]); return () => { listener = null; }; }, []);
  return (
    <div className="fixed z-[400] bottom-4 right-4 left-4 sm:left-auto flex flex-col gap-2 items-end pointer-events-none" role="status" aria-live="polite">
      {list.map((t) => {
        const tn = TONES[t.tone] || TONES.info;
        return (
          <div key={t.id} className="pointer-events-auto max-w-[420px] w-full sm:w-auto flex items-stretch bg-white border border-[#DDD2B8] rounded-2xl shadow-[0_8px_28px_rgba(24,27,35,0.18)] overflow-hidden animate-[toastIn_.18s_ease-out]">
            <span className={`${tn.bar} text-white w-9 flex items-center justify-center font-black text-[15px] shrink-0`}>{tn.icon}</span>
            <span className={`px-3 py-2.5 text-[13px] whitespace-pre-line break-words ${tn.text}`}>{t.msg}</span>
            <button type="button" onClick={() => dismiss(t.id)} className="px-2.5 text-[#9A8680] hover:text-[#3B2420] text-[16px]" aria-label="Tutup">×</button>
          </div>
        );
      })}
    </div>
  );
}

let hostReady = false;
function ensureHost() {
  if (hostReady || typeof document === "undefined") return;
  hostReady = true;
  const host = document.createElement("div");
  document.body.appendChild(host);
  createRoot(host).render(<ToastHost />);
  const st = document.createElement("style");
  st.textContent = "@keyframes toastIn{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}";
  document.head.appendChild(st);
}
function dismiss(id) { toasts = toasts.filter((t) => t.id !== id); emit(); }

/** Tampilkan pesan singkat. tone: ok | info | warn | error. Kesalahan tampil lebih lama. */
export function toast(msg, { tone = "ok", ms } = {}) {
  ensureHost();
  const text = String(msg ?? "").trim(); if (!text) return;
  if (toasts.some((t) => t.msg === text && t.tone === tone)) return; // pesan sama tidak ditumpuk
  const id = nextId++;
  toasts = [...toasts.slice(-3), { id, msg: text, tone }];
  emit();
  setTimeout(() => dismiss(id), ms ?? (tone === "error" ? 7000 : tone === "warn" ? 5500 : 2600));
}

function ConfirmBox({ text, okLabel, cancelLabel, danger, onDone }) {
  const okRef = useRef(null), cancelRef = useRef(null);
  useEffect(() => { (danger ? cancelRef : okRef).current?.focus(); }, []); // hapus: fokus awal di Batal, supaya Enter tak sengaja tidak menghapus
  const [first, ...rest] = String(text).split("\n");
  return (
    <div className="fixed inset-0 z-[350] bg-black/50 flex items-center justify-center p-4" onMouseDown={(e) => { if (e.target === e.currentTarget) onDone(false); }}
      onKeyDown={(e) => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); onDone(false); } }}>
      <div role="alertdialog" aria-modal="true" className="bg-white border border-[#DDD2B8] rounded-[20px] w-full max-w-md shadow-[0_16px_48px_rgba(24,27,35,0.3)] overflow-hidden">
        <div className="p-5 flex gap-3">
          <span className={`shrink-0 w-9 h-9 rounded-full flex items-center justify-center text-white font-black ${danger ? "bg-[#C12128]" : "bg-[#C12128]"}`}>{danger ? "!" : "?"}</span>
          <div className="min-w-0">
            <div className="text-[15px] font-bold text-[#3B2420] whitespace-pre-line">{first}</div>
            {rest.length > 0 && <div className="mt-1 text-[13px] text-[#6E5550] whitespace-pre-line max-h-[40vh] overflow-auto">{rest.join("\n").trim()}</div>}
          </div>
        </div>
        <div className="px-5 py-3 bg-[#F4EFE1] border-t border-[#DDD2B8] flex justify-end gap-2">
          <button ref={cancelRef} type="button" onClick={() => onDone(false)} className="px-4 py-2 text-[13px] font-bold italic rounded-full bg-white border border-[#D3C7AA] hover:bg-[#F4EFE1] focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#C12128]">{cancelLabel}</button>
          <button ref={okRef} type="button" onClick={() => onDone(true)} className={`px-4 py-2 text-[13px] font-bold italic rounded-full text-white border border-black/50 focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 ${danger ? "bg-[#C12128] hover:bg-[#8E1217] focus-visible:ring-[#C12128]" : "bg-[#3B2420] hover:bg-[#4A302B] focus-visible:ring-[#3B2420]"}`}>{okLabel}</button>
        </div>
      </div>
    </div>
  );
}

/** Dialog konfirmasi -> Promise<boolean>. Baris pertama = judul, sisanya keterangan. danger otomatis kalau teks memuat "hapus" / "permanen" / "selamanya". */
export function confirmBox(text, { okLabel, cancelLabel = "Batal", danger } = {}) {
  const t = String(text ?? "");
  const isDanger = danger ?? /hapus|permanen|selamanya|timpa|ganti/i.test(t.split("\n")[0]);
  return new Promise((resolve) => {
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    const done = (r) => { root.unmount(); host.remove(); resolve(r); };
    root.render(<ConfirmBox text={t} okLabel={okLabel || (/hapus/i.test(t.split("\n")[0]) ? "Hapus" : "Ya, lanjutkan")} cancelLabel={cancelLabel} danger={isDanger} onDone={done} />);
  });
}

/** alert() bawaan diganti toast selama admin terbuka (tidak memblokir jendela). Mengembalikan fungsi pemulih. */
export function installAlertToast() {
  const orig = window.alert;
  window.alert = (m) => { const s = String(m ?? ""); toast(s, { tone: /gagal|tidak bisa|error|salah|belum|tidak dapat|ditolak/i.test(s) ? "error" : "info" }); };
  return () => { window.alert = orig; };
}
