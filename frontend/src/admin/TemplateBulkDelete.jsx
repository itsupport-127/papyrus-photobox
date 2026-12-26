import React, { useState } from "react";
import { Modal } from "./editorKit";
import { deleteTemplate } from "../services/templateService";
import { confirmBox } from "./feedback";

// Hapus banyak template sekaligus: centang (atau "Pilih semua yang tampil"), konfirmasi, hapus satu per satu.
// Seperti hapus satu template: file gambarnya TIDAK langsung dihapus (dibersihkan belakangan lewat "Bersihkan file tidak terpakai").
export default function TemplateBulkDelete({ templates, onDeleted, onBackup, onClose }) {
  const [sel, setSel] = useState(new Set()); // awalnya kosong: menghapus harus disengaja
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const shown = templates.filter((t) => !q.trim() || String(t.name).toLowerCase().includes(q.trim().toLowerCase()));
  const toggle = (id) => setSel((o) => { const n = new Set(o); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const chosen = templates.filter((t) => sel.has(t.id));

  async function run() {
    if (!chosen.length) return;
    const favs = chosen.filter((t) => t.favorite).length;
    const names = chosen.slice(0, 5).map((t) => `"${t.name}"`).join(", ") + (chosen.length > 5 ? `, +${chosen.length - 5} lainnya` : "");
    if (!await confirmBox(`Hapus ${chosen.length} template?\n${names}${favs ? `\n\n${favs} di antaranya bertanda ★ (tampil di booth).` : ""}\n\nTidak bisa dibatalkan. Sebaiknya cadangkan dulu lewat Export Banyak.`)) return;
    setBusy(true); setMsg("");
    const done = [], failed = [];
    for (const [i, t] of chosen.entries()) {
      setMsg(`Menghapus ${i + 1} dari ${chosen.length}: ${t.name}`);
      try { await deleteTemplate(t.id); done.push(t.id); } catch (e) { failed.push(`${t.name}: ${e.message || e}`); }
    }
    setBusy(false);
    if (done.length) onDeleted(done);
    setSel(new Set());
    if (failed.length) setMsg(`${done.length} terhapus. Gagal: ${failed.join("; ")}`); else onClose();
  }

  return (
    <Modal title="Hapus banyak template" onClose={busy ? () => {} : onClose} width="w-[520px]">
      <p className="text-[13px] text-[#4A302B] mb-2">Centang template yang mau dihapus. Template yang dihapus tidak bisa dikembalikan, jadi cadangkan dulu kalau perlu.</p>
      <div className="flex flex-wrap items-center gap-2 mb-2 text-[12px]">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari nama…" aria-label="Cari template" className="border border-[#D3C7AA] px-2 py-1 text-[13px] w-40" />
        <button className="px-2 py-1 border border-[#D3C7AA]" disabled={busy} onClick={() => setSel((o) => new Set([...o, ...shown.map((t) => t.id)]))}>Pilih semua yang tampil</button>
        <button className="px-2 py-1 border border-[#D3C7AA]" disabled={busy} onClick={() => setSel(new Set())}>Kosongkan</button>
        <span className="ml-auto text-[#6E5550]">{sel.size} dari {templates.length} dipilih</span>
      </div>
      <div className="max-h-64 overflow-auto border border-[#E9E0C9]">
        {shown.map((t) => (
          <label key={t.id} className="flex items-center gap-2 px-2 py-1 text-[13px] border-b border-[#EFE8D6]">
            <input type="checkbox" checked={sel.has(t.id)} onChange={() => toggle(t.id)} disabled={busy} />
            <span>{t.name}</span><span className="text-[#9A8680] text-[12px]">{t.canvasWidth}×{t.canvasHeight}{t.favorite ? " · ★ tampil di booth" : ""}</span>
          </label>
        ))}
        {!shown.length && <p className="px-2 py-3 text-[12px] text-[#9A8680]">Tidak ada template yang cocok.</p>}
      </div>
      {msg && <p className="mt-2 text-[12px] text-[#6E5550]">{msg}</p>}
      <div className="flex justify-between gap-2 mt-4">
        <button onClick={onBackup} disabled={busy} className="px-3 py-2 border border-[#C12128] text-[#C12128] text-[13px]">Cadangkan dulu…</button>
        <span className="flex gap-2">
          <button onClick={onClose} disabled={busy} className="px-4 py-2 border border-[#D3C7AA] text-[13px]">Tutup</button>
          <button onClick={run} disabled={busy || !sel.size} className="px-4 py-2 bg-[#C12128] hover:bg-[#8E1217] text-white text-[13px] font-bold disabled:opacity-50">{busy ? "Menghapus…" : `Hapus ${sel.size} template`}</button>
        </span>
      </div>
    </Modal>
  );
}
