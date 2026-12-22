import Image from 'next/image';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ExternalLink, FileText, Maximize, MessageCircle, Play } from 'lucide-react';
import { loadCaptions } from '@/app/data/captions';
import { classFilesFor } from '@/app/data/class-files';
import { ClassPrice, MEMBER_PRICE_NOTE } from '@/components/members/ClassPrice';
import { ClassPlayer, type PlayableVideo } from '@/components/members/ClassPlayer';
import { MembersHeader } from '@/components/members/MembersHeader';
import { h2, quietButton, textLink } from '@/components/members/styles';
import { getAllCourses } from '@/lib/courses';
import { getOwnedSlugs } from '@/lib/members/access';
import { otherClasses, videosFor } from '@/lib/members/classes';
import { playbackTokens } from '@/lib/members/mux';
import { memberPrices } from '@/lib/members/offer';
import { getMemberEmail } from '@/lib/members/session';
import { isClassSlug } from '@/lib/members/signIn';
import { pitchLine } from '@/lib/ownCheckout';
import { waLink } from '@/lib/links';
import { cn } from '@/lib/utils';

export const dynamic = 'force-dynamic';

/**
 * One class: the video first, then how to watch, then one next class to
 * consider, then help. Only a signed-in buyer who owns the class gets here.
 */
export default async function ClassPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const email = await getMemberEmail();
  // The class stays in the address, so signing in (or "Cek lagi") comes back to it.
  const list = isClassSlug(slug) ? `/belajar?kelas=${slug}` : '/belajar';
  if (!email) redirect(list);

  const [access, courses] = await Promise.all([getOwnedSlugs(email), getAllCourses()]);
  if (access.state !== 'ok' || !access.slugs.includes(slug)) redirect(list);
  const course = courses.find((c) => c.slug === slug);
  if (!course) redirect('/belajar');

  const { videos, mock } = videosFor(slug);
  const playable: PlayableVideo[] = [];
  for (const v of videos) {
    const { captions, ...rest } = v;
    const cues = await loadCaptions(captions);
    if (mock) {
      playable.push({ ...rest, cues });
      continue;
    }
    const tokens = playbackTokens(v.playbackId);
    if (tokens) playable.push({ ...rest, cues, tokens });
  }

  const files = classFilesFor(slug);
  const next = otherClasses(courses, access.slugs, slug)[0];
  const member = next ? (await memberPrices([next.slug], slug))[next.slug] : undefined;
  const ask = waLink(`Halo Cece, saya mau tanya soal ${course.title}.`);

  return (
    <div className="min-h-screen pb-16">
      <MembersHeader title={course.title} backHref="/belajar" backLabel="Kelas Saya" />
      <main className="px-4 pt-6 sm:px-6 sm:pt-8">
        <div className="mx-auto max-w-xl">
          {playable.length > 0 ? (
            <>
              <ClassPlayer classTitle={course.title} videos={playable} />
              {mock && <p className="mt-2 text-base text-steel">Preview: video contoh, bukan video kelas.</p>}
              <ul className="mt-5 space-y-3 text-lg leading-snug">
                <li className="flex items-start gap-3">
                  <Play className="mt-0.5 h-6 w-6 shrink-0 text-ink" aria-hidden="true" />
                  <span>Ketuk tombol putar di tengah video untuk mulai.</span>
                </li>
                <li className="flex items-start gap-3">
                  <Maximize className="mt-0.5 h-6 w-6 shrink-0 text-ink" aria-hidden="true" />
                  <span>Ketuk tanda kotak di pojok kanan bawah video supaya layarnya penuh.</span>
                </li>
              </ul>
            </>
          ) : (
            <section>
              <h2 className={h2}>Video kelas ini sedang dipindahkan ke website</h2>
              <p className="mt-3 text-xl leading-relaxed">
                Sementara ini, tonton di Google Drive. Buka dengan Gmail yang sama: {email}.
              </p>
              <a href="https://drive.google.com/drive/shared-with-me" target="_blank" rel="noopener noreferrer" className={cn(quietButton, 'mt-5')}>
                <ExternalLink className="h-5 w-5 shrink-0" aria-hidden="true" />
                Buka Google Drive
              </a>
            </section>
          )}

          {files.length > 0 && (
            <section aria-labelledby="bahan-cetak" className="mt-10">
              <h2 id="bahan-cetak" className={h2}>
                Bahan untuk dicetak
              </h2>
              <ul className="mt-4 space-y-4">
                {files.map((f) => (
                  <li key={f.file}>
                    <a
                      href={`/api/belajar/berkas/${slug}/${f.file}`}
                      target="_blank"
                      rel="noopener"
                      className={quietButton}
                    >
                      <FileText className="h-5 w-5 shrink-0" aria-hidden="true" />
                      {f.label} (PDF)
                    </a>
                    <p className="mt-2 text-lg leading-snug text-steel">{f.note}</p>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <a
            href={ask}
            target="_blank"
            rel="noopener noreferrer"
            className={cn('tap-target mt-6 inline-flex min-h-12 items-center gap-2', textLink)}
          >
            <MessageCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
            Ada pertanyaan soal resep ini? Tanya Cece lewat WhatsApp
          </a>

          {next && (
            <section aria-labelledby="kelas-berikutnya" className="mt-12 border-t-2 border-steel-line pt-8">
              <h2 id="kelas-berikutnya" className={h2}>
                Sudah selesai? Lanjut belajar ini
              </h2>
              <div className="mt-4 flex items-start gap-4">
                <Image src={next.imageUrl} alt="" width={112} height={112} className="h-24 w-24 shrink-0 rounded-xl object-cover sm:h-28 sm:w-28" />
                <div className="min-w-0">
                  <h3 className="font-display text-xl font-extrabold leading-tight tracking-[-0.01em] text-balance">{next.title}</h3>
                  <ClassPrice price={next.price} duration={next.duration} member={member} />
                </div>
              </div>
              {pitchLine(next.description) && <p className="mt-3 text-lg leading-relaxed">{pitchLine(next.description)}</p>}
              {member && <p className="mt-3 text-lg leading-relaxed">{MEMBER_PRICE_NOTE}</p>}
              <Link
                prefetch={false}
                href={member?.href ?? `/kursus/${next.slug}?utm_source=kelas-saya&utm_medium=members&utm_content=${slug}`}
                className={cn(quietButton, 'mt-5')}
              >
                {member ? 'Daftar kelas ini' : 'Lihat kelasnya'}
              </Link>
            </section>
          )}
        </div>
      </main>
    </div>
  );
}
