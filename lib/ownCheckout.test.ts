import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  FORM_ERRORS,
  buildCustomAnswers,
  checkoutErrorText,
  courseForAddon,
  normalizeVoucher,
  parseQuoteBody,
  pitchLine,
  countdownText,
  deadlineText,
  formatRupiah,
  isGmailAddress,
  isOrderId,
  ownCheckoutPath,
  ownCheckoutSteps,
  parseOwnCheckoutBody,
  toLynkPhone,
  toPayMethods,
} from './ownCheckout';
import { paymentMethods } from './lynkApiMock';

const good = {
  courseSlug: 'bakso-sapi-premium',
  name: '  Ibu   Contoh ',
  phone: '0812 3456 7890',
  email: ' Contoh.Ibu@Gmail.com ',
  method: 'bc',
  attempt: 'a1b2c3d4-e5f6',
};

describe('parseOwnCheckoutBody', () => {
  it('cleans a good form: one space in the name, 62 phone, lower-case email, upper-case method', () => {
    expect(parseOwnCheckoutBody(good)).toEqual({
      courseSlug: 'bakso-sapi-premium',
      name: 'Ibu Contoh',
      phone: '6281234567890',
      email: 'contoh.ibu@gmail.com',
      method: 'BC',
      attempt: 'a1b2c3d4-e5f6',
      addons: [],
      voucher: null,
    });
  });

  it('names the field that is wrong, in Indonesian', () => {
    expect(parseOwnCheckoutBody({ ...good, name: 'A' })).toEqual({ error: FORM_ERRORS.name, field: 'name' });
    expect(parseOwnCheckoutBody({ ...good, phone: '12345' })).toEqual({ error: FORM_ERRORS.phone, field: 'phone' });
    expect(parseOwnCheckoutBody({ ...good, email: 'ibu@yahoo.com' })).toEqual({ error: FORM_ERRORS.gmail, field: 'email' });
  });

  it('takes any email for a class that plays on the website', () => {
    const parsed = parseOwnCheckoutBody({ ...good, email: ' Ibu@Yahoo.co.id ' }, { anyEmail: true });
    expect('email' in parsed && parsed.email).toBe('ibu@yahoo.co.id');
    expect(parseOwnCheckoutBody({ ...good, email: 'ibu yahoo' }, { anyEmail: true })).toEqual({ error: FORM_ERRORS.email, field: 'email' });
  });

  it('still reads the old field name from a page loaded before a deploy', () => {
    const { email: _ignored, ...rest } = good;
    const parsed = parseOwnCheckoutBody({ ...rest, gmail: 'ibu@gmail.com' });
    expect('email' in parsed && parsed.email).toBe('ibu@gmail.com');
    expect(parseOwnCheckoutBody({ ...good, method: '' })).toEqual({ error: FORM_ERRORS.method, field: 'method' });
  });

  it('refuses a body with no class, no attempt id, or no shape at all', () => {
    expect(parseOwnCheckoutBody(null)).toEqual({ error: FORM_ERRORS.incomplete });
    expect(parseOwnCheckoutBody({ ...good, courseSlug: '' })).toEqual({ error: FORM_ERRORS.incomplete });
    expect(parseOwnCheckoutBody({ ...good, attempt: 'short' })).toEqual({ error: FORM_ERRORS.incomplete });
    expect(parseOwnCheckoutBody({ ...good, attempt: 'has spaces in it' })).toEqual({ error: FORM_ERRORS.incomplete });
  });

  it('never reads a price from the form', () => {
    const parsed = parseOwnCheckoutBody({ ...good, price: 1, amount: 1, total: 1 });
    expect(Object.keys(parsed).sort()).toEqual(['addons', 'attempt', 'courseSlug', 'email', 'method', 'name', 'phone', 'voucher']);
  });
});

describe('isGmailAddress and toLynkPhone', () => {
  it('accepts only @gmail.com addresses', () => {
    expect(isGmailAddress('ibu.contoh@gmail.com')).toBe(true);
    expect(isGmailAddress('IBU@GMAIL.COM')).toBe(true);
    expect(isGmailAddress('ibu@gmail.co')).toBe(false);
    expect(isGmailAddress('ibu@gmail.com.evil.com')).toBe(false);
    expect(isGmailAddress('ibu gmail.com')).toBe(false);
  });

  it('writes every phone form as 62…', () => {
    expect(toLynkPhone('0812-3456-7890')).toBe('6281234567890');
    expect(toLynkPhone('+62 812 3456 7890')).toBe('6281234567890');
    expect(toLynkPhone('6281234567890')).toBe('6281234567890');
  });
});

describe('toPayMethods', () => {
  const methods = toPayMethods(paymentMethods(599000), 599000);

  it('drops the credit card, which cannot be paid through the API', () => {
    expect(methods.some((m) => m.code === 'VC')).toBe(false);
    expect(methods.some((m) => /credit|kartu/i.test(m.label))).toBe(false);
  });

  it('puts banks first, BCA on top, then QRIS, e-wallets and the outlet', () => {
    expect(methods[0]).toMatchObject({ code: 'BC', label: 'BCA', group: 'bank', flow: 'va_number', fee: 4400, total: 603400 });
    const groups = methods.map((m) => m.group);
    expect(groups.lastIndexOf('bank')).toBeLessThan(groups.indexOf('qris'));
    expect(groups.indexOf('qris')).toBeLessThan(groups.indexOf('ewallet'));
    expect(groups.lastIndexOf('ewallet')).toBeLessThan(groups.indexOf('outlet'));
    expect(methods.filter((m) => m.group === 'bank').map((m) => m.label).slice(0, 4)).toEqual(['BCA', 'Mandiri', 'BRI', 'BNI']);
  });

  it('adds the fee to the price as the amount to transfer', () => {
    const qris = methods.find((m) => m.group === 'qris')!;
    expect(qris).toMatchObject({ label: 'QRIS', flow: 'qr', fee: 4193, total: 603193 });
    for (const m of methods) expect(m.total).toBe(599000 + m.fee);
  });

  it('ignores rows that are not methods', () => {
    expect(toPayMethods([null as never, { code: 1 } as never, { code: 'BC', name: 'BCA Virtual Account', payment_flow: 'va_number', fee: -5 }], 1000)).toEqual([
      { code: 'BC', label: 'BCA', group: 'bank', flow: 'va_number', fee: 0, total: 1000 },
    ]);
  });
});

describe('buildCustomAnswers', () => {
  const gmailQuestion = { key: 'Alamat GMAIL untuk akses kelas (wajib @gmail.com)', title: 'Alamat GMAIL untuk akses kelas (wajib @gmail.com)', required: true };

  it('answers the Gmail question with the Gmail from our form', () => {
    expect(buildCustomAnswers([gmailQuestion], 'ibu@gmail.com')).toEqual([{ key: gmailQuestion.key, answer: 'ibu@gmail.com' }]);
  });

  it('gives up when the product requires something our form does not ask', () => {
    expect(buildCustomAnswers([gmailQuestion, { key: 'Kota', title: 'Kota', required: true }], 'ibu@gmail.com')).toBeNull();
  });

  it('skips optional questions and products without questions', () => {
    expect(buildCustomAnswers([{ key: 'Usia', title: 'Usia', required: false }], 'ibu@gmail.com')).toEqual([]);
    expect(buildCustomAnswers(undefined, 'ibu@gmail.com')).toEqual([]);
  });
});

describe('deadlineText and countdownText', () => {
  // 6 Dec 2026 13:00 WIB
  const now = new Date('2026-12-06T06:00:00Z');

  it('says the deadline in Jakarta time, in plain words', () => {
    expect(deadlineText('2026-12-06T07:35:00Z', now)).toBe('hari ini jam 14.35 WIB');
    expect(deadlineText('2026-12-07T02:10:00Z', now)).toBe('besok jam 09.10 WIB');
    expect(deadlineText('2026-12-09T02:10:00Z', now)).toMatch(/^Rabu, 9 Des jam 09\.10 WIB$/);
  });

  it('treats a late-evening UTC time as the next Jakarta day', () => {
    // 23:30 UTC on the 6th is 06:30 WIB on the 7th.
    expect(deadlineText('2026-12-06T23:30:00Z', now)).toBe('besok jam 06.30 WIB');
  });

  it('returns null without a usable deadline', () => {
    expect(deadlineText(null, now)).toBeNull();
    expect(deadlineText('bukan tanggal', now)).toBeNull();
  });

  it('counts down in minutes and seconds, then stops', () => {
    const end = '2026-12-06T06:10:00Z';
    expect(countdownText(end, now.getTime())).toBe('10 menit 00 detik');
    expect(countdownText(end, now.getTime() + 55_000)).toBe('9 menit 05 detik');
    expect(countdownText('2026-12-06T09:30:00Z', now.getTime())).toBe('3 jam 30 menit');
    expect(countdownText(end, now.getTime() + 600_000)).toBeNull();
    expect(countdownText(null, now.getTime())).toBeNull();
  });
});

describe('words and ids', () => {
  it('writes rupiah with dots, and never breaks the line after "Rp"', () => {
    expect(formatRupiah(603400)).toBe('Rp\u00A0603.400');
  });

  it('gives an Indonesian sentence for every refusal, known or not', () => {
    expect(checkoutErrorText('PAYMENT_METHOD_UNAVAILABLE')).toMatch(/Pilih cara bayar yang lain/);
    expect(checkoutErrorText('RATE_LIMITED')).toMatch(/Tunggu 1 menit/);
    expect(checkoutErrorText('SOMETHING_NEW')).toMatch(/tanya Cece lewat WhatsApp/);
  });

  it('accepts only id-shaped order ids', () => {
    expect(isOrderId('0123456789abcdef0123456789abcdef')).toBe(true);
    expect(isOrderId('../../etc/passwd')).toBe(false);
    expect(isOrderId('short')).toBe(false);
    expect(isOrderId(undefined)).toBe(false);
  });

  it('points at /daftar/<slug>', () => {
    expect(ownCheckoutPath('fu-kian')).toBe('/daftar/fu-kian');
  });
});

describe('ownCheckoutSteps', () => {
  const page = ['Isi nama, email, dan nomor WhatsApp di formulir.', 'Ada biaya admin, untuk QRIS sekitar Rp 3.500.', 'Kelas langsung masuk ke Gmail kamu.'];

  it("describes our three fields and keeps the page's own last step", () => {
    const steps = ownCheckoutSteps(page);
    expect(steps).toHaveLength(3);
    expect(steps[0]).toMatch(/nama, nomor WhatsApp, dan alamat Gmail/);
    expect(steps[2]).toBe(page[2]);
  });

  it('drops the Gmail and Drive steps when the class plays on the website', () => {
    const steps = ownCheckoutSteps(page, true);
    expect(steps).toHaveLength(3);
    expect(steps[0]).toMatch(/alamat email kamu/);
    expect(steps.join(' ')).not.toMatch(/Gmail|Drive/);
  });

  it('quotes no fee and no separate email field', () => {
    const text = ownCheckoutSteps(page).slice(0, 2).join(' ');
    expect(text).not.toMatch(/Rp|email/i);
  });
});

describe('usesOwnCheckout', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  async function load(value: string | undefined) {
    vi.resetModules();
    if (value === undefined) vi.stubEnv('NEXT_PUBLIC_OWN_CHECKOUT_SLUGS', '');
    else vi.stubEnv('NEXT_PUBLIC_OWN_CHECKOUT_SLUGS', value);
    return (await import('./ownCheckout')).usesOwnCheckout;
  }

  it('is off for every class when the variable is unset', async () => {
    const uses = await load(undefined);
    expect(uses('bakso-sapi-premium')).toBe(false);
  });

  it('is on for every class on Lynk, and for a class named in the variable, once the variable is set', async () => {
    const uses = await load('bakso-sapi-premium, kelas-baru');
    const { classVideos } = await import('@/app/data/class-videos');
    for (const slug of Object.keys(classVideos)) expect(uses(slug), slug).toBe(true);
    expect(uses('kelas-baru')).toBe(true);
    expect(uses('apa-saja')).toBe(false);
  });

  it('"*" turns it on for all', async () => {
    const uses = await load('*');
    expect(uses('apa-saja')).toBe(true);
  });
});

describe('extras and vouchers in the request', () => {
  it('a plain order has no extras and no voucher', () => {
    expect(parseOwnCheckoutBody(good)).toMatchObject({ addons: [], voucher: null });
  });

  it('takes add-on ids once each, sorted, and the voucher as Lynk wants it', () => {
    const parsed = parseOwnCheckoutBody({ ...good, addons: ['b-2', 'a-1', 'b-2'], voucher: ' contoh 50 ' });
    expect(parsed).toMatchObject({ addons: ['a-1', 'b-2'], voucher: 'CONTOH50' });
  });

  it('refuses add-on ids and codes that are not plain', () => {
    for (const bad of [{ addons: 'a-1' }, { addons: ['<script>'] }, { addons: Array.from({ length: 11 }, (_, i) => `a${i}`) }, { voucher: 'KODE!' }]) {
      expect(parseOwnCheckoutBody({ ...good, ...bad })).toEqual({ error: FORM_ERRORS.incomplete });
    }
  });

  it('the price check asks only for the class, the extras and the code', () => {
    expect(parseQuoteBody({ courseSlug: 'bakso-sapi-premium', addons: ['x1'], voucher: 'hemat' })).toEqual({
      courseSlug: 'bakso-sapi-premium',
      addons: ['x1'],
      voucher: 'HEMAT',
    });
    expect(parseQuoteBody({ addons: [] })).toBeNull();
    expect(parseQuoteBody(null)).toBeNull();
  });

  it('normalizeVoucher drops spaces and shouts', () => {
    expect(normalizeVoucher(' de sember ')).toBe('DESEMBER');
  });

  it('tells the buyer plainly when a code is wrong', () => {
    expect(checkoutErrorText('VOUCHER_INVALID')).toMatch(/voucher/i);
    expect(checkoutErrorText('ADDON_INVALID')).toMatch(/Tambahan/);
  });
});

describe('courseForAddon', () => {
  const catalog = [
    { slug: 'bakso-sapi-premium', title: 'Kelas Bakso Sapi Premium' },
    { slug: 'go-hiong-roll', title: 'Kelas Go Hiong Roll (Rolade Daging)' },
    { slug: 'fu-kian', title: 'Kelas Fu Kian' },
  ];

  it('finds the class a Lynk add-on is named after', () => {
    expect(courseForAddon('Kelas Go Hiong Roll', catalog)?.slug).toBe('go-hiong-roll');
    expect(courseForAddon('Tambahan: Kelas Fu Kian', catalog)?.slug).toBe('fu-kian');
  });

  it('never offers the class being bought, and leaves vague names alone', () => {
    expect(courseForAddon('Kelas Bakso Sapi Premium', catalog, 'bakso-sapi-premium')).toBeNull();
    expect(courseForAddon('Kelas', catalog)).toBeNull();
    expect(courseForAddon('Kartu resep cetak', catalog)).toBeNull();
  });
});

describe('pitchLine', () => {
  it('keeps whole sentences of the plain text, within the limit', () => {
    const html = '<p><strong>Belajar</strong> langsung dari ahlinya! Dengan pengalaman sejak 1998, saya bongkar semuanya. Kalimat ketiga yang panjang sekali dan tidak muat lagi di sini.</p>';
    expect(pitchLine(html, 90)).toBe('Belajar langsung dari ahlinya! Dengan pengalaman sejak 1998, saya bongkar semuanya.');
  });

  it('gives nothing for an empty description', () => {
    expect(pitchLine('<p> </p>')).toBeUndefined();
  });
});

describe('saveCodeMessage', () => {
  it('carries the payment details in plain lines, and no personal details', async () => {
    const { saveCodeMessage } = await import('./ownCheckout');
    const text = saveCodeMessage({ courseTitle: 'Kelas Bakso Sapi Premium', bank: 'BCA', vaNumber: '1234567890123456', total: 'Rp 603.000', deadline: 'Sabtu 13 Des, 17.30 WIB' });
    expect(text).toBe(
      'Halo Cece, ini kode bayar saya untuk Kelas Bakso Sapi Premium:\nBank: BCA\nNomor Virtual Account: 1234 5678 9012 3456\nJumlah: Rp 603.000\nBayar sebelum: Sabtu 13 Des, 17.30 WIB',
    );
    expect(saveCodeMessage({ courseTitle: 'X', bank: 'BRI', vaNumber: '12345', total: 'Rp 1', deadline: null })).not.toContain('Bayar sebelum');
  });
});

describe('deadlineText absolute', () => {
  it('names the day instead of "besok" for a saved message', async () => {
    const { deadlineText } = await import('./ownCheckout');
    const now = new Date('2026-12-12T08:00:00+07:00');
    expect(deadlineText('2026-12-13T08:23:00+07:00', now)).toBe('besok jam 08.23 WIB');
    expect(deadlineText('2026-12-13T08:23:00+07:00', now, { absolute: true })).toBe('Minggu, 13 Desember jam 08.23 WIB');
  });
});
