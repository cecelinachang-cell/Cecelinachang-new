import { NextResponse, type NextRequest } from 'next/server';
import { getOrder } from '@/lib/lynkApi';
import { getClientIp, isRateLimited } from '@/lib/rate-limit';
import { openOrderPass } from '@/lib/members/token';
import { classPath, jsonSignedIn, redirectSignedIn, redirectToSignIn } from '@/lib/members/signIn';
import { grantAndWelcome, siteOrigin } from '@/lib/members/welcome';

/**
 * POST /api/belajar/pesanan (form fields `pass`, `kelas`, optional `mode`):
 * signs in the buyer on the order page's paid screen. The pass was sealed by
 * /api/checkout for this order and the email typed on the form; it signs the
 * buyer in only after Lynk confirms the order is PAID. A POST, so the pass
 * never sits in a URL.
 *
 * The paid screen calls it by itself (`mode=json`) the moment the payment is
 * confirmed, so the buyer is already signed in on this phone: the next visit
 * to Kelas Saya opens the class without any email. "Tonton Kelas Sekarang" is
 * the same call as a plain form, for a browser where that first call failed.
 * Either way the buyer lands on the class video itself, not the class list.
 *
 * The class goes on the buyer list here too (it may already be, from the paid
 * screen).
 */
export async function POST(req: NextRequest) {
  const form = await req.formData().catch(() => null);
  const json = form?.get('mode') === 'json';
  const refuse = () => (json ? NextResponse.json({ ok: false }, { status: 403, headers: { 'Cache-Control': 'no-store' } }) : redirectToSignIn(req, 'pesanan'));

  if (isRateLimited(`kelas-pesanan:${getClientIp(req)}`, 10, 10 * 60_000)) return refuse();

  const secret = process.env.MEMBER_SESSION_SECRET;
  const raw = form?.get('pass');
  const pass = await openOrderPass(typeof raw === 'string' ? raw : null, secret);
  if (!pass || !secret) return refuse();

  const order = await getOrder(pass.orderId);
  if (!order.ok || order.data?.status !== 'PAID') return refuse();

  await grantAndWelcome(pass.orderId, siteOrigin(req));
  const href = classPath(form?.get('kelas'));
  return json ? jsonSignedIn(req, href, pass.email, secret) : redirectSignedIn(req, href, pass.email, secret);
}
