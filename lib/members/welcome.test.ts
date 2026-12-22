import { beforeEach, describe, expect, it, vi } from 'vitest';

const mail = { sent: [] as { subject: string; html: string }[], fail: false };
const claims = new Set<string>();
vi.mock('@/lib/courses', () => ({
  getCourseBySlug: async (slug: string) => ({ slug, title: slug === 'otak-otak' ? 'Kelas Otak-Otak' : 'Bakso Sapi Premium' }),
}));
vi.mock('@/lib/members/buyers', () => ({
  isBuyerListConfigured: () => true,
  grantPaidOrder: async () => null,
  claimReadyEmail: async (_: string, slug: string) => !claims.has(slug) && Boolean(claims.add(slug)),
  releaseReadyEmail: async (_: string, slug: string) => void claims.delete(slug),
}));
vi.mock('@/lib/resend', () => ({
  FROM_ADDRESS: 'a',
  REPLY_TO_ADDRESS: 'b',
  isResendConfigured: () => true,
  resend: {
    emails: {
      send: async (m: { subject: string; html: string }) => {
        if (mail.fail) return { error: { message: 'no' } };
        mail.sent.push(m);
        return { error: null };
      },
    },
  },
}));

const { sendReadyEmail } = await import('./welcome');
const order = { email: 'a@gmail.com', courseSlug: 'bakso-sapi-premium', isNew: true, alsoSlugs: ['otak-otak'] };

beforeEach(() => {
  vi.stubEnv('MEMBER_SESSION_SECRET', 'test');
  claims.clear();
  mail.sent = [];
  mail.fail = false;
});

describe('sendReadyEmail', () => {
  it('names the add-on class in the same single email', async () => {
    expect(await sendReadyEmail(order, 'https://x')).toBe('sent');
    expect(await sendReadyEmail(order, 'https://x')).toBe('skipped');
    expect(mail.sent.map((m) => m.subject)).toEqual(['Kelas Bakso Sapi Premium dan Kelas Otak-Otak sudah siap ditonton']);
  });

  it('opens the class itself for one class, and the list for several', async () => {
    await sendReadyEmail(order, 'https://x');
    expect(mail.sent[0].html).not.toContain('&kelas=');
    claims.clear();
    await sendReadyEmail({ ...order, alsoSlugs: undefined }, 'https://x');
    expect(mail.sent[1].html).toContain('&kelas=bakso-sapi-premium"');
    expect(mail.sent[1].html).toContain('Tidak perlu Google Drive');
  });

  it('still tells a buyer who already had the main class about the add-on', async () => {
    claims.add('bakso-sapi-premium');
    await sendReadyEmail(order, 'https://x');
    expect(mail.sent[0].subject).toBe('Kelas Otak-Otak sudah siap ditonton');
  });

  it('tries again later when the send fails', async () => {
    mail.fail = true;
    expect(await sendReadyEmail(order, 'https://x')).toBe('failed');
    mail.fail = false;
    expect(await sendReadyEmail(order, 'https://x')).toBe('sent');
  });
});
