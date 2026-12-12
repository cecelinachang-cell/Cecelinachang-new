'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { Check, Hourglass, MessageCircle, X } from 'lucide-react';
import type { OfferPopupData } from '@/lib/offer-popup';
import { trackPixelCustom } from '@/lib/pixels';

/**
 * The Bakso offer sheet: a "limited time" tag with a live countdown to the
 * next live Q&A, a large headline, one line of proof, then the offer. Data
 * and the rules it keeps (real deadline, real prices) are in
 * lib/offer-popup.ts.
 *
 * Owner, 12 Dec 2026: never on arrival. It opens only when a buyer looks like
 * giving up:
 * - the Bakso page the ads open (OfferPopup): the visitor looks like leaving;
 * - our order page (useOfferSheet, from OwnCheckout): "Kembali", a long wait
 *   on the form or on the payment code, or a payment code that ran out.
 *
 * Written for buyers 40-65 on a phone, who dislike pop-ups (elder research,
 * 11 Dec 2026), so it is gentle: each moment opens it at most once per visit,
 * and it closes with a large button, the Escape key or a tap outside.
 *
 * The browser's own Back button is never taken over: Meta and Google treat
 * that as trapping the visitor, which can get the ads or the site penalised.
 *
 * `?penawaran=1` in the address opens it at once (for checking).
 */

/** Leaving signs count only after this long on the page, so a twitch on arrival never opens it. */
const ARM_MS = 5_000;
/** After "Nanti saja" on the class page, it stays closed for 3 days. */
const SNOOZE_MS = 3 * 24 * 60 * 60 * 1000;

/** What made the sheet open; sent with the pixel event to see which moments bring buyers back. */
export type OfferMoment = 'leaving' | 'back' | 'form-wait' | 'pay-wait' | 'expired';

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

/** True the first time `key` is asked for in this visit (tab), false after. */
function firstThisVisit(key: string): boolean {
  try {
    if (sessionStorage.getItem(key)) return false;
    sessionStorage.setItem(key, '1');
  } catch {
    // Private mode: no memory, so it may open once per page load.
  }
  return true;
}

/** `?penawaran=1`: open the sheet at once, for checking. */
export function wantsPreview(): boolean {
  return new URLSearchParams(window.location.search).get('penawaran') === '1';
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

/** How the sheet reads and what its buttons do, per page and moment. */
export interface SheetWording {
  /** Three lines; the middle one is in yellow. */
  heading: [string, string, string];
  /**
   * The main green button. With `stay` it closes the sheet and keeps the buyer
   * where they are (then runs `stay` when it is a function); without, it opens the class.
   */
  action: { label: string; stay?: true | (() => void) };
  /** The quiet link at the bottom: "Nanti saja" (closes) unless a way out is given here. */
  leave?: { label: string; href: string };
  /** WhatsApp help, for a buyer stuck on the payment. */
  helpHref?: string;
  /** Show the second class (Lapis Legit). Off on the order page: one class at a time there. */
  showSecond?: boolean;
}

interface SheetProps {
  offer: OfferPopupData;
  dialogRef: RefObject<HTMLDialogElement | null>;
  isOpen: boolean;
  onClosed: () => void;
  onDismiss: () => void;
  wording: SheetWording;
  moment: OfferMoment;
}

function OfferSheet({ offer, dialogRef, isOpen, onClosed, onDismiss, wording, moment }: SheetProps) {
  const { main, second } = offer;
  const { heading, action, leave, helpHref, showSecond } = wording;
  const click = () => trackPixelCustom('OfferPopupClick', { contentId: main.slug, moment });

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="penawaran-judul"
      onClose={onClosed}
      onCancel={(e) => {
        e.preventDefault();
        onDismiss();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onDismiss();
      }}
      className="offer-sheet m-0 h-full max-h-none w-full max-w-none overflow-y-auto bg-ink p-0 text-paper sm:m-auto sm:h-auto sm:max-h-[92vh] sm:max-w-lg sm:rounded-[18px] sm:border-[3px] sm:border-paper"
    >
      <div className="relative px-5 pb-8 pt-4 sm:px-7">
        <div className="offer-glow pointer-events-none absolute inset-x-0 top-0 h-72" aria-hidden="true" />

        <div className="relative flex justify-end">
          <button
            type="button"
            onClick={onDismiss}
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
          {heading[0]}
          <span className="block text-mie">{heading[1]}</span>
          {heading[2]}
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
          {action.stay ? (
            <button
              type="button"
              onClick={() => {
                click();
                dialogRef.current?.close();
                if (typeof action.stay === 'function') action.stay();
              }}
              className="btn-primary mt-5 w-full"
            >
              {action.label}
            </button>
          ) : (
            <Link href={main.href} onClick={click} className="btn-primary mt-5 w-full">
              {action.label}
            </Link>
          )}
        </section>

        {helpHref && (
          <a
            href={helpHref}
            target="_blank"
            rel="noopener noreferrer"
            className="relative mt-4 inline-flex min-h-14 w-full items-center justify-center gap-2 rounded-[12px] border-[3px] border-paper px-5 text-xl font-bold text-paper hover:bg-paper/10"
          >
            <MessageCircle className="h-6 w-6 shrink-0" aria-hidden="true" />
            Bingung bayarnya? Tanya Cece
          </a>
        )}

        {showSecond && second && (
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
              onClick={() => trackPixelCustom('OfferPopupClick', { contentId: second.slug, moment })}
              className="mt-4 inline-flex min-h-14 w-full items-center justify-center rounded-[12px] border-[3px] border-paper px-5 text-xl font-bold text-paper hover:bg-paper/10"
            >
              Lihat Kelas Lapis Legit
            </Link>
          </section>
        )}

        <div className="relative mt-6 text-center">
          {leave ? (
            <a href={leave.href} className="inline-flex min-h-12 items-center px-4 text-lg font-bold text-[#DCE4EE] underline underline-offset-4">
              {leave.label}
            </a>
          ) : (
            <button type="button" onClick={onDismiss} className="min-h-12 px-4 text-lg font-bold text-[#DCE4EE] underline underline-offset-4">
              Nanti saja
            </button>
          )}
        </div>
      </div>
    </dialog>
  );
}

/**
 * The sheet plus `show(moment)` to open it. Each moment opens it at most once
 * per visit (`place` keeps the class page and the order page apart). `sheet`
 * is null when there is no offer (no real deadline ahead).
 */
export function useOfferSheet(
  offer: OfferPopupData | null,
  place: 'kelas' | 'daftar',
  wordingFor: (moment: OfferMoment) => SheetWording,
  onDismissed?: () => void,
): { sheet: ReactNode; show: (moment: OfferMoment, opts?: { force?: boolean }) => boolean; hide: () => void } {
  const ref = useRef<HTMLDialogElement>(null);
  // The countdown renders only while open, so server and browser HTML match.
  const [isOpen, setIsOpen] = useState(false);
  const [moment, setMoment] = useState<OfferMoment>('leaving');

  const show = useCallback(
    (next: OfferMoment, opts?: { force?: boolean }) => {
      const d = ref.current;
      if (!d || d.open || !offer) return false;
      if (new Date(offer.endsAt).getTime() <= Date.now()) return false;
      if (!opts?.force && !firstThisVisit(`cece_offer_${offer.id}_${place}_${next}`)) return false;
      setMoment(next);
      d.showModal();
      setIsOpen(true);
      trackPixelCustom('OfferPopupShown', { contentId: offer.main.slug, moment: next });
      return true;
    },
    [offer, place],
  );

  const hide = useCallback(() => ref.current?.close(), []);

  const dismiss = useCallback(() => {
    ref.current?.close();
    onDismissed?.();
  }, [onDismissed]);

  const sheet = offer ? (
    <OfferSheet
      offer={offer}
      dialogRef={ref}
      isOpen={isOpen}
      onClosed={() => setIsOpen(false)}
      onDismiss={dismiss}
      wording={wordingFor(moment)}
      moment={moment}
    />
  ) : null;

  return { sheet, show, hide };
}

const PAGE_WORDING: SheetWording = {
  heading: ['Daftar kelas bakso,', 'ikut tanya jawab live', 'bareng Cece'],
  action: { label: 'Daftar Kelas Bakso' },
  showSecond: true,
};
const pageWording = () => PAGE_WORDING;

/** The Bakso page the ads open: the sheet appears only when the visitor looks like leaving. */
export function OfferPopup({ offer }: { offer: OfferPopupData | null }) {
  const snooze = useCallback(() => {
    if (!offer) return;
    try {
      localStorage.setItem(closedKey(offer.id), String(Date.now()));
    } catch {
      // Private mode: it just may open again next visit.
    }
  }, [offer]);
  const { sheet, show } = useOfferSheet(offer, 'kelas', pageWording, snooze);

  useEffect(() => {
    if (!offer) return;
    if (new Date(offer.endsAt).getTime() <= Date.now()) return;
    if (wantsPreview()) {
      const t = setTimeout(() => show('leaving', { force: true }), 0);
      return () => clearTimeout(t);
    }
    if (recentlyClosed(offer.id)) return;

    let stop = () => {};
    const arm = setTimeout(() => {
      stop = watchLeaving(() => {
        stop();
        show('leaving');
      });
    }, ARM_MS);
    return () => {
      clearTimeout(arm);
      stop();
    };
  }, [offer, show]);

  return sheet;
}
