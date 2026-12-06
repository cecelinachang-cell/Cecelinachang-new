"use client";

import { useEffect, useState } from "react";
import { MessageCircle, X } from "lucide-react";
import { trackConversion } from "@/lib/analytics";
import {
  CHECKOUT_TAP_KEY,
  formHelpMessage,
  parseCheckoutTap,
  shouldOfferHelp,
  type CheckoutTap,
} from "@/lib/checkoutReturn";
import { waLink } from "@/lib/links";
import { FORM_GUIDE_ID } from "@/lib/lynkForm";
import { parseIdr, trackPixelCustom } from "@/lib/pixels";

interface CheckoutReturnHelpProps {
  courseSlug: string;
  courseTitle: string;
  price: string;
}

function readTap(): CheckoutTap | null {
  try {
    return parseCheckoutTap(window.localStorage.getItem(CHECKOUT_TAP_KEY));
  } catch {
    return null;
  }
}

function writeTap(tap: CheckoutTap): void {
  try {
    window.localStorage.setItem(CHECKOUT_TAP_KEY, JSON.stringify(tap));
  } catch {
    // Private mode or a full store: the card just never shows.
  }
}

/**
 * Help for the visitor who opened the Lynk checkout and came back without
 * paying. About 3 in 4 do (Meta pixel, 3-5 Dec 2026), and until they send
 * that form nobody can reach them: Lynk only keeps an order once it is
 * submitted. The form is in English, so the card offers the two things that
 * can still be done from this page: ask Cece on WhatsApp, or read what the
 * labels mean (FormGuide) and try again.
 *
 * It notes the tap on any Lynk link (same capture-phase pattern as
 * LpArmTracker), then looks again whenever the page comes back: a fresh load,
 * the back button (pageshow) or a return to the tab. Not a modal: the page
 * stays usable behind it and it closes for good with one tap.
 *
 * Reports LP_CheckoutBack once per tap when the card shows and
 * LP_CheckoutHelp when the WhatsApp button is used (Meta custom events), so
 * Events Manager shows how many come back and how many ask.
 */
export function CheckoutReturnHelp({ courseSlug, courseTitle, price }: CheckoutReturnHelpProps) {
  const [open, setOpen] = useState(false);
  const [hasGuide, setHasGuide] = useState(false);

  useEffect(() => {
    function onTap(event: MouseEvent) {
      const link = (event.target as Element | null)?.closest?.('a[href*="lynk.id"]');
      if (!link) return;
      writeTap({ slug: courseSlug, at: Date.now() });
      setOpen(false);
    }

    function check() {
      const tap = readTap();
      if (!tap || !shouldOfferHelp(tap, courseSlug, Date.now())) return;
      setHasGuide(document.getElementById(FORM_GUIDE_ID) !== null);
      setOpen(true);
      if (!tap.seen) {
        writeTap({ ...tap, seen: true });
        trackPixelCustom("LP_CheckoutBack", { contentId: courseSlug });
      }
    }

    function onVisible() {
      if (document.visibilityState === "visible") check();
    }

    document.addEventListener("click", onTap, true);
    window.addEventListener("pageshow", check);
    document.addEventListener("visibilitychange", onVisible);
    // A fresh load may hydrate after pageshow has already fired.
    const first = window.setTimeout(check, 0);
    return () => {
      window.clearTimeout(first);
      document.removeEventListener("click", onTap, true);
      window.removeEventListener("pageshow", check);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [courseSlug]);

  function close() {
    const tap = readTap();
    if (tap) writeTap({ ...tap, closedAt: Date.now() });
    setOpen(false);
  }

  function askCece() {
    trackPixelCustom("LP_CheckoutHelp", { contentId: courseSlug });
    trackConversion("whatsapp_direct", courseSlug, {
      contentName: courseTitle,
      contentType: "course",
      value: parseIdr(price),
    });
  }

  function showGuide() {
    close();
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    document.getElementById(FORM_GUIDE_ID)?.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "start" });
  }

  if (!open) return null;

  return (
    <section
      aria-label="Bantuan pembayaran"
      aria-live="polite"
      data-checkout-help
      className="fixed inset-x-0 bottom-0 z-[70] rounded-t-2xl border-t border-steel-line bg-white px-4 pt-4 pb-[calc(env(safe-area-inset-bottom)+1rem)] text-kecap shadow-[0_-14px_36px_-14px_rgba(34,26,23,0.45)] motion-safe:animate-[checkout-help-in_0.4s_cubic-bezier(0.16,1,0.3,1)] lg:inset-x-auto lg:bottom-6 lg:right-6 lg:w-[26rem] lg:rounded-2xl lg:border lg:pb-4"
    >
      <div className="mx-auto max-w-3xl">
        <div className="flex items-start justify-between gap-3">
          <h2 className="pt-1 font-display text-[1.375rem] font-extrabold leading-tight tracking-[-0.015em]">
            Belum jadi bayar?
          </h2>
          <button
            type="button"
            onClick={close}
            aria-label="Tutup"
            className="tap-target -mr-2 -mt-1 flex shrink-0 items-center justify-center rounded-full text-steel transition-colors hover:text-kecap focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-seledri"
          >
            <X className="h-6 w-6" aria-hidden="true" />
          </button>
        </div>
        <p className="mt-1.5 max-w-[40ch] text-lg leading-snug">
          Formulir bayarnya memang berbahasa Inggris. Kalau bingung isinya, chat Cece. Nanti dibantu lewat WhatsApp.
        </p>
        <a
          href={waLink(formHelpMessage(courseTitle, price))}
          target="_blank"
          rel="noopener noreferrer"
          onClick={askCece}
          className="tap-target mt-4 flex min-h-14 w-full items-center justify-center gap-2 rounded-xl bg-seledri px-5 py-3 text-center text-lg font-bold text-white transition-[filter] duration-150 hover:brightness-110 active:brightness-95 focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-mie motion-reduce:transition-none"
        >
          <MessageCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
          Minta dibantu lewat WhatsApp
        </a>
        {hasGuide && (
          <button
            type="button"
            onClick={showGuide}
            className="tap-target mt-1 w-full rounded-xl px-2 py-2.5 text-lg text-kecap underline decoration-kecap/40 underline-offset-4 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-seledri"
          >
            Lihat arti formulirnya
          </button>
        )}
      </div>
    </section>
  );
}
