'use client';

import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { BookOpen, MessageCircle, PlayCircle, Store } from 'lucide-react';
import { waLink } from '@/lib/links';
import { trackConversion } from '@/lib/analytics';

/**
 * The shop sign at the top of every page: "Cece Lina Chang Kitchen", the
 * name on her product stickers (owner's pick, 12 Dec 2026), her real face,
 * and four menu words that are always visible. Older visitors find visible
 * menus far more often than ones hidden behind a menu icon (NN/g), and the
 * WhatsApp line sits in the menu so help is one tap away on every page.
 * Not sticky: on a phone a fixed bar takes a fifth of the screen.
 */
const NAV = [
  { href: '/kursus', label: 'Kelas', icon: BookOpen, match: ['/kursus', '/lp', '/daftar'] },
  { href: '/belajar', label: 'Kelas Saya', icon: PlayCircle, match: ['/belajar'] },
  { href: '/toko', label: 'Toko', icon: Store, match: ['/toko'] },
] as const;

export function SiteHeader({ showMembers = true }: { showMembers?: boolean }) {
  const pathname = usePathname() ?? '/';
  // Until the members area is set up in production, the menu has no
  // "Kelas Saya": classes still arrive through Google Drive there.
  const nav = showMembers ? NAV : NAV.filter((item) => item.href !== '/belajar');

  return (
    <header data-site-chrome className="bg-ink text-white">
      <div className="mx-auto max-w-5xl px-4 sm:px-6">
        <Link
          href="/"
          className="flex items-center justify-between gap-3 py-3 no-underline sm:py-4"
          aria-label="Cece Lina Chang Kitchen, ke halaman utama"
        >
          <span className="min-w-0 leading-none">
            <span className="block text-[1.6875rem] font-extrabold tracking-[-0.01em] sm:text-[2rem]">Cece Lina Chang</span>
            <span className="mt-1.5 block text-[0.9375rem] font-extrabold tracking-[0.32em] text-mie sm:text-base">KITCHEN</span>
          </span>
          <Image
            src="/images/cece-wajah.webp"
            alt=""
            width={56}
            height={56}
            priority
            className="h-[52px] w-[52px] shrink-0 rounded-xl border-2 border-mie object-cover sm:h-14 sm:w-14"
          />
        </Link>
      </div>

      <nav aria-label="Menu utama" className="border-t-2 border-white/15">
        <ul className={`mx-auto grid max-w-5xl sm:px-6 ${showMembers ? 'grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1fr)]' : 'grid-cols-4'}`}>
          {nav.map(({ href, label, icon: Icon, match }) => {
            const current = match.some((m) => pathname === m || pathname.startsWith(`${m}/`));
            return (
              <li key={href}>
                <Link
                  href={href}
                  aria-current={current ? 'page' : undefined}
                  className={`flex min-h-16 flex-col items-center justify-center gap-0.5 break-words px-1 py-2 text-center text-[1.0625rem] font-bold leading-tight no-underline ${
                    current ? 'bg-white text-ink' : 'text-white hover:bg-white/10'
                  }`}
                >
                  <Icon className="h-6 w-6 shrink-0" strokeWidth={2.25} aria-hidden="true" />
                  {label}
                </Link>
              </li>
            );
          })}
          <li>
            <a
              href={waLink('Halo Cece, saya mau tanya.\n\nNama saya: ')}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => trackConversion('whatsapp_open')}
              className="flex min-h-16 flex-col items-center justify-center gap-0.5 break-words px-1 py-2 text-center text-[1.0625rem] font-bold leading-tight text-white no-underline hover:bg-white/10"
            >
              <MessageCircle className="h-6 w-6 shrink-0" strokeWidth={2.25} aria-hidden="true" />
              Tanya
            </a>
          </li>
        </ul>
      </nav>
    </header>
  );
}
