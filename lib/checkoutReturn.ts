/**
 * Remembers that a visitor tapped through to the Lynk checkout, so the page
 * can offer help if they come back without paying (components/landing/
 * CheckoutReturnHelp.tsx). Kept in the visitor's own browser (localStorage):
 * nothing is sent to us and no contact detail is stored.
 *
 * Pure, so the rules are tested without a browser.
 */
export const CHECKOUT_TAP_KEY = 'lp_checkout_tap';

/** A tap older than this is forgotten: the visitor has moved on. */
export const CHECKOUT_TAP_MAX_AGE_MS = 3 * 24 * 60 * 60 * 1000;

/**
 * The page is restored within a moment of the tap when the checkout opens in
 * another tab or app. Wait this long, so the card is an answer to "I came
 * back", not something that flashes up behind the form.
 */
export const CHECKOUT_TAP_MIN_AGE_MS = 3000;

export interface CheckoutTap {
  /** The class whose checkout was opened. */
  slug: string;
  /** When "Bayar Sekarang" was tapped (ms since epoch). */
  at: number;
  /** When the visitor closed the help card for this tap, if they did. */
  closedAt?: number;
  /** The card has been shown for this tap (reported to the pixel once). */
  seen?: boolean;
}

export function parseCheckoutTap(raw: string | null | undefined): CheckoutTap | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<CheckoutTap> | null;
    if (!value || typeof value.slug !== 'string' || typeof value.at !== 'number' || !Number.isFinite(value.at)) return null;
    const closedAt = typeof value.closedAt === 'number' && Number.isFinite(value.closedAt) ? value.closedAt : undefined;
    return {
      slug: value.slug,
      at: value.at,
      ...(closedAt !== undefined ? { closedAt } : {}),
      ...(value.seen === true ? { seen: true } : {}),
    };
  } catch {
    return null;
  }
}

/**
 * Show the help card? Only for this class's checkout, a few seconds to three
 * days after the tap, and not once the visitor has closed it for that tap.
 */
export function shouldOfferHelp(tap: CheckoutTap | null, slug: string, now: number): boolean {
  if (!tap || tap.slug !== slug) return false;
  const age = now - tap.at;
  if (age < CHECKOUT_TAP_MIN_AGE_MS || age > CHECKOUT_TAP_MAX_AGE_MS) return false;
  return !(tap.closedAt !== undefined && tap.closedAt >= tap.at);
}

/** The pre-filled chat for someone stuck on the form; ends on "Nama saya: " like the other buttons. */
export function formHelpMessage(courseTitle: string, price: string): string {
  return `Halo Cece, saya mau daftar ${courseTitle} (${price}) tapi bingung isi formulir pembayarannya. Bisa dibantu?\n\nNama saya: `;
}
