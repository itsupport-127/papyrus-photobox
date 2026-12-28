import useShape from "../hooks/useShape";
import React, { useEffect, useRef, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import appConfig from "../config/appConfig";
import { flatPrice, previousStep } from "../state/sessionMachine";
import useCountdown from "../hooks/useCountdown";
import { createQrisPayment, checkPaymentStatus, validateVoucher, quoteDiscount } from "../services/paymentService";
import { getPublicSettings } from "../services/settingsService";
import { getPrintRoom } from "../services/printService";
import OnScreenKeyboard from "../components/OnScreenKeyboard";
import useCodeEntry, { extractCode, CODE_MAX } from "../hooks/useCodeEntry";
import StepBadge from "../components/StepBadge";
import StripNotice from "../components/StripNotice";
import TemplateDecor from "../components/TemplateDecor";
import PapyDecor, { PAPY_BG } from "../components/PapyDecor";
import PapyLoading from "../components/PapyLoading";
import { PAPY_PAY_ICONS, PAPY_SUCCESS_TEXT } from "../components/papyPayIcons";
import { PAYMENT_ICONS } from "../components/paymentIcons";
import BrandLogo from "../components/BrandLogo";
import { useTr } from "../i18n";

/**
 * Tahap 4: Pembayaran (QRIS / voucher), batas waktu 45 detik.
 *
 * QRIS: generate kode QRIS dinamis (stub sekarang, nanti disambung Midtrans),
 *       lalu poll status pembayaran.
 * Voucher: kasir kasih kode ke konsumen, konsumen input manual, divalidasi
 *          ke database lokal (bisa offline).
 */
export default function PaymentScreen({ session, dispatch }) {
  const tr = useTr();
  const flat = session.mode === "photo" && !session.selectedTemplate; // bayar dulu: template belum dipilih, harga tetap per sesi
  const [voucherInput, setVoucherInput] = useState("");
  const [voucherError, setVoucherError] = useState(null);
  const [qrisData, setQrisData] = useState(null);
  const [qrisError, setQrisError] = useState(null);
  const [offline, setOffline] = useState(false); // internet booth mati -> QRIS cashless tidak bisa
  const [methods, setMethods] = useState(null); // null = lagi memeriksa; ["voucher"] / ["qris"] / ["voucher","qris"]
  const pollIntervalRef = useRef(null);
  const expiredRef = useRef(false); // layar "waktu pembayaran habis" sedang tampil
  const autoPickedRef = useRef(false);
  // Diskon kasir (hanya kalau admin menyalakan & internet/kasir terhubung). quote = promo otomatis; codeRef = kode yang diketik tamu.
  const [discountOn, setDiscountOn] = useState(false);
  const [quote, setQuote] = useState(null);
  const discountCodeRef = useRef("");
  // Mode print di depan: null = belum dipilih (layar pilih jumlah cetak tampil dulu); angka = sudah dipilih (0 = tanpa cetak tambahan)
  const [upfront, setUpfront] = useState(null); // { price, max } bila mode aktif untuk sesi ini, atau false
  const [copies, setCopies] = useState(null);
  const copiesRef = useRef(0);
  const [voucherNote, setVoucherNote] = useState(null);
  useEffect(() => { dispatch({ type: "SET_PREPAID_COPIES", payload: { copies: 0 } }); }, []); // sesi baru / kembali ke layar ini: tidak ada cetak yang terbawa

  // Cek metode bayar yang AKTIF saat ini (internet mati -> QRIS otomatis hilang, tinggal voucher)
  useEffect(() => {
    let cancelled = false;
    getPublicSettings()
      .then((s) => {
        if (cancelled) return;
        setDiscountOn(!!s.payment.discount); setMethods(s.payment.methods); if (s.payment.qrisDown) setOffline(true);
        // Mode print di depan: hanya mode Foto, QRIS aktif & terjangkau, dan harga cetak > 0. Batas pilihan sama dengan hitungan server.
        const pr = s.printing || {};
        let max = Math.max(1, Math.min(9, pr.copies || 1));
        if (pr.limit?.enabled) max = Math.min(max, Math.max(0, (pr.limit.perSession || 0) - (pr.auto ? pr.autoCopies || 1 : 0)));
        const eligible = session.mode === "photo" && pr.enabled && pr.upfront && pr.price > 0 && s.payment.methods.includes("qris") && !s.payment.qrisDown;
        if (!eligible) return setUpfront(false);
        // Batas pilihan dihitung SERVER (cetak otomatis yang gratis ikut memakai jatah, plus batas per sesi / per event); rumus lokal hanya cadangan
        getPrintRoom({ upfront: true }).then((room) => {
          if (cancelled) return;
          const m = room ?? max;
          setUpfront(m >= 1 ? { price: pr.price, max: m } : false);
        });
      })
      .catch(() => !cancelled && setMethods(["voucher"]));
    return () => { cancelled = true; };
  }, []);

  // Promo otomatis kasir: tampilkan harga setelah promo di layar pilih metode (server menghitung ulang saat QRIS dibuat)
  useEffect(() => {
    if (!discountOn || session.mode !== "photo" && !session.price) return;
    let cancelled = false;
    quoteDiscount({ templateId: session.selectedTemplate?.id, mode: session.mode, flat }).then((q) => { if (!cancelled && q?.enabled && q.ok && q.discount > 0) setQuote(q); });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [discountOn]);

  // Cuma 1 metode aktif -> langsung dipilih, konsumen gak perlu klik apa-apa lagi
  useEffect(() => {
    if (!methods || methods.length !== 1 || session.paymentMethod || autoPickedRef.current) return;
    if (upfront === null || (upfront && copies === null)) return; // menunggu pengaturan cetak / pilihan jumlah cetak dulu
    autoPickedRef.current = true;
    if (methods[0] === "free") { // mode tanpa pembayaran: lewati layar bayar, langsung lanjut (bayarnya di aplikasi kasir)
      dispatch({ type: "SELECT_PAYMENT_METHOD", payload: { method: "free" } });
      dispatch({ type: "PAYMENT_SUCCESS", payload: { sessionId: crypto.randomUUID() } });
      return;
    }
    if (methods[0] === "qris") handleSelectQris();
    else dispatch({ type: "SELECT_PAYMENT_METHOD", payload: { method: "voucher" } });
  }, [methods, session.paymentMethod, upfront, copies]);

  // Mode foto: kembali ke pilih template (kecuali template sudah ditentukan admin). Mode lain: batalkan sesi.
  const backToTemplates = previousStep(session, "payment") === "template"; // bayar dulu / langkah lain di depan: Kembali = batalkan sesi
  const goBack = () => dispatch({ type: backToTemplates ? "BACK_TO_TEMPLATE_SELECT" : "CANCEL_SESSION" });
  // Layar "Waktu pembayaran habis" tidak boleh menunggu selamanya kalau tamu sudah pergi: kembali otomatis setelah 30 detik
  useEffect(() => {
    if (session.paymentStatus !== "expired") return;
    // Pengecekan QRIS TIDAK dihentikan: tamu yang membayar di detik terakhir tetap dikenali selama layar "waktu habis" tampil (sampai kembali otomatis)
    expiredRef.current = true;
    const t = setTimeout(goBack, (appConfig.timers.paymentExpired || 30) * 1000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session.paymentStatus]);
  const kbMode = appConfig.settings?.general?.virtualKeyboard ?? "off"; // off | builtin | windows
  const useKeyboard = kbMode === "builtin";
  const voucherInputRef = useRef(null);
  const price = session.mode === "photo" ? (session.selectedTemplate ? session.selectedTemplate.price : flatPrice()) : session.price;
  const MODE_NAME = { photo: tr("Foto", { id: "Foto", en: "Photo" }), gif: "GIF", boomerang: "Boomerang", video: "Video" };

  // QRIS lunas: tampilkan "Payment successful" sebentar sebelum lanjut; hitung mundur dihentikan supaya tidak kedaluwarsa di jeda ini
  const [qrisPaid, setQrisPaid] = useState(false);
  const paidTimerRef = useRef(null);
  const { remaining } = useCountdown(
    appConfig.timers.payment,
    () => dispatch({ type: "PAYMENT_EXPIRED" }),
    session.paymentStatus !== "paid" && !qrisPaid
  );

  // Pastikan polling BERHENTI kalau komponen ini di-unmount (misal konsumen
  // klik Back di tengah proses QRIS) — supaya gak ada dispatch "PAYMENT_SUCCESS"
  // nyasar setelah user udah pindah layar.
  useEffect(() => {
    return () => {
      if (pollIntervalRef.current) { clearInterval(pollIntervalRef.current); pollIntervalRef.current = null; }
      if (paidTimerRef.current) clearTimeout(paidTimerRef.current);
    };
  }, []);

  async function handleSelectQris(codeArg) {
    // onClick mengirim event, bukan teks: hanya string yang dianggap kode diskon baru
    if (typeof codeArg === "string") discountCodeRef.current = codeArg;
    dispatch({ type: "SELECT_PAYMENT_METHOD", payload: { method: "qris" } });
    setQrisError(null);
    setQrisData(null);
    try {
      const payment = await createQrisPayment({ templateId: session.selectedTemplate?.id, flat, mode: session.mode, discountCode: discountCodeRef.current, printCopies: copiesRef.current });
      dispatch({ type: "SET_PREPAID_COPIES", payload: { copies: payment.printCopies || 0 } }); // jumlah yang BENAR-BENAR ditagih server
      setQrisData(payment);
      pollPayment(payment.orderId);
    } catch (err) {
      setQrisError(err.message);
    }
  }

  // Semua QR yang pernah ditampilkan di layar ini tetap dipantau: kalau tamu terlanjur membayar QR lama (mis. sebelum mengetik kode diskon),
  // sesinya tetap jalan, bukan "sudah bayar tapi tidak masuk".
  const orderIdsRef = useRef([]);
  function pollPayment(orderId) {
    if (!orderIdsRef.current.includes(orderId)) orderIdsRef.current.push(orderId);
    if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
    let polling = false;
    const me = setInterval(async () => {
      if (polling) return; // putaran sebelumnya belum selesai (jaringan lambat): jangan tumpang tindih
      polling = true;
      try {
      for (const id of [...orderIdsRef.current]) {
        const status = await checkPaymentStatus(id);
        if (pollIntervalRef.current !== me) return; // sudah dihentikan / diganti saat menunggu: jangan mulai sesi dua kali
        if (status === "paid") {
          clearInterval(me); pollIntervalRef.current = null;
          setQrisPaid(true);
          paidTimerRef.current = setTimeout(() => dispatch({ type: "PAYMENT_SUCCESS", payload: { sessionId: id } }), expiredRef.current ? 0 : 2200);
          return;
        }
      }
      } finally { polling = false; }
    }, 2000);
    pollIntervalRef.current = me;
  }

  // Keyboard fisik langsung mengisi kode tanpa klik kolom isian (berlaku di semua mode keyboard)
  useCodeEntry({
    active: session.paymentMethod === "voucher" && session.paymentStatus !== "expired",
    setValue: (fn) => { setVoucherInput(fn); setVoucherError(null); },
    maxLength: CODE_MAX,
    onSubmit: () => handleVoucherSubmit(),
    inputRef: voucherInputRef,
  });

  // Tombol "Tempel" untuk layar sentuh (tanpa Ctrl+V): baca clipboard lalu isi kolom
  const [pasteMsg, setPasteMsg] = useState(null);
  async function pasteFromClipboard() {
    setPasteMsg(null);
    try {
      // Di aplikasi desktop (.exe) baca lewat proses utama; navigator.clipboard hanya cadangan (browser biasa)
      const raw = window.electronAPI?.kiosk?.readClipboard ? await window.electronAPI.kiosk.readClipboard() : await navigator.clipboard.readText();
      const code = extractCode(raw, CODE_MAX);
      if (!code) return setPasteMsg(tr("Clipboard kosong.", { id: "Clipboard kosong.", en: "Clipboard is empty." }));
      setVoucherInput(code);
      setVoucherError(null);
    } catch {
      setPasteMsg(tr("Tidak bisa membaca clipboard. Tekan Ctrl+V di keyboard.", { id: "Tidak bisa membaca clipboard. Tekan Ctrl+V di keyboard.", en: "Can't read the clipboard. Press Ctrl+V on the keyboard." }));
    }
  }

  // Mode "keyboard Windows": buka keyboard sentuh Windows (aplikasi desktop) begitu kolom kode tampil
  useEffect(() => {
    if (kbMode === "windows" && session.paymentMethod === "voucher") window.electronAPI?.kiosk?.showTouchKeyboard?.();
  }, [kbMode, session.paymentMethod]);

  async function handleVoucherSubmit() {
    if (!voucherInput.trim()) return setVoucherError(tr("Masukkan kode voucher dulu.", { id: "Masukkan kode voucher dulu, ya.", en: "Please enter your voucher code first." }));
    const result = await validateVoucher(voucherInput, { templateId: session.selectedTemplate?.id, flat, mode: session.mode });
    if (result.valid) {
      dispatch({ type: "PAYMENT_SUCCESS", payload: { sessionId: result.orderNo || `VCH-${voucherInput}` } });
      return;
    }
    // Bukan voucher bayar-di-kasir: coba sebagai KODE DISKON kasir (hanya kalau diskon dinyalakan & kasir terjangkau)
    if (discountOn && /tidak ditemukan|tidak aktif/i.test(result.reason || "")) {
      const q = await quoteDiscount({ templateId: session.selectedTemplate?.id, flat, mode: session.mode, code: voucherInput.trim() });
      if (q?.enabled && q.ok && q.code) {
        setQuote(q);
        return handleSelectQris(voucherInput.trim().toUpperCase()); // lanjut ke QR dengan harga setelah diskon
      }
      if (q?.enabled && (q.error || q.unreachable)) {
        return setVoucherError(q.unreachable ? tr("Kode diskon belum bisa dicek (kasir tidak terjangkau). Coba lagi sebentar.", { id: "Kode diskon belum bisa dicek (kasir tidak terjangkau). Coba lagi sebentar ya.", en: "The discount code can't be checked right now (cashier unreachable). Please try again shortly." }) : q.error);
      }
    }
    setVoucherError(result.reason || tr("Kode voucher tidak valid.", { id: "Kode voucher tidak valid.", en: "Invalid voucher code." }));
  }

  if (methods?.[0] === "free") return null; // tanpa pembayaran: tidak ada layar bayar (langsung diteruskan oleh efek di atas)

  if (session.paymentStatus === "expired") {
    const toTemplates = backToTemplates;
    return (
      <StripNotice
        title={tr("Waktu pembayaran habis", { id: "Waktu pembayaran habis", en: "Payment time is up" })}
        message={toTemplates ? tr("Tenang, kamu bisa pilih template lagi dan coba bayar ulang.", { id: "Tenang, kamu bisa pilih template lagi dan coba bayar ulang.", en: "No worries, you can pick a template again and retry the payment." }) : tr("Yuk mulai lagi dari awal.", { id: "Yuk mulai lagi dari awal.", en: "Let's start over from the beginning." })}
        actionLabel={toTemplates ? tr("Kembali Pilih Template", { id: "Kembali Pilih Template", en: "Back to Templates" }) : tr("Kembali ke Awal", { id: "Kembali ke Awal", en: "Back to Start" })}
        onAction={goBack}
      />
    );
  }

  // Mode print di depan: pilih jumlah cetak dulu (sebelum memilih cara bayar), total digabung dengan harga sesi
  if (upfront && copies === null && !session.paymentMethod && methods && methods[0] !== "free") {
    return (
      <PrintChoice
        baseText={price > 0 ? `${MODE_NAME[session.mode]} · Rp ${Number(quote?.discount > 0 && quote.final > 0 ? quote.final : price).toLocaleString("id-ID")}` : null}
        basePrice={price > 0 ? (quote?.discount > 0 && quote.final > 0 ? quote.final : price) : 0}
        unitPrice={upfront.price}
        max={upfront.max}
        remaining={remaining}
        onBack={goBack}
        onNext={(n) => { copiesRef.current = n; setCopies(n); }}
      />
    );
  }

  // Dua metode aktif -> layar pilih metode (desain "Payment"). Satu metode = langsung ke langkah berikutnya (tanpa layar ini).
  if (!session.paymentMethod && methods?.length > 1) {
    return (
      <PaymentSelect
        priceText={price > 0 ? `${MODE_NAME[session.mode]} · ${quote?.discount > 0 && quote.final > 0 ? `Rp ${Number(quote.final).toLocaleString("id-ID")} ${tr("(hemat Rp {d})", { id: "(hemat Rp {d})", en: "(save Rp {d})" }, { d: Number(quote.discount).toLocaleString("id-ID") })}` : `Rp ${Number(price).toLocaleString("id-ID")}`}${copies > 0 && upfront ?  ` ${tr("+ {n} cetak Rp {p} = Rp {t}", { id: "+ {n} cetak Rp {p} = Rp {t}", en: "+ {n} print(s) Rp {p} = Rp {t}" }, { n: copies, p: Number(upfront.price * copies).toLocaleString("id-ID"), t: Number((quote?.discount > 0 && quote.final > 0 ? quote.final : price) + upfront.price * copies).toLocaleString("id-ID") })}` : ""}` : null}
        remaining={remaining}
        onBack={goBack}
        onQr={handleSelectQris}
        qrOffline={offline}
        onVoucher={() => { copiesRef.current = 0; if (copies > 0) setVoucherNote(tr("Voucher hanya untuk sesi foto. Cetak tambahan bisa dipilih lewat tombol ADD PRINT di akhir sesi.", { id: "Voucher hanya untuk sesi foto. Cetak tambahan bisa dipilih lewat tombol TAMBAH CETAK di akhir sesi.", en: "Vouchers only cover the photo session. You can add extra prints with the ADD PRINT button at the end of the session." })); dispatch({ type: "SELECT_PAYMENT_METHOD", payload: { method: "voucher" } }); }}
      />
    );
  }

  if (session.paymentMethod === "qris") {
    return (
      <PaymentQr
        qrisData={qrisData}
        qrisError={qrisError}
        paid={qrisPaid}
        remaining={remaining}
        onBack={goBack}
        onRetry={handleSelectQris}
        savings={qrisData?.discount > 0 ? { gross: qrisData.grossAmount, discount: qrisData.discount, name: qrisData.promoName } : null}
        onUseCode={discountOn && !qrisPaid && !discountCodeRef.current ? () => dispatch({ type: "SELECT_PAYMENT_METHOD", payload: { method: "voucher" } }) : null}
      />
    );
  }

  if (session.paymentMethod === "voucher") {
    return (
      <PaymentVoucher
        qrisDown={offline}
        value={voucherInput}
        onChange={(v) => { setVoucherInput(v); setVoucherError(null); }}
        error={voucherError}
        onSubmit={handleVoucherSubmit}
        onBack={goBack}
        remaining={remaining}
        inputRef={voucherInputRef}
        useKeyboard={useKeyboard}
        kbMode={kbMode}
        onPaste={pasteFromClipboard}
        pasteMsg={pasteMsg || voucherNote}
      />
    );
  }

  // Menunggu daftar metode pembayaran dari backend
  return (
    <div className="kiosk-screen h-full w-full flex items-center justify-center relative overflow-hidden" style={{ background: PAPY_BG }}>
      <PapyDecor />
      <PapyLoading className="relative z-10" text={tr("Memeriksa metode pembayaran...", { id: "Memeriksa metode pembayaran...", en: "Checking payment methods..." })} />
    </div>
  );
}

// Satuan desain: 1 = 1px pada kanvas 1728x1117 (lihat .strip-screen di index.css)
const U = (n) => `calc(var(--u) * ${n})`;

function PaymentSelect({ priceText, remaining, onBack, onQr, onVoucher, qrOffline }) {
  const tr = useTr();
  const shape = useShape();
  const CW = 346.594, CH = 475.106; // kartu desain Papyrus
  const L = shape === "square"
    ? { logo: { left: 70, top: 58, width: 144 }, stamp: { left: 265, top: 170 }, price: { top: 306 }, cards: [213, 640], cardTop: 400, back: { left: 70, top: 1000 } }
    : shape === "portrait"
    ? { logo: { left: 90, top: 200, width: 170 }, stamp: { left: 205, top: 420 }, price: { top: 560 }, cards: [153, 580], cardTop: 660, back: { left: 78, top: 1600 } }
    : { logo: { left: 110, top: 163, width: 144 }, stamp: { left: 551, top: 195 }, price: { top: 330 }, cards: [452, 930.26], cardTop: 376, back: { left: 107, top: 872 } };
  const cards = [
    { key: "qr", label: "QRIS", icon: PAPY_PAY_ICONS.qr, left: L.cards[0], onClick: onQr },
    { key: "voucher", label: "VOUCHER", icon: PAPY_PAY_ICONS.voucher, left: L.cards[1], onClick: onVoucher },
  ];
  return (
    <div className="kiosk-screen strip-screen h-full w-full overflow-hidden" data-shape={shape} style={{ background: PAPY_BG }}>
      <PapyDecor />
      <StepBadge step={4} time={`${remaining}s`} />
      <div className="strip-stage">
        <BrandLogo draggable={false} className="strip-logo" style={{ left: U(L.logo.left), top: U(L.logo.top), width: U(L.logo.width) }} />

        <h2 className="papy-stamp" style={{ left: U(L.stamp.left), top: U(L.stamp.top), width: U(670), height: U(130), fontSize: U(70) }}>{tr("Select your payment", { id: "Pilih pembayaranmu", en: "Select your payment" })}</h2>
        {priceText && <p className="papy-pay-price" style={{ left: U(L.stamp.left), top: U(L.price.top), width: U(670), fontSize: U(26) }}>{priceText}</p>}

        {cards.map((c) => (
          <button key={c.key} onClick={c.onClick} disabled={qrOffline && c.key === "qr"} className="papy-pay-card" style={{ ...(qrOffline && c.key === "qr" ? { opacity: 0.4, filter: "grayscale(.6)" } : null), left: U(c.left), top: U(L.cardTop), width: U(CW), height: U(CH) }}>
            <svg className="papy-pay-card__icon" viewBox={`0 0 ${CW} ${CH}`} fill="none" aria-hidden="true" dangerouslySetInnerHTML={{ __html: c.icon }} />
            <span className="papy-pay-card__label" style={{ left: U(17), bottom: U(23), width: U(312.8), height: U(86), fontSize: U(66) }}>{c.label}</span>
          </button>
        ))}

        {qrOffline && <p className="papy-pay-price" style={{ left: U(L.stamp.left - 100), top: U(L.cardTop + CH + 24), width: U(870), fontSize: U(28), lineHeight: 1.3 }}>{tr("QRIS cashless tidak dapat digunakan saat ini.", { id: "QRIS cashless tidak dapat digunakan saat ini.", en: "Cashless QRIS is unavailable right now." })}<br />{tr("Silakan hubungi CS untuk bantuan pembayaran.", { id: "Silakan hubungi CS untuk bantuan pembayaran.", en: "Please contact staff for payment help." })}</p>}

        <button onClick={onBack} className="papy-btn" style={{ left: U(L.back.left), top: U(L.back.top), width: U(248), height: U(87), fontSize: U(34) }}>{tr("BACK", { id: "KEMBALI", en: "BACK" })}</button>
      </div>
    </div>
  );
}

function PrintChoice({ baseText, basePrice, unitPrice, max, remaining, onBack, onNext }) {
  const tr = useTr();
  const shape = useShape();
  const portrait = shape === "portrait";
  const [n, setN] = useState(0);
  const CW = { landscape: 1728, portrait: 1080, square: 1200 }[shape], CH = { landscape: 1117, portrait: 1800, square: 1200 }[shape];
  const pw = portrait ? 820 : 882, ph = 400, x0 = CW / 2 - pw / 2, y0 = CH / 2 - 150;
  const pillW = pw - 303, pillX = x0 + (pw - pillW) / 2;
  const circle = { position: "absolute", width: U(68), height: U(68), padding: 0, borderRadius: "50%", fontSize: U(60), lineHeight: 1, display: "flex", alignItems: "center", justifyContent: "center", background: "#E02843", color: "#fff" };
  const extra = unitPrice * n, rp = (v) => `Rp ${Number(v).toLocaleString("id-ID")}`;
  const logo = { portrait: { left: 410, top: 90, width: 260 }, square: { left: 470, top: 70, width: 260 }, landscape: { left: 129, top: 98, width: 212 } }[shape];
  const back = { portrait: { left: 78, top: 1630 }, square: { left: 70, top: 1100 }, landscape: { left: 134, top: 955 } }[shape];
  return (
    <div className="kiosk-screen strip-screen h-full w-full overflow-hidden" data-shape={shape}>
      <TemplateDecor />
      <StepBadge step={4} time={`${remaining}s`} />
      <div className="strip-stage">
        <BrandLogo draggable={false} className="strip-logo" style={{ left: U(logo.left), top: U(logo.top), width: U(logo.width) }} />
        <div className="strip-panel" style={{ left: U(x0), top: U(y0), width: U(pw), height: U(ph), borderRadius: U(57) }} />
        <div className="pay-title" style={{ left: U(x0 + 52), top: U(y0 + 36), width: U(pw - 104), height: U(67), fontSize: U(40) }}>{tr("ADD PRINT?", { id: "TAMBAH CETAK?", en: "ADD PRINT?" })}</div>
        {baseText && <p style={{ left: U(x0), top: U(y0 + 106), width: U(pw), margin: 0, textAlign: "center", fontSize: U(26), fontStyle: "italic", fontWeight: 700, color: "#000" }}>{baseText}</p>}
        <div className="strip-tray" style={{ left: U(pillX), top: U(y0 + 156), width: U(pillW), height: U(120), borderRadius: U(60), display: "flex", alignItems: "center", justifyContent: "center", fontSize: U(110), fontWeight: 800, color: "#000" }}>{n}</div>
        <button type="button" className="strip-btn" aria-label={tr("Kurangi", { id: "Kurangi", en: "Decrease" })} disabled={n <= 0} onClick={() => setN((v) => Math.max(0, v - 1))} style={{ ...circle, left: U(pillX - 35), top: U(y0 + 182), opacity: n <= 0 ? 0.55 : 1 }}>−</button>
        <button type="button" className="strip-btn" aria-label={tr("Tambah", { id: "Tambah", en: "Increase" })} disabled={n >= max} onClick={() => setN((v) => Math.min(max, v + 1))} style={{ ...circle, left: U(pillX + pillW - 34), top: U(y0 + 182), opacity: n >= max ? 0.55 : 1 }}>+</button>
        <p style={{ left: U(x0), top: U(y0 + 290), width: U(pw), margin: 0, textAlign: "center", fontSize: U(30), fontStyle: "italic", fontWeight: 800, color: "#000", lineHeight: 1.25 }}>
          {n === 0 ? tr("Tanpa cetak tambahan", { id: "Tanpa cetak tambahan", en: "No extra prints" }) : tr("{n} lembar × {u} = {e}", { id: "{n} lembar × {u} = {e}", en: "{n} sheet(s) × {u} = {e}" }, { n, u: rp(unitPrice), e: rp(extra) })}
          {basePrice > 0 && <><br />{tr("Total bayar: {t}", { id: "Total bayar: {t}", en: "Total to pay: {t}" }, { t: rp(basePrice + extra) })}</>}
        </p>
        <button type="button" className="strip-btn" onClick={() => onNext(n)} style={{ left: U(CW / 2 - 90), top: U(y0 + ph + 40), width: U(180), height: U(63), fontSize: U(36), background: "#E02843", color: "#fff" }}>{tr("NEXT", { id: "LANJUT", en: "NEXT" })}</button>
        <button onClick={onBack} className="strip-btn" style={{ left: U(back.left), top: U(back.top), width: U(192), height: U(63), fontSize: U(30) }}>{tr("BACK", { id: "KEMBALI", en: "BACK" })}</button>
      </div>
    </div>
  );
}

const fmtTimer = (sec) => `${String(Math.floor(sec / 60)).padStart(2, "0")}.${String(sec % 60).padStart(2, "0")}`; // 45 -> "00.45"

/** Bingkai bersama layar QR & voucher (desain Papyrus): kain kotak-kotak + renda merah, banner judul bertekstur, kotak krem berbingkai merah, pil hitung mundur. Isi kotak = children. */
function PayFrame({ title, stamp, panel, border = 12, timerPos, remaining, onBack, onNext, children, below, shape = "landscape", showLogo = true, hideStamp = false }) {
  const tr = useTr();
  const logoPos = { portrait: { left: 90, top: 200, width: 170 }, square: { left: 70, top: 58, width: 144 }, landscape: { left: 110, top: 163, width: 144 } }[shape];
  const backPos = { portrait: { left: 78, top: 1600 }, square: { left: 70, top: 1000 }, landscape: { left: 107, top: 872 } }[shape];
  const nextPos = { portrait: { left: 754, top: 1600 }, square: { left: 882, top: 1000 }, landscape: { left: 1364, top: 872 } }[shape];
  return (
    <div className="kiosk-screen strip-screen h-full w-full overflow-hidden" data-shape={shape} style={{ background: PAPY_BG }}>
      <PapyDecor />
      <div className="strip-stage">
        {showLogo && <BrandLogo draggable={false} className="strip-logo" style={{ left: U(logoPos.left), top: U(logoPos.top), width: U(logoPos.width) }} />}
        {!hideStamp && <h2 className="papy-stamp" style={{ left: U(stamp.left), top: U(stamp.top), width: U(670), height: U(130), fontSize: U(title.length > 22 ? 54 : title.length > 18 ? 62 : 70) }}>{title}</h2>}

        <div className="papy-box" style={{ left: U(panel.left), top: U(panel.top), width: U(panel.w), height: U(panel.h), borderWidth: U(border) }}>{children}</div>

        {below}
        <div className="pay-timer" role="timer" style={{ left: U(timerPos.left), top: U(timerPos.top), width: U(161), height: U(56), fontSize: U(38) }}>{fmtTimer(remaining)}</div>
        {onBack && <button onClick={onBack} className="papy-btn" style={{ left: U(backPos.left), top: U(backPos.top), width: U(248), height: U(87), fontSize: U(34) }}>{tr("BACK", { id: "KEMBALI", en: "BACK" })}</button>}
        {onNext && <button onClick={onNext} className="papy-btn" style={{ left: U(nextPos.left), top: U(nextPos.top), width: U(248), height: U(87), fontSize: U(34) }}>{tr("NEXT", { id: "LANJUT", en: "NEXT" })}</button>}
      </div>
    </div>
  );
}

// Layar "Scan Here" (QRIS) + keadaan "Payment successful" setelah lunas
function PaymentQr({ qrisData, qrisError, paid, remaining, onBack, onRetry, onUseVoucher, savings, onUseCode }) {
  const tr = useTr();
  const shape = useShape();
  const portrait = shape === "portrait";
  const P = shape === "square"
    ? { stamp: { left: 265, top: 150 }, panel: { left: 332, top: 310, w: 535, h: 535 }, timerPos: { left: 1000, top: 150 }, amount: { top: 860 } }
    : portrait
    ? { stamp: { left: 205, top: 420 }, panel: { left: 272, top: 600, w: 535, h: 535 }, timerPos: { left: 820, top: 150 }, amount: { top: 1155 } }
    : { stamp: { left: paid ? 529 : 551, top: 195 }, panel: { left: paid ? 597 : 618, top: 345, w: 535, h: 535 }, timerPos: { left: 1470, top: 140 }, amount: { top: 892 } };
  const amountLeft = P.panel.left + P.panel.w / 2 - 400;
  return (
    <PayFrame
      shape={shape}
      title={tr("Scan Here", { id: "Pindai di Sini", en: "Scan Here" })}
      stamp={P.stamp}
      panel={P.panel}
      timerPos={P.timerPos}
      remaining={remaining}
      onBack={paid ? null : onBack}
      below={!paid && qrisData?.amount > 0 ? (
        <>
          <p className="papy-pay-price" style={{ left: U(amountLeft), width: U(800), top: U(P.amount.top), fontSize: U(34) }}>Rp {qrisData.amount.toLocaleString("id-ID")}</p>
          {savings && <p className="papy-pay-price" style={{ left: U(amountLeft), width: U(800), top: U(P.amount.top + 44), fontSize: U(24) }}>{tr("Hemat Rp {d}", { id: "Hemat Rp {d}", en: "You save Rp {d}" }, { d: Number(savings.discount).toLocaleString("id-ID") })}{savings.name ? ` · ${savings.name}` : ""}</p>}
          {!savings && onUseCode && <button type="button" onClick={onUseCode} className="papy-pay-price" style={{ left: U(amountLeft), width: U(800), top: U(P.amount.top + 44), fontSize: U(24), textDecoration: "underline", background: "none", border: 0, cursor: "pointer" }}>{tr("Punya kode diskon?", { id: "Punya kode diskon?", en: "Have a discount code?" })}</button>}
        </>
      ) : null}
    >
      {paid ? (
        <svg className="absolute inset-0" viewBox="609 357 511 511" width="100%" height="100%" aria-label="Payment successful">
          <g dangerouslySetInnerHTML={{ __html: PAPY_SUCCESS_TEXT }} />
          <g transform="translate(723 538)">
            <circle cx="140" cy="140" r="121" fill="#3FA34D" />
            <path d="M88 148 L126 186 L196 108" stroke="rgb(var(--t-paper))" strokeWidth="24" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          </g>
        </svg>
      ) : qrisError ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center" style={{ padding: `0 ${U(60)}`, gap: U(22) }}>
          <p className="papy-err" style={{ fontSize: U(30), lineHeight: 1.25 }}>{tr("QRIS cashless tidak dapat digunakan saat ini.", { id: "QRIS cashless tidak dapat digunakan saat ini.", en: "Cashless QRIS is unavailable right now." })}<br />{tr("Silakan hubungi CS untuk bantuan pembayaran.", { id: "Silakan hubungi CS untuk bantuan pembayaran.", en: "Please contact staff for payment help." })}</p>
          <p style={{ fontSize: U(18), color: "#8C5A56", margin: 0 }}>{qrisError}</p>
          <div className="flex" style={{ gap: U(16) }}>
            <button onClick={onRetry} className="papy-btn" style={{ width: U(190), height: U(66), fontSize: U(28), position: "static" }}>{tr("Coba lagi", { id: "Coba lagi", en: "Try again" })}</button>
            {onUseVoucher && <button onClick={onUseVoucher} className="papy-btn" style={{ width: U(240), height: U(66), fontSize: U(28), position: "static" }}>{tr("Pakai voucher", { id: "Pakai voucher", en: "Use voucher" })}</button>}
          </div>
        </div>
      ) : qrisData ? (
        <div className="absolute flex items-center justify-center" style={{ left: U(41.5), top: U(41.5), width: U(428), height: U(428) }}>
          {qrisData.qrImageUrl ? (
            // Mode ASLI: Midtrans sudah kasih gambar QR jadi, tinggal tampilkan
            <img src={qrisData.qrImageUrl} alt="QRIS" className="w-full h-full object-contain" draggable={false} style={{ mixBlendMode: "multiply" }} />
          ) : (
            // Mode SIMULASI: generate QR dari string dummy
            <QRCodeSVG value={qrisData.qrString} bgColor="transparent" fgColor="#1a1a1a" className="w-full h-full" />
          )}
        </div>
      ) : (
        <p className="papy-err absolute inset-0 flex items-center justify-center" style={{ fontSize: U(36), fontStyle: "italic" }}>{tr("Menyiapkan QRIS...", { id: "Menyiapkan QRIS...", en: "Preparing QRIS..." })}</p>
      )}
    </PayFrame>
  );
}

// Layar "Input your voucher here"
function PaymentVoucher({ qrisDown, value, onChange, error, onSubmit, onBack, remaining, inputRef, useKeyboard, kbMode, onPaste, pasteMsg }) {
  const tr = useTr();
  const showWinKb = kbMode === "windows" && window.electronAPI?.kiosk?.showTouchKeyboard;
  const shape = useShape();
  const portrait = shape === "portrait";
  // Tanpa keyboard layar: posisi persis desain; dengan keyboard layar: kotak input naik supaya keyboard muat
  const kbOn = !!useKeyboard;
  const V = shape === "square"
    ? { stamp: { left: 265, top: kbOn ? 130 : 300 }, panel: { left: 176, top: kbOn ? 318 : 490, w: 848, h: 208 }, timerPos: { left: 1000, top: kbOn ? 165 : 150 },
        paste: { top: kbOn ? 541 : 713 }, kbBtn: { top: kbOn ? 541 : 713 }, err: { left: 150, width: 900, top: kbOn ? 585 : 757 }, kb: { left: 150, top: 625, width: 900 }, kbSize: { keyW: 80, keyH: 70, keyGap: 10, keyFs: 30, keyR: 14 } }
    : portrait
    ? { stamp: { left: 205, top: 545 }, panel: { left: 116, top: 750, w: 848, h: 208 }, timerPos: { left: 820, top: 150 },
        paste: { top: 985 }, kbBtn: { top: 985 }, err: { left: 90, width: 900, top: 1035 }, kb: { left: 90, top: 1080, width: 900 }, kbSize: { keyW: 80, keyH: 84, keyGap: 10, keyFs: 34, keyR: 14 } }
    : { stamp: { left: 529, top: kbOn ? 170 : 290 }, panel: { left: 440, top: kbOn ? 355 : 470, w: 848, h: 208 }, timerPos: { left: 1470, top: kbOn ? 175 : 140 },
        paste: { top: kbOn ? 577 : 692 }, kbBtn: { top: kbOn ? 577 : 692 }, err: { left: 440, width: 848, top: kbOn ? 619 : 736 }, kb: { left: 452, top: 655, width: 830 }, kbSize: { keyW: 74.5, keyH: 50, keyGap: 9.3, keyFs: 26, keyR: 12 } };
  // Tombol Tempel (+ Keyboard Windows bila ada) dipusatkan terhadap panel input, di semua bentuk layar
  const btnW = showWinKb ? 141 + 20 + 180 : 141;
  const pasteLeft = V.panel.left + V.panel.w / 2 - btnW / 2;
  const ERR_ABOVE = V.stamp.top - 110;
  return (
    <PayFrame
      shape={shape}
      showLogo={false}
      title={tr("Input your voucher", { id: "Masukkan kode vouchermu", en: "Input your voucher" })}
      stamp={V.stamp}
      panel={V.panel}
      border={18}
      timerPos={V.timerPos}
      remaining={remaining}
      onBack={onBack}
      onNext={onSubmit}
      below={
        <>
          {qrisDown && <p className="papy-pay-price" style={{ left: U(V.panel.left), top: U(Math.max(V.stamp.top - 100, 130)), width: U(V.panel.w), fontSize: U(26), lineHeight: 1.25 }}>{tr("QRIS cashless tidak dapat digunakan saat ini.", { id: "QRIS cashless tidak dapat digunakan saat ini.", en: "Cashless QRIS is unavailable right now." })}<br />{tr("Silakan hubungi CS untuk bantuan pembayaran.", { id: "Silakan hubungi CS untuk bantuan pembayaran.", en: "Please contact staff for payment help." })}</p>}
          <button onClick={onPaste} className="papy-mini" style={{ left: U(pasteLeft), top: U(V.paste.top), width: U(141), height: U(38), fontSize: U(22) }}>{tr("📋 Tempel", { id: "📋 Tempel", en: "📋 Paste" })}</button>
          {showWinKb && <button onClick={() => window.electronAPI.kiosk.showTouchKeyboard()} className="papy-mini" style={{ left: U(pasteLeft + 161), top: U(V.kbBtn.top), width: U(180), height: U(38), fontSize: U(22) }}>⌨ Keyboard</button>}
          {(error || pasteMsg) && <p className="papy-err" style={{ position: "absolute", textAlign: "center", left: U(V.err.left), width: U(V.err.width), top: U(V.err.top), fontSize: U(28) }}>{error || pasteMsg}</p>}
          {!error && !pasteMsg && useKeyboard && String(value || "").length >= 3 && <p className="papy-err" style={{ position: "absolute", textAlign: "center", left: U(V.err.left), width: U(V.err.width), top: U(V.err.top), fontSize: U(24), opacity: .7 }}>{tr("Tahan tombol ⌫ untuk hapus semuanya", { id: "Tahan tombol ⌫ untuk hapus semuanya", en: "Hold the ⌫ key to clear everything" })}</p>}
          {useKeyboard && <div style={{ left: U(V.kb.left), top: U(V.kb.top), width: U(V.kb.width) }}><OnScreenKeyboard papy scaled extended {...V.kbSize} value={value} maxLength={CODE_MAX} onChange={onChange} /></div>}
        </>
      }
    >
      <div style={{ position: "relative", width: "100%", height: "100%" }}>
        <input
          ref={inputRef}
          type="text"
          aria-label={tr("Kode voucher", { id: "Kode voucher", en: "Voucher code" })}
          maxLength={CODE_MAX}
          autoFocus={!useKeyboard}
          readOnly={useKeyboard}
          inputMode={useKeyboard ? "none" : undefined}
          spellCheck={false}
          value={value}
          onChange={(e) => onChange(e.target.value.toUpperCase())}
          onKeyDown={(e) => e.key === "Enter" && onSubmit()}
          autoCapitalize="characters" autoComplete="off"
          className="pay-input"
          style={{ fontSize: U(84), ...(useKeyboard ? { color: "transparent" } : null) }}
        />
        {/* Keyboard layar: kolom hanya-baca tidak punya kursor bawaan, jadi digambar kursor berkedip sendiri */}
        {useKeyboard && (
          <div className="pay-fake-input" aria-hidden="true" style={{ fontSize: U(84) }}>
            <span>{value}</span><i className="pay-caret" />
          </div>
        )}
      </div>
    </PayFrame>
  );
}
