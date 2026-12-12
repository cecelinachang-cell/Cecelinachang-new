/**
 * Indonesian captions of the class videos, one module per class, loaded only
 * on the server for a buyer who owns the class (app/belajar/[slug]/page.tsx).
 * Each module is generated from the edit's captions.id.vtt by
 * scripts/captions-to-ts.py; don't edit them by hand.
 */

/** [start seconds, end seconds, text] */
export type Cue = [number, number, string];

export const captionLoaders: Record<string, () => Promise<{ cues: Cue[] }>> = {
  'mocha-pandan-sponge': () => import('./mocha-pandan-sponge'),
  'otak-otak': () => import('./otak-otak'),
  'meat-pie': () => import('./meat-pie'),
  'go-hiong-roll': () => import('./go-hiong-roll'),
  'bakso-sapi-premium': () => import('./bakso-sapi-premium'),
  'ogura-softcake': () => import('./ogura-softcake'),
  'fu-kian': () => import('./fu-kian'),
  'lapis-legit': () => import('./lapis-legit'),
};

export async function loadCaptions(key: string | undefined): Promise<Cue[] | undefined> {
  const load = key ? captionLoaders[key] : undefined;
  if (!load) return undefined;
  return (await load()).cues;
}
