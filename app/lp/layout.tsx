// Pages that use this layout (/daftar, and /lp before it redirects) are
// exit-free: the site header and footer (each marked data-site-chrome) are
// hidden. A server-rendered <style> means nothing flashes before hydration.
//
// Plain <style> on purpose, with no href/precedence: React 19 hoists those as
// resources that can outlive this layout, which would keep the chrome hidden
// after a client-side navigation away.
export default function LandingLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <style>{'[data-site-chrome]{display:none!important}'}</style>
      <div className="bg-paper text-ink">{children}</div>
    </>
  );
}
