import { classVideos, MOCK_PLAYBACK_ID, type ClassVideo } from '@/app/data/class-videos';
import { mockSlugs } from '@/lib/members/access';

/**
 * What "Kelas Saya" shows: the classes a buyer owns, and the ones to offer
 * next. Pure helpers, so the choices are easy to test.
 */

/** Savoury dishes and cakes: someone who learned bakso is likelier to want fu kian than lapis. */
const GROUPS: string[][] = [
  ['bakso-sapi-premium', 'fu-kian', 'otak-otak', 'go-hiong-roll', 'meat-pie'],
  ['lapis-legit', 'ogura-softcake', 'mocha-pandan-sponge'],
];

function groupOf(slug: string): number {
  return GROUPS.findIndex((g) => g.includes(slug));
}

interface Sellable {
  slug: string;
  students: number;
}

/** Classes the buyer does not own yet, most-bought first, the same kind of dish as `nearSlug` ahead of the rest, and the class they came for (`wanted`) before all. */
export function otherClasses<T extends Sellable>(courses: T[], owned: string[], nearSlug?: string, wanted?: string): T[] {
  const ownedSet = new Set(owned);
  const near = nearSlug ? groupOf(nearSlug) : -1;
  const rank = (slug: string) => (slug === wanted ? 0 : near >= 0 && groupOf(slug) === near ? 1 : 2);
  return courses
    .filter((c) => !ownedSet.has(c.slug))
    .sort((a, b) => rank(a.slug) - rank(b.slug) || b.students - a.students);
}

/** Owned classes in the catalogue's own order; slugs the catalogue does not know are dropped. */
export function ownedClasses<T extends { slug: string }>(courses: T[], owned: string[]): T[] {
  const ownedSet = new Set(owned);
  return courses.filter((c) => ownedSet.has(c.slug));
}

/** The videos to play for a class; in a preview with mock access, a public demo video stands in. */
export function videosFor(slug: string): { videos: ClassVideo[]; mock: boolean } {
  const real = classVideos[slug];
  if (real?.length) return { videos: real, mock: false };
  if (mockSlugs()) return { videos: [{ title: 'Video contoh (preview)', playbackId: MOCK_PLAYBACK_ID }], mock: true };
  return { videos: [], mock: false };
}
