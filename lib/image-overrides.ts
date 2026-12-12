/**
 * Class photos fixed in code, over whatever the database (/admin) holds.
 *
 * Added 12 Dec 2026: the old Lapis Legit photo was a small, blurry video
 * still. The new one is a frame from Cece's own class video (the finished
 * cake, layers showing). Same reason as lib/price-overrides.ts: the admin
 * password is lost. Remove an entry once the photo is saved in /admin.
 */
const IMAGE_OVERRIDES: Record<string, string> = {
  'lapis-legit': '/images/kelas/lapis-legit-hasil.jpg',
};

export function withImageOverride<T extends { slug: string; imageUrl?: string | null }>(course: T): T {
  const imageUrl = IMAGE_OVERRIDES[course.slug];
  return imageUrl ? { ...course, imageUrl } : course;
}
