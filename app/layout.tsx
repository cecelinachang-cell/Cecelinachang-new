import type {Metadata, Viewport} from 'next';
import { Atkinson_Hyperlegible_Next } from 'next/font/google';
import './globals.css';
import { SiteHeader } from '@/components/site/SiteHeader';
import { SiteFooter } from '@/components/site/SiteFooter';
import { isMemberLoginConfigured } from '@/lib/members/session';
import { AuthProvider } from '@/context/AuthContext';
import { Pixels } from '@/components/Pixels';
import { MotionProvider } from '@/components/MotionProvider';
import { getSettingRows } from '@/lib/settings';
import { SITE_URL } from '@/lib/links';
import { STORE } from '@/lib/localStore';
import { DEFAULT_OG_IMAGE } from '@/lib/seo';

// One family for the whole site: Atkinson Hyperlegible Next, drawn by the
// Braille Institute so letters that look alike (I l 1, O 0, rn m) stay
// apart for older and low-vision readers.
const atkinson = Atkinson_Hyperlegible_Next({
  subsets: ['latin'],
  variable: '--font-atkinson',
  display: 'swap',
});

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#13294B',
};

export async function generateMetadata(): Promise<Metadata> {
  let title = 'Cece Lina Chang: Kelas Masak & Baking Online';
  let description = 'Kelas masak & baking online bareng Cece Lina Chang: bakso, dimsum, lapis legit, ogura. Video step-by-step, akses seumur hidup. Toko Signora di Tangerang.';
  let ogImage = DEFAULT_OG_IMAGE;

  try {
    const settings = await getSettingRows(['general', 'hero_image']);
    const general = settings?.find(s => s.id === 'general');
    const heroImage = settings?.find(s => s.id === 'hero_image');

    if (general) {
      if (general.title) title = general.title;
      if (general.description) description = general.description;
      // We could use general.logo_url for ogImage, but hero_image is more suitable
    }
    if (heroImage && heroImage.logo_url) {
      ogImage = heroImage.logo_url;
    }
  } catch (error: any) {
    console.error('Error fetching metadata settings:', error?.message || error);
  }

  // Meta domain verification. The code is set later as a Vercel env var (or
  // verified by DNS TXT instead), so emit the tag only when it exists.
  const fbDomainVerification = process.env.NEXT_PUBLIC_FB_DOMAIN_VERIFICATION;

  return {
    metadataBase: new URL(SITE_URL),
    title,
    description,
    keywords: ['kelas masak online', 'kelas bakso online', 'kursus baking online', 'kelas masak tangerang', 'alat masak Signora', 'Cece Lina Chang'],
    alternates: {
      canonical: '/',
    },
    openGraph: {
      title,
      description,
      url: SITE_URL,
      siteName: 'Cece Lina Chang',
      images: [
        {
          url: ogImage,
          width: 1200,
          height: 630,
          alt: 'Kelas masak & baking Cece Lina Chang',
        },
      ],
      locale: 'id_ID',
      type: 'website',
    },
    icons: {
      // Google picks the search-result favicon from these. It wants a square
      // that is a multiple of 48px, so /icon-48.png and /icon-96.png exist
      // purely for the crawler; browsers keep using the .ico and the big PNGs.
      icon: [
        { url: '/favicon.ico', sizes: '16x16 32x32 48x48 96x96' },
        { url: '/icon-48.png', type: 'image/png', sizes: '48x48' },
        { url: '/icon-96.png', type: 'image/png', sizes: '96x96' },
        { url: '/icon-192.png', type: 'image/png', sizes: '192x192' },
        { url: '/icon.png', type: 'image/png', sizes: '512x512' },
      ],
      apple: [{ url: '/apple-icon.png', sizes: '180x180' }],
    },
    manifest: '/site.webmanifest',
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [ogImage],
    },
    ...(fbDomainVerification ? { other: { 'facebook-domain-verification': fbDomainVerification } } : {}),
  };
}

const jsonLd = {
  '@context': 'https://schema.org',
  '@type': 'Organization',
  name: STORE.brand,
  description: 'Kelas masak dan toko peralatan masak Signora di Kota Tangerang. Belajar dari rumah, atau lihat unitnya di toko.',
  url: SITE_URL,
  logo: 'https://i.postimg.cc/tCXKbMWY/image.png',
  telephone: STORE.telephone,
  address: {
    '@type': 'PostalAddress',
    streetAddress: STORE.street,
    addressLocality: STORE.locality,
    addressRegion: STORE.region,
    postalCode: STORE.postalCode,
    addressCountry: STORE.country,
  },
  areaServed: 'Tangerang',
  sameAs: [STORE.instagram, STORE.tiktok],
};

export default function RootLayout({children}: {children: React.ReactNode}) {
  return (
    <html lang="id" className={atkinson.variable}>
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      </head>
      <body className="font-sans bg-paper text-ink text-base min-h-screen flex flex-col antialiased" suppressHydrationWarning>
        <AuthProvider>
          <MotionProvider>
            <Pixels />
            <SiteHeader showMembers={isMemberLoginConfigured()} />
            <main className="flex-grow">
              {children}
            </main>
            <SiteFooter showMembers={isMemberLoginConfigured()} />
          </MotionProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
