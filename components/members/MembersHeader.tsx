import Link from 'next/link';
import { ChevronLeft } from 'lucide-react';

/** The title plate at the top of every "Kelas Saya" screen, under the site header. */
export function MembersHeader({
  title,
  backHref,
  backLabel,
  signedInAs,
}: {
  title: string;
  backHref?: string;
  backLabel?: string;
  signedInAs?: string;
}) {
  return (
    <header className="border-b-[3px] border-ink bg-band px-4 pb-6 pt-4 sm:px-6 sm:pb-8 sm:pt-6">
      <div className="mx-auto max-w-xl">
        {backHref && (
          <Link href={backHref} className="link -ml-1 inline-flex min-h-12 items-center gap-1 text-lg">
            <ChevronLeft className="h-6 w-6" aria-hidden="true" />
            {backLabel ?? 'Kembali'}
          </Link>
        )}
        <h1 className="mt-1 text-[2rem] font-extrabold leading-[1.15] tracking-[-0.015em] text-balance sm:text-4xl">{title}</h1>
        {signedInAs && (
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-lg text-ink-soft">
            <span>Masuk sebagai <strong className="block [overflow-wrap:anywhere]">{signedInAs}</strong></span>
            <form action="/api/belajar/keluar" method="post">
              <button type="submit" className="link min-h-12">
                Keluar
              </button>
            </form>
          </div>
        )}
      </div>
    </header>
  );
}
