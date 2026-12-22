import Image from 'next/image';
import Link from 'next/link';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { Gift, MessageCircle, PlayCircle } from 'lucide-react';
import { ClassPrice, MEMBER_PRICE_NOTE } from '@/components/members/ClassPrice';
import { MembersHeader } from '@/components/members/MembersHeader';
import { SignInForm } from '@/components/members/SignInForm';
import { h2, primaryButton, quietButton, textLink } from '@/components/members/styles';
import { getAllCourses } from '@/lib/courses';
import { getOwnedSlugs } from '@/lib/members/access';
import { isGoogleSignInConfigured, isInAppBrowser } from '@/lib/members/google';
import { otherClasses, ownedClasses } from '@/lib/members/classes';
import { memberPrices } from '@/lib/members/offer';
import { getMemberEmail } from '@/lib/members/session';
import { isClassSlug } from '@/lib/members/signIn';
import { waLink } from '@/lib/links';
import { pitchLine } from '@/lib/ownCheckout';
import { giftFor, storyGiftOf } from '@/lib/testimoni';
import { cn } from '@/lib/utils';

export const dynamic = 'force-dynamic';

const offerHref = (slug: string) => `/kursus/${slug}?utm_source=kelas-saya&utm_medium=members&utm_content=daftar`;

/**
 * "Kelas Saya": the signed-out buyer sees one field to get a sign-in link;
 * the signed-in buyer sees their classes, then Cece's other classes.
 */
export default async function KelasSayaPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const email = await getMemberEmail();
  // Set when they came for one class: from Lynk's receipt, an old link or /belajar/<slug>.
  const wanted = isClassSlug(params.kelas) ? params.kelas : undefined;

  if (!email) {
    const googleReady = isGoogleSignInConfigured();
    const inApp = isInAppBrowser((await headers()).get('user-agent'));
    const wantedTitle = wanted ? (await getAllCourses()).find((c) => c.slug === wanted)?.title : undefined;
    return (
      <div className="min-h-screen pb-16">
        <MembersHeader title="Kelas Saya" />
        <main className="px-4 pt-6 sm:px-6 sm:pt-8">
          <div className="mx-auto max-w-xl">
            <p className="mb-8 text-xl leading-relaxed">
              {wantedTitle
                ? `${wantedTitle} ditonton di sini, di website Cece. Cukup masuk sekali, HP ini akan tetap masuk selama 6 bulan.`
                : 'Tonton kelas yang sudah kamu beli, langsung di sini.'}
            </p>
            <SignInForm
              linkExpired={params.link === 'habis'}
              googleHref={googleReady && !inApp ? '/api/belajar/google' : undefined}
              googleInAppNote={googleReady && inApp}
              notice={typeof params.masuk === 'string' ? params.masuk : undefined}
              kelas={wantedTitle ? wanted : undefined}
            />
          </div>
        </main>
      </div>
    );
  }

  // "Cek lagi" skips the 5-minute cache of the Drive check (when that is set up).
  // Every load also asks Lynk about this buyer's unpaid orders, so someone who
  // paid and closed the page finds the class here.
  const [access, courses] = await Promise.all([getOwnedSlugs(email, { fresh: params.cek === '1' }), getAllCourses()]);
  const owned = access.state === 'ok' ? ownedClasses(courses, access.slugs) : [];
  if (wanted && owned.some((c) => c.slug === wanted)) redirect(`/belajar/${wanted}`);
  const others = access.state === 'ok' ? otherClasses(courses, access.slugs, owned[0]?.slug, wanted).slice(0, 3) : [];
  // One next class gets a card of its own; the member price is only for someone who owns a class.
  const next = owned.length > 0 ? others[0] : undefined;
  // They came for a class this email does not have (yet): say so, with the way to it.
  const missing = wanted && owned.length > 0 ? courses.find((c) => c.slug === wanted) : undefined;
  const rest = next ? others.slice(1) : others;
  const member = owned.length > 0 ? await memberPrices(others.map((c) => c.slug), 'daftar') : {};
  // The free class for a story: offered until this buyer has sent one, while a gift class is left to give.
  const storyGift =
    access.state === 'ok' && owned.length > 0 && giftFor(access.slugs) !== null
      ? !(await storyGiftOf(email).catch(() => ({ sent: true }))).sent
      : false;
  const help = (text: string) => (
    <a
      href={waLink('Halo Cece, saya mau tanya soal kelas saya di website.')}
      target="_blank"
      rel="noopener noreferrer"
      className={cn('tap-target inline-flex min-h-12 items-center gap-2', textLink)}
    >
      <MessageCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
      {text}
    </a>
  );

  return (
    <div className="min-h-screen pb-16">
      <MembersHeader title="Kelas Saya" signedInAs={email} />
      <main className="px-4 pt-6 sm:px-6 sm:pt-8">
        <div className="mx-auto max-w-xl">
          {access.state !== 'ok' ? (
            <section>
              <h2 className={h2}>Daftar kelas belum bisa dimuat</h2>
              <p className="mt-3 text-xl leading-relaxed">Coba buka lagi halaman ini beberapa menit lagi.</p>
              <Link href="/belajar" prefetch={false} className={cn(quietButton, 'mt-5')}>
                Muat ulang
              </Link>
              <div className="mt-5">{help('Masih belum bisa? Tanya Cece lewat WhatsApp')}</div>
            </section>
          ) : owned.length === 0 ? (
            <section>
              <h2 className={h2}>Belum ada kelas di email ini</h2>
              <p className="mt-3 text-xl leading-relaxed">
                Kelas terdaftar di email yang kamu tulis waktu membeli. Kalau kamu pakai email lain, keluar dulu lalu masuk dengan email itu.
              </p>
              <p className="mt-3 text-xl leading-relaxed">Baru saja bayar? Tunggu sebentar, lalu ketuk Cek lagi.</p>
              <Link href={wanted ? `/belajar?cek=1&kelas=${wanted}` : '/belajar?cek=1'} prefetch={false} className={cn(quietButton, 'mt-5')}>
                Cek lagi
              </Link>
              <p className="mt-8 border-t-2 border-steel-line pt-5 text-xl leading-relaxed">
                Kelasmu dulu dikirim lewat Google Drive? Sekarang ditonton di sini. Keluar, lalu masuk dengan Gmail yang kamu pakai waktu itu. Kalau belum muncul juga, kabari Cece, nanti dibukakan di sini.
              </p>
              <div className="mt-5">{help('Sudah beli tapi tidak muncul? Tanya Cece lewat WhatsApp')}</div>
            </section>
          ) : (
            <section aria-labelledby="kelas-kamu">
              {missing && (
                <div role="status" className="mb-10 rounded-xl border-2 border-ink bg-white p-5">
                  <h2 className="text-xl font-extrabold leading-snug">{missing.title} belum ada di email ini</h2>
                  <p className="mt-2 text-lg leading-relaxed">
                    Baru saja bayar? Tunggu sebentar, lalu ketuk Cek lagi. Membeli dengan email lain? Ketuk Keluar di atas, lalu masuk dengan email itu.
                  </p>
                  <Link href={`/belajar?cek=1&kelas=${missing.slug}`} prefetch={false} className={cn(quietButton, 'mt-4')}>
                    Cek lagi
                  </Link>
                </div>
              )}
              <h2 id="kelas-kamu" className={h2}>
                {owned.length === 1 ? 'Kelas kamu' : `${owned.length} kelas kamu`}
              </h2>
              <ul className="mt-4 divide-y-2 divide-steel-line border-y-2 border-steel-line">
                {owned.map((course) => (
                  <li key={course.slug} className="py-5">
                    <div className="flex items-start gap-4">
                      <Image
                        src={course.imageUrl}
                        alt=""
                        width={112}
                        height={112}
                        className="h-24 w-24 shrink-0 rounded-[10px] border-2 border-ink object-cover sm:h-28 sm:w-28"
                      />
                      <div className="min-w-0">
                        <h3 className="font-display text-xl font-extrabold leading-tight tracking-[-0.01em] text-balance">{course.title}</h3>
                        <p className="mt-1 text-lg text-steel">Video {course.duration}</p>
                      </div>
                    </div>
                    {/* One green button per screen: with several classes, each is a navy plate. */}
                    <Link href={`/belajar/${course.slug}`} className={cn(owned.length === 1 ? primaryButton : quietButton, 'mt-4')}>
                      <PlayCircle className="h-6 w-6 shrink-0" aria-hidden="true" />
                      Tonton kelas
                    </Link>
                  </li>
                ))}
              </ul>
              <div className="mt-5">{help('Ada pertanyaan soal resep? Tanya Cece lewat WhatsApp')}</div>
              {storyGift && (
                <div className="mt-10 rounded-xl border-2 border-ink bg-white p-5">
                  <h2 className="flex items-center gap-2 text-xl font-extrabold">
                    <Gift className="h-6 w-6 shrink-0" aria-hidden="true" />
                    Sudah pernah masak dari kelas ini?
                  </h2>
                  <p className="mt-2 text-lg leading-relaxed">Kirim satu foto masakanmu dan ceritakan hasilnya. Cece kasih satu kelas lagi, gratis.</p>
                  <Link href="/belajar/testimoni" className={cn(quietButton, 'mt-4')}>
                    Kirim Cerita
                  </Link>
                </div>
              )}
            </section>
          )}

          {next && (
            <section aria-labelledby="kelas-berikutnya" className="mt-14">
              <h2 id="kelas-berikutnya" className={h2}>
                Lanjut ke kelas berikutnya
              </h2>
              <div className="mt-4 rounded-xl border-2 border-ink bg-white p-5">
                <div className="flex items-start gap-4">
                  <Image
                    src={next.imageUrl}
                    alt=""
                    width={112}
                    height={112}
                    className="h-24 w-24 shrink-0 rounded-[10px] border-2 border-ink object-cover sm:h-28 sm:w-28"
                  />
                  <div className="min-w-0">
                    <h3 className="font-display text-xl font-extrabold leading-tight tracking-[-0.01em] text-balance">{next.title}</h3>
                    <ClassPrice price={next.price} duration={next.duration} member={member[next.slug]} />
                  </div>
                </div>
                {pitchLine(next.description) && <p className="mt-4 text-lg leading-relaxed">{pitchLine(next.description)}</p>}
                {member[next.slug] && <p className="mt-3 text-lg leading-relaxed">{MEMBER_PRICE_NOTE}</p>}
                <Link href={member[next.slug]?.href ?? offerHref(next.slug)} prefetch={false} className={cn(quietButton, 'mt-5')}>
                  {member[next.slug] ? 'Daftar kelas ini' : 'Lihat kelasnya'}
                </Link>
              </div>
            </section>
          )}

          {rest.length > 0 && (
            <section aria-labelledby="kelas-lain" className="mt-14">
              <h2 id="kelas-lain" className={h2}>
                Kelas lain dari Cece
              </h2>
              <ul className="mt-4 space-y-6">
                {rest.map((course) => (
                  <li key={course.slug} className="flex items-start gap-4">
                    <Image
                      src={course.imageUrl}
                      alt=""
                      width={88}
                      height={88}
                      className="h-20 w-20 shrink-0 rounded-[10px] border-2 border-ink object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <h3 className="text-lg font-bold leading-snug text-balance">{course.title}</h3>
                      <ClassPrice price={course.price} duration={course.duration} member={member[course.slug]} />
                      <Link
                        href={member[course.slug]?.href ?? offerHref(course.slug)}
                        prefetch={false}
                        className={cn(textLink, 'mt-1 inline-flex min-h-12 items-center')}
                      >
                        {member[course.slug] ? 'Daftar kelas ini' : 'Lihat kelasnya'}
                      </Link>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </main>
    </div>
  );
}
