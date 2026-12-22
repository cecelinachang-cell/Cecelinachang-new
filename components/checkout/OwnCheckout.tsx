"use client";

import { useCallback, useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import Image from "next/image";
import { Check, ChevronLeft, CircleCheck, Clock, Copy, Download, LoaderCircle, Lock, MessageCircle, PlayCircle, Ticket } from "lucide-react";
import { waLink } from "@/lib/links";
import { suggestEmailFix, isValidIndonesianPhone } from "@/lib/leadValidation";
import { isEmailAddress } from "@/lib/members/token";
import { withAdTags } from "@/lib/lynk";
import {
  FORM_ERRORS,
  RESUME_COOKIE,
  countdownText,
  deadlineText,
  formatRupiah,
  saveCodeMessage,
  isGmailAddress,
  isOrderId,
  normalizeVoucher,
  orderHelpMessage,
  type OfferAddon,
  type PayGroup,
  type PayMethod,
  type PayOrder,
  type Quote,
} from "@/lib/ownCheckout";
import { identifyForPixels } from "@/lib/pixelMatch";
import { lynkPurchaseEventId, parseIdr, trackPixelCustom, trackPixelEvent, trackPurchase } from "@/lib/pixels";
import { useAdSearch } from "@/lib/useAdSearch";
import { isPageTestOn, pageTestEvent, readPageArmCookie } from "@/lib/pageTest";
import { cn } from "@/lib/utils";
import { isInAppBrowser } from "@/lib/inAppBrowser";
import { useOfferSheet, wantsPreview, type OfferMoment, type SheetWording } from "@/components/home/OfferPopup";
import type { OfferPopupData } from "@/lib/offer-popup";

interface OwnCheckoutProps {
  courseSlug: string;
  courseTitle: string;
  /** The catalog price as shown on the site, e.g. "Rp 599.000". */
  price: string;
  priceNote?: string;
  /** One line about the money-back guarantee, when the class has one. */
  guaranteeLine?: string;
  /** Where "Kembali" goes: the page the buyer came from. */
  backHref: string;
  /** The class's own Lynk checkout page, for when ours cannot take the order. */
  lynkUrl: string | null;
  /** "Kelas Saya", when this class already plays on the site (lib/members/ready.ts). */
  watchHref?: string;
  /** The Bakso offer (lib/offer-popup.ts), shown when the buyer looks like giving up; null for other classes. */
  offer?: OfferPopupData | null;
}

/** A buyer on the form this long (visible time) without pressing "Lanjut bayar" gets the offer once. */
const FORM_WAIT_MS = 2 * 60 * 1000;
/** A payment code still unpaid after this long (visible time) gets the offer once, with WhatsApp help. */
const PAY_WAIT_MS = 3 * 60 * 1000;
/** Never while the buyer is typing: this long since the last key. */
const QUIET_MS = 30 * 1000;
/** Back from the bank app: let the page check the payment first. */
const SETTLE_MS = 8 * 1000;

type Options =
  | { state: "loading" }
  | { state: "ready"; price: number; methods: PayMethod[]; addons: OfferAddon[] }
  | { state: "down" };

/** "owned": the buyer signed in on this phone already has the class, so the page offers the video, not the form. */
type Phase = "form" | "pay" | "paid" | "expired" | "owned";

type FieldName = "name" | "phone" | "email" | "method";

type QuoteAnswer = { ok: true } | { ok: false; code: string; error: string };

/**
 * The order, remembered in this browser so a reload or a return finds it
 * again. Three days, as long as its Kelas Saya pass: a buyer who paid in the
 * banking app and only comes back two days later still gets the paid screen
 * and its Tonton button, not a fresh form. An unpaid code expires at Lynk
 * long before that, and the page then forgets it.
 */
const STORE_KEY = "oc_order";
const STORE_MAX_AGE_MS = 3 * 24 * 60 * 60 * 1000;

interface StoredOrder {
  slug: string;
  orderId: string;
  label: string;
  at: number;
  /** Kelas Saya order pass (app/api/belajar/pesanan): signs the buyer in once the order is paid. */
  pass?: string;
}

function readStored(slug: string): StoredOrder | null {
  try {
    const raw = window.localStorage.getItem(STORE_KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as Partial<StoredOrder> | null;
    if (!v || v.slug !== slug || !isOrderId(v.orderId) || typeof v.at !== "number") return null;
    if (Date.now() - v.at > STORE_MAX_AGE_MS) return null;
    return {
      slug,
      orderId: v.orderId,
      label: typeof v.label === "string" ? v.label : "",
      at: v.at,
      pass: typeof v.pass === "string" ? v.pass : undefined,
    };
  } catch {
    return null;
  }
}

function writeStored(order: StoredOrder | null): void {
  try {
    if (order) window.localStorage.setItem(STORE_KEY, JSON.stringify(order));
    else window.localStorage.removeItem(STORE_KEY);
  } catch {
    // Private mode: the order simply isn't remembered across a reload.
  }
}

/** The order from the reminder email's button, read once: its payment screen opens on any phone. */
function takeResumeOrder(): string | null {
  const found = document.cookie.match(new RegExp(`(?:^|; )${RESUME_COOKIE}=([^;]+)`))?.[1];
  if (!found) return null;
  document.cookie = `${RESUME_COOKIE}=; path=${window.location.pathname}; max-age=0`;
  return isOrderId(found) ? found : null;
}

function newAttemptId(): string {
  try {
    return window.crypto.randomUUID();
  } catch {
    return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}${Math.random().toString(36).slice(2, 12)}`;
  }
}

// The site's enamel style (app/globals.css): one green button, navy the rest.
const h2 = "text-[1.625rem] font-extrabold leading-tight tracking-[-0.01em]";
const primaryButton = "btn-primary w-full disabled:cursor-wait disabled:opacity-80";
const quietButton = "btn-secondary w-full";
const textLink = "link text-lg";

const GROUPS: { group: PayGroup; title: string; hint: string }[] = [
  { group: "bank", title: "Transfer bank", hint: "Dapat nomor khusus untuk transfer dari m-banking atau ATM. BCA, Mandiri, BRI, BNI dan bank lain" },
  { group: "qris", title: "QRIS", hint: "Kode kotak yang di-scan dari aplikasi bank, GoPay, OVO, DANA atau ShopeePay" },
  { group: "ewallet", title: "E-wallet", hint: "Bayar dari aplikasi ShopeePay, OVO atau DANA" },
];

/**
 * The order page (/daftar/[slug]), written for women 40-60 on a phone: three
 * fields, one choice, one button, then the payment code on the same page.
 *
 * The buyer's details go to POST /api/checkout once and are not kept in the
 * browser; only the order id is remembered (localStorage) so the payment
 * screen survives a reload or a trip to the banking app. The page asks
 * /api/checkout/status every few seconds while it is on screen and turns into
 * the thank-you screen by itself.
 *
 * Extras: a Lynk add-on on the class shows as one box to tick before the
 * total ("Mau sekalian?"), and a voucher code can be typed or arrive in the
 * link (/daftar/<class>?voucher=KODE). Both are priced by POST
 * /api/checkout/quote, so the total on screen is always Lynk's.
 *
 * Meta: OC_View when the page opens, AddPaymentInfo when a payment code is
 * made, OC_Paid / OC_Expired / OC_Fallback for the ways it can end. The
 * Purchase itself still comes from the Lynk webhook, so it is not sent here.
 */
export function OwnCheckout({ courseSlug, courseTitle, price, priceNote, guaranteeLine, backHref, lynkUrl, watchHref, offer = null }: OwnCheckoutProps) {
  const [options, setOptions] = useState<Options>({ state: "loading" });
  const [phase, setPhase] = useState<Phase>("form");
  const [order, setOrder] = useState<PayOrder | null>(null);
  const [pass, setPass] = useState<string | null>(null);
  /** The paid screen has signed the buyer in on this phone (no email needed to come back). */
  const [signedIn, setSignedIn] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  // A class that plays on the website takes any email; one still sent through Google Drive needs a Gmail.
  const playsOnSite = Boolean(watchHref);
  const [website, setWebsite] = useState("");
  const [group, setGroup] = useState<PayGroup | null>(null);
  const [methodCode, setMethodCode] = useState<string | null>(null);
  const [errors, setErrors] = useState<Partial<Record<FieldName | "form", string>>>({});
  const [busy, setBusy] = useState(false);
  const [useLynk, setUseLynk] = useState(false);
  const [addonIds, setAddonIds] = useState<string[]>([]);
  const [addonError, setAddonError] = useState<string | null>(null);
  const [quote, setQuote] = useState<Quote | null>(null);
  const [quoting, setQuoting] = useState(false);
  const [voucherOpen, setVoucherOpen] = useState(false);
  const [voucherInput, setVoucherInput] = useState("");
  const [voucherError, setVoucherError] = useState<string | null>(null);
  const quoteSeq = useRef(0);
  const linkVoucherDone = useRef(false);
  const lastSubmit = useRef<{ payload: string; attempt: string } | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const adSearch = useAdSearch();
  const lynkHref = lynkUrl ? withAdTags(lynkUrl, adSearch) : null;

  const methods = (quote?.methods ?? (options.state === "ready" ? options.methods : [])).filter((m) => m.group !== "outlet");
  const method = methods.find((m) => m.code === methodCode) ?? null;
  const classPrice = options.state === "ready" ? options.price : parseIdr(price);
  const offered = options.state === "ready" ? options.addons : [];
  const chosenAddons = offered.filter((a) => addonIds.includes(a.id));
  const voucher = quote?.voucher ?? null;
  /** The goods after the voucher, before the payment fee. */
  const goods = quote?.total ?? classPrice;
  /**
   * The class's price with the voucher, for the top of the form: a buyer who
   * tapped "Harga murid" must see that price at once. With extras ticked the
   * voucher covers the whole basket, so then only the total below shows it.
   */
  const voucherPrice = classPrice && quote && quote.voucher && quote.discount > 0 && chosenAddons.length === 0 ? quote.total : null;

  const goTo = useCallback((next: Phase) => {
    setPhase(next);
    // The new screen starts at its heading, for the eye and for screen readers.
    requestAnimationFrame(() => {
      window.scrollTo({ top: 0 });
      headingRef.current?.focus({ preventScroll: true });
    });
  }, []);

  // A paid order: one browser Purchase, with the same event id as the Lynk
  // webhook's server Purchase so Meta keeps one of the two. Remembered per
  // order so a reload of the paid screen sends nothing new.
  const paidOrderId = phase === "paid" ? order?.orderId : undefined;
  useEffect(() => {
    if (!paidOrderId) return;
    const key = `oc_sent_${lynkPurchaseEventId(paidOrderId)}`;
    try {
      if (window.localStorage.getItem(key)) return;
      window.localStorage.setItem(key, "1");
    } catch {
      // No storage: send anyway; the shared event id still stops a double count.
    }
    trackPurchase(paidOrderId, { contentId: courseSlug, contentName: courseTitle, contentType: "course", value: goods });
    // Which page of the page test (lib/pageTest.ts) the buyer came from.
    const arm = isPageTestOn(courseSlug) ? readPageArmCookie(document.cookie) : null;
    if (arm) trackPixelCustom(pageTestEvent("Purchase", arm), { contentId: courseSlug });
  }, [paidOrderId, courseSlug, courseTitle, goods]);

  // The payment methods and the price Lynk will bill.
  useEffect(() => {
    let alive = true;
    trackPixelCustom("OC_View", { contentId: courseSlug });
    fetch(`/api/checkout/options?slug=${encodeURIComponent(courseSlug)}`, { cache: "no-store" })
      .then((res) => res.json())
      .then((json: { ok?: boolean; price?: number; methods?: PayMethod[]; addons?: OfferAddon[] }) => {
        if (!alive) return;
        if (json?.ok && typeof json.price === "number" && Array.isArray(json.methods) && json.methods.length > 0) {
          setOptions({ state: "ready", price: json.price, methods: json.methods, addons: Array.isArray(json.addons) ? json.addons : [] });
        } else {
          setOptions({ state: "down" });
          trackPixelCustom("OC_Fallback", { contentId: courseSlug });
        }
      })
      .catch(() => {
        if (!alive) return;
        setOptions({ state: "down" });
        trackPixelCustom("OC_Fallback", { contentId: courseSlug });
      });
    return () => {
      alive = false;
    };
  }, [courseSlug]);

  // An unpaid order from earlier in this browser: show its payment screen again.
  useEffect(() => {
    const saved = readStored(courseSlug);
    const resume = takeResumeOrder();
    const stored: StoredOrder | null =
      resume && resume !== saved?.orderId ? { slug: courseSlug, orderId: resume, label: "", at: Date.now() } : saved;
    if (!stored) return;
    if (stored !== saved) writeStored(stored);
    let alive = true;
    fetch(`/api/checkout/status?order=${encodeURIComponent(stored.orderId)}`, { cache: "no-store" })
      .then((res) => res.json())
      .then((json: { ok?: boolean; order?: PayOrder }) => {
        if (!alive || !json?.ok || !json.order) return;
        const found = { ...json.order, methodLabel: json.order.methodLabel || stored.label };
        if (found.status === "PENDING") {
          setOrder(found);
          setPass(stored.pass ?? null);
          setPhase("pay");
        } else if (found.status === "PAID") {
          setOrder(found);
          setPass(stored.pass ?? null);
          setPhase("paid");
        } else {
          writeStored(null);
        }
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [courseSlug]);

  // Someone signed in on this phone who already owns the class came back to
  // "find" the video: show the Tonton button instead of the form.
  useEffect(() => {
    if (!watchHref) return;
    let alive = true;
    fetch(`/api/belajar/punya?kelas=${encodeURIComponent(courseSlug)}`, { cache: "no-store" })
      .then((res) => res.json())
      .then((json: { owns?: boolean }) => {
        if (alive && json?.owns) setPhase((p) => (p === "form" ? "owned" : p));
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [courseSlug, watchHref]);

  // Paid: sign the buyer in on this phone straight away, before any tap, so
  // Kelas Saya opens the class next time without an email. If this fails the
  // Tonton button below makes the same sign-in as a plain form.
  useEffect(() => {
    if (phase !== "paid" || !pass || !watchHref || signedIn) return;
    let alive = true;
    const body = new FormData();
    body.set("pass", pass);
    body.set("kelas", courseSlug);
    body.set("mode", "json");
    fetch("/api/belajar/pesanan", { method: "POST", body, cache: "no-store" })
      .then((res) => res.json())
      .then((json: { ok?: boolean }) => {
        if (alive && json?.ok) setSignedIn(true);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [phase, pass, watchHref, signedIn, courseSlug]);

  /**
   * Prices the basket with Lynk. Only the latest question counts: a quick
   * tick and untick never leaves an old total on screen.
   */
  async function requestQuote(nextAddons: string[], nextVoucher: string | null): Promise<QuoteAnswer> {
    const seq = ++quoteSeq.current;
    if (nextAddons.length === 0 && !nextVoucher) {
      setQuote(null);
      setQuoting(false);
      return { ok: true };
    }
    setQuoting(true);
    try {
      const res = await fetch("/api/checkout/quote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ courseSlug, addons: nextAddons, voucher: nextVoucher }),
      });
      const json = (await res.json().catch(() => null)) as { ok?: boolean; quote?: Quote; code?: string; error?: string } | null;
      if (seq !== quoteSeq.current) return { ok: false, code: "STALE", error: "" };
      if (json?.ok && json.quote) {
        setQuote(json.quote);
        return { ok: true };
      }
      return { ok: false, code: json?.code ?? "", error: json?.error || "Totalnya belum bisa dihitung. Coba lagi sebentar lagi." };
    } catch {
      return { ok: false, code: "NETWORK", error: "Sambungan internet terputus. Periksa sinyal, lalu coba lagi." };
    } finally {
      if (seq === quoteSeq.current) setQuoting(false);
    }
  }

  async function toggleAddon(id: string, on: boolean) {
    const before = addonIds;
    const next = on ? [...before, id].sort() : before.filter((x) => x !== id);
    setAddonIds(next);
    setAddonError(null);
    setErrors((e) => ({ ...e, form: undefined }));
    let answer = await requestQuote(next, voucher);
    if (!answer.ok && answer.code === "VOUCHER_INVALID") {
      // The code does not cover the new basket: keep the choice, drop the code.
      setVoucherError(answer.error);
      answer = await requestQuote(next, null);
    }
    if (!answer.ok && answer.code !== "STALE") {
      setAddonIds(before);
      setAddonError(answer.error);
    }
  }

  async function applyVoucher(typed: string = voucherInput) {
    const code = normalizeVoucher(typed);
    if (!code) {
      setVoucherError("Tulis dulu kode vouchernya.");
      return;
    }
    setVoucherError(null);
    setErrors((e) => ({ ...e, form: undefined }));
    const answer = await requestQuote(addonIds, code);
    if (!answer.ok && answer.code !== "STALE") setVoucherError(answer.error);
  }

  async function removeVoucher() {
    setVoucherInput("");
    setVoucherError(null);
    setVoucherOpen(false);
    const answer = await requestQuote(addonIds, null);
    if (!answer.ok && answer.code !== "STALE") setVoucherError(answer.error);
  }

  // A voucher sent in the link (from a WhatsApp or email message) is applied by itself.
  useEffect(() => {
    if (options.state !== "ready" || linkVoucherDone.current) return;
    linkVoucherDone.current = true;
    const fromLink = new URLSearchParams(window.location.search).get("voucher");
    if (!fromLink) return;
    const code = normalizeVoucher(fromLink).slice(0, 50);
    setVoucherOpen(true);
    setVoucherInput(code);
    void applyVoucher(code);
    // applyVoucher reads the state of this first render on purpose: nothing is ticked yet.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [options.state]);

  function pickGroup(next: PayGroup) {
    setGroup(next);
    const inGroup = methods.filter((m) => m.group === next);
    // QRIS is one method; a bank or e-wallet still has to be chosen.
    setMethodCode(inGroup.length === 1 ? inGroup[0].code : null);
    setErrors((e) => ({ ...e, method: undefined, form: undefined }));
  }

  function validate(): Partial<Record<FieldName, string>> {
    const found: Partial<Record<FieldName, string>> = {};
    if (name.trim().length < 2) found.name = FORM_ERRORS.name;
    if (!isValidIndonesianPhone(phone.trim())) found.phone = FORM_ERRORS.phone;
    if (playsOnSite ? !isEmailAddress(email.trim()) : !isGmailAddress(email)) found.email = playsOnSite ? FORM_ERRORS.email : FORM_ERRORS.gmail;
    if (!method) found.method = FORM_ERRORS.method;
    return found;
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const found = validate();
    setErrors(found);
    const first = (["name", "phone", "email", "method"] as const).find((f) => found[f]);
    if (first) {
      document.getElementById(`oc-${first}`)?.focus();
      return;
    }
    if (!method || quoting) return;

    // A code typed but not yet applied: apply it first and let the buyer see the new total.
    const typed = voucherOpen ? normalizeVoucher(voucherInput) : "";
    if (typed && typed !== voucher) {
      await applyVoucher(typed);
      document.getElementById("oc-total")?.scrollIntoView({ block: "center" });
      return;
    }

    const fields = {
      courseSlug,
      name: name.trim(),
      phone: phone.trim(),
      email: email.trim().toLowerCase(),
      method: method.code,
      addons: addonIds,
      voucher,
    };
    const payload = JSON.stringify(fields);
    // The same form sent again (a retry after a timeout) reuses its id, so
    // Lynk returns the first order instead of making a second one.
    const attempt = lastSubmit.current?.payload === payload ? lastSubmit.current.attempt : newAttemptId();
    lastSubmit.current = { payload, attempt };

    setBusy(true);
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...fields, attempt, website }),
      });
      const json = (await res.json().catch(() => null)) as
        | { ok?: boolean; order?: PayOrder; pass?: string; error?: string; field?: FieldName; fallbackUrl?: string | null }
        | null;
      if (json?.ok && json.order) {
        lastSubmit.current = null;
        writeStored({ slug: courseSlug, orderId: json.order.orderId, label: json.order.methodLabel, at: Date.now(), pass: json.pass });
        setPass(json.pass ?? null);
        // Hashed email and phone (and the email as the buyer's id) on the
        // events from here on, so Meta can tie this sale to the ad. Never throws.
        await identifyForPixels({ email: fields.email, phone: fields.phone });
        trackPixelEvent("AddPaymentInfo", { contentId: courseSlug, contentName: courseTitle, contentType: "course", value: goods });
        setOrder(json.order);
        goTo(json.order.status === "PAID" ? "paid" : "pay");
        return;
      }
      if (json?.field) {
        setErrors({ [json.field]: json.error });
        document.getElementById(`oc-${json.field}`)?.focus();
      } else {
        setErrors({ form: json?.error || "Pembayaran belum bisa dibuat. Coba lagi sebentar lagi." });
        if (json?.fallbackUrl) setUseLynk(true);
      }
    } catch {
      setErrors({ form: "Sambungan internet terputus. Periksa sinyal, lalu tekan tombolnya sekali lagi." });
    } finally {
      setBusy(false);
    }
  }

  function startOver() {
    writeStored(null);
    setOrder(null);
    setPass(null);
    setErrors({});
    goTo("form");
  }

  // The offer, when the buyer looks like giving up (owner, 12 Dec 2026).
  const helpHref = waLink(orderHelpMessage(courseTitle, price));
  const offerSheet = useOfferSheet(offer, "daftar", (m: OfferMoment): SheetWording => {
    if (m === "expired") return { ...EXPIRED_WORDING, action: { label: "Buat kode baru", stay: startOver }, helpHref };
    if (m === "pay-wait") return { ...PAY_WORDING, action: { label: "Lanjut bayar", stay: true }, helpHref };
    return {
      ...FORM_WORDING,
      action: { label: "Lanjut daftar", stay: true },
      leave: m === "back" ? { label: "Tetap kembali ke halaman kelas", href: backHref } : undefined,
    };
  });
  const showOffer = offerSheet.show;
  const hideOffer = offerSheet.hide;

  // Moments that open it: a long quiet wait on the form or on the payment code
  // (time counted only while the page is on screen), and a code that ran out.
  useEffect(() => {
    if (!offer) return;
    if (wantsPreview()) {
      const t = setTimeout(() => showOffer(phase === "pay" ? "pay-wait" : phase === "expired" ? "expired" : "form-wait", { force: true }), 300);
      return () => clearTimeout(t);
    }
    if (phase === "paid" || phase === "owned") {
      hideOffer();
      return;
    }
    if (phase === "expired") {
      showOffer("expired");
      return;
    }
    const need = phase === "pay" ? PAY_WAIT_MS : FORM_WAIT_MS;
    const moment: OfferMoment = phase === "pay" ? "pay-wait" : "form-wait";
    let seen = 0;
    let last = Date.now();
    let lastKey = 0;
    let shownAt = document.visibilityState === "visible" ? Date.now() : 0;
    const onKey = () => {
      lastKey = Date.now();
    };
    const onVisibility = () => {
      shownAt = document.visibilityState === "visible" ? Date.now() : 0;
    };
    const tick = setInterval(() => {
      const now = Date.now();
      if (document.visibilityState === "visible") seen += now - last;
      last = now;
      const quiet = now - lastKey >= QUIET_MS;
      const settled = shownAt > 0 && now - shownAt >= SETTLE_MS;
      if (seen >= need && quiet && settled && !busy) {
        clearInterval(tick);
        showOffer(moment);
      }
    }, 2000);
    document.addEventListener("input", onKey, true);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      clearInterval(tick);
      document.removeEventListener("input", onKey, true);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [offer, phase, busy, showOffer, hideOffer]);

  const help = (
    <a
      href={waLink(orderHelpMessage(courseTitle, price))}
      target="_blank"
      rel="noopener noreferrer"
      className={cn("tap-target inline-flex min-h-12 items-center gap-2", textLink)}
    >
      <MessageCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
      Butuh bantuan? Tanya Cece lewat WhatsApp
    </a>
  );

  return (
    <div data-own-checkout className="min-h-screen pb-16">
      {offerSheet.sheet}
      {/* The page is enclosed (no site menu), so it carries Cece's face and name itself. */}
      <div className="bg-ink px-4 pb-6 pt-3 text-white sm:px-6 sm:pb-8 sm:pt-5">
        <div className="mx-auto max-w-xl">
          {/* Same sign as the site header: "Cece Lina Chang KITCHEN" with her face on the right. */}
          <div className="flex items-center justify-between gap-3">
            <p className="min-w-0 leading-none">
              <span className="block text-[1.5rem] font-extrabold tracking-[-0.01em]">Cece Lina Chang</span>
              <span className="mt-1.5 block text-[0.875rem] font-extrabold tracking-[0.32em] text-mie">KITCHEN</span>
            </p>
            <Image
              src="/images/cece-wajah.webp"
              alt=""
              width={48}
              height={48}
              priority
              className="h-12 w-12 shrink-0 rounded-xl border-2 border-mie object-cover"
            />
          </div>
          {phase === "form" && (
            <a
              href={backHref}
              onClick={(e) => {
                // First "Kembali" of the visit: the offer, with a link that still goes back.
                if (showOffer("back")) e.preventDefault();
              }}
              className="-ml-1 mt-3 inline-flex min-h-12 items-center gap-1 text-lg font-bold text-white underline decoration-2 underline-offset-[0.2em]"
            >
              <ChevronLeft className="h-6 w-6" aria-hidden="true" />
              Kembali ke halaman kelas
            </a>
          )}
          <h1
            ref={headingRef}
            tabIndex={-1}
            className={cn(
              "text-[1.875rem] font-extrabold leading-[1.15] tracking-[-0.015em] text-balance outline-none sm:text-4xl",
              phase === "form" ? "mt-1" : "mt-4",
            )}
          >
            {phase === "form" && `Daftar ${courseTitle}`}
            {phase === "pay" && "Tinggal satu langkah: bayar"}
            {phase === "paid" && "Pembayaran diterima. Terima kasih!"}
            {phase === "expired" && "Waktu bayarnya sudah habis"}
            {phase === "owned" && "Kelas ini sudah jadi milik kamu"}
          </h1>
        </div>
      </div>

      <div className="px-4 pt-6 sm:px-6 sm:pt-8">
        <div className="mx-auto max-w-xl">
          {phase === "form" && (
            <>
              <p className="text-xl leading-snug">
                <strong className="font-display text-[1.75rem] font-extrabold tracking-[-0.02em]">
                  {voucherPrice !== null ? formatRupiah(voucherPrice) : classPrice ? formatRupiah(classPrice) : price}
                </strong>
                {voucherPrice !== null && classPrice && (
                  <span className="ml-2 text-steel">
                    <span className="sr-only">Harga biasa </span>
                    <s className="whitespace-nowrap">{formatRupiah(classPrice)}</s>
                  </span>
                )}
                {priceNote && <span className="ml-2 inline-block max-w-full">{priceNote}</span>}
              </p>
              {guaranteeLine && (
                <p className="mt-3 flex items-start gap-2 text-lg leading-snug">
                  <Check className="mt-0.5 h-6 w-6 shrink-0 text-seledri" strokeWidth={3} aria-hidden="true" />
                  <span>{guaranteeLine}</span>
                </p>
              )}

              {options.state === "down" ? (
                <div className="mt-8">
                  <p className="text-lg leading-relaxed">
                    Formulir di halaman ini sedang tidak bisa dipakai. Kamu tetap bisa daftar sekarang lewat halaman pembayaran Lynk.
                  </p>
                  {lynkHref && (
                    <a href={lynkHref} rel="noopener" className={cn(primaryButton, "mt-5")}>
                      <Lock className="h-5 w-5 shrink-0" aria-hidden="true" />
                      Lanjut bayar di halaman Lynk
                    </a>
                  )}
                  <div className="mt-5">{help}</div>
                </div>
              ) : (
                <form onSubmit={submit} noValidate className="mt-8">
                  <h2 className={h2}>Isi data kamu</h2>
                  <div className="mt-4 space-y-5">
                    <Field
                      id="oc-name"
                      label="Nama lengkap"
                      value={name}
                      onChange={(v) => {
                        setName(v);
                        if (errors.name) setErrors((e) => ({ ...e, name: undefined }));
                      }}
                      error={errors.name}
                      autoComplete="name"
                      autoCapitalize="words"
                    />
                    <Field
                      id="oc-phone"
                      label="Nomor WhatsApp"
                      value={phone}
                      onChange={(v) => {
                        setPhone(v);
                        if (errors.phone) setErrors((e) => ({ ...e, phone: undefined }));
                      }}
                      error={errors.phone}
                      type="tel"
                      inputMode="tel"
                      autoComplete="tel"
                      hint="Contoh: 0812 3456 7890"
                    />
                    <div>
                      <Field
                        id="oc-email"
                        label={playsOnSite ? "Email" : "Alamat Gmail"}
                        hint={
                          playsOnSite
                            ? "Bukti bayar dan tombol untuk membuka kelas dikirim ke email ini. Contoh: namakamu@gmail.com"
                            : "Kelasnya dikirim ke Gmail ini lewat Google Drive. Contoh: namakamu@gmail.com"
                        }
                        value={email}
                        onChange={(v) => {
                          setEmail(v);
                          if (errors.email) setErrors((e) => ({ ...e, email: undefined }));
                        }}
                        error={errors.email}
                        type="email"
                        inputMode="email"
                        autoComplete="email"
                        autoCapitalize="none"
                      />
                      {suggestEmailFix(email.trim()) && (
                        <button
                          type="button"
                          data-clarity-mask="True"
                          onClick={() => {
                            setEmail(suggestEmailFix(email.trim()) ?? email);
                            setErrors((e) => ({ ...e, email: undefined }));
                          }}
                          className={cn("tap-target mt-2 min-h-11 text-left", textLink)}
                        >
                          Maksudnya {suggestEmailFix(email.trim())}? Ketuk untuk perbaiki
                        </button>
                      )}
                      <details className="mt-3 text-lg leading-snug">
                        <summary className="link min-h-12 cursor-pointer py-2">
                          {playsOnSite ? "Lupa alamat email kamu?" : "Lupa Gmail kamu, atau belum punya?"}
                        </summary>
                        <p className="mt-2">
                          Di HP Android, buka <strong>Pengaturan</strong>, lalu <strong>Google</strong>. Alamat Gmail kamu ada di bagian paling atas.
                          {playsOnSite && " Email lain, seperti Yahoo, juga boleh."}
                        </p>
                        <p className="mt-2">
                          {playsOnSite ? "Belum punya email?" : "Belum punya Gmail?"}{" "}
                          <a
                            href={waLink(`Halo Cece, saya mau beli ${courseTitle} tapi belum punya ${playsOnSite ? "email" : "Gmail"}.`)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="link"
                          >
                            Tanya Cece lewat WhatsApp
                          </a>
                          , nanti dibantu.
                        </p>
                      </details>
                    </div>
                    {/* Honeypot: hidden from people, filled by bots. */}
                    <div className="hidden" aria-hidden="true">
                      <label>
                        Website
                        <input type="text" name="website" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
                      </label>
                    </div>
                  </div>

                  <fieldset className="mt-10 min-w-0" aria-describedby={errors.method ? "oc-method-error" : undefined}>
                    <legend className={h2}>Pilih cara bayar</legend>
                    {options.state === "loading" ? (
                      <p className="mt-4 flex items-center gap-2 text-lg text-steel" role="status">
                        <LoaderCircle className="h-5 w-5 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                        Memuat cara bayar…
                      </p>
                    ) : (
                      <div id="oc-method" tabIndex={-1} className="mt-4 space-y-3 outline-none">
                        {GROUPS.filter((g) => methods.some((m) => m.group === g.group)).map((g) => {
                          const inGroup = methods.filter((m) => m.group === g.group);
                          const open = group === g.group;
                          return (
                            // Signature choice: the picked option turns into a navy plate with a big white tick.
                            <div key={g.group} className="overflow-hidden rounded-[14px] border-[3px] border-ink bg-white">
                              <label
                                className={cn(
                                  "flex min-h-16 cursor-pointer items-center gap-3 px-4 py-3 has-[:focus-visible]:outline-3 has-[:focus-visible]:-outline-offset-[6px] has-[:focus-visible]:outline-focus",
                                  open ? "bg-ink text-white" : "bg-white hover:bg-band",
                                )}
                              >
                                <input
                                  type="radio"
                                  name="oc-group"
                                  checked={open}
                                  onChange={() => pickGroup(g.group)}
                                  className="sr-only"
                                />
                                <span
                                  aria-hidden="true"
                                  className={cn(
                                    "flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-[3px]",
                                    open ? "border-white bg-white text-ink" : "border-ink bg-white",
                                  )}
                                >
                                  {open && <Check className="h-5 w-5" strokeWidth={4} />}
                                </span>
                                <span className="min-w-0 [overflow-wrap:anywhere]">
                                  <span className="block text-xl font-extrabold leading-tight">{g.title}</span>
                                  <span className={cn("block text-lg leading-snug", open ? "text-white/90" : "text-ink-soft")}>{g.hint}</span>
                                  {feeRange(inGroup) && (
                                    <span className={cn("mt-1 block text-lg font-bold leading-snug", open ? "text-white" : "text-ink")}>
                                      Biaya admin {feeRange(inGroup)}
                                    </span>
                                  )}
                                </span>
                              </label>
                              {open && inGroup.length > 1 && (
                                <div className="px-4 pb-4 pt-3">
                                  <p className="text-lg font-bold">{g.group === "bank" ? "Bank kamu yang mana?" : "Pakai yang mana?"}</p>
                                  <div className="mt-2 grid grid-cols-2 gap-2">
                                    {inGroup.map((m) => (
                                      <label
                                        key={m.code}
                                        className={cn(
                                          "flex min-h-14 cursor-pointer items-center justify-center gap-1.5 rounded-[12px] border-[3px] px-2 py-2 text-center text-lg font-bold leading-tight has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-focus",
                                          m.code === methodCode ? "border-ink bg-ink text-white" : "border-steel-line bg-white hover:bg-band",
                                          m.label.length > 14 && "col-span-2",
                                        )}
                                      >
                                        <input
                                          type="radio"
                                          name="oc-method-code"
                                          className="sr-only"
                                          checked={m.code === methodCode}
                                          onChange={() => {
                                            setMethodCode(m.code);
                                            setErrors((e) => ({ ...e, method: undefined, form: undefined }));
                                          }}
                                        />
                                        {m.code === methodCode && <Check className="h-5 w-5 shrink-0" strokeWidth={4} aria-hidden="true" />}
                                        {m.label}
                                      </label>
                                    ))}
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                    {errors.method && (
                      <p id="oc-method-error" role="alert" className="mt-2 text-base font-semibold text-sambal-deep">
                        {errors.method}
                      </p>
                    )}
                  </fieldset>

                  {offered.map((addon) => (
                    <AddonOffer
                      key={addon.id}
                      addon={addon}
                      checked={addonIds.includes(addon.id)}
                      disabled={quoting}
                      onChange={(on) => void toggleAddon(addon.id, on)}
                    />
                  ))}
                  {addonError && (
                    <p role="alert" className="mt-2 text-base font-semibold text-sambal-deep">
                      {addonError}
                    </p>
                  )}

                  <div id="oc-total" className="mt-8 border-t-2 border-steel-line pt-5" aria-live="polite">
                    {quoting ? (
                      <p className="flex items-center gap-2 text-lg text-steel" role="status">
                        <LoaderCircle className="h-5 w-5 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                        Menghitung total…
                      </p>
                    ) : method && classPrice ? (
                      <>
                        <p className="flex items-baseline justify-between gap-3">
                          <span className="text-lg font-bold">Total bayar</span>
                          <strong className="font-display text-[1.75rem] font-extrabold tracking-[-0.02em] tabular-nums">{formatRupiah(method.total)}</strong>
                        </p>
                        <dl className="mt-2 space-y-1 text-base leading-snug text-steel">
                          <Line label={courseTitle} amount={formatRupiah(classPrice)} />
                          {chosenAddons.map((a) => (
                            <Line key={a.id} label={a.name} amount={formatRupiah(a.price)} />
                          ))}
                          {quote && quote.discount > 0 && <Line label={`Voucher ${quote.voucher}`} amount={`−${formatRupiah(quote.discount)}`} />}
                          {method.fee > 0 && <Line label={`Biaya admin ${method.label}`} amount={formatRupiah(method.fee)} />}
                        </dl>
                      </>
                    ) : (
                      <p className="text-base leading-snug text-steel">Total bayar muncul di sini setelah kamu pilih cara bayar.</p>
                    )}
                  </div>

                  <div className="mt-4">
                    {voucher ? (
                      <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-base leading-snug">
                        <span className="inline-flex items-center gap-2 font-semibold text-seledri">
                          <Check className="h-5 w-5 shrink-0" strokeWidth={3} aria-hidden="true" />
                          {quote && quote.discount > 0
                            ? `Voucher ${voucher} dipakai, hemat ${formatRupiah(quote.discount)}.`
                            : `Voucher ${voucher} diterima, tapi tidak memotong harga pesanan ini.`}
                        </span>
                        <button type="button" onClick={() => void removeVoucher()} disabled={quoting} className="tap-target min-h-11 text-base text-steel underline underline-offset-4">
                          Hapus
                        </button>
                      </p>
                    ) : voucherOpen ? (
                      <div>
                        <label htmlFor="oc-voucher" className="block text-base font-bold">
                          Kode voucher
                        </label>
                        <div className="mt-2 flex gap-2">
                          <input
                            id="oc-voucher"
                            value={voucherInput}
                            onChange={(e) => {
                              setVoucherInput(e.target.value);
                              if (voucherError) setVoucherError(null);
                            }}
                            onKeyDown={(e) => {
                              // Enter applies the code; it must not send the whole form.
                              if (e.key === "Enter") {
                                e.preventDefault();
                                void applyVoucher();
                              }
                            }}
                            autoCapitalize="characters"
                            autoComplete="off"
                            autoCorrect="off"
                            spellCheck={false}
                            maxLength={50}
                            aria-invalid={voucherError ? true : undefined}
                            aria-describedby={voucherError ? "oc-voucher-error" : undefined}
                            className={cn(
                              "block h-14 min-w-0 flex-1 rounded-xl border-2 bg-white px-4 text-lg uppercase text-kecap caret-sambal focus:border-kecap focus:outline-3 focus:outline-offset-0 focus:outline-mie",
                              voucherError ? "border-sambal" : "border-steel-line",
                            )}
                          />
                          <button
                            type="button"
                            onClick={() => void applyVoucher()}
                            disabled={quoting}
                            className="tap-target min-h-14 shrink-0 rounded-xl border-2 border-kecap bg-white px-5 text-lg font-bold text-kecap active:bg-enamel disabled:opacity-70"
                          >
                            Pakai
                          </button>
                        </div>
                        {voucherError && (
                          <p id="oc-voucher-error" role="alert" className="mt-2 text-base font-semibold text-sambal-deep">
                            {voucherError}
                          </p>
                        )}
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setVoucherOpen(true);
                          requestAnimationFrame(() => document.getElementById("oc-voucher")?.focus());
                        }}
                        className="inline-flex min-h-12 items-center gap-2 text-lg font-bold text-ink underline decoration-2 underline-offset-[0.2em]"
                      >
                        <Ticket className="h-5 w-5 shrink-0" aria-hidden="true" />
                        Punya kode voucher?
                      </button>
                    )}
                    {!voucher && !voucherOpen && voucherError && (
                      <p role="alert" className="mt-2 text-base font-semibold text-sambal-deep">
                        {voucherError}
                      </p>
                    )}
                  </div>

                  {errors.form && (
                    <div role="alert" className="mt-5 rounded-xl border-2 border-sambal bg-white p-4 text-lg leading-snug">
                      <p>{errors.form}</p>
                      {useLynk && lynkHref && (
                        <a href={lynkHref} rel="noopener" className={cn("mt-2 inline-block", textLink)}>
                          Atau lanjut bayar di halaman Lynk
                        </a>
                      )}
                    </div>
                  )}

                  <button type="submit" disabled={busy || quoting || options.state === "loading"} className={cn(primaryButton, "mt-6")}>
                    {busy ? (
                      <>
                        <LoaderCircle className="h-5 w-5 shrink-0 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                        Membuat kode pembayaran…
                      </>
                    ) : (
                      <>
                        <Lock className="h-5 w-5 shrink-0" aria-hidden="true" />
                        Lanjut bayar
                      </>
                    )}
                  </button>
                  <p className="mt-4 text-base leading-snug text-steel">
                    Pembayaran diproses oleh Lynk.id. Bukti bayar dikirim ke {playsOnSite ? "email" : "Gmail"} kamu.{" "}
                    <a href="/kebijakan-privasi" className="underline underline-offset-2">
                      Kebijakan privasi
                    </a>
                  </p>
                  <div className="mt-3">{help}</div>
                </form>
              )}
            </>
          )}

          {phase === "pay" && order && (
            <PayScreen
              order={order}
              courseSlug={courseSlug}
              courseTitle={courseTitle}
              onPaid={(paid) => {
                setOrder(paid);
                goTo("paid");
              }}
              onExpired={() => {
                writeStored(null);
                goTo("expired");
              }}
              onChange={startOver}
              help={help}
            />
          )}

          {phase === "paid" && (
            <div>
              <p className="flex items-start gap-3 text-xl font-bold leading-snug">
                <CircleCheck className="mt-0.5 h-8 w-8 shrink-0 text-seledri" aria-hidden="true" />
                <span>
                  {chosenAddons.length > 0 ? `${courseTitle} dan ${chosenAddons.map((a) => a.name).join(", ")}` : courseTitle} sudah jadi milik kamu.
                </span>
              </p>
              {watchHref ? (
                <>
                  <p className="mt-5 text-lg leading-relaxed">Kelasnya sudah bisa ditonton sekarang, langsung di website Cece.</p>
                  {signedIn ? (
                    // Already signed in on this phone: straight to the video.
                    <a href={watchHref} className={cn(primaryButton, "mt-5")}>
                      <PlayCircle className="h-6 w-6 shrink-0" aria-hidden="true" />
                      Tonton Kelas Sekarang
                    </a>
                  ) : pass ? (
                    // Signs the buyer in with the email from this form once Lynk confirms payment: no email step.
                    <form method="post" action="/api/belajar/pesanan" className="mt-5">
                      <input type="hidden" name="pass" value={pass} />
                      <input type="hidden" name="kelas" value={courseSlug} />
                      <button type="submit" className={primaryButton}>
                        <PlayCircle className="h-6 w-6 shrink-0" aria-hidden="true" />
                        Tonton Kelas Sekarang
                      </button>
                    </form>
                  ) : (
                    <a href={watchHref} className={cn(primaryButton, "mt-5")}>
                      Tonton Kelas Sekarang
                    </a>
                  )}
                  <p className="mt-5 text-lg leading-relaxed">
                    Kami juga kirim email ke {email ? <strong className="break-all">{email.trim().toLowerCase()}</strong> : "alamat email kamu"} berisi tombol untuk membuka kelas ini lagi. Kelasnya ditonton di website ini saja, tidak perlu Google Drive. Email dari Lynk.id hanya bukti bayar.
                  </p>
                </>
              ) : (
                <>
                  <p className="mt-5 text-lg leading-relaxed">
                    Kelas langsung masuk ke Gmail kamu lewat Google Drive{email ? ` (${email.trim().toLowerCase()})` : ""}. Buka pakai Gmail yang sama, tonton kapan saja.
                  </p>
                  <p className="mt-3 text-lg leading-relaxed">Bukti bayar dari Lynk.id juga dikirim ke Gmail itu.</p>
                  {order?.purchaseUrl && (
                    <div className="mt-6">
                      <a href={order.purchaseUrl} target="_blank" rel="noopener noreferrer" className={quietButton}>
                        Buka halaman akses dari Lynk
                      </a>
                      <p className="mt-2 text-base leading-snug text-steel">Halaman ini hanya bisa dibuka satu kali. Link yang sama ada di email bukti bayar.</p>
                    </div>
                  )}
                </>
              )}
              <p className="mt-8 text-lg leading-relaxed">
                Mau menonton lagi minggu depan? Buka <strong>cecelinachang.com</strong>, lalu ketuk menu <strong>Kelas Saya</strong> di atas.
                {signedIn && " Di HP ini kamu sudah masuk, jadi kelasnya langsung muncul."}
              </p>
              <p className="mt-4 text-lg leading-relaxed">
                {watchHref ? "Kelasnya belum bisa dibuka? Kabari Cece, nanti dibantu." : "Belum masuk setelah 10 menit? Kabari Cece, nanti dibantu."}
              </p>
              <div className="mt-2">{help}</div>
            </div>
          )}

          {phase === "owned" && watchHref && (
            <div>
              <p className="text-xl leading-relaxed">
                Kamu sudah membeli {courseTitle}. Tidak perlu bayar lagi: videonya ada di Kelas Saya.
              </p>
              <a href={watchHref} className={cn(primaryButton, "mt-6")}>
                <PlayCircle className="h-6 w-6 shrink-0" aria-hidden="true" />
                Tonton Kelas Sekarang
              </a>
              <button type="button" onClick={() => goTo("form")} className={cn(quietButton, "mt-10")}>
                Belikan untuk orang lain
              </button>
              <p className="mt-2 text-lg leading-snug text-steel">Isi formulirnya dengan nama dan email orang yang akan menonton.</p>
              <a
                href={waLink(`Halo Cece, saya sudah membeli ${courseTitle}. Saya mau tanya soal kelasnya.`)}
                target="_blank"
                rel="noopener noreferrer"
                className={cn("tap-target mt-6 inline-flex min-h-12 items-center gap-2", textLink)}
              >
                <MessageCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
                Ada pertanyaan? Tanya Cece lewat WhatsApp
              </a>
            </div>
          )}

          {phase === "expired" && (
            <div>
              <p className="text-lg leading-relaxed">Kode pembayaran yang tadi sudah tidak berlaku. Kalau kamu belum sempat bayar, buat kode baru: periksa lagi nama, WhatsApp dan {playsOnSite ? "email" : "Gmail"}, lalu tekan Lanjut bayar.</p>
              <button type="button" onClick={startOver} className={cn(primaryButton, "mt-6")}>
                Buat kode baru
              </button>
              <p className="mt-6 text-lg leading-relaxed">Sudah transfer tapi halaman ini bilang habis? Kabari Cece, nanti dicek.</p>
              <div className="mt-2">{help}</div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function Line({ label, amount }: { label: string; amount: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="min-w-0">{label}</dt>
      <dd className="shrink-0 tabular-nums">{amount}</dd>
    </div>
  );
}

interface AddonOfferProps {
  addon: OfferAddon;
  checked: boolean;
  disabled: boolean;
  onChange: (on: boolean) => void;
}

/**
 * One extra offered before the total: what it is, its price (and, when it is
 * another class on the site, that class's own price and the difference), and
 * one big tick box. Unticked by default: the buyer chooses it.
 */
function AddonOffer({ addon, checked, disabled, onChange }: AddonOfferProps) {
  const id = useId();
  const saving = addon.normalPrice && addon.normalPrice > addon.price ? addon.normalPrice - addon.price : 0;
  return (
    <section
      aria-labelledby={`${id}-title`}
      className={cn("mt-8 rounded-xl border-2 border-dashed p-4", checked ? "border-seledri bg-white" : "border-kecap bg-band")}
    >
      <h2 id={`${id}-title`} className={h2}>
        Mau sekalian?
      </h2>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        {addon.imageUrl && (
          <Image src={addon.imageUrl} alt="" width={80} height={80} sizes="80px" className="h-20 w-20 shrink-0 rounded-lg object-cover" />
        )}
        <p className="min-w-[min(8rem,100%)] flex-1 text-lg font-bold leading-snug">{addon.name}</p>
      </div>
      {addon.pitch && <p className="mt-3 text-base leading-snug">{addon.pitch}</p>}
      <p className="mt-3 text-lg leading-snug">
        {saving > 0 && addon.normalPrice && (
          <>
            <s className="text-steel">{formatRupiah(addon.normalPrice)}</s>{" "}
          </>
        )}
        <strong className="font-display text-[1.5rem] font-extrabold tracking-[-0.02em]">{formatRupiah(addon.price)}</strong>
        {saving > 0 && <span className="block text-base">Hemat {formatRupiah(saving)} dibanding beli terpisah.</span>}
      </p>
      <label
        className={cn(
          "tap-target mt-3 flex min-h-16 cursor-pointer items-center gap-3 rounded-xl border-2 bg-white px-4 py-3 has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-mie",
          checked ? "border-seledri" : "border-kecap",
          disabled && "cursor-wait opacity-80",
        )}
      >
        <input
          type="checkbox"
          checked={checked}
          disabled={disabled}
          onChange={(e) => onChange(e.target.checked)}
          className="h-7 w-7 shrink-0 accent-[var(--color-seledri)]"
        />
        <span className="min-w-0 flex-1 text-lg font-bold leading-tight">Ya, tambahkan ke pesanan saya</span>
      </label>
    </section>
  );
}

interface FieldProps {
  id: string;
  label: string;
  hint?: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  type?: "text" | "tel" | "email";
  inputMode?: "text" | "tel" | "email";
  autoComplete?: string;
  autoCapitalize?: "none" | "words";
  placeholder?: string;
}

function Field({ id, label, hint, value, onChange, error, type = "text", inputMode, autoComplete, autoCapitalize, placeholder }: FieldProps) {
  const hintId = useId();
  const errorId = useId();
  return (
    <div>
      <label htmlFor={id} className="block text-lg font-bold">
        {label}
      </label>
      {hint && (
        <p id={hintId} className="mt-0.5 text-base leading-snug text-steel">
          {hint}
        </p>
      )}
      <input
        id={id}
        name={id}
        type={type}
        inputMode={inputMode}
        autoComplete={autoComplete}
        autoCapitalize={autoCapitalize}
        autoCorrect="off"
        spellCheck={false}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={[hint ? hintId : null, error ? errorId : null].filter(Boolean).join(" ") || undefined}
        className={cn(
          "mt-2 block h-14 w-full rounded-xl border-2 bg-white px-4 text-lg text-kecap caret-sambal placeholder:text-ink-soft focus:border-kecap focus:outline-3 focus:outline-offset-0 focus:outline-mie",
          error ? "border-sambal" : "border-steel-line",
        )}
      />
      {error && (
        <p id={errorId} role="alert" className="mt-2 text-base font-semibold text-sambal-deep">
          {error}
        </p>
      )}
    </div>
  );
}

function CopyButton({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Older in-app browsers: fall back to a hidden field.
      const el = document.createElement("textarea");
      el.value = text;
      el.setAttribute("readonly", "");
      el.style.position = "fixed";
      el.style.opacity = "0";
      document.body.appendChild(el);
      el.select();
      try {
        document.execCommand("copy");
      } catch {
        // Nothing more to try: the number is on screen to type by hand.
      }
      el.remove();
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2500);
  }
  return (
    <button type="button" onClick={copy} className={cn(quietButton, "mt-3")}>
      {copied ? <Check className="h-5 w-5 shrink-0 text-seledri" strokeWidth={3} aria-hidden="true" /> : <Copy className="h-5 w-5 shrink-0" aria-hidden="true" />}
      <span aria-live="polite">{copied ? "Tersalin" : label}</span>
    </button>
  );
}

/** "7007014001234567" -> "7007 0140 0123 4567": easier to read back, same digits. */
/** "Rp 3.000" or "Rp 3.000–4.400": the payment fees in one group, from Lynk's own figures. */
function feeRange(methods: { fee: number }[]): string | null {
  const fees = methods.map((m) => m.fee).filter((f) => f > 0);
  if (!fees.length) return null;
  const lo = Math.min(...fees);
  const hi = Math.max(...fees);
  return lo === hi ? formatRupiah(lo) : `${formatRupiah(lo)}–${formatRupiah(hi).replace(/^Rp\s*/, "")}`;
}

function spaced(digits: string): string {
  return digits.replace(/(.{4})(?=.)/g, "$1 ");
}

interface PayScreenProps {
  order: PayOrder;
  courseSlug: string;
  courseTitle: string;
  onPaid: (order: PayOrder) => void;
  onExpired: () => void;
  onChange: () => void;
  help: ReactNode;
}

// Lynk allows 60 status reads a minute for the whole store, so the page asks
// gently: every 6 seconds for the first three minutes, then every 15.
const POLL_FAST_MS = 6000;
const POLL_SLOW_MS = 15000;
const POLL_FAST_FOR_MS = 3 * 60 * 1000;

function PayScreen({ order, courseSlug, courseTitle, onPaid, onExpired, onChange, help }: PayScreenProps) {
  const [now, setNow] = useState(() => Date.now());
  const [checking, setChecking] = useState(false);
  const [notYet, setNotYet] = useState(false);
  // The pay screen only ever renders in the browser (after the order is made), so this reads the real user agent.
  const [inApp] = useState(() => typeof navigator !== "undefined" && isInAppBrowser(navigator.userAgent));
  const done = useRef(false);
  const onPaidRef = useRef(onPaid);
  const onExpiredRef = useRef(onExpired);
  useEffect(() => {
    onPaidRef.current = onPaid;
    onExpiredRef.current = onExpired;
  }, [onPaid, onExpired]);

  const check = useCallback(
    async (byHand: boolean) => {
      if (done.current) return;
      if (byHand) {
        setChecking(true);
        setNotYet(false);
      }
      try {
        const res = await fetch(`/api/checkout/status?order=${encodeURIComponent(order.orderId)}`, { cache: "no-store" });
        const json = (await res.json().catch(() => null)) as { ok?: boolean; order?: PayOrder } | null;
        if (done.current) return;
        const status = json?.ok ? json.order?.status : undefined;
        if (status === "PAID" && json?.order) {
          done.current = true;
          trackPixelCustom("OC_Paid", { contentId: courseSlug });
          onPaidRef.current({ ...json.order, methodLabel: json.order.methodLabel || order.methodLabel });
        } else if (status === "EXPIRED" || status === "FAILED") {
          done.current = true;
          trackPixelCustom("OC_Expired", { contentId: courseSlug });
          onExpiredRef.current();
        } else if (byHand) {
          setNotYet(true);
        }
      } catch {
        if (byHand) setNotYet(true);
      } finally {
        if (byHand) setChecking(false);
      }
    },
    [order.orderId, order.methodLabel, courseSlug],
  );

  useEffect(() => {
    const startedAt = Date.now();
    const tick = window.setInterval(() => setNow(Date.now()), 1000);
    let timer: number | undefined;
    function schedule() {
      const wait = Date.now() - startedAt < POLL_FAST_FOR_MS ? POLL_FAST_MS : POLL_SLOW_MS;
      timer = window.setTimeout(async () => {
        // A hidden tab stops asking; coming back asks at once (below).
        if (document.visibilityState === "visible") await check(false);
        if (!done.current) schedule();
      }, wait);
    }
    function onVisible() {
      if (document.visibilityState === "visible") void check(false);
    }
    schedule();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("pageshow", onVisible);
    return () => {
      window.clearInterval(tick);
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("pageshow", onVisible);
    };
  }, [check]);

  // The moment the deadline passes, ask once more rather than leave a dead
  // code on screen until the next round.
  const expiresMs = order.expiresAt ? new Date(order.expiresAt).getTime() : NaN;
  useEffect(() => {
    if (!Number.isFinite(expiresMs)) return;
    const wait = expiresMs - Date.now() + 1500;
    // setTimeout cannot wait longer than about 24 days.
    if (wait <= 0 || wait > 2_000_000_000) return;
    const timer = window.setTimeout(() => void check(false), wait);
    return () => window.clearTimeout(timer);
  }, [expiresMs, check]);

  const deadline = deadlineText(order.expiresAt, new Date(now));
  const left = order.expiresAt ? new Date(order.expiresAt).getTime() - now : null;
  // The clock only matters when the deadline is close (QRIS gives about ten minutes).
  const countdown = left !== null && left < 60 * 60 * 1000 ? countdownText(order.expiresAt, now) : null;
  const total = formatRupiah(order.total);

  return (
    <div>
      {order.flow === "va_number" && order.vaNumber && (
        <>
          <p className="text-lg leading-relaxed">
            Transfer ke nomor Virtual Account <strong>{order.methodLabel}</strong> ini:
          </p>
          <div className="mt-3 rounded-xl border-2 border-kecap bg-white p-4">
            <p className="text-base font-semibold text-steel">Nomor Virtual Account</p>
            <p className="mt-1 font-display text-[clamp(1.3rem,6.4vw,2rem)] font-extrabold tabular-nums tracking-[-0.01em]">
              {/* Groups of four never split, so large phone text wraps between groups, not mid-number. */}
              {spaced(order.vaNumber)
                .split(" ")
                .map((group, i) => (
                  <span key={i} className="whitespace-nowrap">
                    {group}
                    {" "}
                  </span>
                ))}
            </p>
            <CopyButton text={order.vaNumber} label="Salin nomor" />
          </div>
          <div className="mt-3 rounded-xl border-2 border-kecap bg-white p-4">
            <p className="text-base font-semibold text-steel">Jumlah transfer, harus sama persis</p>
            <p className="mt-1 font-display text-[2rem] font-extrabold tabular-nums tracking-[-0.02em]">{total}</p>
            <CopyButton text={String(order.total)} label="Salin jumlah" />
          </div>
        </>
      )}

      {order.flow === "qr" && order.qrPng && (
        <>
          <p className="text-lg leading-relaxed">
            Bayar <strong>{total}</strong> dengan kode QRIS ini:
          </p>
          <div className="mt-3 rounded-xl border-2 border-kecap bg-white p-4 text-center">
            {/* eslint-disable-next-line @next/next/no-img-element -- a data URL made on the server; nothing to optimise */}
            <img src={order.qrPng} alt="Kode QRIS untuk pembayaran ini" width={280} height={280} className="mx-auto h-auto w-full max-w-[280px]" />
            <a href={order.qrPng} download="qris-kelas-cece.png" className={cn(quietButton, "mt-3")}>
              <Download className="h-5 w-5 shrink-0" aria-hidden="true" />
              Simpan gambar QR
            </a>
          </div>
          <h2 className={cn(h2, "mt-8")}>Cara bayar dari HP ini</h2>
          <ol className="mt-3 list-decimal space-y-2 pl-6 text-lg leading-relaxed marker:font-bold">
            {inApp ? (
              <li>Screenshot layar ini: tekan tombol power dan volume bawah bersamaan.</li>
            ) : (
              <li>Tekan &quot;Simpan gambar QR&quot;. Kalau tidak bisa, screenshot layar ini (tombol power dan volume bawah bersamaan).</li>
            )}
            <li>Buka aplikasi bank atau e-wallet kamu, pilih menu QRIS atau Scan.</li>
            <li>Pilih ambil dari galeri, lalu pilih gambar QR tadi.</li>
            <li>Cek jumlahnya {total}, lalu bayar.</li>
          </ol>
          <p className="mt-4 text-lg leading-relaxed">Bingung, atau hanya punya satu HP? Tekan &quot;Ganti cara bayar&quot; di bawah dan pilih Transfer bank.</p>
        </>
      )}

      {order.flow === "redirect" && order.paymentUrl && (
        <>
          <p className="text-lg leading-relaxed">
            Bayar <strong>{total}</strong> pakai <strong>{order.methodLabel}</strong>. Tombol di bawah membuka halaman pembayarannya.
          </p>
          <a href={order.paymentUrl} target="_blank" rel="noopener noreferrer" className={cn(primaryButton, "mt-5")}>
            <Lock className="h-5 w-5 shrink-0" aria-hidden="true" />
            Buka pembayaran {order.methodLabel}
          </a>
          <p className="mt-4 text-lg leading-relaxed">Setelah bayar, kembali ke halaman ini.</p>
        </>
      )}

      {deadline && (
        <p className="mt-6 flex items-start gap-2 text-lg leading-snug">
          <Clock className="mt-0.5 h-6 w-6 shrink-0" aria-hidden="true" />
          <span>
            Bayar sebelum <strong>{deadline}</strong>
            {countdown && (
              <>
                {" "}
                (<span className="tabular-nums">{countdown}</span> lagi)
              </>
            )}
            .
          </span>
        </p>
      )}

      {order.flow === "va_number" && (
        <>
          <h2 className={cn(h2, "mt-8")}>Cara transfer</h2>
          <ol className="mt-3 list-decimal space-y-2 pl-6 text-lg leading-relaxed marker:font-bold">
            <li>Buka m-banking {order.methodLabel.startsWith("Bank lain") ? "bank kamu" : order.methodLabel}, atau pergi ke ATM.</li>
            <li>Pilih menu Transfer, lalu Virtual Account (di BRImo namanya BRIVA).</li>
            <li>Tempel nomor tadi: tekan lama kolom nomornya, lalu pilih Tempel. Pastikan jumlahnya {total}.</li>
            <li>Selesaikan transfernya.</li>
          </ol>
          {order.vaNumber && (
            <div className="mt-6">
              {/* Instagram and Facebook often close this page while the buyer is in her bank app; the code then lives in her WhatsApp. */}
              <a
                href={waLink(saveCodeMessage({ courseTitle, bank: order.methodLabel, vaNumber: order.vaNumber, total, deadline: deadlineText(order.expiresAt, new Date(now), { absolute: true }) }))}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => trackPixelCustom("OC_SaveCodeWA", { contentId: courseSlug })}
                className={quietButton}
              >
                <MessageCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
                Simpan kode bayar ini di WhatsApp
              </a>
              <p className="mt-2 text-base leading-snug text-steel">
                Membuka chat WhatsApp dengan Cece, sudah berisi nomor dan jumlahnya. Tekan kirim. Kalau halaman ini tertutup, kodenya
                tetap ada di chat itu.
              </p>
            </div>
          )}
        </>
      )}

      <div className="mt-8 rounded-xl bg-white p-4" role="status">
        <p className="flex items-center gap-2 text-lg font-bold">
          <LoaderCircle className="h-5 w-5 shrink-0 animate-spin motion-reduce:animate-none" aria-hidden="true" />
          Menunggu pembayaran kamu
        </p>
        <p className="mt-1 text-base leading-snug text-steel">Halaman ini berubah sendiri begitu pembayaran masuk. Tidak perlu kirim bukti transfer.</p>
        <button type="button" onClick={() => void check(true)} disabled={checking} className={cn(quietButton, "mt-3 disabled:opacity-70")}>
          {checking ? "Mengecek…" : "Saya sudah bayar, cek sekarang"}
        </button>
        {notYet && (
          <p className="mt-2 text-base leading-snug" role="alert">
            Pembayarannya belum masuk. Biasanya butuh 1 sampai 2 menit setelah transfer. Coba cek lagi sebentar lagi.
          </p>
        )}
      </div>

      <button type="button" onClick={onChange} className={cn("tap-target mt-6 min-h-12 text-left", textLink)}>
        Ganti cara bayar
      </button>
      <div className="mt-1">{help}</div>
    </div>
  );
}

const FORM_WORDING: Omit<SheetWording, "action"> = {
  heading: ["Tinggal sedikit lagi,", "ikut tanya jawab live", "bareng Cece"],
};
const PAY_WORDING: Omit<SheetWording, "action"> = {
  heading: ["Selesaikan bayarnya,", "ikut tanya jawab live", "bareng Cece"],
};
const EXPIRED_WORDING: Omit<SheetWording, "action"> = {
  heading: ["Kodenya habis, tapi", "masih bisa ikut", "tanya jawab live"],
};
