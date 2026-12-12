import { cookies } from 'next/headers';
import { MEMBER_COOKIE, openToken } from '@/lib/members/token';

/** The signed-in buyer's email, or null. For server components and route handlers. */
export async function getMemberEmail(): Promise<string | null> {
  const store = await cookies();
  return openToken(store.get(MEMBER_COOKIE)?.value, 'session', process.env.MEMBER_SESSION_SECRET);
}

export function isMemberLoginConfigured(): boolean {
  return Boolean(process.env.MEMBER_SESSION_SECRET);
}
