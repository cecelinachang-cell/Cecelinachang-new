import { NextRequest, NextResponse } from 'next/server';
import { getOwnedSlugs } from '@/lib/members/access';
import { grantClass, isBuyerListConfigured } from '@/lib/members/buyers';
import { getMemberEmail } from '@/lib/members/session';
import { giftFor, readStory, saveStory, storyGiftOf } from '@/lib/testimoni';

export const maxDuration = 30;

const NO_STORE = { 'Cache-Control': 'no-store' };

/**
 * POST /api/belajar/testimoni (multipart form from /belajar/testimoni): a
 * signed-in buyer's story with one photo. Saves it, then gives the free class
 * (the first time only), so the buyer can watch it at once. The gift never
 * depends on what the story says.
 */
export async function POST(req: NextRequest) {
  const email = await getMemberEmail();
  if (!email) return NextResponse.json({ ok: false, error: 'Masuk dulu ke Kelas Saya.' }, { status: 401, headers: NO_STORE });
  if (!isBuyerListConfigured()) return NextResponse.json({ ok: false, error: 'Coba lagi nanti.' }, { status: 503, headers: NO_STORE });

  const form = await req.formData().catch(() => null);
  if (!form)
    return NextResponse.json({ ok: false, error: 'Fotonya terlalu besar. Coba pilih foto lain.' }, { status: 400, headers: NO_STORE });
  const file = form.get('photo');
  const photo = file instanceof File ? { type: file.type, bytes: new Uint8Array(await file.arrayBuffer()) } : null;

  const access = await getOwnedSlugs(email);
  if (access.state !== 'ok')
    return NextResponse.json({ ok: false, error: 'Coba lagi beberapa menit lagi.' }, { status: 503, headers: NO_STORE });

  const checked = readStory(
    {
      course: form.get('course'),
      story: form.get('story'),
      headline: form.get('headline'),
      age: form.get('age'),
      name: form.get('name'),
      city: form.get('city'),
      consent: form.get('consent'),
      own: form.get('own'),
    },
    photo,
    access.slugs,
  );
  if (!checked.ok) return NextResponse.json({ ok: false, error: checked.error }, { status: 400, headers: NO_STORE });

  try {
    const before = await storyGiftOf(email);
    const giftSlug = before.sent ? null : giftFor(access.slugs);
    await saveStory(email, checked.value, giftSlug);
    if (giftSlug) await grantClass(email, giftSlug, 'hadiah');
    return NextResponse.json(
      {
        ok: true,
        giftSlug,
        href: giftSlug ? `/belajar/${giftSlug}` : '/belajar',
      },
      { headers: NO_STORE },
    );
  } catch (err) {
    console.error('Story save failed:', err instanceof Error ? err.message : err);
    return NextResponse.json({ ok: false, error: 'Belum tersimpan. Coba kirim sekali lagi.' }, { status: 503, headers: NO_STORE });
  }
}
