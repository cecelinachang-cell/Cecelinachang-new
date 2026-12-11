import { randomBytes } from 'node:crypto';
import type { LynkPaymentMethod } from '@/lib/ownCheckout';
import type { LynkBlockDetail, LynkCheckout, LynkCheckoutRequest, LynkOrder, LynkPreview, LynkResult } from '@/lib/lynkApi';

/**
 * A stand-in for Lynk's API, for local previews and tests of the order page
 * (LYNK_API_MOCK=1, see lynkApiMode in lib/lynkApi.ts). No request leaves the
 * machine and no real order exists.
 *
 * Fees copy what Lynk answered for the real store on 6 Dec 2026. An order
 * turns PAID about 25 seconds after it is made, so the whole flow can be
 * watched. Type "kedaluwarsa" as the name to see an order expire instead.
 *
 * The add-on and the voucher below are made up for the preview: the real
 * ones are whatever Cece sets on the product and under Vouchers in Lynk.
 */
const PAID_AFTER_MS = 25_000;
const EXPIRE_DEMO_MS = 20_000;

interface MockOrder {
  order: LynkOrder;
  checkoutId: string;
  createdAt: number;
  paidAt: number | null;
}

const orders = new Map<string, MockOrder>();
const byAttempt = new Map<string, string>();

export function paymentMethods(amount: number): LynkPaymentMethod[] {
  const pct = (rate: number) => Math.round(amount * rate);
  return [
    { code: 'SA', name: 'ShopeePay', category: 'Instant Payment', payment_flow: 'redirect', fee: pct(0.0167) },
    { code: 'OV', name: 'OVO', category: 'Instant Payment', payment_flow: 'redirect', fee: pct(0.0167) },
    { code: 'SQ', name: 'QRIS', category: 'Instant Payment', payment_flow: 'qr', fee: pct(0.007) },
    { code: 'DA', name: 'DANA', category: 'Instant Payment', payment_flow: 'redirect', fee: pct(0.0167) },
    { code: 'BC', name: 'BCA Virtual Account', category: 'Virtual Account', payment_flow: 'va_number', fee: 4400 },
    { code: 'M2', name: 'Mandiri Virtual Account', category: 'Virtual Account', payment_flow: 'va_number', fee: 4000 },
    { code: 'BR', name: 'BRI Virtual Account', category: 'Virtual Account', payment_flow: 'va_number', fee: 4000 },
    { code: 'BT', name: 'Permata Virtual Account', category: 'Virtual Account', payment_flow: 'va_number', fee: 3000 },
    { code: 'VA', name: 'Maybank Virtual Account', category: 'Virtual Account', payment_flow: 'va_number', fee: 3000 },
    { code: 'BV', name: 'BSI Virtual Account', category: 'Virtual Account', payment_flow: 'va_number', fee: 4000 },
    { code: 'I1', name: 'BNI Virtual Account', category: 'Virtual Account', payment_flow: 'va_number', fee: 3000 },
    { code: 'B1', name: 'CIMB Niaga Virtual Account', category: 'Virtual Account', payment_flow: 'va_number', fee: 3000 },
    { code: 'A1', name: 'ATM Bersama Virtual Account', category: 'Others', payment_flow: 'va_number', fee: 3000 },
    { code: 'FT', name: 'Retail Outlet (Alfamart, Pegadaian, Pos)', category: 'Others', payment_flow: 'va_number', fee: 5000 },
    { code: 'VC', name: 'Credit card (Visa, Mastercard)', category: 'Credit cards issued by banks in Indonesia', payment_flow: 'redirect', fee: pct(0.0332) },
  ];
}

// Lynk owns the prices; the mock repeats the ones on the site on 6 Dec 2026.
const MOCK_PRICES: Record<string, number> = {
  ep36mr441n81: 199000,
  pq2gv02qpwv6: 299000,
  wx5m745vrwmo: 399000,
  v7xp2nxxjklm: 299000,
  r89n5393k4v2: 399000,
  '0erkqp3nekly': 399000,
  yrjo962jjj6j: 599000,
  pk25xg58j5pw: 699000,
};

function priceOf(blockId: string): number {
  return MOCK_PRICES[blockId] ?? 199000;
}

// Made up: a second class offered as an extra on the Bakso class only.
const MOCK_ADDONS: Record<string, { id: string; name: string; price: number }[]> = {
  yrjo962jjj6j: [{ id: '6a0c0de0000000000000a001-0001-00001', name: 'Kelas Go Hiong Roll', price: 199000 }],
};

// Made up: one code worth a fixed amount off.
const MOCK_VOUCHERS: Record<string, number> = { CONTOH: 50000 };

type Priced = { subtotal: number; discount: number; total: number } | { code: string };

/** What Lynk would charge for the goods: price, chosen add-ons, minus the voucher. */
function priceBody(body: LynkCheckoutRequest): Priced {
  const known = MOCK_ADDONS[body.block_id] ?? [];
  let subtotal = priceOf(body.block_id);
  for (const id of body.addons ?? []) {
    const addon = known.find((a) => a.id === id);
    if (!addon) return { code: 'ADDON_INVALID' };
    subtotal += addon.price;
  }
  let discount = 0;
  if (body.voucher_code) {
    const off = MOCK_VOUCHERS[body.voucher_code.toUpperCase()];
    if (!off) return { code: 'VOUCHER_INVALID' };
    discount = Math.min(off, subtotal);
  }
  return { subtotal, discount, total: subtotal - discount };
}

function methodFor(code: string, amount: number): LynkPaymentMethod | undefined {
  const method = paymentMethods(amount).find((m) => m.code === code.toUpperCase());
  return method && method.code !== 'VC' ? method : undefined;
}

export function previewCheckout(body: LynkCheckoutRequest): LynkResult<LynkPreview> {
  const priced = priceBody(body);
  if ('code' in priced) return { ok: false, http: 422, code: priced.code, data: null };
  const method = methodFor(body.payment_method, priced.total);
  if (!method) return { ok: false, http: 422, code: 'PAYMENT_METHOD_UNAVAILABLE', data: null };
  const fee = method.fee ?? 0;
  return { ok: true, http: 200, code: 'PRICE_PREVIEW', data: { ...priced, fee, grand_total: priced.total + fee } };
}

export function block(blockId: string): LynkBlockDetail {
  return {
    block_id: blockId,
    name: 'Kelas contoh',
    price: priceOf(blockId),
    checkout_mode: 'api',
    checkout_url: `https://lynk.id/cecelinachang/${blockId}/checkout`,
    has_required_addon: false,
    has_variants: false,
    requires_shipping: false,
    addons: MOCK_ADDONS[blockId] ?? [],
    questions: [
      {
        key: 'Alamat GMAIL untuk akses kelas (wajib @gmail.com)',
        title: 'Alamat GMAIL untuk akses kelas (wajib @gmail.com)',
        type: 'short_answer',
        required: true,
      },
    ],
  };
}

function asCheckout(entry: MockOrder): LynkCheckout {
  const { order } = entry;
  return {
    checkout_id: entry.checkoutId,
    order_id: order.order_id,
    status: order.status === 'PAID' ? 'PAID' : 'PENDING',
    total: order.total,
    grand_total: order.grand_total,
    payment_method: order.payment?.method ?? null,
    payment_url: order.payment?.payment_url ?? null,
    ...(order.payment?.qr_string ? { qr_string: order.payment.qr_string } : {}),
    ...(order.payment?.va_number ? { va_number: order.payment.va_number } : {}),
    expires_at: order.expires_at,
  };
}

export function createCheckout(body: LynkCheckoutRequest, idempotencyKey: string): LynkResult<LynkCheckout> {
  const known = byAttempt.get(idempotencyKey);
  if (known) {
    const entry = orders.get(known);
    if (entry) return { ok: true, http: 200, code: 'CHECKOUT_CREATED', data: asCheckout(entry) };
  }
  const priced = priceBody(body);
  if ('code' in priced) return { ok: false, http: 422, code: priced.code, data: null };
  const method = methodFor(body.payment_method, priced.total);
  if (!method) {
    return { ok: false, http: 422, code: 'PAYMENT_METHOD_UNAVAILABLE', data: null };
  }
  const now = Date.now();
  const expireDemo = /kedaluwarsa/i.test(body.buyer.name);
  // The real QRIS window seen in Lynk's own examples is about ten minutes.
  const windowMs = expireDemo ? EXPIRE_DEMO_MS : method.payment_flow === 'qr' ? 10 * 60 * 1000 : 24 * 60 * 60 * 1000;
  const orderId = randomBytes(16).toString('hex');
  const order: LynkOrder = {
    order_id: orderId,
    status: 'PENDING',
    total: priced.total,
    grand_total: priced.total + (method.fee ?? 0),
    created_at: new Date(now).toISOString(),
    expires_at: new Date(now + windowMs).toISOString(),
    payment: {
      method: method.code,
      va_number: method.payment_flow === 'va_number' ? `8808${String(now).slice(-12)}` : null,
      qr_string:
        method.payment_flow === 'qr'
          ? `00020101021226610016ID.CO.CONTOH.WWW0118936000000000000000021000000000000303UMI51440014ID.CO.QRIS.WWW0215ID10000000000000303UMI5204581253033605802ID5913CONTOH SAJA6009TANGERANG6105151116304${orderId.slice(0, 4).toUpperCase()}`
          : null,
      payment_url: 'https://example.com/halaman-pembayaran-contoh',
    },
    purchase_url: null,
  };
  const entry: MockOrder = { order, checkoutId: `k${randomBytes(16).toString('hex')}`, createdAt: now, paidAt: expireDemo ? null : now + PAID_AFTER_MS };
  orders.set(orderId, entry);
  byAttempt.set(idempotencyKey, orderId);
  return { ok: true, http: 201, code: 'CHECKOUT_CREATED', data: asCheckout(entry) };
}

function settle(entry: MockOrder, now: number): void {
  const { order } = entry;
  if (order.status !== 'PENDING') return;
  if (entry.paidAt !== null && now >= entry.paidAt) {
    order.status = 'PAID';
    order.payment = null;
    order.purchase_url = 'https://example.com/halaman-akses-contoh';
  } else if (order.expires_at && now >= new Date(order.expires_at).getTime()) {
    order.status = 'EXPIRED';
    order.payment = null;
  }
}

export function getCheckout(checkoutId: string): LynkResult<LynkCheckout> {
  for (const entry of orders.values()) {
    if (entry.checkoutId === checkoutId) return { ok: true, http: 200, code: 'CHECKOUT_CREATED', data: asCheckout(entry) };
  }
  return { ok: false, http: 404, code: 'CHECKOUT_NOT_FOUND', data: null };
}

export function getOrder(orderId: string): LynkResult<LynkOrder> {
  const entry = orders.get(orderId);
  if (!entry) return { ok: false, http: 404, code: 'ORDER_NOT_FOUND', data: null };
  settle(entry, Date.now());
  return { ok: true, http: 200, code: 'ORDER_STATUS_OK', data: { ...entry.order, payment: entry.order.payment ? { ...entry.order.payment } : null } };
}

/** Tests only: forget every mock order. */
export function resetMock(): void {
  orders.clear();
  byAttempt.clear();
}
