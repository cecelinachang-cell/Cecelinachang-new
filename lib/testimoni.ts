import { getSql } from '@/lib/db';
import { classVideos } from '@/app/data/class-videos';
import { normalizeEmail } from '@/lib/members/token';

/**
 * Student stories with a photo, collected in Kelas Saya (/belajar/testimoni),
 * for the website and ads. Since 22 Dec 2026 every old buyer is invited by
 * email; each story earns one free class (GIFT_ORDER), whatever it says.
 *
 * Why they can be trusted and reused:
 * - only a signed-in buyer can send one, so every story comes from someone
 *   who owns the class it is about (verified buyer);
 * - the buyer chooses how it may be shown (CONSENT), and the exact wording
 *   they agreed to is versioned (CONSENT_VERSION) and stored with the story;
 * - the gift is recorded, so a shown story can say it was thanked with a class.
 *
 * Photos are shrunk on the phone (about 1600 px, JPEG) and kept in the site's
 * database as base64, so nothing else needs setting up. Never public: only the
 * keyed export (/api/testimoni/ekspor) reads them.
 */

/** The free class for a story: the first one the buyer does not own yet. Meat Pie sells least. */
export const GIFT_ORDER = ['meat-pie', 'fu-kian', 'go-hiong-roll'] as const;

export function giftFor(owned: readonly string[]): string | null {
  return GIFT_ORDER.find((slug) => !owned.includes(slug) && classVideos[slug]?.length) ?? null;
}

export const CONSENT = {
  nama: 'Boleh dipakai di website dan iklan Cece, dengan nama dan kotaku.',
  anonim: 'Boleh dipakai di website dan iklan Cece, tapi tanpa nama.',
  privat: 'Jangan ditampilkan, cukup untuk Cece.',
} as const;
export type Consent = keyof typeof CONSENT;
export const CONSENT_VERSION = 'v1-2026-12-22';

/** Optional, for ads aimed at buyers over 40 ("Ibu, 50-an, Medan"). */
export const AGE_RANGES = ['di bawah 40', '40-an', '50-an', '60 ke atas'] as const;

export const STORY_MIN = 20;
export const STORY_MAX = 2000;
export const PHOTO_MAX_BYTES = 3 * 1024 * 1024;
const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

export interface StoryInput {
  courseSlug: string;
  story: string;
  /** One sentence for someone still unsure: the line an ad can quote. Optional. */
  headline: string;
  ageRange: string;
  displayName: string;
  city: string;
  consent: Consent;
  photo: { type: string; bytes: Uint8Array };
}

/** Checks a story against what the buyer owns. Returns the clean input or the first problem, in Indonesian. */
export function readStory(
  fields: {
    course?: unknown;
    story?: unknown;
    headline?: unknown;
    age?: unknown;
    name?: unknown;
    city?: unknown;
    consent?: unknown;
    own?: unknown;
  },
  photo: { type: string; bytes: Uint8Array } | null,
  owned: readonly string[],
): { ok: true; value: StoryInput } | { ok: false; error: string } {
  const str = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');
  const courseSlug = str(fields.course, 80);
  const story = typeof fields.story === 'string' ? fields.story.trim().slice(0, STORY_MAX) : '';
  const headline = str(fields.headline, 200);
  const ageRange = AGE_RANGES.find((a) => a === fields.age) ?? '';
  const displayName = str(fields.name, 60);
  const city = str(fields.city, 60);
  const consent = typeof fields.consent === 'string' && fields.consent in CONSENT ? (fields.consent as Consent) : null;

  if (!owned.includes(courseSlug)) return { ok: false, error: 'Pilih kelas yang kamu masak.' };
  if (!photo || !photo.bytes.length) return { ok: false, error: 'Tambahkan satu foto masakanmu.' };
  if (!PHOTO_TYPES.includes(photo.type))
    return {
      ok: false,
      error: 'Fotonya belum bisa dibaca. Coba pilih foto lain.',
    };
  if (photo.bytes.length > PHOTO_MAX_BYTES) return { ok: false, error: 'Fotonya terlalu besar. Coba pilih foto lain.' };
  if (story.length < STORY_MIN)
    return {
      ok: false,
      error: 'Ceritakan sedikit lagi, minimal satu kalimat.',
    };
  if (!consent)
    return {
      ok: false,
      error: 'Pilih boleh atau tidaknya ceritamu ditampilkan.',
    };
  if (consent === 'nama' && !displayName)
    return {
      ok: false,
      error: 'Tulis nama yang boleh ditampilkan, atau pilih "tanpa nama".',
    };
  if (fields.own !== 'ya')
    return {
      ok: false,
      error: 'Centang dulu bahwa ini masakan dan ceritamu sendiri.',
    };
  return {
    ok: true,
    value: {
      courseSlug,
      story,
      headline,
      ageRange,
      displayName,
      city,
      consent,
      photo,
    },
  };
}

let tables: Promise<void> | null = null;

export function ensureTestimoniTables(): Promise<void> {
  tables ??= (async () => {
    const sql = getSql();
    await sql`create table if not exists student_stories (
      id serial primary key,
      email text not null,
      course_slug text not null,
      story text not null,
      headline text,
      age_range text,
      display_name text,
      city text,
      consent text not null,
      consent_version text not null,
      photo_type text not null,
      photo_b64 text not null,
      gift_slug text,
      status text not null default 'baru',
      created_at timestamptz not null default now()
    )`;
    await sql`create index if not exists student_stories_email on student_stories (email)`;
    // Who got the "your classes are on the website + gift" email, and who asked for no more email.
    await sql`create table if not exists announce_log (
      email text primary key,
      sent_at timestamptz,
      stopped_at timestamptz
    )`;
    // Who got the one-time Imlek email (lib/members/imlek.ts). Here because the announcement counts it for the day's limit.
    await sql`create table if not exists imlek_log (
      email text primary key,
      sent_at timestamptz not null default now()
    )`;
    await sql`create table if not exists site_settings (key text primary key, value text not null)`;
  })().catch((err) => {
    tables = null;
    throw err;
  });
  return tables;
}

/** The gift this email already got for a story, if any (one gift per person). */
export async function storyGiftOf(email: string): Promise<{ sent: boolean; giftSlug: string | null }> {
  await ensureTestimoniTables();
  const rows = (await getSql()`select gift_slug from student_stories where email = ${normalizeEmail(email)}
    order by created_at limit 1`) as { gift_slug: string | null }[];
  return rows.length ? { sent: true, giftSlug: rows[0].gift_slug } : { sent: false, giftSlug: null };
}

export async function saveStory(email: string, input: StoryInput, giftSlug: string | null): Promise<number> {
  await ensureTestimoniTables();
  const b64 = Buffer.from(input.photo.bytes).toString('base64');
  const rows = (await getSql()`insert into student_stories
      (email, course_slug, story, headline, age_range, display_name, city, consent, consent_version, photo_type, photo_b64, gift_slug)
    values (${normalizeEmail(email)}, ${input.courseSlug}, ${input.story}, ${input.headline || null}, ${input.ageRange || null},
      ${input.displayName || null}, ${input.city || null},
      ${input.consent}, ${CONSENT_VERSION}, ${input.photo.type}, ${b64}, ${giftSlug})
    returning id`) as { id: number }[];
  return rows[0].id;
}

export interface StoryRow {
  id: number;
  course_slug: string;
  story: string;
  headline: string | null;
  age_range: string | null;
  display_name: string | null;
  city: string | null;
  consent: Consent;
  consent_version: string;
  gift_slug: string | null;
  status: string;
  created_at: string;
  buyer_source: string | null;
}

/** Every story for the export, newest first, without emails or photo bytes. A "privat" story keeps no name. */
export async function listStories(): Promise<StoryRow[]> {
  await ensureTestimoniTables();
  const rows =
    (await getSql()`select s.id, s.course_slug, s.story, s.headline, s.age_range, s.display_name, s.city, s.consent, s.consent_version,
      s.gift_slug, s.status, s.created_at,
      (select coalesce(b.source, 'order') from class_buyers b where b.email = s.email and b.course_slug = s.course_slug) as buyer_source
    from student_stories s order by s.created_at desc`) as StoryRow[];
  return rows.map((r) => (r.consent === 'nama' ? r : { ...r, display_name: null }));
}

export async function storyPhoto(id: number): Promise<{ type: string; bytes: Buffer } | null> {
  await ensureTestimoniTables();
  const rows = (await getSql()`select photo_type, photo_b64 from student_stories where id = ${id}`) as {
    photo_type: string;
    photo_b64: string;
  }[];
  return rows[0]
    ? {
        type: rows[0].photo_type,
        bytes: Buffer.from(rows[0].photo_b64, 'base64'),
      }
    : null;
}

export async function getSetting(key: string): Promise<string | null> {
  await ensureTestimoniTables();
  const rows = (await getSql()`select value from site_settings where key = ${key}`) as {
    value: string;
  }[];
  return rows[0]?.value ?? null;
}

export async function setSetting(key: string, value: string): Promise<void> {
  await ensureTestimoniTables();
  await getSql()`insert into site_settings (key, value) values (${key}, ${value})
    on conflict (key) do update set value = excluded.value`;
}
