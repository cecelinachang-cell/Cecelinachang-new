import { getCourseBySlug } from '@/lib/courses';
import { claimReadyEmail, grantPaidOrder, isBuyerListConfigured, releaseReadyEmail, type Grant } from '@/lib/members/buyers';
import { buildReadyEmail, type ReadyKind } from '@/lib/members/email';
import { READY_LINK_MS, sealToken } from '@/lib/members/token';
import type { NextRequest } from 'next/server';
import { SITE_URL } from '@/lib/links';
import { isProduction } from '@/lib/members/access';
import { FROM_ADDRESS, REPLY_TO_ADDRESS, isResendConfigured, resend } from '@/lib/resend';

/** "A", "A dan B", "A, B dan C". */
function joinTitles(titles: string[]): string {
  return titles.length < 2 ? (titles[0] ?? '') : `${titles.slice(0, -1).join(', ')} dan ${titles[titles.length - 1]}`;
}

/**
 * Sends the "kelas siap" email for a new grant, once per (email, class).
 * Classes bought as add-ons on the same order are named in the same email.
 * Never throws: a failed send is logged and tried again at the next check.
 */
export async function sendReadyEmail(grant: Grant, origin: string, kind: ReadyKind = 'beli'): Promise<'sent' | 'skipped' | 'failed'> {
  const secret = process.env.MEMBER_SESSION_SECRET;
  if (!secret || !isResendConfigured()) return 'skipped';
  const claimed: string[] = [];
  const release = async () => {
    for (const slug of claimed) await releaseReadyEmail(grant.email, slug).catch(() => {});
  };
  try {
    for (const slug of [grant.courseSlug, ...(grant.alsoSlugs ?? [])]) if (await claimReadyEmail(grant.email, slug)) claimed.push(slug);
    if (!claimed.length) return 'skipped';
    const titles: string[] = [];
    for (const slug of claimed) {
      const course = await getCourseBySlug(slug).catch(() => null);
      if (course?.title) titles.push(`Kelas ${course.title.replace(/^kelas\s+/i, '')}`);
    }
    const title = joinTitles(titles) || 'Kelas kamu';
    const token = await sealToken(grant.email, 'link', secret, Date.now(), READY_LINK_MS);
    // One class: the button opens its video. Several: the list, with a button for each.
    const kelas = claimed.length === 1 ? `&kelas=${claimed[0]}` : '';
    const { subject, html, text } = buildReadyEmail(`${origin}/api/belajar/link?t=${token}${kelas}`, title, grant.email, kind);
    const { error } = await resend.emails.send({ from: FROM_ADDRESS, replyTo: REPLY_TO_ADDRESS, to: [grant.email], subject, html, text });
    if (error) {
      await release();
      console.error(`Kelas siap email failed for ${grant.courseSlug}: ${error.message}`);
      return 'failed';
    }
    return 'sent';
  } catch (err) {
    console.error('Kelas siap email failed:', err instanceof Error ? err.message : err);
    await release();
    return 'failed';
  }
}

/**
 * For an order Lynk has just confirmed PAID: puts the class on the buyer list
 * and sends the "kelas siap" email. Never throws, so a database hiccup can
 * never break the order page; the daily sweep and sign-in check try again.
 */
export async function grantAndWelcome(orderId: string, origin: string): Promise<Grant | null> {
  if (!isBuyerListConfigured()) return null;
  try {
    const grant = await grantPaidOrder(orderId);
    if (grant) await sendReadyEmail(grant, origin);
    return grant;
  } catch (err) {
    console.error('Buyer list: grant failed:', err instanceof Error ? err.message : err);
    return null;
  }
}

/** Where links in emails point: the real domain on Production, this deploy's address elsewhere. */
export function siteOrigin(req: NextRequest): string {
  return isProduction() ? SITE_URL : req.nextUrl.origin;
}
