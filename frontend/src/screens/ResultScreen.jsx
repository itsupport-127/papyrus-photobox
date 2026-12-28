import React, { useEffect, useRef, useState } from "react";
import { Timer } from "lucide-react";
import BrandLogo from "../components/BrandLogo";
import { useSlot } from "../theme/slots";
import { QRCodeSVG } from "qrcode.react";
import RoundedQR from "../components/RoundedQR";
import appConfig from "../config/appConfig";
import useCountdown from "../hooks/useCountdown";
import { uploadSession, uploadMedia, uploadClip, uploadLive } from "../services/sessionService";
import { buildAnimatedAssets, buildRevealGif } from "../utils/animate";
import { whenClipsReady, hasClips, clipSummary, pendingCount } from "../utils/clipStore";
const withTimeout = (p, ms, msg) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error(msg)), ms))]);
const diag = (tag, data) => { try { fetch(`${API_BASE}/api/kiosk/diag`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ tag, data }) }).catch(() => {}); } catch { /* abaikan */ } };
import { consumeComposeWarnings, composeImage } from "../utils/composeImage";
import { getQualityCfg } from "../utils/filters";
import { dataUrlToImageData, encodeGif } from "../utils/gif";
import ResultLoading from "../components/ResultLoading";
import PapyDecor, { PAPY_BG } from "../components/PapyDecor";
import useShape from "../hooks/useShape";
import { printFinal, printingCfg, printerProblem, getPrintRoom, reportUnprinted } from "../services/printService";
import { API_BASE } from "../services/settingsService";
import { createPrintPayment, checkPaymentStatus, confirmCashPrint } from "../services/paymentService";
import PinModal from "../components/PinModal";
import { useTr } from "../i18n";
import { createPortal } from "react-dom";

// Satuan desain: 1 = 1px pada kanvas 1728x1117 (lihat .strip-screen di index.css)
const U = (n) => `calc(var(--u) * ${n})`;

/**
 * Tahap 7: Hasil akhir + QR download.
 * - Mode foto: render hasil final, unggah, (opsional) buat GIF dari foto-foto sesi -> tab "Foto | GIF" dengan QR masing-masing.
 * - Mode GIF / Boomerang / Video: tampilkan hasil yang sudah diunggah.
 * - Desain "Edit frame": kartu hasil di kiri, panel QR oranye di kanan, tab Foto | GIF + Done di bawah QR.
 * - "Final Screen Timeout" (0 = tidak otomatis), tombol Done bisa disembunyikan, posisi QR (kanan/kiri) & label diatur di Admin > Tampilan.
 */
export default function ResultScreen({ session, dispatch }) {
  const titleScanUrl = useSlot("titleScan"), titleThanksUrl = useSlot("titleThanks");
  const tr = useTr();
  const shape = useShape(); // portrait: kanvas 1080x1800 (hasil di atas, QR di bawah); square: 1200x1200 (berdampingan, lebih ringkas)
  const portrait = shape === "portrait";
  const P = (l, p, q = l) => (portrait ? p : shape === "square" ? q : l);
  const s = appConfig.settings ?? {};
  const sharing = s.display?.sharing ?? { hideDone: false, iconsLocation: "right", showLabels: true };
  const [offline, setOffline] = useState(false); // internet mati: tanpa QR, foto dikirim CS lewat WhatsApp
  const previewOnly = sharing.mode === "preview" || offline;
  const timeout = appConfig.timers.downloadQr || (previewOnly ? 30 : 0); // tanpa QR harus ada timer, kalau tidak layar tertahan selamanya
  // Mode "preview": akhir sesi hanya menampilkan hasil + tombol selesai + timer (tanpa QR). Timer habis = kembali ke layar awal. Mode "qr" (bawaan): QR + kode unduh.
  const isPhoto = session.mode === "photo";
  const R = { live: true, gif: true, defaultView: "photo", gifStyle: "both", gifHoldMs: 1800, gifAllTakes: true, ...(s.result ?? {}) }; // Admin > GIF & Video > Hasil Akhir
  const picked = useRef(false); // tamu sudah memilih tab sendiri -> jangan dipindah otomatis

  const [hideQr, setHideQr] = useState(false);
  const [finalImage, setFinalImage] = useState(null);
  const [gif, setGif] = useState(null);       // GIF foto-foto muncul satu per satu di dalam template { previewUrl, url }
  const [live, setLive] = useState(null);     // video klip momen di tiap slot template { previewUrl, kind: "video" | "img" }
  const [gifBusy, setGifBusy] = useState(false);
  const [genDone, setGenDone] = useState(false);     // semua yang akan dibuat (foto, Live, GIF) sudah selesai / dilewati
  const [minPassed, setMinPassed] = useState(false); // layar tunggu sudah tampil cukup lama (tidak berkedip)
  const [maxPassed, setMaxPassed] = useState(false); // batas tunggu habis: tampilkan hasil apa adanya
  const [view, setView] = useState("photo");  // photo | live | gif
  const [error, setError] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const [shareUrl, setShareUrl] = useState(null); // halaman unduh /s/<token> (template animasi)
  const [animating, setAnimating] = useState(false);
  // Cetak: tombol PRINT (pilih jumlah salinan) + cetak otomatis sekali per sesi
  // Pembayaran "Tanpa pembayaran" (Admin > Pembayaran): booth tidak menarik uang, jadi Add Print juga gratis (tanpa harga / bayar)
  const pcfg = appConfig.settings?.payment?.free ? { ...printingCfg(), price: 0 } : printingCfg();
  const canPrint = isPhoto && !!pcfg?.enabled; // printer belum dipilih = printer bawaan Windows
  const [step, setStep] = useState("main"); // main = layar hasil | copies = pilih jumlah Add Print | pay = bayar QRIS Add Print
  const [copiesN, setCopiesN] = useState(1);
  const [printMsg, setPrintMsg] = useState(null);
  const [staffWarn, setStaffWarn] = useState(null); // masalah di balik layar (filter gagal / foto mentah tak terkirim): teks kecil untuk staf, tidak mengganggu tamu
  const [printWarn, setPrintWarn] = useState(null); // printer offline / kertas habis -> "hubungi CS" (hanya peringatan, cetak tetap dicoba)
  const autoPrinted = useRef(false);
  const [owed, setOwed] = useState(0); // lembar yang SUDAH DIBAYAR tapi belum tercetak (printer error / terpotong batas): tombol "Cetak ulang" tanpa bayar lagi
  const owedRef = useRef(0); owedRef.current = owed;
  useEffect(() => () => { if (owedRef.current > 0) reportUnprinted({ sessionId: session.sessionId, copies: owedRef.current, reason: "left" }); }, []); // layar ditutup padahal masih ada lembar dibayar yang belum tercetak -> catat untuk staf
  useEffect(() => { // ada cetakan dibayar yang belum keluar: timer layar ditahan, tapi jangan tertahan selamanya (tamu pergi) -> tutup sendiri setelah 3 menit
    if (!(owed > 0)) return undefined;
    const t = setTimeout(() => dispatch({ type: "DONE" }), 180000);
    return () => clearTimeout(t);
  }, [owed]);
  const [room, setRoom] = useState(null); // sisa lembar Add Print yang boleh dibeli (dari server)
  async function doPrint(copies, paid = 0) {
    setStep("main");
    setPrintMsg({ t: tr("Mencetak…", { id: "Mencetak…", en: "Printing…" }) });
    const r = await printFinal({ dataUrl: finalImage, sessionId: session.sessionId, copies, template: session.selectedTemplate });
    if (r.ok) {
      const short = Math.max(0, (r.requested ?? copies) - (r.printed ?? copies)); // terpotong batas cetak
      const owedNow = Math.min(paid, short); // yang dipotong paling dulu dianggap bagian yang dibayar (cetak otomatis gratis dicetak lebih dulu)
      if (paid > 0) setOwed(0); // terpotong karena BATAS: cetak ulang tidak ada gunanya, jadi tidak ada tombolnya (staf yang membantu)
      if (owedNow > 0) reportUnprinted({ sessionId: session.sessionId, copies: owedNow, reason: "quota" });
      setPrintMsg(short > 0 ? { t: tr("Tercetak {printed} dari {requested} lembar (batas cetak tercapai). Hubungi CS.", { id: "Tercetak {printed} dari {requested} lembar (batas cetak tercapai). Hubungi CS.", en: "Printed {printed} of {requested} sheets (print limit reached). Please contact staff." }, { printed: r.printed, requested: r.requested }), err: true, keep: owedNow > 0 } : { t: tr("Dikirim ke printer ({copies}x) ✓", { id: "Dikirim ke printer ({copies}x) ✓", en: "Sent to printer ({copies}x) ✓" }, { copies }) });
    } else if (paid > 0 && r.quota) {
      setOwed(0);
      reportUnprinted({ sessionId: session.sessionId, copies: paid, reason: "quota" });
      setPrintMsg({ t: tr("Batas cetak tercapai. Hubungi CS untuk cetakan yang sudah dibayar.", { id: "Batas cetak tercapai. Hubungi CS untuk cetakan yang sudah dibayar.", en: "Print limit reached. Please contact staff about your paid prints." }), err: true, keep: true });
    } else if (paid > 0) {
      setOwed(paid); // printer gagal: yang sudah dibayar jangan hangus, tamu boleh coba lagi gratis
      setPrintMsg({ t: tr("{error} Cetakan yang sudah dibayar bisa dicetak ulang dengan tombol di bawah.", { id: "{error} Cetakan yang sudah dibayar bisa dicetak ulang dengan tombol di bawah.", en: "{error} Your paid prints can be reprinted with the button below." }, { error: r.error }), err: true, keep: true });
    } else {
      setPrintMsg({ t: r.error, err: true }); // cetak gratis / uji coba: tidak mengubah status "belum tercetak" yang sudah ada
    }
    setTimeout(() => setPrintMsg((m) => (m?.keep ? m : null)), 5000); // pesan penting (ada yang dibayar tapi belum tercetak) tetap tampil
    window.dispatchEvent(new CustomEvent("papyrus:print-done", { detail: { ok: !!r.ok, error: r.error || "" } })); // dibaca Uji coba alur penuh
  }
  // Uji coba alur penuh meminta cetak 1 salinan (hanya didengar di layar ini)
  const testPrintRef = useRef(null); testPrintRef.current = () => { if (finalImage && canPrint) doPrint(1); else window.dispatchEvent(new CustomEvent("papyrus:print-done", { detail: { ok: false, error: canPrint ? "Hasil belum siap dicetak." : "Cetak belum diaktifkan." } })); };
  useEffect(() => { const h = () => testPrintRef.current?.(); window.addEventListener("papyrus:test-print", h); return () => window.removeEventListener("papyrus:test-print", h); }, []);
  // Add Print: gratis -> langsung cetak; berbayar -> QRIS dulu (dibayar di layar ini), lunas -> cetak otomatis
  const [pay, setPay] = useState(null); // { copies, amount, qrString?, qrImageUrl?, error?, left }
  const payRef = useRef(0);
  // Cara bayar cetak berbayar diatur sendiri (printing.payMethod: qris | cash | both), tidak ikut mode pembayaran sesi.
  const payMethod = pcfg?.payMethod || "qris";
  const qrisOkForPrint = !offline && (appConfig.settings?.payment?.qrisUsable ?? !!appConfig.settings?.payment?.methods?.includes("qris"));
  const printPayOpts = !(pcfg?.price > 0) ? ["free"] : [payMethod !== "cash" && qrisOkForPrint ? "qris" : null, payMethod !== "qris" ? "cash" : null].filter(Boolean);
  const [cashFor, setCashFor] = useState(null); // jumlah lembar yang sedang dikonfirmasi tunai (PIN kasir)
  const [chooseFor, setChooseFor] = useState(null); // jumlah lembar menunggu pilihan QRIS / tunai
  async function addPrint(copies) {
    if (!(pcfg.price > 0)) return doPrint(copies);
    if (printPayOpts.length === 2) { setChooseFor(copies); return; }
    if (printPayOpts[0] === "cash") { setCashFor(copies); return; }
    if (printPayOpts.length === 0) { setPrintMsg({ t: tr("Pembayaran cetak sedang tidak tersedia. Hubungi CS.", { id: "Pembayaran cetak sedang tidak tersedia. Hubungi CS.", en: "Print payment is currently unavailable. Please contact staff." }), err: true }); setTimeout(() => setPrintMsg(null), 5000); setStep("main"); return; }
    return startQris(copies);
  }
  async function startQris(copies) {
    setStep("pay");
    const ticket = ++payRef.current;
    setPay({ copies, amount: pcfg.price * copies, left: 120 });
    try {
      const q = await createPrintPayment({ copies, sessionId: session.sessionId });
      if (payRef.current !== ticket) return;
      setPay((p) => p && { ...p, ...q });
      for (let i = 0; i < 60 && payRef.current === ticket; i++) { // ~2 menit, cek tiap 2 detik
        await new Promise((r) => setTimeout(r, 2000));
        if (payRef.current !== ticket) return;
        setPay((p) => p && { ...p, left: Math.max(0, 120 - (i + 1) * 2) });
        const st = await checkPaymentStatus(q.orderId);
        if (st === "paid") { payRef.current++; setPay(null); return doPrint(copies, copies); } // doPrint kembali ke layar hasil
        if (st === "expired") break;
      }
      if (payRef.current === ticket) setPay((p) => p && { ...p, error: tr("Waktu pembayaran habis.", { id: "Waktu pembayaran habis.", en: "Payment time has expired." }) });
    } catch (e) {
      if (payRef.current === ticket) setPay((p) => p && { ...p, error: e.message });
    }
  }
  const cancelPay = () => { payRef.current++; setPay(null); setStep("main"); };
  // Buka pilihan jumlah Add Print: sisa jatah dihitung server (batas per sesi/event, cetak otomatis ikut terhitung). Habis -> jangan ditawarkan/ditagih.
  async function openAddPrint() {
    if (pcfg.price > 0) {
      const r = await getPrintRoom({ sessionId: session.sessionId });
      if (r !== null && r < 1) { setPrintMsg({ t: tr("Batas cetak tercapai, cetak tambahan tidak tersedia.", { id: "Batas cetak tercapai, cetak tambahan tidak tersedia.", en: "Print limit reached, extra prints are not available." }), err: true }); setTimeout(() => setPrintMsg(null), 5000); return; }
      setRoom(r);
    } else setRoom(null);
    setCopiesN(1); setStep("copies");
  }
  useEffect(() => {
    if (!canPrint) return undefined;
    let dead = false;
    printerProblem(pcfg).then((m) => { if (!dead) setPrintWarn(m); }).catch(() => {});
    return () => { dead = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canPrint]);
  useEffect(() => {
    // Cetak otomatis (pengaturan admin) + cetak yang sudah dibayar di depan (mode print di depan), digabung jadi satu pekerjaan cetak
    const totalAuto = (pcfg.auto ? pcfg.autoCopies || 1 : 0) + (session.prepaidCopies || 0);
    if (canPrint && totalAuto > 0 && finalImage && session.sessionId && !autoPrinted.current) { autoPrinted.current = true; doPrint(Math.min(9, totalAuto), session.prepaidCopies || 0); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [finalImage, session.sessionId]);

  useEffect(() => { // cek koneksi begitu layar akhir dibuka
    let off = false;
    fetch(`${API_BASE}/api/online`).then((r) => r.json()).then((d) => { if (!off && d.offline) setOffline(true); }).catch(() => {});
    return () => { off = true; };
  }, []);
  // Layar tunggu: tampil sampai Foto + Live + GIF siap (min / maks detik diatur admin). Timer layar akhir baru jalan sesudahnya.
  const loadingOn = isPhoto && R.loadingOn !== false;
  useEffect(() => {
    if (!loadingOn) return undefined;
    const a = setTimeout(() => setMinPassed(true), Math.max(0, R.loadingMinSec ?? 3) * 1000);
    const b = setTimeout(() => setMaxPassed(true), Math.max(5, R.loadingMaxSec ?? 45) * 1000);
    return () => { clearTimeout(a); clearTimeout(b); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadingOn]);
  const loading = loadingOn && !error && !maxPassed && (!genDone || !minPassed);
  const { remaining } = useCountdown(timeout || 1, () => timeout && (setHideQr(true), dispatch({ type: "DONE" })), timeout > 0 && !hideQr && step === "main" && !loading && !(owed > 0) && (!isPhoto || !!finalImage || !!error));

  useEffect(() => {
    if (!isPhoto) return;
    let cancelled = false;
    setError(null); setGenDone(false); setStaffWarn(null);
    (async () => {
      const sum = { id: null, live: "belum", gif: "belum" }; // ringkasan untuk log: kenapa Live/GIF ada / tidak ada (dikirim di akhir sebagai "hasil-ringkas")
      try {
        const template = session.selectedTemplate;
        const chosen = session.photosForTemplate.map((i) => (i == null ? undefined : session.shots[i])); // slot kosong = undefined
        const chosenPhotos = chosen.filter(Boolean);
        // Render hasil final — SEMUA layer sesuai urutan depan-belakang yang diatur admin (sama dengan layar Editor)
        diag("render-mulai", { foto: chosenPhotos.length, slot: chosen.length });
        // Foto sudah tersimpan di sesi -> kalau render gagal/lama, ULANGI render (maks 3x, kualitas SAMA, tidak diturunkan), jangan suruh foto ulang
        const baseScale = getQualityCfg().outScale;
        const tries = [baseScale, baseScale, baseScale];
        let composed = null, lastErr = null, tplImgErr = false;
        for (let n = 0; n < tries.length && !composed && !cancelled; n++) {
          try {
            composed = await withTimeout(composeImage({
              canvasWidth: template?.canvasWidth ?? 1200, canvasHeight: template?.canvasHeight ?? 1800,
              backgroundColor: template?.backgroundColor, layers: template?.layers ?? [], photos: chosen, editorState: session.editorState,
              scale: tries[n], // kualitas selalu sama dengan render normal
            }), n === 0 ? 45000 : 30000, tr("Render hasil terlalu lama", { id: "Render hasil terlalu lama", en: "Rendering took too long" }));
          } catch (e) { lastErr = e; if (e && e.templateImage) tplImgErr = true; diag("render-ulang", { percobaan: n + 1, skala: tries[n], err: e.message || String(e) }); }
        }
        // Upaya terakhir: kalau penyebabnya gambar template yang tidak bisa dimuat (file hilang), render SEKALI lagi dengan melewati gambar itu
        // supaya tamu tetap dapat hasil; staf diberi peringatan (staffWarn). Kegagalan lain (mis. timeout) tetap jadi error + "Coba lagi".
        if (!composed && !cancelled && tplImgErr) {
          try {
            composed = await withTimeout(composeImage({
              canvasWidth: template?.canvasWidth ?? 1200, canvasHeight: template?.canvasHeight ?? 1800,
              backgroundColor: template?.backgroundColor, layers: template?.layers ?? [], photos: chosen, editorState: session.editorState,
              scale: baseScale, strictImages: false,
            }), 30000, tr("Render hasil terlalu lama", { id: "Render hasil terlalu lama", en: "Rendering took too long" }));
            diag("render-tanpa-gambar-rusak", { err: lastErr.message || String(lastErr) });
          } catch (e) { lastErr = e; }
        }
        if (!composed && !cancelled) throw lastErr || new Error(tr("Render hasil gagal", { id: "Render hasil gagal", en: "Rendering failed" }));
        if (cancelled) return;
        const cw = consumeComposeWarnings();
        setFinalImage(composed);
        diag("hasil-mulai", { foto: chosenPhotos.length });
        const up = await uploadSession({ ...session, finalImage: composed });
        if (cancelled) return;
        if (up.offline) setOffline(true);
        const warns = [...cw];
        if (up.rawFailed) warns.push(`${up.rawFailed} foto mentah gagal terkirim, dicoba ulang otomatis (hasil akhir aman).`);
        setStaffWarn(warns.length ? warns.join(" ") : null);
        dispatch({ type: "SET_DOWNLOAD_URL", payload: { url: up.downloadUrl } });
        dispatch({ type: "MERGE", payload: { sessionId: up.sessionId, uploadKey: up.uploadKey } });

        const anim = s.animated ?? {};
        // Klip momen terakhir baru selesai beberapa detik SETELAH jepretan -> tunggu dulu baru putuskan Live ada atau tidak
        const pend0 = pendingCount();
        if (R.live) await whenClipsReady();
        const animated = !!(R.live && hasClips()); // Live = fitur sendiri: cukup dinyalakan di Hasil Akhir
        const wantLive = animated;
        sum.live = wantLive ? "diminta" : !R.live ? "fitur Live dimatikan" : `tidak ada klip layak (klip: ${JSON.stringify(clipSummary())}, masih merekam: ${pendingCount()})`;
        // Petunjuk kalau tombol Live tidak muncul (lihat Console / log): fitur mati, template belum "animasi", atau klip tidak terekam
        diag("result", { live: !!R.live, gif: !!R.gif, foto: chosenPhotos.length, klip: clipSummary(), menungguKlip: pend0, masihMenunggu: pendingCount(), adaKlip: hasClips(), buatLive: wantLive, buatGif: R.gif && (chosenPhotos.length >= 2 || (R.gifAllTakes !== false && (session.shots ?? []).filter(Boolean).length >= 2)) });
        if (!wantLive) console.info("[result] Live tidak dibuat:", { hasilLiveAktif: !!R.live, adaKlip: hasClips() });
        if (up.shareUrl) setShareUrl(up.shareUrl);

        const ids = { sessionId: up.sessionId, uploadKey: up.uploadKey };
        sum.id = up.sessionId;
        // Catatan: GIF/Live TIDAK dibatalkan saat tamu menekan Done / layar kembali ke awal ("cancelled" hanya menjaga tampilan/state): dibuat & diunggah
        // sampai selesai di latar supaya tidak hilang. Kegagalan -> dicoba ulang, lalu log + peringatan kecil untuk staf (kalau layar masih ada).
        const warnStaff = (msg) => { if (!cancelled) setStaffWarn((w) => (w ? w + " " : "") + msg); };
        // GIF: foto-foto muncul satu per satu mengisi template (aktif untuk mode foto bila "Buat GIF" / template animasi menyala)
        // Template 1 slot: GIF di dalam template tidak berarti (cuma 1 foto) -> GIF polos dari SEMUA take (bila opsi admin menyala & take >= 2)
        const allTakes = (session.shots ?? []).filter(Boolean);
        const fromAllTakes = chosenPhotos.length < 2 && R.gifAllTakes !== false && allTakes.length >= 2;
        const wantGif = R.gif && (chosenPhotos.length >= 2 || fromAllTakes); // GIF = fitur sendiri (Hasil Akhir)
        sum.gif = wantGif ? "diminta" : !R.gif ? "fitur GIF dimatikan" : `foto kurang dari 2 (template ${chosenPhotos.length} foto, semua take ${allTakes.length})`;
        const makeGif = async () => {
          setGifBusy(true);
          try {
            const style = fromAllTakes ? "plain" : R.gifStyle;
            const gifW = s.gif?.width ?? 480, delay = s.gif?.frameDelayMs ?? 600;
            const plainSrc = fromAllTakes ? allTakes : chosenPhotos;
            const plain = async () => encodeGif(await Promise.all(plainSrc.map((u) => dataUrlToImageData(u, gifW))), delay);
            // "template" / "both": stop-motion di dalam template; "plain": foto saja. Yang pertama jadi GIF utama (tab GIF).
            const main = style === "plain" ? await plain() : await buildRevealGif({ template, chosen, editorState: session.editorState, width: Math.min(gifW, 600), delayMs: delay, holdMs: R.gifHoldMs });
            if (!main) return;
            const r = await uploadMedia(main, "gif", ids);
            sum.gif = "OK";
            if (!cancelled) setGif({ previewUrl: URL.createObjectURL(main), url: r.downloadUrl });
            if (style === "both") { const pb = await plain(); await uploadLive(pb, ids, "gifplain").catch((e) => console.warn("[result] GIF polos gagal diunggah:", e.message)); }
          } catch (err) { console.warn("[result] GIF gagal dibuat (foto tetap tersedia):", err.message); sum.gif = "gagal: " + (err.message || err); diag("gif-gagal", err.message); warnStaff("GIF gagal dibuat/diunggah (foto aman)."); }
          finally { if (!cancelled) setGifBusy(false); }
        };
        if (animated && wantLive) {
          // Urutan: LIVE dulu (yang paling ditunggu) -> GIF -> klip mentah. Preview muncul begitu siap; unggahan jalan di latar.
          setAnimating(true);
          try {
            const bg = []; let gifTried = false;
            await buildAnimatedAssets({
              session, cfg: anim,
              onLive: async (out) => {
                const upFail = (what) => (e) => { sum.live = "gagal unggah: " + (e.message || e); console.warn(`[result] ${what} gagal diunggah:`, e.message); diag("live-unggah-gagal", e.message); warnStaff("Live gagal diunggah (foto aman)."); };
                sum.live = "OK";
                if (out.mp4) { if (!cancelled) setLive({ previewUrl: URL.createObjectURL(out.mp4), kind: "video" }); bg.push(uploadMedia(out.mp4, "video", ids).catch(upFail("Video Live"))); }
                else if (out.gif) { if (!cancelled) setLive({ previewUrl: URL.createObjectURL(out.gif), kind: "img" }); bg.push(uploadLive(out.gif, ids).catch(upFail("Live (GIF)"))); }
                if (wantGif) { gifTried = true; await makeGif(); } // GIF stop-motion menyusul tepat sesudah Live tampil
              },
              onClip: async (c) => { bg.push(uploadClip(c.blob, { ...ids, n: c.n }).catch((e) => console.warn("[result] klip gagal diunggah:", e.message))); },
            });
            if (wantGif && !gifTried) await makeGif(); // tidak ada klip yang bisa dipakai -> tetap buat GIF
            await Promise.all(bg);
            if (sum.live === "diminta") sum.live = "klip ada tetapi video Live tidak jadi";
          } catch (err) {
            console.warn("[result] Animasi gagal dibuat (foto tetap tersedia):", err.message); sum.live = "gagal dibuat: " + (err.message || err); diag("live-gagal", err.message);
          } finally { if (!cancelled) setAnimating(false); }
        } else if (animated) {
          if (wantGif) await makeGif(); // Live dimatikan admin: hanya GIF
        } else if (wantGif) {
          await makeGif();
        }
      } catch (err) {
        diag("hasil-gagal", err.message || String(err));
        if (!cancelled) { setError(err.message || tr("Gagal menyiapkan hasil.", { id: "Gagal menyiapkan hasil.", en: "Failed to prepare your result." })); window.dispatchEvent(new CustomEvent("papyrus:result-error", { detail: err.message || "Gagal menyiapkan hasil." })); }
      } finally { diag("hasil-ringkas", sum); if (!cancelled) setGenDone(true); }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt]);

  const mm = String(Math.floor(remaining / 60)).padStart(2, "0");
  const ss = String(remaining % 60).padStart(2, "0");
  // Live / GIF yang masih dibuat tampil sebagai tombol redup (menyusul) supaya tamu tahu keduanya akan ada, bukan "kadang tidak ada"
  const livePending = !live && animating && R.live;
  const gifPending = !gif && (animating || gifBusy) && R.gif && (session.photosForTemplate.filter((i) => i != null).length >= 2 || (R.gifAllTakes !== false && (session.shots ?? []).filter(Boolean).length >= 2));
  const views = [["photo", tr("Photo", { id: "Foto", en: "Photo" })], ...(gif ? [["gif", "GIF"]] : gifPending ? [["gif", "GIF", true]] : []), ...(live ? [["live", "Video"]] : livePending ? [["live", "Video", true]] : [])];
  const activeView = views.some(([id]) => id === view) ? view : "photo";
  // Tampilan awal pilihan admin: pindah otomatis begitu tersedia, kecuali tamu sudah memilih sendiri
  useEffect(() => { if (!picked.current && (R.defaultView === "live" ? live : R.defaultView === "gif" ? gif : null)) setView(R.defaultView); // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live, gif]);
  // SATU QR / link untuk semuanya (halaman unduh berisi hasil template, GIF, video, foto mentah, klip). Tab Foto | GIF hanya mengganti tampilan.
  const qrUrl = shareUrl || session.downloadUrl;
  // Kode unik (10 karakter) untuk diketik di halaman galeri bila QR tidak terbaca; CS juga bisa mengirimnya lewat WhatsApp. Ditampilkan "K7M2 9QXH 4B".
  const shareCode = (() => { const m = String(qrUrl || "").match(/\/s\/([23456789A-HJ-NP-Z]{10})(?:[/?#]|$)/); return m ? `${m[1].slice(0, 4)} ${m[1].slice(4, 8)} ${m[1].slice(8)}` : null; })();
  // Posisi QR: kanan (desain) atau kiri (cerminkan seluruh tata letak). "bawah" memakai tata letak desain (kanan).
  const flip = sharing.iconsLocation === "left";
  const X = (x, w) => (flip && shape === "landscape" ? 1728 - x - w : x);

  const fitStyle = { maxWidth: "100%", maxHeight: "100%", objectFit: "contain", display: "block" };
  const preview = !isPhoto ? (
    session.media?.kind === "video" ? (
      <video src={session.media.previewUrl} autoPlay loop muted playsInline controls style={{ ...fitStyle, borderRadius: 12 }} />
    ) : (
      <img src={session.media?.previewUrl} alt={tr("hasil", { id: "hasil", en: "result" })} style={{ ...fitStyle, borderRadius: 12 }} />
    )
  ) : activeView === "live" && live ? (
    live.kind === "video"
      ? <video src={live.previewUrl} autoPlay loop muted playsInline style={fitStyle} />
      : <img src={live.previewUrl} alt="Live" style={fitStyle} />
  ) : activeView === "gif" && gif ? (
    <img src={gif.previewUrl} alt="GIF" style={fitStyle} />
  ) : finalImage ? (
    <img src={finalImage} alt={tr("hasil akhir", { id: "hasil akhir", en: "final result" })} style={fitStyle} />
  ) : (
    <p style={{ color: "#9CA3AF", fontSize: U(28), textAlign: "center" }}>{tr("Merender hasil...", { id: "Merender hasil...", en: "Rendering your result..." })}</p>
  );
  // Tata letak layar hasil (desain Papyrus "Scan Here" / "Terimakasih"): panel krem bertekstur, hasil di kiri, QR / ucapan di kanan.
  const CW = P(1728, 1080, 1200); // lebar kanvas desain
  const PL = P(
    { panel: { x: 259, y: 106, w: 1210, h: 834 }, logo: { left: 99, top: 98, w: 144 }, img: { x: 309, y: 155, w: 490, h: 730 }, cx: 1134, colW: 620, timer: { left: 1530, top: 18 },
      big: 104, sub: 44, titleW: 440, thW: 390, flowTop: 140, qr: 376, qrGap: 41, codeGap: 10, code: 34, txt: 36, txtGap: 30, msgW: 470, offTop: 365, msg: 32, msgOff: 36, offGap: 43,
      btnY: 962, tabH: 64, tabFs: 44, seg: 120, bh: 51, fs: 40, fw: 134, aw: 200, gap: 18 },
    { panel: { x: 40, y: 190, w: 1000, h: 1380 }, logo: { left: 450, top: 96, w: 180 }, img: { x: 90, y: 225, w: 900, h: 620 }, cx: 540, colW: 900, timer: { left: 893, top: 18 },
      big: 124, sub: 54, titleW: 500, thW: 470, flowTop: 850, qr: 300, qrGap: 20, codeGap: 8, code: 30, txt: 36, txtGap: 22, msgW: 760, offTop: 930, msg: 38, msgOff: 42, offGap: 50,
      btnY: 1600, tabH: 76, tabFs: 52, seg: 150, bh: 64, fs: 48, fw: 170, aw: 250, gap: 20 },
    { panel: { x: 40, y: 130, w: 1120, h: 880 }, logo: { left: 525, top: 28, w: 150 }, img: { x: 70, y: 160, w: 440, h: 820 }, cx: 850, colW: 600, timer: { left: 1010, top: 18 },
      big: 94, sub: 42, titleW: 400, thW: 360, flowTop: 205, qr: 290, qrGap: 18, codeGap: 8, code: 28, txt: 30, txtGap: 24, msgW: 500, offTop: 390, msg: 30, msgOff: 34, offGap: 36,
      btnY: 1032, tabH: 66, tabFs: 46, seg: 130, bh: 56, fs: 42, fw: 150, aw: 215, gap: 16 },
  );
  // Bingkai layar Add Print (jumlah / cara bayar / QRIS) bertema Papyrus: sama dengan keluarga layar pembayaran
  const SUB = P(
    { stamp: { left: 529, top: 195 }, box: { top: 345 }, back: { left: 107, top: 872 }, next: { left: 1364, top: 872 }, logo: { left: 110, top: 163, width: 144 } },
    { stamp: { left: 205, top: 420 }, box: { top: 600 }, back: { left: 78, top: 1600 }, next: { left: 754, top: 1600 }, logo: { left: 90, top: 200, width: 170 } },
    { stamp: { left: 265, top: 150 }, box: { top: 310 }, back: { left: 70, top: 1000 }, next: { left: 882, top: 1000 }, logo: { left: 70, top: 58, width: 144 } },
  );
  const subFrame = ({ title, boxW = 660, boxH = 360, children, onBack, onNext, nextLabel, below }) => (<>
    <BrandLogo draggable={false} className="strip-logo" style={{ left: U(SUB.logo.left), top: U(SUB.logo.top), width: U(SUB.logo.width) }} />
    <h2 className="papy-stamp" style={{ left: U(SUB.stamp.left), top: U(SUB.stamp.top), width: U(670), height: U(130), fontSize: U(title.length > 22 ? 54 : title.length > 18 ? 62 : 70), transform: "none" }}>{title}</h2>
    <div className="papy-box" style={{ left: U(CW / 2 - boxW / 2), top: U(SUB.box.top), width: U(boxW), height: U(boxH), borderWidth: U(12) }}>{children}</div>
    {below}
    {onBack && <button type="button" onClick={onBack} className="papy-btn" style={{ left: U(SUB.back.left), top: U(SUB.back.top), width: U(248), height: U(87), fontSize: U(34) }}>{tr("BACK", { id: "KEMBALI", en: "BACK" })}</button>}
    {onNext && <button type="button" onClick={onNext} className="papy-btn" style={{ left: U(SUB.next.left), top: U(SUB.next.top), width: U(248), height: U(87), fontSize: U(34) }}>{nextLabel || tr("NEXT", { id: "LANJUT", en: "NEXT" })}</button>}
  </>);
  const qrMode = !previewOnly;
  const showTabs = isPhoto && views.length > 1;
  const thanksOn = sharing.thanksOn !== false;
  const both = sharing.thanksLang === "both";
  const OLD_OFF = "Koneksi internet sedang terputus. Foto Anda akan dikirim oleh tim kami lewat WhatsApp.";
  const msg = offline ? (!sharing.offlineText || sharing.offlineText === OLD_OFF ? tr("Koneksi internet sedang terputus. Hasil foto akan kami kirim melalui WhatsApp.", { id: "Koneksi internet sedang terputus. Hasil foto akan kami kirim melalui WhatsApp.", en: "The internet connection is down. We will send your photos via WhatsApp." }) : sharing.offlineText) : (sharing.thanksText ?? "");
  const msgEn = offline ? sharing.offlineTextEn : sharing.thanksTextEn;
  // "Terima kasih telah berfoto di X" -> "Terimakasih" (huruf skrip besar) + "telah berfoto di X" (skrip kecil); judul lain dipakai apa adanya
  const thanks = (() => { const t = String(sharing.thanksTitle ?? "").trim(); const m = t.match(/^(terima\s*kasih|thank\s*you)[\s,!.]*(.*)$/i); return m ? { big: /terima/i.test(m[1]) ? "Terimakasih" : "Thank you", sub: m[2] } : { big: t, sub: "" }; })();
  const thanksTitleShown = String(sharing.thanksTitle ?? "").replace(/^terima\s+kasih/i, "Terimakasih"); // desain: "Terimakasih" (satu kata)
  const sentences = (t, dropDot) => { const a = String(t ?? "").trim().split(/(?<=[.!?])\s+/).filter(Boolean); if (dropDot && a.length) a[a.length - 1] = a[a.length - 1].replace(/\.$/, ""); return a; };
  const scanTitle = tr("Scan Here", { id: "Pindai di Sini", en: "Scan Here" });
  const useScanImg = scanTitle === "Scan Here"; // gambar judul dari desain hanya untuk teks Inggris bawaan
  const useThanksImg = thanks.big === "Terimakasih" && /^telah berfoto di papyrus$/i.test(thanks.sub.trim());

  return (
    <div className="kiosk-screen strip-screen h-full w-full overflow-hidden" data-shape={shape}>
      <div className="absolute inset-0" style={{ background: PAPY_BG }}>{loading || step === "main" ? <PapyDecor top={P(`calc(var(--u) * ${loading ? -40 : -60})`, 0, 0)} bottom={P(`calc(var(--u) * ${loading ? -40 : -58})`, 0, 0)} /> : <PapyDecor />}</div>

      <div className={loading ? "strip-stage rl-hide" : "strip-stage"}>
        {loading && (() => {
          const chosen = (session.photosForTemplate ?? []).map((i) => (i == null ? null : session.shots[i])).filter(Boolean);
          const photos = (chosen.length ? chosen : session.shots).slice(0, 4);
          const steps = [{ id: "foto", done: !!finalImage }, ...(R.live ? [{ id: "live", done: !!live || genDone }] : []), ...(R.gif ? [{ id: "gif", done: !!gif || genDone }] : [])];
          return <ResultLoading photos={photos} mirror={!!session.editorState?.mirror} lang={sharing.thanksLang || "id"} steps={steps} CW={CW} CH={P(1117, 1800, 1200)} P={P} />;
        })()}
        {step === "main" && (<>
        {/* Panel krem bertekstur + logo + timer */}
        <div aria-hidden="true" style={{ left: U(PL.panel.x), top: U(PL.panel.y), width: U(PL.panel.w), height: U(PL.panel.h), background: `rgb(var(--t-paper)) var(--t-img-grain) 0 0 / ${U(600)} ${U(600)}`, pointerEvents: "none" }} />
        <BrandLogo draggable={false} className="strip-logo" style={{ left: U(PL.logo.left), top: U(PL.logo.top), width: U(PL.logo.w) }} />
        {timeout > 0 && !hideQr && (
          <div className={`pay-timer sess-timer${remaining <= 10 ? " is-warn" : ""}`} role="timer" style={{ left: U(PL.timer.left), top: U(PL.timer.top), width: U(167), height: U(55), fontSize: U(40), zIndex: 3 }}><Timer aria-hidden="true" strokeWidth={2.6} style={{ width: U(28), height: U(28) }} />{mm}:{ss}</div>
        )}

        {/* Hasil (template) di kiri, tanpa kartu: sesuai desain */}
        <div style={{ left: U(PL.img.x), top: U(PL.img.y), width: U(PL.img.w), height: U(PL.img.h), display: "flex", alignItems: "center", justifyContent: "center" }}>
          {preview}
        </div>

        {/* Kolom kanan: judul + QR (mode QR) atau ucapan terima kasih (offline / pratinjau) */}
        <div style={{ position: "absolute", left: U(PL.cx - PL.colW / 2), top: U(qrMode ? PL.flowTop : PL.offTop), width: U(PL.colW), display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center" }}>
          {qrMode && sharing.showLabels && (useScanImg ? (
            <img src={titleScanUrl} alt={scanTitle} draggable={false} style={{ width: U(PL.titleW), height: "auto", display: "block" }} />
          ) : (<>
            <p className="res-script" style={{ fontSize: U(PL.big) }}>{scanTitle}</p>
            <p className="res-script" style={{ fontSize: U(PL.sub), marginTop: U(-PL.big * 0.06) }}>{tr("to get your file", { id: "untuk ambil file kamu", en: "to get your file" })}</p>
          </>))}
          {qrMode && (
            <div style={{ marginTop: U(PL.qrGap), display: "flex", flexDirection: "column", alignItems: "center" }}>
              {error ? (
                <div style={{ width: U(PL.qr + 40), minHeight: U(PL.qr + 40), display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: U(24) }}>
                  <p className="res-txt" style={{ fontSize: U(PL.msg), color: "rgb(var(--t-primary-deep))" }}>{error}</p>
                  <button type="button" onClick={() => setAttempt((n) => n + 1)} className="sess-red" style={{ position: "relative", width: U(PL.aw), height: U(PL.bh), fontSize: U(PL.fs) }}>{tr("Coba lagi", { id: "Coba lagi", en: "Try again" })}</button>
                </div>
              ) : hideQr ? (
                <div style={{ width: U(PL.qr + 40), minHeight: U(PL.qr + 40), display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <p className="res-txt res-txt--red" style={{ fontSize: U(PL.msg + 4) }}>{tr("Waktu download sudah berakhir", { id: "Waktu download sudah berakhir", en: "Download time has ended" })}</p>
                </div>
              ) : qrUrl ? (
                <>
                  <RoundedQR value={qrUrl} size={428} level="Q" color="#3B302B" rounded={sharing.qrStyle !== "square"} style={{ width: U(PL.qr), height: U(PL.qr), display: "block" }} />
                  {shareCode && <div style={{ marginTop: U(PL.codeGap), fontFamily: 'var(--t-font-mono)', fontWeight: 400, fontSize: U(PL.code), lineHeight: 1.1, letterSpacing: ".08em", color: "#7B746C" }}>{shareCode}</div>}
                </>
              ) : (
                <div style={{ width: U(PL.qr + 40), minHeight: U(PL.qr + 40), display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <p className="res-txt" style={{ fontSize: U(PL.msg + 4), fontStyle: "italic" }}>{tr("Menyiapkan file...", { id: "Menyiapkan file...", en: "Preparing your files..." })}</p>
                </div>
              )}
            </div>
          )}
          {!qrMode && !error && (thanksOn || offline) && (<>
            {thanksOn && sharing.thanksTitle && (useThanksImg ? (
              <img src={titleThanksUrl} alt={thanksTitleShown} draggable={false} style={{ width: U(PL.thW), height: "auto", display: "block" }} />
            ) : (<>
              <p className="res-script" style={{ fontSize: U(Math.min(PL.big, (PL.colW * 0.92) / (Math.max(thanks.big.length, 6) * 0.42))) }}>{thanks.big}</p>
              {thanks.sub && <p className="res-script" style={{ fontSize: U(Math.min(PL.sub, (PL.colW * 0.92) / (Math.max(thanks.sub.length, 10) * 0.4))), marginTop: U(-PL.big * 0.04) }}>{thanks.sub}</p>}
            </>))}
            {msg && <div style={{ marginTop: U(thanksOn && sharing.thanksTitle ? PL.offGap : 0), width: U(PL.msgW) }}>{sentences(msg).map((t, i) => <p key={i} className="res-txt res-txt--wrap" style={{ fontSize: U(PL.msgOff), lineHeight: 1.0 }}>{t}</p>)}</div>}
            {both && sharing.thanksTitleEn && <p className="res-txt res-txt--red" style={{ fontSize: U(PL.msgOff - 4), marginTop: U(18) }}>{sharing.thanksTitleEn}</p>}
            {both && msgEn && <p className="res-txt" style={{ fontSize: U(PL.msgOff - 6), marginTop: U(6), width: U(PL.msgW), opacity: .85 }}>{msgEn}</p>}
          </>)}
          {qrMode && !error && !hideQr && !printMsg && !animating && thanksOn && (
            <div style={{ marginTop: U(PL.txtGap), width: U(PL.colW) }}>
              {sharing.thanksTitle && <p className="res-txt res-txt--red" style={{ fontSize: U(PL.txt), lineHeight: .95 }}>{thanksTitleShown}</p>}
              {msg && !both && <div style={{ margin: "0 auto", width: U(PL.msgW) }}>{sentences(msg, true).map((t, i) => <p key={i} className="res-txt res-txt--wrap" style={{ fontSize: U(PL.txt), lineHeight: .95 }}>{t}</p>)}</div>}
              {both && sharing.thanksTitleEn && <p className="res-txt" style={{ fontSize: U(PL.txt - 2), lineHeight: 1.1, marginTop: U(6) }}>{sharing.thanksTitleEn}</p>}
            </div>
          )}
          {animating && (
            <p className="res-txt" style={{ marginTop: U(qrMode ? PL.txtGap : 34), fontSize: U(PL.txt - 2), fontStyle: "italic", color: "rgb(var(--t-ink))", width: U(PL.msgW) }}>{previewOnly ? tr("Membuat video Live & GIF…", { id: "Membuat video Live & GIF…", en: "Making Live video & GIF…" }) : tr("Membuat video Live & GIF… QR sudah bisa dipindai, file menyusul di halaman unduh.", { id: "Membuat video Live & GIF… QR sudah bisa dipindai, file menyusul di halaman unduh.", en: "Making Live video & GIF… You can scan the QR now, files will follow on the download page." })}</p>
          )}
          {!printMsg && printWarn && <p className="res-txt" style={{ marginTop: U(20), fontSize: U(PL.txt - 4), fontStyle: "italic", color: "rgb(var(--t-primary-deep))", width: U(PL.msgW) }}>{printWarn}</p>}
          {printMsg && <p className="res-txt" style={{ marginTop: U(20), fontSize: U(PL.txt), fontStyle: "italic", color: printMsg.err ? "rgb(var(--t-primary-deep))" : "#5B4A45", width: U(PL.msgW) }}>{printMsg.t}</p>}
          {!qrMode && error && (
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: U(24), width: U(PL.msgW) }}>
              <p className="res-txt" style={{ fontSize: U(PL.msgOff), color: "rgb(var(--t-primary-deep))" }}>{error}</p>
              <button type="button" onClick={() => setAttempt((n) => n + 1)} className="sess-red" style={{ position: "relative", width: U(PL.aw), height: U(PL.bh), fontSize: U(PL.fs) }}>{tr("Coba lagi", { id: "Coba lagi", en: "Try again" })}</button>
            </div>
          )}
        </div>
        {staffWarn && <div role="status" style={{ position: "fixed", left: 10, bottom: 8, maxWidth: "60vw", fontSize: 13, color: "#ffe9a8", background: "rgba(0,0,0,.55)", padding: "4px 8px", borderRadius: 6, zIndex: 5, pointerEvents: "none" }}>⚠ Info staf: {staffWarn}</div>}

        {/* Tab Photo | GIF | Video (kiri bawah panel) */}
        {showTabs && (() => {
          const n = views.length, seg = PL.seg, idx = views.findIndex(([id]) => id === activeView);
          const w = (i) => seg * (i === 0 ? 1.15 : 0.9); // "Photo" sedikit lebih lebar (sesuai desain)
          const x = (i) => { let v = 4; for (let k = 0; k < i; k++) v += w(k); return v; };
          return (
            <div className="res-tabs" role="tablist" style={{ left: U(PL.panel.x - 4), top: U(PL.btnY), width: U(x(n) + 10), height: U(PL.tabH), fontSize: U(PL.tabFs) }}>
              <div className="res-tabs__on" style={{ left: U(x(idx)), width: U(w(idx)) }} />
              {views.map(([id, label, pending], i) => (
                <button key={id} type="button" role="tab" aria-selected={id === activeView} disabled={!!pending} onClick={() => { picked.current = true; setView(id); }}
                  className={`res-tab${id === activeView ? " is-on" : ""}`} style={{ left: U(x(i)), width: U(w(i)), opacity: pending ? 0.5 : 1 }}>{label}</button>
              ))}
            </div>
          );
        })()}

        {/* Tombol akhir: Add Print (merah) + Finish (hijau) di kanan bawah panel */}
        {(() => {
          const showRetry = canPrint && owed > 0 && !!finalImage; // cetak ulang gratis untuk lembar yang sudah dibayar
          const showAdd = showRetry || canPrint && pcfg.showButton && !!finalImage && printPayOpts.length > 0; // gratis = selalu; berbayar = ada cara bayar yang bisa dipakai (QRIS butuh internet, tunai tidak)
          const showFin = !sharing.hideDone;
          const fx = PL.panel.x + PL.panel.w - PL.fw, ax = (showFin ? fx - PL.gap : PL.panel.x + PL.panel.w) - PL.aw;
          return (<>
            {showAdd && <button type="button" className="sess-red" onClick={() => (showRetry ? doPrint(owed, owed) : openAddPrint())}
              style={{ left: U(ax), top: U(PL.btnY), width: U(PL.aw), height: U(PL.bh), fontSize: U(showRetry ? PL.fs - 8 : PL.fs), boxShadow: "none" }}>{showRetry ? tr("Cetak ulang {n}×", { id: "Cetak ulang {n}×", en: "Reprint {n}×" }, { n: owed }) : tr("Add Print", { id: "Tambah Cetak", en: "Add Print" })}</button>}
            {showFin && <button type="button" className="sess-red" onClick={() => dispatch({ type: "DONE" })}
              style={{ left: U(fx), top: U(PL.btnY), width: U(PL.fw), height: U(PL.bh), fontSize: U(PL.fs), background: "#719262", boxShadow: "none" }}>{tr("Finish", { id: "Selesai", en: "Finish" })}</button>}
          </>);
        })()}
        </>)}

        {/* ===== Add Print: pilih jumlah salinan (tema Papyrus) ===== */}
        {step === "copies" && chooseFor === null && (() => {
          const maxN = Math.max(1, Math.min(pcfg.copies || 1, room ?? 9));
          const total = (pcfg.price || 0) * copiesN;
          const circ = { width: U(92), height: U(92), top: U(84), padding: 0, borderRadius: "50%", fontSize: U(70), lineHeight: 1, display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "none" };
          return subFrame({
            title: tr("Add Print", { id: "Tambah Cetak", en: "Add Print" }), onBack: () => setStep("main"), onNext: () => addPrint(copiesN),
            children: (<>
              <button type="button" className="sess-red" aria-label={tr("Kurangi", { id: "Kurangi", en: "Decrease" })} disabled={copiesN <= 1} onClick={() => setCopiesN((n) => Math.max(1, n - 1))} style={{ ...circ, left: U(70), opacity: copiesN <= 1 ? 0.45 : 1 }}>−</button>
              <p className="papy-paid" style={{ top: U(44), fontSize: U(150), lineHeight: 1.1 }}>{copiesN}</p>
              <button type="button" className="sess-red" aria-label={tr("Tambah", { id: "Tambah", en: "Increase" })} disabled={copiesN >= maxN} onClick={() => setCopiesN((n) => Math.min(maxN, n + 1))} style={{ ...circ, left: U(474), opacity: copiesN >= maxN ? 0.45 : 1 }}>+</button>
              <p className="papy-pay-price" style={{ left: 0, right: 0, top: U(250), fontSize: U(32) }}>
                {pcfg.price > 0 ? tr("{n} lembar × Rp {price} = Rp {total}", { id: "{n} lembar × Rp {price} = Rp {total}", en: "{n} sheets × Rp {price} = Rp {total}" }, { n: copiesN, price: Number(pcfg.price).toLocaleString("id-ID"), total: Number(total).toLocaleString("id-ID") }) : tr("Gratis", { id: "Gratis", en: "Free" })}
              </p>
            </>),
          });
        })()}

        {/* ===== Add Print: pilih cara bayar (QRIS / tunai) bila dua-duanya aktif ===== */}
        {chooseFor !== null && step === "copies" && (() => {
          const total = (pcfg.price || 0) * chooseFor;
          const pill = { top: U(180), width: U(270), height: U(92), fontSize: U(46), boxShadow: "none" };
          return subFrame({
            title: tr("Payment Method", { id: "Cara Bayar", en: "Payment Method" }), onBack: () => setChooseFor(null),
            children: (<>
              <p className="papy-pay-price" style={{ left: 0, right: 0, top: U(52), fontSize: U(38) }}>{tr("{n} lembar = Rp {total}", { id: "{n} lembar = Rp {total}", en: "{n} sheets = Rp {total}" }, { n: chooseFor, total: Number(total).toLocaleString("id-ID") })}</p>
              <button type="button" className="sess-red" onClick={() => { const n = chooseFor; setChooseFor(null); startQris(n); }} style={{ ...pill, left: U(46) }}>QRIS</button>
              <button type="button" className="sess-red" onClick={() => { const n = chooseFor; setChooseFor(null); setCashFor(n); }} style={{ ...pill, left: U(320), background: "#719262" }}>{tr("Cash", { id: "Tunai", en: "Cash" })}</button>
            </>),
          });
        })()}


        {/* ===== Add Print TUNAI: staf memasukkan PIN kasir sesudah menerima uang ===== */}
        {cashFor !== null && createPortal(
          <PinModal
            title={tr("Tunai Rp {amt} untuk {n} lembar. Staf: masukkan PIN kasir setelah menerima uang", { id: "Tunai Rp {amt} untuk {n} lembar. Staf: masukkan PIN kasir setelah menerima uang", en: "Cash Rp {amt} for {n} sheets. Staff: enter the cashier PIN after receiving the money" }, { amt: Number((pcfg.price || 0) * cashFor).toLocaleString("id-ID"), n: cashFor })}
            confirmLabel={tr("Konfirmasi", { id: "Konfirmasi", en: "Confirm" })}
            idleCancelMs={120000}
            verify={async (pin) => { try { await confirmCashPrint({ copies: cashFor, sessionId: session.sessionId, pin }); return { ok: true }; } catch (e) { return { ok: false, error: e.message }; } }}
            onSuccess={() => { const n = cashFor; setCashFor(null); setStep("main"); doPrint(n, n); }}
            onCancel={() => setCashFor(null)}
          />, document.body)}

        {/* ===== Add Print: bayar QRIS (tema Papyrus, mengikuti layar "Scan Here" pembayaran) ===== */}
        {step === "pay" && pay && (() => {
          const qrSize = 428;
          return subFrame({
            title: tr("Scan Here to Pay Add Print", { id: "Pindai untuk Bayar Cetak", en: "Scan Here to Pay Add Print" }), boxW: 535, boxH: 535,
            onBack: () => { cancelPay(); setStep("copies"); }, nextLabel: tr("FINISH", { id: "SELESAI", en: "FINISH" }), onNext: () => { cancelPay(); dispatch({ type: "DONE" }); },
            below: (
              <p className="papy-pay-price" style={{ left: U(CW / 2 - 550), width: U(1100), top: U(SUB.box.top + 535 + 16), fontSize: U(28) }}>
                {tr("{n} salinan · Rp {amt}", { id: "{n} salinan · Rp {amt}", en: "{n} copies · Rp {amt}" }, { n: pay.copies, amt: Number(pay.amount).toLocaleString("id-ID") })}{pay.error ? "" : tr(" · otomatis tercetak setelah lunas ({left} dtk)", { id: " · otomatis tercetak setelah lunas ({left} dtk)", en: " · prints automatically once paid ({left} s)" }, { left: pay.left })}
              </p>
            ),
            children: (
              <div className="absolute flex items-center justify-center text-center" style={{ left: U(41.5), top: U(41.5), width: U(qrSize), height: U(qrSize) }}>
                {pay.error ? (
                  <p className="papy-err" style={{ fontSize: U(32), lineHeight: 1.2 }}>{pay.error}</p>
                ) : pay.qrImageUrl ? (
                  <img src={pay.qrImageUrl} alt="QRIS" className="w-full h-full object-contain" draggable={false} style={{ mixBlendMode: "multiply" }} />
                ) : pay.qrString ? (
                  <QRCodeSVG value={pay.qrString} bgColor="transparent" fgColor="#1a1a1a" className="w-full h-full" />
                ) : (
                  <p className="papy-err" style={{ fontSize: U(32), fontStyle: "italic" }}>{tr("Menyiapkan QRIS…", { id: "Menyiapkan QRIS…", en: "Preparing QRIS…" })}</p>
                )}
              </div>
            ),
          });
        })()}
      </div>
    </div>
  );
}
