import { NextRequest, NextResponse } from 'next/server';
import { SITE_URL } from '@/lib/links';
import { grantClass, isBuyerListConfigured, type GrantSource } from '@/lib/members/buyers';
import { MAX_ITEMS, keyMatches, readItem } from '@/lib/members/grant';
import { sendReadyEmail } from '@/lib/members/welcome';

export const maxDuration = 60;

const NO_STORE = { 'Cache-Control': 'no-store' };
const SOURCES: GrantSource[] = ['lynk', 'drive', 'hadiah'];
const KIND = { lynk: 'beli', drive: 'pindah', hadiah: 'hadiah' } as const;

/**
 * POST /api/belajar/tambah: gives classes to emails, so they watch on the
 * website. Only Cece's Apps Script calls it, with the key in
 * MEMBERS_GRANT_KEY (Authorization: Bearer <key>), for three jobs:
 *
 * - every paid sale on a Lynk page (source "lynk"), so a buyer who did not
 *   use our order page still finds the class in Kelas Saya;
 * - once, everyone who can open a class folder in Google Drive today
 *   (source "drive"), usually without an email;
 * - a free class, such as the one for a review (source "hadiah").
 *
 * Body: { source, items: [{ email, slug, ref?, notify? }] }. With notify the
 * new owner gets the "kelas siap" email with a 7-day sign-in link, once per
 * class. The answer only counts; it never repeats an email address.
 */
export async function POST(req: NextRequest) {
  if (!keyMatches(req.headers.get('authorization'), process.env.MEMBERS_GRANT_KEY)) {
    return NextResponse.json({ ok: false }, { status: 401, headers: NO_STORE });
  }
  if (!isBuyerListConfigured()) return NextResponse.json({ ok: false, error: 'no database' }, { status: 503, headers: NO_STORE });

  const body = (await req.json().catch(() => null)) as { source?: unknown; items?: unknown } | null;
  const source = SOURCES.find((s) => s === body?.source);
  const items = Array.isArray(body?.items) ? body.items : null;
  if (!source || !items || items.length > MAX_ITEMS) {
    return NextResponse.json({ ok: false, error: `source and 1-${MAX_ITEMS} items needed` }, { status: 400, headers: NO_STORE });
  }

  const count = { added: 0, existed: 0, invalid: 0, emailed: 0, emailFailed: 0 };
  try {
    for (const raw of items) {
      const item = readItem(raw);
      if (!item) {
        count.invalid += 1;
        continue;
      }
      const grant = await grantClass(item.email, item.slug, source, item.ref);
      if (grant.isNew) count.added += 1;
      else count.existed += 1;
      if (item.notify) {
        const sent = await sendReadyEmail(grant, SITE_URL, KIND[source]);
        if (sent === 'sent') count.emailed += 1;
        if (sent === 'failed') count.emailFailed += 1;
      }
    }
  } catch (err) {
    console.error('Grant from script failed:', err instanceof Error ? err.message : err);
    return NextResponse.json({ ok: false, ...count }, { status: 503, headers: NO_STORE });
  }
  return NextResponse.json({ ok: true, ...count }, { headers: NO_STORE });
}
