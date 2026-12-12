/**
 * Google refuses sign-in inside apps' built-in browsers ("disallowed_useragent"):
 * Facebook, Instagram, LINE, WeChat, and any Android WebView. On iPhone, an
 * in-app browser drops the "Safari/" token. Buyers who open the site from
 * these get the email link instead of a button that would fail. The order
 * page uses it too: downloads (the QRIS picture) rarely work in these browsers.
 */
export function isInAppBrowser(userAgent: string | null | undefined): boolean {
  const ua = userAgent ?? '';
  if (/FBAN|FBAV|FB_IAB|FBIOS|Instagram|Line\/|MicroMessenger|TikTok|musical_ly|BytedanceWebview|; wv\)/i.test(ua)) return true;
  if (/iPhone|iPad|iPod/.test(ua) && !/Safari\//.test(ua)) return true;
  return false;
}
