// Berkas bawaan Papyrus per slot (dipakai untuk "Unduh paket contoh" & pratinjau di halaman Tema).
import { THEME_SLOTS } from "./slotMeta";
const files = import.meta.glob("../assets/**/*.{png,jpg}", { eager: true, query: "?url", import: "default" });
const PATH = (s) => s.id === "bg" ? "../assets/welcome/bg.jpg" : ["lace", "startButton"].includes(s.id) ? `../assets/welcome/${s.file}.png` : s.id === "logo" ? "../assets/logo-papyrus.png" : `../assets/papy/${s.file}.png`;
export const defaultSlotAsset = (id) => { const s = THEME_SLOTS.find((x) => x.id === id); return s ? files[PATH(s)] : undefined; };
