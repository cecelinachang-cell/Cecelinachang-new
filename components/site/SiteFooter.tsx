import Link from 'next/link';
import { MessageCircle } from 'lucide-react';
import { FACEBOOK_URL, SHOPEE_SHOP_URL, waLink } from '@/lib/links';
import { STORE } from '@/lib/localStore';

/**
 * The bottom of every page: help first (a named person on WhatsApp), then
 * plain worded links. Every link is a word, never an icon alone, and every
 * link is underlined so it reads as a link.
 */
const footLink = 'text-white underline decoration-2 underline-offset-[0.2em] hover:decoration-[3px]';

export function SiteFooter({ showMembers = true }: { showMembers?: boolean }) {
  return (
    <footer data-site-chrome className="mt-auto bg-ink text-white">
      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-12">
        <div className="rounded-[18px] border-[3px] border-white/80 p-4 sm:p-6">
          <h2 className="text-2xl font-extrabold leading-tight">Ada yang mau ditanyakan?</h2>
          <p className="mt-2 text-lg leading-relaxed text-white/90">
            Chat Cece di WhatsApp <span className="inline-block">{STORE.phoneDisplay}</span>. Tulis saja pertanyaannya, seperti chat biasa.
          </p>
          <a
            href={waLink('Halo Cece, saya mau tanya.\n\nNama saya: ')}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-secondary mt-4 w-full sm:w-auto"
          >
            <MessageCircle className="h-6 w-6 shrink-0" aria-hidden="true" />
            Tanya Cece di WhatsApp
          </a>
          <p className="mt-4 text-lg leading-relaxed text-white/90">
            Ada yang mengaku admin Cece?{' '}
            <Link href="/kontak#nomor-resmi" className={footLink}>Cek nomor resmi kami</Link>
          </p>
        </div>

        <div className="mt-10 grid gap-8 text-lg sm:grid-cols-3">
          <div>
            <h2 className="text-xl font-extrabold">Belajar</h2>
            <ul className="mt-3 space-y-3">
              <li><Link href="/kursus" className={footLink}>Semua kelas online</Link></li>
              {showMembers && <li><Link href="/belajar" className={footLink}>Kelas Saya (tonton video)</Link></li>}
              <li><Link href="/kelas-masak-tangerang" className={footLink}>Kelas langsung di Tangerang</Link></li>
              <li><Link href="/tentang" className={footLink}>Tentang Cece</Link></li>
            </ul>
          </div>
          <div>
            <h2 className="text-xl font-extrabold">Toko</h2>
            <ul className="mt-3 space-y-3">
              <li><Link href="/toko" className={footLink}>Alat masak dan baking</Link></li>
              <li><a href={STORE.mapsUrl} target="_blank" rel="noopener noreferrer" className={footLink}>Lihat lokasi toko di peta</a></li>
              <li><a href={SHOPEE_SHOP_URL} target="_blank" rel="noopener noreferrer" className={footLink}>Toko Shopee</a></li>
            </ul>
            <p className="mt-4 text-base leading-relaxed text-white/90">{STORE.addressLine}</p>
          </div>
          <div>
            <h2 className="text-xl font-extrabold">Ikuti Cece</h2>
            <ul className="mt-3 space-y-3">
              <li><a href={STORE.instagram} target="_blank" rel="noopener noreferrer" className={footLink}>Instagram @cecelinachang</a></li>
              <li><a href={STORE.tiktok} target="_blank" rel="noopener noreferrer" className={footLink}>TikTok @lina_chang2</a></li>
              <li><a href={FACEBOOK_URL} target="_blank" rel="noopener noreferrer" className={footLink}>Facebook</a></li>
              <li><Link href="/kontak" className={footLink}>Kontak dan email</Link></li>
            </ul>
          </div>
        </div>

        <div className="mt-10 border-t-2 border-white/20 pt-6 text-base leading-relaxed text-white/90">
          <ul className="flex flex-wrap gap-x-5 gap-y-3">
            <li><Link href="/kebijakan-privasi" className={footLink}>Kebijakan Privasi</Link></li>
            <li><Link href="/syarat-ketentuan" className={footLink}>Syarat dan Ketentuan</Link></li>
            <li><Link href="/syarat-ketentuan#refund" className={footLink}>Pengembalian dana</Link></li>
          </ul>
          <p className="mt-4">
            Website ini memakai cookie untuk mengukur iklan. Penjelasannya ada di{' '}
            <Link href="/kebijakan-privasi" className={footLink}>Kebijakan Privasi</Link>.
          </p>
          <p className="mt-2">&copy; {new Date().getFullYear()} Cece Lina Chang</p>
        </div>
      </div>
    </footer>
  );
}
