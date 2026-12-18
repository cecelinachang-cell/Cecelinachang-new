/**
 * Prices fixed in code, over whatever the database (/admin) holds.
 *
 * Added 2 Dec 2026: the owner raised Bakso to Rp 599.000 (Lynk already
 * charges it) while the admin password was lost. Remove the entry once the
 * price is saved in /admin; until then an /admin edit to this price has no
 * effect on the site.
 */
const PRICE_OVERRIDES: Record<string, string> = {
  'bakso-sapi-premium': 'Rp 599.000',
  // 5 Dec 2026: the owner raised Go Hiong Roll from Rp 199.000.
  'go-hiong-roll': 'Rp 299.000',
  // 11 Dec 2026: the owner raised Mocha & Pandan Sponge Cake from Rp 299.000 to Rp 399.000;
  // 18 Dec 2026: to Rp 499.000.
  'mocha-pandan-sponge': 'Rp 499.000',
  // 18 Dec 2026: the owner raised Ogura Softcake from Rp 299.000.
  'ogura-softcake': 'Rp 499.000',
  // 12 Dec 2026: the owner raised Otak-Otak from Rp 399.000 (Lynk charges it since 12 Dec).
  'otak-otak': 'Rp 499.000',
  // 18 Dec 2026: the owner raised Lapis Legit from Rp 699.000 (struck Rp 799.000 dropped:
  // the class now sells at that price, so there is no discount to show).
  'lapis-legit': 'Rp 799.000',
};

/** The course with its code-fixed price, if it has one. No struck price: it was never charged. */
export function withPriceOverride<T extends { slug: string; price?: string | null; originalPrice?: string | null }>(course: T): T {
  const price = PRICE_OVERRIDES[course.slug];
  if (!price) return course;
  return { ...course, price, originalPrice: undefined };
}
