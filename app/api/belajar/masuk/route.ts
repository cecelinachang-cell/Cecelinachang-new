import { NextRequest, NextResponse } from 'next/server';
import { getOwnedSlugs, isAccessConfigured, isProduction, mockSlugs } from '@/lib/members/access';
import { buildLoginEmail } from '@/lib/members/email';
import { isMemberLoginConfigured } from '@/lib/members/session';
import { isClassSlug } from '@/lib/members/signIn';
import { isEmailAddress, normalizeEmail, sealToken } from '@/lib/members/token';
import { getClientIp, isRateLimited } from '@/lib/rate-limit';
import { FROM_ADDRESS, REPLY_TO_ADDRESS, isResendConfigured, resend } from '@/lib/resend';
import { SITE_URL } from '@/lib/links';

const NO_STORE = { 'Cache-Control': 'no-store' };

const MESSAGES = {
  invalid: 'Tulis alamat email lengkap, contoh: namakamu@gmail.com',
  notFound:
    'Email ini belum punya kelas di website. Baru saja bayar? Tunggu 1 menit, lalu tekan tombolnya sekali lagi. Atau coba email lain yang kamu tulis waktu membeli. Kelasmu dulu dikirim lewat Google Drive? Coba Gmail yang kamu pakai waktu itu. Masih tidak bisa? Tanya Cece lewat WhatsApp, nanti dibukakan di sini.',
  down: 'Maaf, Kelas Saya sedang tidak bisa dibuka. Coba lagi beberapa menit lagi, atau tanya Cece lewat WhatsApp.',
  tooMany: 'Sudah beberapa kali dicoba. Tunggu 10 menit, lalu coba lagi.',
} as const;

/**
 * POST /api/belajar/masuk { email, kelas? }: emails a one-hour sign-in link to
 * a buyer who owns at least one class. With `kelas` (they came to watch that
 * class) the link opens its video; if this email does not own it, Kelas Saya
 * says so. Says plainly when the address owns
 * nothing, because a buyer who typed another address would otherwise wait for
 * an email that never comes.
 */
export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  if (isRateLimited(`kelas-masuk:${ip}`, 8, 10 * 60_000)) {
    return NextResponse.json({ ok: false, error: MESSAGES.tooMany }, { status: 429, headers: NO_STORE });
  }

  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  // Honeypot: a hidden field only bots fill.
  if (!body || body.website) {
    return NextResponse.json({ ok: false, error: MESSAGES.invalid }, { status: 400, headers: NO_STORE });
  }
  const email = typeof body.email === 'string' ? normalizeEmail(body.email) : '';
  if (!isEmailAddress(email)) {
    return NextResponse.json({ ok: false, error: MESSAGES.invalid, field: 'email' }, { status: 400, headers: NO_STORE });
  }
  if (isRateLimited(`kelas-masuk-email:${email}`, 4, 10 * 60_000)) {
    return NextResponse.json({ ok: false, error: MESSAGES.tooMany }, { status: 429, headers: NO_STORE });
  }

  const secret = process.env.MEMBER_SESSION_SECRET;
  if (!secret || !isMemberLoginConfigured() || !isAccessConfigured()) {
    console.error('Kelas Saya sign-in: not configured (session secret or access lookup missing)');
    return NextResponse.json({ ok: false, error: MESSAGES.down }, { status: 503, headers: NO_STORE });
  }

  const access = await getOwnedSlugs(email, { fresh: true });
  if (access.state !== 'ok') {
    console.error('Kelas Saya sign-in: class lookup unavailable');
    return NextResponse.json({ ok: false, error: MESSAGES.down }, { status: 503, headers: NO_STORE });
  }
  if (access.slugs.length === 0) {
    return NextResponse.json({ ok: false, error: MESSAGES.notFound, field: 'email' }, { status: 404, headers: NO_STORE });
  }

  const origin = isProduction() ? SITE_URL : req.nextUrl.origin;
  const kelas = isClassSlug(body.kelas) ? `&kelas=${body.kelas}` : '';
  const link = `${origin}/api/belajar/link?t=${await sealToken(email, 'link', secret)}${kelas}`;

  // Preview with mock access: no email goes out; the page shows the link instead.
  if (mockSlugs()) {
    return NextResponse.json({ ok: true, previewLink: link }, { headers: NO_STORE });
  }

  if (!isResendConfigured()) {
    console.error('Kelas Saya sign-in: RESEND_API_KEY missing');
    return NextResponse.json({ ok: false, error: MESSAGES.down }, { status: 503, headers: NO_STORE });
  }
  const { subject, html, text } = buildLoginEmail(link);
  const { error } = await resend.emails.send({ from: FROM_ADDRESS, replyTo: REPLY_TO_ADDRESS, to: [email], subject, html, text });
  if (error) {
    // Resend's own reason (quota, revoked key, unverified domain...), never the
    // buyer's address: without it a failed send is invisible in the logs.
    console.error(`Kelas Saya sign-in email failed: ${error.statusCode ?? '-'} ${error.name}: ${error.message}`);
    return NextResponse.json({ ok: false, error: MESSAGES.down }, { status: 502, headers: NO_STORE });
  }
  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}
