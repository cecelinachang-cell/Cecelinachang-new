import QRCode from 'qrcode';
import { getAllCourses, getCourseBySlug } from '@/lib/courses';
import { lynkBlockId, lynkCheckoutUrl } from '@/lib/lynk';
import {
  createCheckout,
  getBlock,
  getCheckout,
  getOrder,
  listPaymentMethods,
  lynkApiMode,
  previewCheckout,
  type LynkBlockDetail,
  type LynkCheckout,
} from '@/lib/lynkApi';
import {
  buildCustomAnswers,
  courseForAddon,
  pitchLine,
  toPayMethods,
  type OfferAddon,
  type OwnCheckoutInput,
  type PayFlow,
  type PayMethod,
  type PayOrder,
  type Quote,
  type QuoteInput,
} from '@/lib/ownCheckout';
import { parseIdr } from '@/lib/pixels';

/**
 * Server side of our own order page: reads the class and its payment methods
 * from Lynk, creates the order, and turns Lynk's answers into what the page
 * shows (lib/ownCheckout PayOrder). Server only: it reaches lib/lynkApi.
 *
 * Whenever Lynk cannot take the order through its API (no key, the product is
 * hidden or needs something our form does not ask, Lynk is down), the caller
 * gets `fallbackUrl`: the product's own Lynk checkout page, which always works.
 */

export type OptionsResult =
  | { ok: true; title: string; price: number; methods: PayMethod[]; addons: OfferAddon[] }
  | { ok: false; reason: 'off' | 'unknown_class' | 'not_orderable' | 'lynk_down'; fallbackUrl: string | null };

interface Ready {
  blockId: string;
  block: LynkBlockDetail;
  title: string;
  price: number;
  methods: PayMethod[];
  addons: OfferAddon[];
}

/**
 * The add-ons Cece set on the class in Lynk, as the page offers them. An
 * add-on named after another class on the site also gets that class's own
 * price, a line of its description and its picture, all from the site.
 */
async function offerAddons(block: LynkBlockDetail, courseSlug: string): Promise<OfferAddon[]> {
  const valid = (block.addons ?? []).filter(
    (a): a is { id: string; name: string; price: number } =>
      typeof a?.id === 'string' && a.id.length > 0 && typeof a.name === 'string' && a.name.trim().length > 0 && typeof a.price === 'number' && a.price > 0,
  );
  if (valid.length === 0) return [];
  const courses = await getAllCourses().catch(() => []);
  return valid.map((a) => {
    const course = courseForAddon(a.name, courses, courseSlug);
    const normalPrice = (course && parseIdr(course.price)) || 0;
    return {
      id: a.id,
      name: a.name.trim(),
      price: a.price,
      ...(normalPrice > a.price ? { normalPrice } : {}),
      ...(course ? { courseSlug: course.slug, pitch: pitchLine(course.description), imageUrl: course.imageUrl } : {}),
    };
  });
}

/** The add-ons a request names, or null when one is not on the class. */
function pickAddons(ready: Ready, ids: string[]): OfferAddon[] | null {
  const chosen: OfferAddon[] = [];
  for (const id of ids) {
    const addon = ready.addons.find((a) => a.id === id);
    if (!addon) return null;
    chosen.push(addon);
  }
  return chosen;
}

// Lynk reports a method by its code; the page wants the buyer's word for it.
// Starts with the banks' codes, so an order opened from an email on a server
// that has not listed the methods yet still says "BCA", not "BC".
const methodLabels = new Map<string, string>([
  ['BC', 'BCA'],
  ['M2', 'Mandiri'],
  ['BR', 'BRI'],
  ['I1', 'BNI'],
  ['BV', 'BSI'],
  ['B1', 'CIMB Niaga'],
  ['BT', 'Permata'],
  ['VA', 'Maybank'],
  ['A1', 'Bank lain (ATM Bersama)'],
  ['SQ', 'QRIS'],
]);

async function prepare(courseSlug: string): Promise<Ready | Extract<OptionsResult, { ok: false }>> {
  const blockId = lynkBlockId(courseSlug);
  const course = blockId ? await getCourseBySlug(courseSlug) : null;
  if (!blockId || !course) return { ok: false, reason: 'unknown_class', fallbackUrl: null };
  const fallbackUrl = lynkCheckoutUrl(courseSlug, 'landing_page');
  if (lynkApiMode() === 'off') return { ok: false, reason: 'off', fallbackUrl };

  const block = await getBlock(blockId);
  if (!block.ok || !block.data) {
    // BLOCK_NOT_FOUND here means the product is hidden on the Lynk page.
    const reason = block.http === 404 || block.http === 422 ? 'not_orderable' : 'lynk_down';
    console.error(`Own checkout: Lynk block for ${courseSlug} unavailable (${block.code}).`);
    return { ok: false, reason, fallbackUrl };
  }
  const b = block.data;
  const price = typeof b.price === 'number' && b.price > 0 ? b.price : null;
  if (
    b.checkout_mode !== 'api' ||
    price === null ||
    b.has_required_addon ||
    b.has_variants ||
    b.requires_shipping ||
    buildCustomAnswers(b.questions, 'x@gmail.com') === null
  ) {
    console.error(`Own checkout: ${courseSlug} cannot be ordered through the Lynk API (mode ${b.checkout_mode}).`);
    return { ok: false, reason: 'not_orderable', fallbackUrl };
  }

  const list = await listPaymentMethods(price);
  const methods = list.ok && list.data ? toPayMethods(list.data, price) : [];
  if (methods.length === 0) return { ok: false, reason: 'lynk_down', fallbackUrl };
  for (const m of methods) methodLabels.set(m.code, m.label);

  return { blockId, block: b, title: course.title, price, methods, addons: await offerAddons(b, courseSlug) };
}

/** What the order page needs before the form is sent: the price Lynk will bill and the ways to pay it. */
export async function loadCheckoutOptions(courseSlug: string): Promise<OptionsResult> {
  const ready = await prepare(courseSlug);
  if ('ok' in ready) return ready;
  return { ok: true, title: ready.title, price: ready.price, methods: ready.methods, addons: ready.addons };
}

export type QuoteResult = { ok: true; quote: Quote } | { ok: false; code: string; fallbackUrl: string | null };

/**
 * Stands in for the buyer when only the price is asked. A preview makes no
 * order (Lynk's docs), and the address is on our own domain, never a person's.
 */
const PRICE_CHECK_BUYER = { name: 'Cek Harga', email: 'cek-harga@cecelinachang.com', phone: '6281200000000' };

/**
 * The price of a basket: the class, the ticked add-ons and a voucher, with
 * each payment method's fee on that amount. Without a voucher the sum is ours
 * to make (Lynk's own prices); a voucher is always checked with Lynk, which
 * alone knows what it takes off.
 */
export async function quoteOwnOrder(input: QuoteInput): Promise<QuoteResult> {
  const ready = await prepare(input.courseSlug);
  if ('ok' in ready) return { ok: false, code: ready.reason.toUpperCase(), fallbackUrl: ready.fallbackUrl };
  const fallbackUrl = lynkCheckoutUrl(input.courseSlug, 'landing_page');

  const chosen = pickAddons(ready, input.addons);
  if (!chosen) return { ok: false, code: 'ADDON_INVALID', fallbackUrl };
  let subtotal = ready.price + chosen.reduce((sum, a) => sum + a.price, 0);
  let discount = 0;
  let total = subtotal;

  if (input.voucher) {
    // Any method will do for the goods; a bank's fee is a flat one.
    const probe = ready.methods.find((m) => m.group === 'bank') ?? ready.methods[0];
    const answers = buildCustomAnswers(ready.block.questions, PRICE_CHECK_BUYER.email) ?? [];
    const preview = await previewCheckout({
      block_id: ready.blockId,
      quantity: 1,
      payment_method: probe.code,
      buyer: PRICE_CHECK_BUYER,
      ...(answers.length ? { custom_answers: answers } : {}),
      ...(chosen.length ? { addons: chosen.map((a) => a.id) } : {}),
      voucher_code: input.voucher,
    });
    if (!preview.ok || !preview.data) return { ok: false, code: preview.code, fallbackUrl };
    ({ subtotal, discount, total } = preview.data);
  }

  if (total === ready.price) return { ok: true, quote: { subtotal, discount, total, methods: ready.methods, voucher: input.voucher } };
  const list = await listPaymentMethods(total);
  const methods = list.ok && list.data ? toPayMethods(list.data, total) : [];
  if (methods.length === 0) return { ok: false, code: 'LYNK_DOWN', fallbackUrl };
  return { ok: true, quote: { subtotal, discount, total, methods, voucher: input.voucher } };
}

async function qrPng(qrString: string): Promise<string | undefined> {
  try {
    return await QRCode.toDataURL(qrString, { errorCorrectionLevel: 'M', margin: 3, scale: 8 });
  } catch {
    return undefined;
  }
}

interface PaymentFields {
  va_number?: string | null;
  qr_string?: string | null;
  payment_url?: string | null;
}

/**
 * Which instructions to show. Lynk's rule: if the field for the method's flow
 * is missing from the answer, send the payment page instead.
 */
async function instructions(payment: PaymentFields): Promise<Pick<PayOrder, 'flow' | 'vaNumber' | 'qrPng' | 'paymentUrl'> | null> {
  if (payment.va_number) return { flow: 'va_number', vaNumber: payment.va_number };
  if (payment.qr_string) {
    const png = await qrPng(payment.qr_string);
    if (png) return { flow: 'qr', qrPng: png };
  }
  if (payment.payment_url && /^https:\/\//.test(payment.payment_url)) return { flow: 'redirect', paymentUrl: payment.payment_url };
  return null;
}

function labelFor(code: string | null | undefined, fallback?: PayFlow): string {
  const known = code ? methodLabels.get(code.toUpperCase()) : undefined;
  if (known) return known;
  if (fallback === 'qr') return 'QRIS';
  return code ? code.toUpperCase() : '';
}

async function fromCheckout(c: LynkCheckout, method: PayMethod): Promise<PayOrder | null> {
  if (!c.order_id) return null;
  const how = await instructions(c);
  if (!how && c.status !== 'PAID') return null;
  return {
    orderId: c.order_id,
    status: c.status === 'PAID' ? 'PAID' : 'PENDING',
    methodCode: method.code,
    methodLabel: method.label,
    flow: how?.flow ?? method.flow,
    ...how,
    total: typeof c.grand_total === 'number' ? c.grand_total : method.total,
    expiresAt: c.expires_at ?? null,
  };
}

export type CreateResult =
  | {
      ok: true;
      order: PayOrder;
      /** What the class costs, without the payment fee: the Purchase value for Meta. */
      goods: number;
      /** The classes bought as add-ons, opened together with the main one when paid. */
      addonSlugs: string[];
    }
  | { ok: false; code: string; fallbackUrl: string | null };

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Creates the Lynk order for a checked form and returns how to pay it. */
export async function createOwnOrder(input: OwnCheckoutInput, ip?: string): Promise<CreateResult> {
  const ready = await prepare(input.courseSlug);
  if ('ok' in ready) return { ok: false, code: ready.reason.toUpperCase(), fallbackUrl: ready.fallbackUrl };
  const fallbackUrl = lynkCheckoutUrl(input.courseSlug, 'landing_page');

  const method = ready.methods.find((m) => m.code === input.method);
  if (!method) return { ok: false, code: 'PAYMENT_METHOD_UNAVAILABLE', fallbackUrl };
  const answers = buildCustomAnswers(ready.block.questions, input.email);
  if (answers === null) return { ok: false, code: 'NOT_ORDERABLE', fallbackUrl };
  const chosen = pickAddons(ready, input.addons);
  if (!chosen) return { ok: false, code: 'ADDON_INVALID', fallbackUrl };

  let res = await createCheckout(
    {
      block_id: ready.blockId,
      quantity: 1,
      payment_method: method.code,
      // The form's email is also where Lynk sends the receipt.
      buyer: { name: input.name, email: input.email, phone: input.phone, ...(ip && ip !== 'unknown' ? { ip } : {}) },
      ...(answers.length ? { custom_answers: answers } : {}),
      ...(chosen.length ? { addons: chosen.map((a) => a.id) } : {}),
      ...(input.voucher ? { voucher_code: input.voucher } : {}),
    },
    // Prefixed so a value can never collide with one from another tool using the same store.
    `web-${input.attempt}`,
  );

  // 202: Lynk has not decided yet and an order may already exist. Ask a few
  // times for the stored result; never start over with a new key.
  for (let i = 0; i < 4 && res.code === 'CHECKOUT_PENDING' && res.data?.checkout_id; i += 1) {
    await sleep(2000);
    res = await getCheckout(res.data.checkout_id);
  }

  if (!res.ok || !res.data || res.code === 'CHECKOUT_PENDING') {
    console.error(`Own checkout: Lynk refused an order for ${input.courseSlug} (${res.code}).`);
    return { ok: false, code: res.code === 'CHECKOUT_PENDING' ? 'CHECKOUT_SLOW' : res.code, fallbackUrl };
  }
  const order = await fromCheckout(res.data, method);
  if (!order) return { ok: false, code: 'NO_INSTRUCTIONS', fallbackUrl };
  for (const a of chosen) {
    // Paid for, but the site cannot tell which class it is: Cece has to deliver it.
    if (!a.courseSlug) console.error(`Own checkout: add-on "${a.name}" on order ${order.orderId} matches no class; it will not open by itself.`);
  }
  const addonSlugs = chosen.flatMap((a) => (a.courseSlug ? [a.courseSlug] : []));
  return { ok: true, order, goods: Math.max(0, order.total - method.fee), addonSlugs };
}

export type ReadResult = { ok: true; order: PayOrder } | { ok: false; code: string };

/** The current state of an order: still to pay (with the instructions again), paid, or expired. */
export async function readOwnOrder(orderId: string): Promise<ReadResult> {
  const res = await getOrder(orderId);
  if (!res.ok || !res.data) return { ok: false, code: res.code };
  const o = res.data;
  const how = o.status === 'PENDING' && o.payment ? await instructions(o.payment) : null;
  const purchaseUrl = o.status === 'PAID' && o.purchase_url && /^https:\/\//.test(o.purchase_url) ? o.purchase_url : undefined;
  return {
    ok: true,
    order: {
      orderId: o.order_id,
      status: o.status,
      methodCode: o.payment?.method?.toUpperCase() ?? '',
      methodLabel: labelFor(o.payment?.method, how?.flow),
      flow: how?.flow ?? 'redirect',
      ...how,
      total: o.grand_total,
      expiresAt: o.expires_at,
      ...(purchaseUrl ? { purchaseUrl } : {}),
    },
  };
}
