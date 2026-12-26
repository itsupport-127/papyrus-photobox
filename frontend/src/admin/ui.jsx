import React from "react";
import { Icon } from "./editorKit";
import { toast } from "./feedback";

export function Page({ title, subtitle, children, right }) {
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-5 sm:py-6">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3 mb-5">
        <div className="min-w-0 flex-1 basis-64">
          <h1 className="display-h2 !text-[1.6rem] text-[#3B2420]">{title}</h1>
          {subtitle && <p className="text-[13px] text-[#6E5550] mt-1">{subtitle}</p>}
        </div>
        {right && <div className="shrink-0">{right}</div>}
      </div>
      <div className="flex flex-col gap-4">{children}</div>
    </div>
  );
}

export function Card({ title, hint, children, className = "" }) {
  return (
    <section data-card className={`bg-white border border-[#DDD2B8] rounded-[20px] overflow-hidden shadow-[0_2px_10px_rgba(24,27,35,0.06)] ${className}`}>
      {title && (
        <div className="px-4 py-3 border-b border-[#DDD2B8]">
          <h2 className="text-[14px] font-extrabold italic text-[#3B2420] tracking-wide">{title}</h2>
          {hint && <p className="text-[12px] text-[#7F6A64] mt-0.5">{hint}</p>}
        </div>
      )}
      <div className="p-4">{children}</div>
    </section>
  );
}

export function Btn({ children, onClick, disabled, variant = "default", className = "", type = "button", title, ...rest }) {
  const styles = {
    default: "bg-white hover:bg-[#F4EFE1] text-[#3B2420] border border-[#D3C7AA] focus-visible:ring-[#C12128]",
    primary: "bg-[#C12128] hover:bg-[#8E1217] text-white border border-black/50 shadow-pop focus-visible:ring-[#C12128]",
    danger: "bg-[#3B2420] hover:bg-[#4A302B] text-white border border-black/50 focus-visible:ring-[#3B2420]",
    ghost: "bg-transparent hover:bg-[#EAE2CD] text-[#7A2E2A] border border-transparent focus-visible:ring-[#C12128]",
  }[variant] || "";
  return (
    <button type={type} onClick={onClick} disabled={disabled} title={title} {...rest}
      className={`px-4 py-2 text-[13px] font-bold italic whitespace-nowrap rounded-full transition-all duration-150 active:scale-[0.97] focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:opacity-40 disabled:cursor-not-allowed disabled:active:scale-100 ${styles} ${className}`}>
      {children}
    </button>
  );
}

/** Bar simpan di bawah halaman: status "Belum disimpan", tombol Buang & Simpan (selalu tampil, redup kalau tidak ada perubahan). */
export function SaveBar({ dirty, saved, busy, onDiscard, onSave }) {
  return (
    <div className="fixed bottom-0 left-0 right-0 bg-[#FBF7EC] border-t border-[#DDD2B8] px-6 py-3 flex items-center justify-end gap-3 z-20">
      {saved && !dirty && <span className="text-[#3F5A35] text-[14px]">Tersimpan ✓</span>}
      {dirty && !saved && <span className="text-[#7F6A64] text-[14px]">Belum disimpan</span>}
      <Btn onClick={onDiscard} disabled={!dirty || busy}>Buang</Btn>
      <Btn variant="primary" onClick={onSave} disabled={!dirty || busy}>{busy ? "Menyimpan..." : "Simpan"}</Btn>
    </div>
  );
}

export function Notice({ tone = "info", children }) {
  const tones = {
    info: "border-[#C12128] bg-[#F5E1DF] text-[#7A2E2A]",
    warn: "border-[#FFD23F] bg-[#FFF6D6] text-[#3A2E00]",
    ok: "border-[#719262] bg-[#E4EEDC] text-[#3F5A35]",
    error: "border-[#C12128] bg-[#F8E1DF] text-[#8E1217]",
  }[tone];
  return <div className={`border-l-4 rounded-r-xl px-3 py-2 text-[13px] ${tones}`}>{children}</div>;
}

/** Saklar ON/OFF (aksesibel: tetap <input type="checkbox"> di dalamnya, bisa Spasi / klik label). */
export function Switch({ checked, onChange, disabled, label, hint, className = "" }) {
  return (
    <label className={`flex items-start gap-3 ${disabled ? "opacity-40 cursor-not-allowed" : "cursor-pointer"} ${className}`}>
      <span className="relative inline-flex shrink-0 mt-0.5">
        <input type="checkbox" role="switch" className="peer sr-only" checked={!!checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
        <span className="block w-10 h-6 rounded-full bg-[#D3C7AA] transition-colors duration-200 peer-checked:bg-[#719262] peer-focus-visible:ring-2 peer-focus-visible:ring-offset-2 peer-focus-visible:ring-[#C12128] after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:w-5 after:h-5 after:rounded-full after:bg-white after:shadow after:transition-transform after:duration-200 peer-checked:after:translate-x-4" />
      </span>
      {(label || hint) && (
        <span>
          {label && <span className="text-[13px] text-[#3B2420]">{label}</span>}
          {hint && <span className="block text-[12px] text-[#7F6A64]">{hint}</span>}
        </span>
      )}
    </label>
  );
}

export function Toggle({ checked, onChange, label, hint }) {
  return <Switch checked={checked} onChange={onChange} label={label} hint={hint} />;
}

export function StatusDot({ on, label }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-[12px]">
      <span className={`w-2 h-2 rounded-full ${on ? "bg-[#719262]" : "bg-[#C12128]"}`} />
      {label}
    </span>
  );
}

export function useSavedFlag() {
  const [saved, setSaved] = React.useState(false);
  const flash = React.useCallback(() => { setSaved(true); toast("Tersimpan"); setTimeout(() => setSaved(false), 1800); }, []);
  return [saved, flash];
}

export { Icon };
