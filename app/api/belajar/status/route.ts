import { NextResponse } from 'next/server';
import { lynkApiMode } from '@/lib/lynkApi';
import { isMembersReady, membersStatus } from '@/lib/members/ready';
import { isCapiConfigured } from '@/lib/metaCapi';

export const dynamic = 'force-dynamic';

/**
 * GET /api/belajar/status: is Kelas Saya set up on this deployment?
 * Only yes/no answers and class slugs, never a key or a buyer, so it is
 * safe to open from a phone after pasting settings into Vercel.
 */
export async function GET() {
  const status = membersStatus();
  return NextResponse.json(
    { ready: isMembersReady(status), ...status, lynkApi: lynkApiMode(), metaPurchaseFromServer: isCapiConfigured(), grantFromScript: (process.env.MEMBERS_GRANT_KEY ?? '').length >= 24 },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
