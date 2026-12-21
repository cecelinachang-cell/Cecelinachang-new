'use client';

import Script from 'next/script';
import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { TIKTOK_PIXEL_ID, META_PIXEL_ID, CLARITY_PROJECT_ID, pixelsEnabled, clarityEnabled, trackPageView } from '@/lib/pixels';

/**
 * Loads the TikTok + Meta pixel scripts when their env IDs are set, and
 * fires a PageView on every client-side route change. Renders nothing
 * (and the scripts never load) when neither ID is configured, so this is
 * safe to always mount.
 */
export function Pixels() {
  const pathname = usePathname();
  const lastPathRef = useRef<string | null>(null);

  useEffect(() => {
    if (!(pixelsEnabled || clarityEnabled) || pathname?.startsWith('/admin')) return;
    if (lastPathRef.current === pathname) return;
    // On the initial mount the pixel scripts' own init call already fires the
    // first PageView in the browser; only its server copy is sent here.
    const firstLoad = lastPathRef.current === null;
    lastPathRef.current = pathname;
    trackPageView(firstLoad);
  }, [pathname]);

  // Admin pages are the owner, not a visitor: they were showing up as
  // PageViews in Events Manager. Skipped on a first load into /admin.
  if (!(pixelsEnabled || clarityEnabled) || pathname?.startsWith('/admin')) return null;

  return (
    <>
      {/* Not in the members area: Clarity records the screen, and those pages show
          the student's email. */}
      {clarityEnabled && !pathname?.startsWith('/belajar') && (
        <Script id="microsoft-clarity" strategy="afterInteractive">
          {`
            (function(c,l,a,r,i,t,y){
              c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};
              t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;
              y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);
            })(window,document,"clarity","script","${CLARITY_PROJECT_ID}");
          `}
        </Script>
      )}
      {TIKTOK_PIXEL_ID && (
        <Script id="tiktok-pixel" strategy="afterInteractive">
          {`
            !function (w, d, t) {
              w.TiktokAnalyticsObject=t;var ttq=w[t]=w[t]||[];ttq.methods=["page","track","identify","instances","debug","on","off","once","ready","alias","group","enableCookie","disableCookie","holdConsent","revokeConsent","grantConsent"],ttq.setAndDefer=function(t,e){t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}};for(var i=0;i<ttq.methods.length;i++)ttq.setAndDefer(ttq,ttq.methods[i]);ttq.instance=function(t){for(var e=ttq._i[t]||[],n=0;n<ttq.methods.length;n++)ttq.setAndDefer(e,ttq.methods[n]);return e},ttq.load=function(e,n){var i="https://analytics.tiktok.com/i18n/pixel/events.js",o=n&&n.partner;ttq._i=ttq._i||{},ttq._i[e]=[],ttq._i[e]._u=i,ttq._t=ttq._t||{},ttq._t[e]=+new Date,ttq._o=ttq._o||{},ttq._o[e]=n||{};var a=d.createElement("script");a.type="text/javascript",a.async=!0,a.src=i+"?sdkid="+e+"&lib="+t;var s=d.getElementsByTagName("script")[0];s.parentNode.insertBefore(a,s)};
              ttq.load('${TIKTOK_PIXEL_ID}');
              ttq.page();
            }(window, document, 'ttq');
          `}
        </Script>
      )}
      {META_PIXEL_ID && (
        <Script id="meta-pixel" strategy="afterInteractive">
          {`
            !function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');
            fbq('init', '${META_PIXEL_ID}');
            window.__pageViewId=window.__pageViewId||(window.crypto&&crypto.randomUUID?crypto.randomUUID():'e'+Date.now().toString(36)+Math.random().toString(36).slice(2,12));
            fbq('track', 'PageView', {}, {eventID: window.__pageViewId});
          `}
        </Script>
      )}
      {META_PIXEL_ID && (
        // Meta's own snippet ships this fallback: it records the PageView when
        // JavaScript never runs (ad-blockers, in-app browsers with scripting
        // off). next/image can't be used inside <noscript>.
        <noscript>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            height="1"
            width="1"
            style={{ display: 'none' }}
            alt=""
            src={`https://www.facebook.com/tr?id=${META_PIXEL_ID}&ev=PageView&noscript=1`}
          />
        </noscript>
      )}
    </>
  );
}
