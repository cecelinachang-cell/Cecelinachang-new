import { NextRequest, NextResponse } from 'next/server';
import { MEMBER_COOKIE } from '@/lib/members/token';

/** POST /api/belajar/keluar: signs this phone out of "Kelas Saya". */
export async function POST(req: NextRequest) {
  const res = NextResponse.redirect(new URL('/belajar', req.url), 303);
  res.cookies.set(MEMBER_COOKIE, '', { httpOnly: true, sameSite: 'lax', path: '/', maxAge: 0 });
  return res;
}
