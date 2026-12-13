import { classVideos } from '@/app/data/class-videos';
import { isAccessConfigured } from '@/lib/members/access';
import { isGoogleSignInConfigured } from '@/lib/members/google';
import { isMuxSigningConfigured, playbackTokens } from '@/lib/members/mux';
import { isMemberLoginConfigured } from '@/lib/members/session';
import { isResendConfigured } from '@/lib/resend';

/**
 * Is "Kelas Saya" set up? Each part is a yes/no, never a value, so the
 * owner can check Vercel's settings from a phone (GET /api/belajar/status)
 * without anyone handling a key.
 */
export interface MembersStatus {
  /** MEMBER_SESSION_SECRET: buyers can stay signed in. */
  signIn: boolean;
  /** RESEND_API_KEY: the sign-in email can be sent. */
  email: boolean;
  /** The site knows who owns what: its buyer list (DATABASE_URL), and optionally Cece's Apps Script. */
  access: boolean;
  /** MUX_SIGNING_KEY_ID + MUX_SIGNING_KEY_PRIVATE are present. */
  muxSigning: boolean;
  /** The Mux private key can actually sign (a wrongly pasted key is present but useless). */
  muxKeyWorks: boolean;
  /** GOOGLE_CLIENT_ID + GOOGLE_CLIENT_SECRET: "Masuk dengan Google" (optional; the email link always works). */
  google: boolean;
  /** Classes with at least one Mux video in app/data/class-videos.ts. */
  classesWithVideo: string[];
}

export function membersStatus(): MembersStatus {
  let muxKeyWorks = false;
  if (isMuxSigningConfigured()) {
    try {
      muxKeyWorks = playbackTokens('status-check') !== null;
    } catch {
      muxKeyWorks = false;
    }
  }
  return {
    signIn: isMemberLoginConfigured(),
    email: isResendConfigured(),
    access: isAccessConfigured(),
    muxSigning: isMuxSigningConfigured(),
    muxKeyWorks,
    google: isGoogleSignInConfigured(),
    classesWithVideo: Object.keys(classVideos).filter((slug) => classVideos[slug]?.length),
  };
}

/** Everything a buyer needs to sign in and watch at least one class. */
export function isMembersReady(status: MembersStatus = membersStatus()): boolean {
  return status.signIn && status.email && status.access && status.muxKeyWorks && status.classesWithVideo.length > 0;
}

/** Where the order page's paid screen sends a buyer to watch this class on the site, or undefined while it can't play there. */
export function watchOnSiteHref(slug: string, status: MembersStatus = membersStatus()): string | undefined {
  return isMembersReady(status) && status.classesWithVideo.includes(slug) ? `/belajar/${slug}` : undefined;
}
