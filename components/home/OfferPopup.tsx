'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Hourglass, X } from 'lucide-react';
import type { OfferPopupData } from '@/lib/offer-popup';
import { trackPixelCustom } from '@/lib/pixels';

/**
 * Higgsfield-style offer sheet: a "limited time" tag with a live countdown,
 * a large headline, one line of proof, then the offers. Data and the rules
 * it keeps (real deadline, real prices) are in lib/offer-popup.ts.
 *
 * Written for buyers 40-65 on a phone, who dislike pop-ups (elder research,
 * 11 Dec 2026), so it is gentle: it opens at most once per visit, never
 * again for 3 days after "Nanti saja", never after the deadline, and closes
 * with a large button, the Escape key or a tap outside.
 *
 * When it opens (`when`):
 * - 'browse' (home): after 15 seconds, halfway down the page, or when the
 *   visitor looks like leaving.
 * - 'leaving' (the Bakso offer page, owner 12 Dec 2026): only when the
 *   visitor looks like leaving, so it never interrupts someone still reading.
 *
 * "Looks like leaving" (see watchLeaving): on a computer, the mouse heads out
 * of the top of the window, toward the tabs or the close button; on a phone,
 * a fast swipe back up after reading some of the page. The Back button is
 * never taken over: Chrome penalises sites that do, and it traps the visitor.
 *
 * `?penawaran=1` in the address opens it at once (for checking).
 */
const WAIT_MS = 15_000;
/** Leaving signs count only after this long on the page, so a twitch on arrival never opens it. */
const ARM_MS = 5_000;
const SNOOZE_MS = 3 * 24 * 60 * 60 * 1000;

function closedKey(id: string) {
  return `cece_offer_closed_${id}`;
}

function recentlyClosed(id: string): boolean {
  try {
    const at = Number(localStorage.getItem(closedKey(id)));
    return Number.isFinite(at) && at > 0 && Date.now() - at < SNOOZE_MS;
  } catch {
    return false;
  }
}

/**
 * Calls `onLeaving` when the visitor looks like leaving the page. Returns a
 * function that stops watching.
 */
function watchLeaving(onLeaving: () => void): () => void {
  // Computer: the pointer leaves through the top edge (tabs, address bar, close button).
  const onMouseOut = (e: MouseEvent) => {
    if (!e.relatedTarget && e.clientY <= 0) onLeaving();
  };
  // Phone: after reading at least one screen, a fast swipe back up (toward the
  // address bar), of more than half a screen within half a second.
  let deepest = window.scrollY;
  const recent: { y: number; t: number }[] = [];
  const onScroll = () => {
    const y = window.scrollY;
    const t = performance.now();
    deepest = Math.max(deepest, y);
    recent.push({ y, t });
    while (recent.length && t - recent[0].t > 500) recent.shift();
    const highest = Math.max(...recent.map((r) => r.y));
    if (deepest > window.innerHeight && highest - y > window.innerHeight * 0.5) onLeaving();
  };
  document.addEventListener('mouseout', onMouseOut);
  window.addEventListener('scroll', onScroll, { passive: true });
  return () => {
    document.removeEventListener('mouseout', onMouseOut);
    window.removeEventListener('scroll', onScroll);
  };
}

function pad(n: number) {
  return String(n).padStart(2, '0');
}

function useCountdown(endsAt: string) {
  const end = new Date(endsAt).getTime();
  const [left, setLeft] = useState(() => end - Date.now());
  useEffect(() => {
    const t = setInterval(() => setLeft(end - Date.now()), 1000);
    return () => clearInterval(t);
  }, [end]);
  const s = Math.max(0, Math.floor(left / 1000));
  return { done: s === 0, days: Math.floor(s / 86400), hours: Math.floor((s % 86400) / 3600), minutes: Math.floor((s % 3600) / 60), seconds: s % 60 };
}

function Countdown({ endsAt }: { endsAt: string }) {
  const { days, hours, minutes, seconds } = useCountdown(endsAt);
  const parts: [string, string][] = [
    ...(days > 0 ? ([[String(days), 'hari']] as [string, string][]) : []),
    [pad(hours), 'jam'],
    [pad(minutes), 'menit'],
    [pad(seconds), 'detik'],
  ];
  return (
    <span className="figures" aria-hidden="true">
      {parts.map(([n, unit]) => (
        <span key={unit} className="ml-2 first:ml-0">
          <span className="font-extrabold text-paper">{n}</span> <span className="text-[#C9D4E3]">{unit}</span>
        </span>
      ))}
    </span>
  );
}

export function OfferPopup({ offer, when = 'browse' }: { offer: OfferPopupData | null; when?: 'browse' | 'leaving' }) {
  const ref = useRef<HTMLDialogElement>(null);
  // The countdown renders only while open, so server and browser HTML match.
  const [isOpen, setIsOpen] = useState(false);

  const open = useCallback(() => {
    const d = ref.current;
    if (!d || d.open || !offer) return;
    if (new Date(offer.endsAt).getTime() <= Date.now()) return;
    d.showModal();
    setIsOpen(true);
    trackPixelCustom('OfferPopupShown', { contentId: offer.main.slug });
  }, [offer]);

  const close = useCallback(() => {
    if (offer) {
      try {
        localStorage.setItem(closedKey(offer.id), String(Date.now()));
      } catch {
        // Private mode: it just may open again next visit.
      }
    }
    ref.current?.close();
  }, [offer]);

  useEffect(() => {
    if (!offer) return;
    if (new Date(offer.endsAt).getTime() <= Date.now()) return;
    if (new URLSearchParams(window.location.search).get('penawaran') === '1') {
      const t = setTimeout(open, 0);
      return () => clearTimeout(t);
    }
    if (recentlyClosed(offer.id)) return;
    try {
      if (sessionStorage.getItem(closedKey(offer.id))) return;
    } catch {
      // ignore
    }

    let fired = false;
    const stops: (() => void)[] = [];
    const cleanup = () => stops.forEach((stop) => stop());
    const fire = () => {
      if (fired) return;
      fired = true;
      cleanup();
      try {
        // Once per visit: marked only when it actually opens.
        sessionStorage.setItem(closedKey(offer.id), '1');
      } catch {
        // ignore
      }
      open();
    };

    if (when === 'browse') {
      const onScroll = () => {
        const max = document.documentElement.scrollHeight - window.innerHeight;
        if (max > 0 && window.scrollY / max >= 0.5) fire();
      };
      const timer = setTimeout(fire, WAIT_MS);
      window.addEventListener('scroll', onScroll, { passive: true });
      stops.push(() => clearTimeout(timer), () => window.removeEventListener('scroll', onScroll));
    }
    const arm = setTimeout(() => stops.push(watchLeaving(fire)), ARM_MS);
    stops.push(() => clearTimeout(arm));
    return cleanup;
  }, [offer, open, when]);

  if (!offer) return null;
  const { main, second } = offer;

  return (
    <dialog
      ref={ref}
      aria-labelledby="penawaran-judul"
      onClose={() => setIsOpen(false)}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
      className="offer-sheet m-0 h-full max-h-none w-full max-w-none overflow-y-auto bg-ink p-0 text-paper sm:m-auto sm:h-auto sm:max-h-[92vh] sm:max-w-lg sm:rounded-[18px] sm:border-[3px] sm:border-paper"
    >
      <div className="relative px-5 pb-8 pt-4 sm:px-7">
        <div className="offer-glow pointer-events-none absolute inset-x-0 top-0 h-72" aria-hidden="true" />

        <div className="relative flex justify-end">
          <button
            type="button"
            onClick={close}
            className="inline-flex min-h-12 items-center gap-2 rounded-full border-2 border-paper/70 px-4 text-lg font-bold text-paper hover:bg-paper/10"
          >
            <X className="h-6 w-6" strokeWidth={2.75} aria-hidden="true" />
            Tutup
          </button>
        </div>

        <p className="relative mt-4 flex justify-center">
          <span className="inline-flex flex-wrap items-center justify-center gap-x-3 gap-y-1 rounded-full border-2 border-paper/30 bg-[#0B1C36] px-4 py-2 text-lg">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-mie px-3 py-0.5 font-extrabold text-ink">
              <Hourglass className="h-5 w-5" strokeWidth={2.5} aria-hidden="true" />
              Penawaran terbatas
            </span>
            {isOpen && <Countdown endsAt={offer.endsAt} />}
            <span className="sr-only">Berakhir {offer.whenText}</span>
          </span>
        </p>

        <h2
          id="penawaran-judul"
          className="relative mt-6 text-center text-[2.125rem] font-extrabold uppercase leading-[1.05] tracking-[-0.01em] text-balance sm:text-[2.75rem]"
        >
          Daftar kelas bakso,
          <span className="block text-mie">ikut tanya jawab live</span>
          bareng Cece
        </h2>
        <p className="relative mx-auto mt-4 max-w-[34ch] text-center text-xl leading-relaxed text-[#DCE4EE]">
          {offer.whenText}. Murid yang daftar sebelum itu langsung bisa tanya Cece.
        </p>
        <p className="relative mt-4 text-center text-lg font-bold text-[#DCE4EE]">Ribuan ibu-ibu sudah belajar dengan Cece</p>

        <section aria-label={main.title} className="relative mt-7 rounded-[14px] bg-paper p-5 text-ink">
          <h3 className="text-2xl font-extrabold leading-tight">{main.title}</h3>
          <p className="figures mt-2 text-[2.25rem] font-extrabold leading-none">{main.price}</p>
          <ul className="mt-4 space-y-2.5">
            <li className="flex gap-2.5 text-lg font-bold leading-snug">
              <Check className="mt-0.5 h-6 w-6 shrink-0 text-green" strokeWidth={3} aria-hidden="true" />
              Ikut tanya jawab live, {offer.whenText}
            </li>
            {main.points.map((p) => (
              <li key={p} className="flex gap-2.5 text-lg leading-snug">
                <Check className="mt-0.5 h-6 w-6 shrink-0 text-green" strokeWidth={3} aria-hidden="true" />
                {p}
              </li>
            ))}
          </ul>
          <Link
            href={main.href}
            onClick={() => trackPixelCustom('OfferPopupClick', { contentId: main.slug })}
            className="btn-primary mt-5 w-full"
          >
            Daftar Kelas Bakso
          </Link>
        </section>

        {second && (
          <section aria-label={second.title} className="relative mt-4 rounded-[14px] border-[3px] border-paper/80 p-5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <h3 className="text-xl font-extrabold leading-tight">{second.title}</h3>
              <span className="rounded-full bg-mie px-3 py-0.5 text-base font-extrabold text-ink">{second.saving}</span>
            </div>
            <p className="figures mt-2 text-2xl font-extrabold">
              {second.price}{' '}
              <s className="text-lg font-normal text-[#C9D4E3]">
                <span className="sr-only">Harga sebelumnya </span>
                {second.was}
              </s>
            </p>
            <Link
              href={second.href}
              onClick={() => trackPixelCustom('OfferPopupClick', { contentId: second.slug })}
              className="mt-4 inline-flex min-h-14 w-full items-center justify-center rounded-[12px] border-[3px] border-paper px-5 text-xl font-bold text-paper hover:bg-paper/10"
            >
              Lihat Kelas Lapis Legit
            </Link>
          </section>
        )}

        <div className="relative mt-6 text-center">
          <button type="button" onClick={close} className="min-h-12 px-4 text-lg font-bold text-[#DCE4EE] underline underline-offset-4">
            Nanti saja
          </button>
        </div>
      </div>
    </dialog>
  );
}
