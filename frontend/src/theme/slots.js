// Gambar bawaan (Papyrus) per slot. Pemakaian di komponen: const top = useSlot("top").
import { useSyncExternalStore } from "react";
import { THEME_SLOTS } from "./slotMeta";
import startButton from "../assets/welcome/start-button.png";
import top from "../assets/papy/top.png";
import bottom from "../assets/papy/bottom.png";
import titleScan from "../assets/papy/title-scan.png";
import titleThanks from "../assets/papy/title-thanks.png";
import logo from "../assets/logo-papyrus.png";
import { getThemeImages, subscribeTheme, getThemeVersion } from "../state/theme";

export const DEFAULT_SLOT_URL = { top, bottom, startButton, titleScan, titleThanks, logo }; // slot lain dipakai lewat CSS variable (index.css :root)
export { THEME_SLOTS };

/** Alamat gambar sebuah slot: gambar tema kalau ada, kalau tidak gambar bawaan. */
export const slotUrl = (id) => getThemeImages()[id] || DEFAULT_SLOT_URL[id];

/** Hook: ikut berubah kalau tema berganti. */
export function useSlot(id) {
  useSyncExternalStore(subscribeTheme, getThemeVersion);
  return slotUrl(id);
}
