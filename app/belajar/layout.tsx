import type { Metadata } from 'next';

// "Kelas Saya" keeps the site header and footer: older buyers need to see
// where they are and reach WhatsApp help from every page.
export default function BelajarLayout({ children }: { children: React.ReactNode }) {
  return children;
}

export const metadata: Metadata = {
  title: 'Kelas Saya',
  // Private pages for buyers; nothing here belongs in search results.
  robots: { index: false, follow: false, googleBot: { index: false, follow: false } },
};
