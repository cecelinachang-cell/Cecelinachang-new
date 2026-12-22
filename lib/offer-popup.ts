import type { Course } from '@/lib/courses';
import { getLandingCopy, type CourseAssurance } from '@/app/data/landing-pages';
import { activeBatch, keepDate } from '@/app/data/bakso-batch';
import { ownCheckoutPath, usesOwnCheckout } from '@/lib/ownCheckout';
import { parseIdr } from '@/lib/pixels';

/**
 * The Bakso offer sheet (components/home/OfferPopup.tsx): on the Bakso page
 * when a visitor looks like leaving, and on its order page when a buyer looks
 * like giving up (never on the home page, owner 12 Dec 2026),
 * modelled on Higgsfield's pricing pop-up: a "limited time" tag with a live
 * countdown, a large headline, one line of proof, and the offers with their
 * real prices.
 *
 * Every part must be true (owner rule since Nov 2026):
 * - The countdown runs to a real date only: Cece's next live Q&A for Bakso
 *   buyers, read from the `calendar` assurance on the Bakso page
 *   (app/data/landing-pages.ts). When that date passes, the pop-up switches
 *   itself off until a new date is added there. During a practice batch
 *   (app/data/bakso-batch.ts) it runs to the end of sign-up for that batch, and
 *   the tag says exactly that: the class and the price don't end.
 * - Prices come from the class data; a struck price only where the class
 *   already has one. (Lapis Legit had Rp 799.000 → Rp 699.000 until 18 Dec 2026;
 *   at Rp 799.000 it has none, so the second offer is hidden.)
 * - No invented discount, total value or scarcity.
 *
 * Turn the whole pop-up off with OFFER_POPUP_ON.
 */
export const OFFER_POPUP_ON = true;

const MAIN_SLUG = 'bakso-sapi-premium';
const SECOND_SLUG = 'lapis-legit';

export interface OfferPopupData {
  /** Changes with each deadline, so a "Nanti saja" for one date doesn't hide the next. */
  id: string;
  /** ISO time the countdown runs to; the pop-up stays closed after it. */
  endsAt: string;
  /** When the live is: "Minggu, 13 Desember, jam 19.00 WIB" */
  whenText: string;
  /** Next to the countdown: what the date limits. */
  tag: string;
  /** The countdown's date, for screen readers. */
  deadlineText: string;
  /** The line under the headline. */
  line: string;
  main: { slug: string; title: string; price: string; href: string; points: string[] };
  second?: { slug: string; title: string; price: string; was: string; saving: string; href: string };
}

function formatRp(n: number): string {
  return `Rp ${n.toLocaleString('id-ID')}`;
}

/** "Minggu, 13 Desember, jam 19.00 WIB" in Jakarta time. */
export function liveQaText(endsAt: string): string {
  const d = new Date(endsAt);
  const day = new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Asia/Jakarta' }).format(d);
  const time = new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Jakarta' })
    .format(d)
    .replace(':', '.');
  return `${day}, jam ${time} WIB`;
}

/** The next live Q&A on the Bakso page that hasn't started yet. */
export function nextLiveQa(now: Date = new Date()): CourseAssurance | null {
  const copy = getLandingCopy(MAIN_SLUG);
  const list = (copy && 'assurances' in copy ? copy.assurances : undefined) ?? [];
  const upcoming = list
    .filter((a) => a.icon === 'calendar' && a.endsAt && new Date(a.endsAt).getTime() > now.getTime())
    .sort((a, b) => new Date(a.endsAt!).getTime() - new Date(b.endsAt!).getTime());
  return upcoming[0] ?? null;
}

/** What the pop-up shows, or null when it is off or has no real deadline. */
export function buildOfferPopup(courses: Course[], now: Date = new Date()): OfferPopupData | null {
  if (!OFFER_POPUP_ON) return null;
  const batch = activeBatch(MAIN_SLUG, now);
  const live = nextLiveQa(now);
  const bakso = courses.find((c) => c.slug === MAIN_SLUG);
  if (!bakso) return null;
  let when: Pick<OfferPopupData, 'id' | 'endsAt' | 'whenText' | 'tag' | 'deadlineText' | 'line'>;
  if (batch) {
    const whenText = liveQaText(batch.liveAt);
    when = {
      id: `batch-${batch.signUpEndsAt.slice(0, 10)}`,
      endsAt: batch.signUpEndsAt,
      whenText,
      tag: `Daftar sampai ${batch.signUpShort}`,
      deadlineText: `Daftar sampai ${batch.signUpText}`,
      line: keepDate(`Daftar sampai ${batch.signUpText} untuk ikut live ${batch.liveText}, jam 19.00 WIB.`),
    };
  } else if (live?.endsAt) {
    const whenText = liveQaText(live.endsAt);
    when = {
      id: `live-qa-${live.endsAt.slice(0, 10)}`,
      endsAt: live.endsAt,
      whenText,
      tag: 'Penawaran terbatas',
      deadlineText: `Berakhir ${whenText}`,
      line: `${whenText}. Murid yang daftar sebelum itu langsung bisa tanya Cece.`,
    };
  } else {
    return null;
  }

  const lapis = courses.find((c) => c.slug === SECOND_SLUG);
  const lapisNow = parseIdr(lapis?.price);
  const lapisWas = parseIdr(lapis?.originalPrice);
  const second =
    lapis && lapisNow && lapisWas && lapisWas > lapisNow
      ? {
          slug: lapis.slug,
          title: lapis.title,
          price: formatRp(lapisNow),
          was: formatRp(lapisWas),
          saving: `Hemat ${formatRp(lapisWas - lapisNow)}`,
          href: `/kursus/${lapis.slug}`,
        }
      : undefined;

  return {
    ...when,
    main: {
      slug: bakso.slug,
      title: bakso.title,
      price: bakso.price,
      href: usesOwnCheckout(MAIN_SLUG) ? ownCheckoutPath(MAIN_SLUG) : `/kursus/${MAIN_SLUG}`,
      // Facts already approved on the site: FeaturedClasses, the Bakso assurances, the home page.
      points: [
        '3 resep: bakso halus, bakso urat, dan bakso tahu',
        'Kirim foto baksomu, Cece balas paling lama 1x24 jam',
        'Sekali bayar, akses seumur hidup',
      ],
    },
    second,
  };
}
