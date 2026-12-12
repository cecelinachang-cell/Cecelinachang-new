import { NextRequest } from 'next/server';
import { getOrder } from '@/lib/lynkApi';
import { getClientIp, isRateLimited } from '@/lib/rate-limit';
import { openOrderPass } from '@/lib/members/token';
import { redirectSignedIn, redirectToSignIn } from '@/lib/members/signIn';
import { grantAndWelcome, siteOrigin } from '@/lib/members/welcome';

/**
 * POST /api/belajar/pesanan (form field `pass`): "Tonton di Kelas Saya" on the
 * order page's paid screen. The pass was sealed by /api/checkout for this
 * order and the Gmail typed on the form; it signs the buyer in only after Lynk
 * confirms the order is PAID. A form POST, so the pass never sits in a URL.
 *
 * The class goes on the buyer list here too (it may already be, from the paid
 * screen). The buyer lands on /belajar?cek=1: a fresh look, not the cache.
 */
export async function POST(req: NextRequest) {
  if (isRateLimited(`kelas-pesanan:${getClientIp(req)}`, 10, 10 * 60_000)) return redirectToSignIn(req, 'pesanan');

  const secret = process.env.MEMBER_SESSION_SECRET;
  const form = await req.formData().catch(() => null);
  const raw = form?.get('pass');
  const pass = await openOrderPass(typeof raw === 'string' ? raw : null, secret);
  if (!pass || !secret) return redirectToSignIn(req, 'pesanan');

  const order = await getOrder(pass.orderId);
  if (!order.ok || order.data?.status !== 'PAID') return redirectToSignIn(req, 'pesanan');

  await grantAndWelcome(pass.orderId, siteOrigin(req));
  return redirectSignedIn(req, '/belajar?cek=1', pass.email, secret);
}
