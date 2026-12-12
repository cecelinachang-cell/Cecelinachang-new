import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { NextResponse } from 'next/server';
import { findClassFile } from '@/app/data/class-files';
import { getOwnedSlugs } from '@/lib/members/access';
import { getMemberEmail } from '@/lib/members/session';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/**
 * GET /api/belajar/berkas/<slug>/<file>: a class printout (app/data/class-files.ts),
 * only for a signed-in buyer who owns the class. Anyone else goes to Kelas Saya.
 */
export async function GET(req: Request, { params }: { params: Promise<{ slug: string; file: string }> }) {
  const { slug, file } = await params;
  const entry = findClassFile(slug, file);
  const back = NextResponse.redirect(new URL('/belajar', req.url), 303);
  if (!entry) return back;

  const email = await getMemberEmail();
  if (!email) return back;
  const access = await getOwnedSlugs(email);
  if (access.state !== 'ok' || !access.slugs.includes(slug)) return back;

  // slug and file both come from the allow-list above, never straight from the URL.
  const body = await readFile(path.join(process.cwd(), 'private', 'class-files', slug, entry.file));
  return new NextResponse(new Uint8Array(body), {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="${entry.file}"`,
      'Cache-Control': 'private, no-store',
      'X-Robots-Tag': 'noindex',
    },
  });
}
