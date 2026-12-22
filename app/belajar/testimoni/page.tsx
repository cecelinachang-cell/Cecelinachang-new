import Link from 'next/link';
import { MembersHeader } from '@/components/members/MembersHeader';
import { SignInForm } from '@/components/members/SignInForm';
import { StoryForm } from '@/components/members/StoryForm';
import { h2, quietButton } from '@/components/members/styles';
import { getAllCourses } from '@/lib/courses';
import { getOwnedSlugs } from '@/lib/members/access';
import { ownedClasses } from '@/lib/members/classes';
import { getMemberEmail } from '@/lib/members/session';
import { giftFor, storyGiftOf } from '@/lib/testimoni';
import { cn } from '@/lib/utils';

export const dynamic = 'force-dynamic';

const classTitle = (title: string) => `Kelas ${title.replace(/^kelas\s+/i, '')}`;

/** "Kirim cerita": a buyer's story with a photo, thanked with one free class (lib/testimoni.ts). */
export default async function TestimoniPage() {
  const email = await getMemberEmail();
  if (!email) {
    return (
      <div className="min-h-screen pb-16">
        <MembersHeader title="Kirim Cerita, Dapat Kelas Gratis" backHref="/belajar" backLabel="Kelas Saya" />
        <main className="px-4 pt-6 sm:px-6 sm:pt-8">
          <div className="mx-auto max-w-xl">
            <p className="mb-8 text-xl leading-relaxed">Masuk dulu dengan email yang kamu pakai waktu membeli kelas.</p>
            <SignInForm />
          </div>
        </main>
      </div>
    );
  }

  const [access, courses] = await Promise.all([getOwnedSlugs(email), getAllCourses()]);
  const owned = access.state === 'ok' ? ownedClasses(courses, access.slugs) : [];
  const already = owned.length ? await storyGiftOf(email).catch(() => ({ sent: false, giftSlug: null })) : { sent: false, giftSlug: null };
  const giftSlug = access.state === 'ok' && !already.sent ? giftFor(access.slugs) : null;
  const gift = giftSlug ? courses.find((c) => c.slug === giftSlug) : null;

  return (
    <div className="min-h-screen pb-16">
      <MembersHeader
        title={gift ? 'Kirim Cerita, Dapat Kelas Gratis' : 'Kirim Cerita'}
        backHref="/belajar"
        backLabel="Kelas Saya"
        signedInAs={email}
      />
      <main className="px-4 pt-6 sm:px-6 sm:pt-8">
        <div className="mx-auto max-w-xl">
          {owned.length === 0 ? (
            <section>
              <h2 className={h2}>Belum ada kelas di email ini</h2>
              <p className="mt-3 text-xl leading-relaxed">Cerita bisa dikirim dari email yang dipakai waktu membeli kelas.</p>
              <Link href="/belajar" className={cn(quietButton, 'mt-5')}>
                Kembali ke Kelas Saya
              </Link>
            </section>
          ) : (
            <>
              {already.sent && (
                <p className="mb-8 rounded-xl bg-band p-4 text-xl leading-relaxed">
                  Ceritamu sudah sampai ke Cece, terima kasih. Mau kirim cerita lain? Boleh, isi lagi di bawah.
                </p>
              )}
              <StoryForm
                options={owned.map((c) => ({
                  slug: c.slug,
                  title: classTitle(c.title),
                }))}
                giftTitle={gift ? classTitle(gift.title) : null}
                giftPrice={gift?.price ?? null}
              />
            </>
          )}
        </div>
      </main>
    </div>
  );
}
