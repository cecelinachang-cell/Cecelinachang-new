import { getCourseBySlug } from '@/lib/courses';
import { claimReadyEmail, grantPaidOrder, isBuyerListConfigured, releaseReadyEmail, type Grant } from '@/lib/members/buyers';
import { buildReadyEmail, type ReadyKind } from '@/lib/members/email';
import { READY_LINK_MS, sealToken } from '@/lib/members/token';
import type { NextRequest } from 'next/server';
import { SITE_URL } from '@/lib/links';
import { isProduction } from '@/lib/members/access';
import { FROM_ADDRESS, REPLY_TO_ADDRESS, isResendConfigured, resend } from '@/lib/resend';

/**
 * Sends the "kelas siap" email for a new grant, once per (email, class).
 * Never throws: a failed send is logged and tried again at the next check.
 */
export async function sendReadyEmail(grant: Grant, origin: string, kind: ReadyKind = 'beli'): Promise<'sent' | 'skipped' | 'failed'> {
  const secret = process.env.MEMBER_SESSION_SECRET;
  if (!secret || !isResendConfigured()) return 'skipped';
  try {
    if (!(await claimReadyEmail(grant.email, grant.courseSlug))) return 'skipped';
    const course = await getCourseBySlug(grant.courseSlug).catch(() => null);
    const title = course?.title ? `Kelas ${course.title.replace(/^kelas\s+/i, '')}` : 'Kelas kamu';
    const token = await sealToken(grant.email, 'link', secret, Date.now(), READY_LINK_MS);
    const { subject, html, text } = buildReadyEmail(`${origin}/api/belajar/link?t=${token}`, title, grant.email, kind);
    const { error } = await resend.emails.send({ from: FROM_ADDRESS, replyTo: REPLY_TO_ADDRESS, to: [grant.email], subject, html, text });
    if (error) {
      await releaseReadyEmail(grant.email, grant.courseSlug);
      console.error(`Kelas siap email failed for ${grant.courseSlug}: ${error.message}`);
      return 'failed';
    }
    return 'sent';
  } catch (err) {
    console.error('Kelas siap email failed:', err instanceof Error ? err.message : err);
    await releaseReadyEmail(grant.email, grant.courseSlug).catch(() => {});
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
