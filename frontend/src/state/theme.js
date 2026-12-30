// Tema aplikasi (warna, font, gambar) per event. Sumber: Pengaturan > display.theme (lihat docs/FORMAT-TEMA.md).
// Disimpan juga di localStorage supaya tampilan langsung benar saat aplikasi dibuka (tanpa berkedip ke tema bawaan).
// Prinsip: tema HANYA mengganti tampilan. Posisi & ukuran elemen tetap di kode.
import { THEME_COLORS, THEME_FONTS, THEME_SLOTS } from "../theme/slotMeta";
import { DEFAULT_CSS_IMG } from "../theme/defaultCssImages";

const KEY = "papyrus.theme";
const API_BASE = import.meta.env.VITE_API_BASE || "http://localhost:4000";
const KEBAB = (s) => s.replace(/([A-Z])/g, "-$1").toLowerCase();
const NOT_CSS = new Set(["top", "bottom", "startButton", "titleScan", "titleThanks", "logo"]); // dipakai sebagai <img> lewat useSlot(); sisanya lewat CSS variable

const EMPTY = { name: "", colors: {}, fonts: {}, images: {} };
const clean = (t) => {
  const o = { name: typeof t?.name === "string" ? t.name : "", colors: {}, fonts: {}, images: {} };
  for (const c of THEME_COLORS) if (/^#[0-9a-fA-F]{6}$/.test(t?.colors?.[c.id] || "")) o.colors[c.id] = t.colors[c.id];
  for (const f of THEME_FONTS) if (typeof t?.fonts?.[f.id] === "string" && t.fonts[f.id].startsWith("/uploads/")) o.fonts[f.id] = t.fonts[f.id];
  for (const s of THEME_SLOTS) if (!s.brand && typeof t?.images?.[s.id] === "string" && t.images[s.id].startsWith("/uploads/")) o.images[s.id] = t.images[s.id];
  return o;
};

let state = (() => { try { return clean(JSON.parse(localStorage.getItem(KEY) || "{}")); } catch { return clean(EMPTY); } })();
let images = {};   // id -> alamat penuh
let version = 0;
const subs = new Set();
export const subscribeTheme = (f) => { subs.add(f); return () => subs.delete(f); };
export const getThemeVersion = () => version;
export const getThemeImages = () => images;
export const getTheme = () => state;

const rgb = (hex) => { const n = parseInt(hex.slice(1), 16); return `${(n >> 16) & 255} ${(n >> 8) & 255} ${n & 255}`; };
const CSS_COLOR = { primary: "--t-primary", primaryDeep: "--t-primary-deep", primarySoft: "--t-primary-soft", cream: "--t-cream", paper: "--t-paper", ink: "--t-ink", error: "--t-error", shadow: "--t-shadow" };
const FONT_VAR = { title: "--t-font-title", script: "--t-font-script", body: "--t-font-body", mono: "--t-font-mono" };

let fontStyleEl = null;
function apply() {
  const root = document.documentElement.style;
  for (const c of THEME_COLORS) {
    const v = state.colors[c.id];
    if (v) root.setProperty(CSS_COLOR[c.id], rgb(v)); else root.removeProperty(CSS_COLOR[c.id]);
  }
  // Font: @font-face dibuat dinamis, dengan nama unik per berkas; font bawaan tetap jadi cadangan.
  let css = "";
  for (const f of THEME_FONTS) {
    const url = state.fonts[f.id];
    if (url) {
      const fam = `PapyTheme-${f.id}`;
      const fmt = /\.woff2$/i.test(url) ? "woff2" : /\.woff$/i.test(url) ? "woff" : /\.otf$/i.test(url) ? "opentype" : "truetype";
      css += `@font-face{font-family:"${fam}";font-style:normal;font-weight:100 900;font-display:swap;src:url("${API_BASE}${url}") format("${fmt}");}\n`;
      root.setProperty(FONT_VAR[f.id], `"${fam}", ${f.stack}`);
    } else root.removeProperty(FONT_VAR[f.id]);
  }
  if (!fontStyleEl) { fontStyleEl = document.createElement("style"); fontStyleEl.id = "papy-theme-fonts"; document.head.appendChild(fontStyleEl); }
  fontStyleEl.textContent = css;
  // Gambar: yang dipakai lewat CSS di-set sebagai variabel; sisanya dibaca komponen lewat useSlot().
  images = {};
  for (const s of THEME_SLOTS) {
    const p = state.images[s.id];
    if (p) images[s.id] = `${API_BASE}${p}`;
    if (!NOT_CSS.has(s.id)) {
      // Selalu di-set (tema atau bawaan) lewat JS: alamat dari import Vite benar di web maupun .exe.
      const href = p ? `${API_BASE}${p}` : DEFAULT_CSS_IMG[s.id];
      if (href) root.setProperty(`--t-img-${KEBAB(s.id)}`, `url("${href}")`);
    }
  }
}
apply();

/** Pasang tema dari pengaturan (display.theme). Hanya memberi tahu pelanggan kalau ada yang berubah. */
export function setTheme(t) {
  const next = clean(t);
  const same = JSON.stringify(next) === JSON.stringify(state);
  state = next;
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* abaikan */ } // selalu tulis: pratinjau admin tidak menyimpan, jadi kiosk tidak berkedip ke tema lama
  if (same) return;
  apply(); version++; subs.forEach((f) => f());
}

/** Pratinjau sementara dari halaman admin (tidak disimpan ke localStorage). */
export function previewTheme(t) { state = clean(t); apply(); version++; subs.forEach((f) => f()); }

export async function refreshTheme() {
  try {
    const r = await fetch(`${API_BASE}/api/settings/public`);
    if (r.ok) setTheme((await r.json())?.display?.theme);
  } catch { /* backend belum siap: pakai tema tersimpan */ }
}
