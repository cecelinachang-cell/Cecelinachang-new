import { NextResponse, type NextRequest } from 'next/server';
import { ADMIN_COOKIE, verifySessionToken } from '@/lib/adminSession';
// Old landing pages. Since the Dec 2026 redesign every class has one page,
// /kursus/[slug]. /lp/[slug] (and its old test arms /b, /c, /v/...) send the
// visitor there with the whole query string, so ad tags (utm_*, fbclid) are
// kept. /lp/semua-kelas goes to the class list. Temporary (307) redirects,
// so the old pages can come back without browsers having cached the move.
function landingRedirect(request: NextRequest): NextResponse {
  const m = /^\/lp\/([^/]+)/.exec(request.nextUrl.pathname);
  const slug = m?.[1];
  const url = request.nextUrl.clone();
  url.pathname = !slug || slug === 'semua-kelas' ? '/kursus' : `/kursus/${slug}`;
  return NextResponse.redirect(url, 307);
}

// Server-side gate for the admin area. The /admin layout only redirects in
// client-side JS, which protects nothing against a direct request, so every
// admin page and admin API call is checked here against the signed session
// cookie (lib/adminSession.ts). The admin API routes check it again
// themselves, so a matcher change can't silently open them.
const PUBLIC_ADMIN_PATHS = new Set(['/admin/login', '/api/admin/login', '/api/admin/session']);

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Landing pages are public; never fall through to the admin gate below.
  if (pathname === '/lp' || pathname.startsWith('/lp/')) {
    return landingRedirect(request);
  }

  if (PUBLIC_ADMIN_PATHS.has(pathname)) {
    return NextResponse.next();
  }

  // Vercel Blob calls this route back after an upload, without the cookie; the
  // route verifies Blob's own signature instead (see app/api/admin/upload).
  if (pathname === '/api/admin/upload' && request.headers.has('x-vercel-signature')) {
    return NextResponse.next();
  }

  const token = request.cookies.get(ADMIN_COOKIE)?.value;
  if (await verifySessionToken(token, process.env.ADMIN_SESSION_SECRET)) {
    return NextResponse.next();
  }

  if (pathname.startsWith('/api/')) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  return NextResponse.redirect(new URL('/admin/login', request.url));
}

export const config = {
  matcher: ['/admin/:path*', '/api/admin/:path*', '/lp', '/lp/:path*'],
};
