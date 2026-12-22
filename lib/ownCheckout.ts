import { isEmailAddress } from '@/lib/members/token';
import { isValidIndonesianPhone } from '@/lib/leadValidation';

/**
 * Our own order page (/daftar/[slug]): the buyer fills in three fields in
 * Indonesian on cecelinachang.com and Lynk only produces the payment (a
 * virtual account number, a QRIS code or an e-wallet page) through its Open
 * API (lib/lynkApi.ts). The buyer never sees Lynk's English form, where about
 * 3 in 4 people who tapped "Bayar Sekarang" left (Meta pixel, 3-5 Dec 2026).
 *
 * Everything here is pure and safe to import from client components. The
 * secret key and the calls to Lynk live in lib/lynkApi.ts (server only).
 */

/**
 * Classes whose pay button opens our own order page instead of the Lynk
 * checkout. Since 22 Dec 2026 that is every class: right after paying, the
 * buyer gets one green button to the video, where Lynk's own page hands out a
 * Google Drive link new buyers cannot open. If Lynk will not take an order for
 * a class, the order page sends the buyer to Lynk's checkout by itself.
 */
const ALWAYS_OWN = [
  'bakso-sapi-premium',
  'fu-kian',
  'go-hiong-roll',
  'lapis-legit',
  'meat-pie',
  'mocha-pandan-sponge',
  'ogura-softcake',
  'otak-otak',
];

/**
 * The switch: a comma-separated list of slugs, or "*". Set to anything, the
 * classes above are on too; empty turns our order page off for every class
 * (the way back if it breaks). Build-time variable: redeploy after changing it.
 */
const FROM_ENV = (process.env.NEXT_PUBLIC_OWN_CHECKOUT_SLUGS || '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);
const ENABLED_SLUGS = new Set(FROM_ENV.length ? [...FROM_ENV, ...ALWAYS_OWN] : []);

export function usesOwnCheckout(courseSlug: string): boolean {
  return ENABLED_SLUGS.has('*') || ENABLED_SLUGS.has(courseSlug);
}

export function ownCheckoutPath(courseSlug: string): string {
  return `/daftar/${courseSlug}`;
}

/**
 * The "Cara daftar" steps for a class on our own order page. The page's own
 * steps follow Lynk's form (a separate email field, a fee quoted in advance);
 * ours asks three things and shows the exact total before the buyer goes on.
 * The last step, what happens after paying, is the page's own and stays,
 * unless the class plays on the website: then the page's Drive step is wrong
 * and ours replaces it.
 */
export function ownCheckoutSteps(pageSteps: string[], playsOnSite = false): string[] {
  if (playsOnSite) {
    return [
      'Ketuk "Bayar Sekarang". Isi nama, nomor WhatsApp, dan alamat email kamu.',
      'Pilih cara bayar: transfer bank, QRIS, atau e-wallet. Total bayarnya terlihat sebelum kamu lanjut.',
      'Setelah bayar, kelasnya langsung bisa ditonton di website Cece. Tombol untuk membukanya lagi juga dikirim ke email kamu.',
    ];
  }
  const afterPaying = pageSteps[pageSteps.length - 1];
  return [
    'Ketuk "Bayar Sekarang". Isi nama, nomor WhatsApp, dan alamat Gmail kamu (yang belakangnya @gmail.com).',
    'Pilih cara bayar: transfer bank, QRIS, atau e-wallet. Total bayarnya terlihat sebelum kamu lanjut.',
    ...(afterPaying ? [afterPaying] : []),
  ];
}

/**
 * "Rp 203.400": dots as thousands separators, so a transfer amount is never
 * misread. The space is a no-break one, so "Rp" never ends a line alone.
 */
export function formatRupiah(amount: number): string {
  return `Rp\u00A0${Math.round(amount).toLocaleString('id-ID')}`;
}

// ---------------------------------------------------------------------------
// Payment methods

/** How the buyer pays once the order exists (Lynk's `payment_flow`). */
export type PayFlow = 'va_number' | 'qr' | 'redirect';

/** How we group Lynk's methods on the page, in the order shown. */
export type PayGroup = 'bank' | 'qris' | 'ewallet' | 'outlet';

/** One row of Lynk's GET /v1/payment-methods. */
export interface LynkPaymentMethod {
  code: string;
  name: string;
  category?: string | null;
  payment_flow?: string | null;
  fee?: number | null;
}

/** A payment method as the order page shows it. */
export interface PayMethod {
  code: string;
  /** Short Indonesian label: "BCA", "QRIS", "DANA". */
  label: string;
  group: PayGroup;
  flow: PayFlow;
  /** What the method adds to the price, in rupiah. */
  fee: number;
  /** Price + fee: what the buyer transfers. */
  total: number;
}

// Banks first in the order Indonesian buyers most often hold them.
const BANK_ORDER = ['BCA', 'Mandiri', 'BRI', 'BNI', 'BSI', 'CIMB Niaga', 'Permata', 'Maybank'];

function flowOf(method: LynkPaymentMethod): PayFlow {
  if (method.payment_flow === 'va_number') return 'va_number';
  if (method.payment_flow === 'qr') return 'qr';
  return 'redirect';
}

/**
 * Lynk's methods as the page shows them: credit cards dropped (they can't be
 * completed through the API), names shortened, grouped and ordered.
 */
export function toPayMethods(items: LynkPaymentMethod[], price: number): PayMethod[] {
  const out: PayMethod[] = [];
  for (const item of items) {
    if (!item || typeof item.code !== 'string' || typeof item.name !== 'string') continue;
    const code = item.code.toUpperCase();
    if (code === 'VC' || code === 'MC' || /credit|kartu kredit/i.test(`${item.name} ${item.category ?? ''}`)) continue;
    const flow = flowOf(item);
    const fee = typeof item.fee === 'number' && Number.isFinite(item.fee) && item.fee > 0 ? Math.round(item.fee) : 0;
    let group: PayGroup;
    let label = item.name.trim();
    if (flow === 'qr') {
      group = 'qris';
      label = 'QRIS';
    } else if (code === 'FT' || /retail|alfamart/i.test(label)) {
      group = 'outlet';
      label = 'Alfamart / Kantor Pos / Pegadaian';
    } else if (flow === 'va_number') {
      group = 'bank';
      label = label.replace(/\s*virtual account\s*/i, '').trim();
      if (/atm bersama/i.test(label)) label = 'Bank lain (ATM Bersama)';
    } else {
      group = 'ewallet';
    }
    out.push({ code, label, group, flow, fee, total: price + fee });
  }
  const groupRank: Record<PayGroup, number> = { bank: 0, qris: 1, ewallet: 2, outlet: 3 };
  const bankRank = (label: string) => {
    const i = BANK_ORDER.indexOf(label);
    return i === -1 ? BANK_ORDER.length : i;
  };
  return out.sort(
    (a, b) =>
      groupRank[a.group] - groupRank[b.group] ||
      (a.group === 'bank' ? bankRank(a.label) - bankRank(b.label) : 0) ||
      a.label.localeCompare(b.label),
  );
}

// ---------------------------------------------------------------------------
// The order form

/**
 * While a class is delivered through Google Drive, the address must be a
 * Gmail one. A class that plays on the website takes any email address
 * (isEmailAddress), since the site keeps its own buyer list.
 */
const GMAIL_RE = /^[a-z0-9](?:[a-z0-9._%+-]{0,62}[a-z0-9])?@gmail\.com$/;

export function isGmailAddress(email: string): boolean {
  return GMAIL_RE.test(email.trim().toLowerCase());
}

/** 0812…, 62812… and +62812… all become 62812…, the form Lynk's examples use. */
export function toLynkPhone(phone: string): string {
  const digits = phone.replace(/[\s.()/-]/g, '').replace(/^\+/, '');
  return digits.startsWith('0') ? `62${digits.slice(1)}` : digits;
}

export interface OwnCheckoutInput {
  courseSlug: string;
  name: string;
  /** 62812… */
  phone: string;
  /** Where the class and the receipt go; a Gmail address unless the class plays on the website. */
  email: string;
  /** A `code` from the payment methods. */
  method: string;
  /** One value per order attempt; the same value again never makes a second order. */
  attempt: string;
  /** Ids of the extras ticked on the page (Lynk add-ons on the class), sorted. */
  addons: string[];
  /** A Lynk voucher code, upper case; null when none was applied. */
  voucher: string | null;
}

export const FORM_ERRORS = {
  incomplete: 'Data belum lengkap.',
  name: 'Tulis nama lengkap kamu.',
  phone: 'Nomor WhatsApp belum benar. Contoh: 0812 3456 7890',
  gmail: 'Kelas dikirim lewat Google Drive, jadi perlu alamat Gmail (yang belakangnya @gmail.com).',
  email: 'Tulis alamat email lengkap. Contoh: namakamu@gmail.com',
  method: 'Pilih dulu cara bayarnya.',
} as const;

/** "contoh 50" -> "CONTOH50": how a code typed on a phone keyboard is sent to Lynk. */
export function normalizeVoucher(code: string): string {
  return code.replace(/\s+/g, '').toUpperCase();
}

const VOUCHER_RE = /^[A-Z0-9_-]{1,50}$/;

/** Whether a code (already through normalizeVoucher) can be a Lynk voucher at all. */
export function isVoucherCode(code: string): boolean {
  return VOUCHER_RE.test(code);
}

const ADDON_ID_RE = /^[A-Za-z0-9._-]{1,200}$/;
const MAX_ADDONS = 10;

/** The extras and the voucher of a request, checked; null when either is malformed. */
function parseExtras(b: Record<string, unknown>): { addons: string[]; voucher: string | null } | null {
  const raw = b.addons ?? [];
  if (!Array.isArray(raw) || raw.length > MAX_ADDONS) return null;
  const addons = [...new Set(raw)].map((id) => (typeof id === 'string' ? id.trim() : ''));
  if (addons.some((id) => !ADDON_ID_RE.test(id))) return null;
  const voucher = typeof b.voucher === 'string' ? normalizeVoucher(b.voucher) : '';
  if (voucher && !VOUCHER_RE.test(voucher)) return null;
  return { addons: addons.sort(), voucher: voucher || null };
}

/** Checks the body of POST /api/checkout. Pure, so it is tested without a request. */
export function parseOwnCheckoutBody(
  body: unknown,
  { anyEmail = false }: { anyEmail?: boolean } = {},
): OwnCheckoutInput | { error: string; field?: 'name' | 'phone' | 'email' | 'method' } {
  if (!body || typeof body !== 'object') return { error: FORM_ERRORS.incomplete };
  const b = body as Record<string, unknown>;
  const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

  const extras = parseExtras(b);
  if (!extras) return { error: FORM_ERRORS.incomplete };

  const courseSlug = str(b.courseSlug).slice(0, 200);
  const name = str(b.name).replace(/\s+/g, ' ').slice(0, 100);
  const phone = str(b.phone).slice(0, 30);
  // `gmail` was the field's name before Dec 2026; a page loaded before a deploy may still send it.
  const email = str(b.email ?? b.gmail).toLowerCase().slice(0, 254);
  const method = str(b.method).toUpperCase();
  const attempt = str(b.attempt);

  if (!courseSlug) return { error: FORM_ERRORS.incomplete };
  if (name.length < 2) return { error: FORM_ERRORS.name, field: 'name' };
  if (!isValidIndonesianPhone(phone)) return { error: FORM_ERRORS.phone, field: 'phone' };
  if (anyEmail ? !isEmailAddress(email) : !isGmailAddress(email)) {
    return { error: anyEmail ? FORM_ERRORS.email : FORM_ERRORS.gmail, field: 'email' };
  }
  if (!/^[A-Z0-9]{1,10}$/.test(method)) return { error: FORM_ERRORS.method, field: 'method' };
  if (!/^[A-Za-z0-9-]{8,64}$/.test(attempt)) return { error: FORM_ERRORS.incomplete };

  return { courseSlug, name, phone: toLynkPhone(phone), email, method, attempt, ...extras };
}

export interface QuoteInput {
  courseSlug: string;
  addons: string[];
  voucher: string | null;
}

/** Checks the body of POST /api/checkout/quote. */
export function parseQuoteBody(body: unknown): QuoteInput | null {
  if (!body || typeof body !== 'object') return null;
  const b = body as Record<string, unknown>;
  const courseSlug = typeof b.courseSlug === 'string' ? b.courseSlug.trim().slice(0, 200) : '';
  const extras = parseExtras(b);
  if (!courseSlug || !extras) return null;
  return { courseSlug, ...extras };
}

// ---------------------------------------------------------------------------
// Extras (Lynk add-ons) and vouchers

/** An extra the page offers next to the class: a Lynk add-on on the class's product. */
export interface OfferAddon {
  /** Lynk's add-on id, sent back with the order. */
  id: string;
  /** Lynk's name for it: what the receipt says. */
  name: string;
  /** What Lynk bills for it on this order. */
  price: number;
  /** When the add-on is another class on the site: that class's own price, really charged when bought alone. */
  normalPrice?: number;
  /** When the add-on is another class: which one, so paying for it opens that class too. */
  courseSlug?: string;
  /** When the add-on is another class: a line from its description on the site. */
  pitch?: string;
  /** When the add-on is another class: its picture on the site. */
  imageUrl?: string;
}

/** What the buyer pays for the goods, before the payment fee, and the fee of each method on that amount. */
export interface Quote {
  /** The class plus the ticked extras. */
  subtotal: number;
  /** What the voucher takes off. */
  discount: number;
  /** subtotal - discount. */
  total: number;
  /** The methods, their fees worked out on `total`. */
  methods: PayMethod[];
  /** The voucher Lynk accepted, or null. */
  voucher: string | null;
}

function words(text: string): string {
  return text
    .toLowerCase()
    .replace(/\(.*?\)/g, ' ')
    .replace(/\bkelas\b/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/**
 * The class on the site that a Lynk add-on sells, found by name: the add-on
 * "Kelas Go Hiong Roll" is the class "Kelas Go Hiong Roll (Rolade Daging)".
 * Null when the add-on is not a class, or when the name is too vague to tell.
 */
export function courseForAddon<T extends { slug: string; title: string }>(addonName: string, courses: T[], exceptSlug?: string): T | null {
  const want = words(addonName);
  if (want.length < 4) return null;
  const found = courses.filter((c) => {
    if (c.slug === exceptSlug) return false;
    const have = words(c.title);
    return have.length >= 4 && (have === want || want.includes(have) || have.includes(want));
  });
  return found.length === 1 ? found[0] : null;
}

/**
 * The opening of a class description as one short plain line for the offer
 * box: tags removed, whole sentences only, at most `max` characters.
 */
export function pitchLine(description: string, max = 170): string | undefined {
  const plain = description
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!plain) return undefined;
  const sentences = plain.match(/[^.!?]+[.!?]+/g) ?? [plain];
  let out = '';
  for (const s of sentences) {
    const next = `${out} ${s.trim()}`.trim();
    if (next.length > max) break;
    out = next;
  }
  return out || undefined;
}

/** A question on the Lynk product, as GET /v1/blocks/{id} lists it. */
export interface LynkQuestion {
  key: string | null;
  title: string | null;
  required?: boolean;
}

/**
 * Answers for the product's checkout questions. Every class asks one thing,
 * the Gmail address for class access, and our form already has it. Returns
 * null when a required question is something our form does not ask: the
 * buyer must then use Lynk's own page, which does.
 */
export function buildCustomAnswers(questions: LynkQuestion[] | null | undefined, gmail: string): { key: string; answer: string }[] | null {
  const answers: { key: string; answer: string }[] = [];
  for (const q of questions ?? []) {
    const key = q.key ?? q.title;
    const aboutGmail = /gmail/i.test(`${q.key ?? ''} ${q.title ?? ''}`);
    if (aboutGmail && key) answers.push({ key, answer: gmail });
    else if (q.required) return null;
  }
  return answers;
}

// ---------------------------------------------------------------------------
// What the page gets back

export type OrderStatus = 'PENDING' | 'PAID' | 'EXPIRED' | 'FAILED';

/** How to pay an order, as sent to the browser. Carries no buyer details. */
export interface PayOrder {
  orderId: string;
  status: OrderStatus;
  methodCode: string;
  methodLabel: string;
  flow: PayFlow;
  /** Virtual account number, or the payment code for the cashier. */
  vaNumber?: string;
  /** The QRIS code as a PNG data URL, ready for an <img>. */
  qrPng?: string;
  /** E-wallet payment page. */
  paymentUrl?: string;
  /** What the buyer transfers, fee included. */
  total: number;
  /** ISO time; null when Lynk gave no deadline. */
  expiresAt: string | null;
  /** Only once PAID: Lynk's thank-you page with the access links. Opens once. */
  purchaseUrl?: string;
}

/** Lynk order ids are opaque; this is the shape its API accepts. */
/** Set by the reminder email's button (app/api/checkout/lanjut): the order whose payment screen to open. */
export const RESUME_COOKIE = 'oc_lanjut';

export function isOrderId(value: unknown): value is string {
  return typeof value === 'string' && /^[A-Za-z0-9_-]{8,64}$/.test(value);
}

// ---------------------------------------------------------------------------
// Words

/**
 * What to tell the buyer when Lynk refuses an order. Written against Lynk's
 * `code`, never its English `message`.
 */
export function checkoutErrorText(code: string): string {
  switch (code) {
    case 'RATE_LIMITED':
      return 'Lagi ramai. Tunggu 1 menit, lalu coba lagi.';
    case 'PAYMENT_METHOD_UNAVAILABLE':
    case 'PAYMENT_METHOD_LINK_ONLY':
    case 'MINIMUM_PAYMENT':
      return 'Cara bayar ini sedang tidak bisa dipakai. Pilih cara bayar yang lain.';
    case 'BUYER_INVALID':
    case 'INVALID_REQUEST':
      return 'Datanya belum bisa diterima. Periksa lagi nama, nomor WhatsApp dan email kamu.';
    case 'ALREADY_PURCHASED':
      return 'Kelas ini sudah pernah dibeli dengan data ini. Cek email kamu, atau tanya Cece lewat WhatsApp.';
    case 'PRICE_CHANGED':
      return 'Harga baru saja berubah. Muat ulang halaman ini, lalu coba lagi.';
    case 'VOUCHER_INVALID':
      return 'Kode voucher ini tidak berlaku. Periksa lagi hurufnya, atau hapus kodenya.';
    case 'ADDON_INVALID':
    case 'ADDON_REQUIRED':
      return 'Tambahan ini sedang tidak bisa dipilih. Muat ulang halaman ini, lalu coba lagi.';
    default:
      return 'Pembayaran belum bisa dibuat. Coba lagi sebentar lagi, atau tanya Cece lewat WhatsApp.';
  }
}

const JAKARTA = 'Asia/Jakarta';

function jakartaDay(d: Date): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: JAKARTA, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
}

/**
 * The payment deadline in plain words: "hari ini jam 14.35 WIB", "besok jam
 * 09.10 WIB" or "Senin, 7 Des jam 09.10 WIB". Always Jakarta time, said out
 * loud as WIB, because buyers in WITA and WIT read the same page.
 */
export function deadlineText(expiresAt: string | null, now: Date = new Date(), opts: { absolute?: boolean } = {}): string | null {
  if (!expiresAt) return null;
  const end = new Date(expiresAt);
  if (Number.isNaN(end.getTime())) return null;
  const time = new Intl.DateTimeFormat('id-ID', { timeZone: JAKARTA, hour: '2-digit', minute: '2-digit', hour12: false })
    .format(end)
    .replace(':', '.');
  // A saved message is read later, when "besok" may already be today: name the day.
  if (opts.absolute) {
    const date = new Intl.DateTimeFormat('id-ID', { timeZone: JAKARTA, weekday: 'long', day: 'numeric', month: 'long' }).format(end);
    return `${date} jam ${time} WIB`;
  }
  const today = jakartaDay(now);
  const day = jakartaDay(end);
  if (day === today) return `hari ini jam ${time} WIB`;
  if (day === jakartaDay(new Date(now.getTime() + 24 * 60 * 60 * 1000))) return `besok jam ${time} WIB`;
  const date = new Intl.DateTimeFormat('id-ID', { timeZone: JAKARTA, weekday: 'long', day: 'numeric', month: 'short' }).format(end);
  return `${date} jam ${time} WIB`;
}

/** "9 menit 05 detik" for the last stretch before the deadline; null once it has passed. */
export function countdownText(expiresAt: string | null, now: number): string | null {
  if (!expiresAt) return null;
  const left = Math.floor((new Date(expiresAt).getTime() - now) / 1000);
  if (!Number.isFinite(left) || left <= 0) return null;
  const h = Math.floor(left / 3600);
  const m = Math.floor((left % 3600) / 60);
  const s = left % 60;
  if (h > 0) return `${h} jam ${m} menit`;
  return `${m} menit ${String(s).padStart(2, '0')} detik`;
}

/** The pre-filled chat for someone stuck on our order page; ends on "Nama saya: " like the other buttons. */
export function orderHelpMessage(courseTitle: string, price: string): string {
  return `Halo Cece, saya mau daftar ${courseTitle} (${price}) tapi butuh bantuan untuk pembayarannya.\n\nNama saya: `;
}

/**
 * The WhatsApp text behind "Simpan kode bayar ini di WhatsApp" on the pay
 * screen: payment details only, never the buyer's name, number or Gmail.
 * Sending it keeps the code in the buyer's chat with Cece if the page closes.
 */
export function saveCodeMessage(o: { courseTitle: string; bank: string; vaNumber: string; total: string; deadline: string | null }): string {
  const lines = [
    `Halo Cece, ini kode bayar saya untuk ${o.courseTitle}:`,
    `Bank: ${o.bank}`,
    `Nomor Virtual Account: ${o.vaNumber.replace(/(.{4})(?=.)/g, '$1 ')}`,
    `Jumlah: ${o.total}`,
  ];
  if (o.deadline) lines.push(`Bayar sebelum: ${o.deadline}`);
  return lines.join('\n');
}
