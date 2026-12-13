import { NextResponse, type NextRequest } from 'next/server';
import { ADMIN_COOKIE, verifySessionToken } from '@/lib/adminSession';
import { getLandingCopy, hasPlainPage } from '@/app/data/landing-pages';
import { matchAdVariant } from '@/lib/adVariant';
import { PAGE_TEST_COOKIE, PAGE_TEST_MAX_AGE, choosePageArm, isPageTestOn } from '@/lib/pageTest';

// Old landing pages. Since the Dec 2026 redesign every class has one page,
// /kursus/[slug]. /lp/[slug] (and its old test arms /b, /c, /v/...) send the
// visitor there with the whole query string, so ad tags (utm_*, fbclid) are
// kept. /lp/semua-kelas goes to the class list. Temporary (307) redirects,
// so the old pages can come back without browsers having cached the move.
//
// Exception, the page test (lib/pageTest.ts): for a class in the test, half
// the visitors to /lp/[slug] are dealt "lama" and see the old plain page by
// rewrite, so the address bar and the ad tags stay on /lp/[slug]. The other
// half ("baru") get the redirect above, unchanged.
function landingRedirect(request: NextRequest): NextResponse {
  const { pathname, searchParams } = request.nextUrl;
  const exact = /^\/lp\/([^/]+)\/?$/.exec(pathname)?.[1];
  const copy = exact && isPageTestOn(exact) ? getLandingCopy(exact) : undefined;
  if (exact && copy && hasPlainPage(copy)) {
    const { arm, fresh } = choosePageArm(searchParams.get('lp'), request.cookies.get(PAGE_TEST_COOKIE)?.value);
    let response: NextResponse;
    if (arm === 'lama') {
      const key = matchAdVariant(copy.adVariants, searchParams.get('utm_content'));
      const url = request.nextUrl.clone();
      url.pathname = key ? `/lp/${exact}/c/v/${key}` : `/lp/${exact}/c`;
      response = NextResponse.rewrite(url);
    } else {
      const url = request.nextUrl.clone();
      url.pathname = `/kursus/${exact}`;
      response = NextResponse.redirect(url, 307);
    }
    if (fresh) {
      response.cookies.set(PAGE_TEST_COOKIE, arm, { maxAge: PAGE_TEST_MAX_AGE, path: '/', sameSite: 'lax' });
    }
    return response;
  }

  const m = /^\/lp\/([^/]+)/.exec(pathname);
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
