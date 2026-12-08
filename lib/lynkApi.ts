import type { LynkPaymentMethod, OrderStatus } from '@/lib/ownCheckout';
import * as mock from '@/lib/lynkApiMock';

/**
 * Server-only client for Lynk's Open API (https://api.lynk.id/docs), used by
 * our own order page (lib/ownCheckout.ts). Never import from a client
 * component: LYNK_API_KEY lets its holder create orders in Cece's store.
 *
 * The key is made in lynk.id under Settings > Integrations > API Keys and
 * stored as the LYNK_API_KEY env var. Lynk always sets the price; nothing
 * here ever sends one. A product ("block") can only be ordered through the
 * API while it is shown (not hidden) on the public Lynk page.
 *
 * Limits per key: 60 reads and 30 writes a minute. Order status is therefore
 * cached for a few seconds and the page polls slowly (see OwnCheckout.tsx).
 */
const BASE_URL = 'https://api.lynk.id';

export type LynkApiMode = 'live' | 'mock' | 'off';

/**
 * "mock" answers from lib/lynkApiMock.ts, for local previews: no key, no
 * real order. It can never switch on in the production deployment.
 */
export function lynkApiMode(): LynkApiMode {
  if (process.env.LYNK_API_MOCK === '1' && process.env.VERCEL_ENV !== 'production') return 'mock';
  return process.env.LYNK_API_KEY ? 'live' : 'off';
}

export interface LynkResult<T> {
  ok: boolean;
  /** HTTP status; 0 when Lynk could not be reached. */
  http: number;
  /** Lynk's `code`, e.g. CHECKOUT_CREATED or BLOCK_NOT_FOUND. Logic goes by this, never by the message. */
  code: string;
  data: T | null;
}

export interface LynkBlockDetail {
  block_id: string;
  name: string;
  price: number | null;
  checkout_mode: 'api' | 'link' | null;
  checkout_url: string | null;
  has_required_addon?: boolean;
  has_variants?: boolean;
  requires_shipping?: boolean;
  questions?: { key: string | null; title: string | null; type?: string | null; required?: boolean }[];
  /** Extras the seller set on the product in Lynk, each with its own price. */
  addons?: { id: string | null; name: string | null; price: number }[];
}

export interface LynkCheckoutRequest {
  block_id: string;
  quantity: 1;
  payment_method: string;
  buyer: { name: string; email: string; phone: string; ip?: string };
  custom_answers?: { key: string; answer: string }[];
  /** Add-on ids from the block detail. */
  addons?: string[];
  /** A voucher made in Lynk; Lynk decides what it takes off. */
  voucher_code?: string;
}

/** POST /v1/checkouts/preview: what Lynk would bill, without making an order. */
export interface LynkPreview {
  subtotal: number;
  discount: number;
  /** Goods minus the voucher: what the payment fee is worked out on. */
  total: number;
  fee: number;
  grand_total: number;
}

export interface LynkCheckout {
  checkout_id: string;
  order_id?: string;
  status?: 'PENDING' | 'PAID';
  total?: number;
  grand_total?: number;
  payment_method?: string | null;
  payment_url?: string | null;
  qr_string?: string;
  va_number?: string;
  expires_at?: string | null;
}

export interface LynkOrder {
  order_id: string;
  status: OrderStatus;
  total: number;
  grand_total: number;
  created_at: string | null;
  expires_at: string | null;
  payment: { method: string | null; va_number: string | null; qr_string: string | null; payment_url: string | null } | null;
  purchase_url?: string | null;
}

interface CallOptions {
  method?: 'GET' | 'POST';
  body?: unknown;
  idempotencyKey?: string;
  timeoutMs?: number;
}

async function call<T>(path: string, options: CallOptions = {}): Promise<LynkResult<T>> {
  const key = process.env.LYNK_API_KEY;
  if (!key) return { ok: false, http: 0, code: 'NOT_CONFIGURED', data: null };
  try {
    const res = await fetch(`${BASE_URL}${path}`, {
      method: options.method ?? 'GET',
      headers: {
        Authorization: `Bearer ${key}`,
        Accept: 'application/json',
        ...(options.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(options.idempotencyKey ? { 'Idempotency-Key': options.idempotencyKey } : {}),
      },
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      cache: 'no-store',
      signal: AbortSignal.timeout(options.timeoutMs ?? 15_000),
    });
    const json = (await res.json().catch(() => null)) as { status?: string; code?: string; data?: T | null } | null;
    const code = typeof json?.code === 'string' ? json.code : `HTTP_${res.status}`;
    return { ok: res.ok && json?.status === 'success', http: res.status, code, data: json?.data ?? null };
  } catch (err) {
    // Never log the request: it carries the key and the buyer's details.
    console.error('Lynk API unreachable:', err instanceof Error ? err.name : 'error');
    return { ok: false, http: 0, code: 'NETWORK_ERROR', data: null };
  }
}

// --- small in-memory caches (per server instance) ---------------------------

interface Cached<T> {
  value: T;
  until: number;
}
const methodCache = new Map<number, Cached<LynkPaymentMethod[]>>();
const blockCache = new Map<string, Cached<LynkBlockDetail>>();
const orderCache = new Map<string, Cached<LynkResult<LynkOrder>>>();
const TEN_MINUTES = 10 * 60 * 1000;
/** Two polls of the same order inside this window cost Lynk one read. */
const ORDER_CACHE_MS = 4000;

function fresh<T>(entry: Cached<T> | undefined, now: number): T | undefined {
  return entry && entry.until > now ? entry.value : undefined;
}

/** The payment methods the store offers, with each one's fee for `amount` rupiah. */
export async function listPaymentMethods(amount: number): Promise<LynkResult<LynkPaymentMethod[]>> {
  if (lynkApiMode() === 'mock') return { ok: true, http: 200, code: 'PAYMENT_METHOD_LIST_OK', data: mock.paymentMethods(amount) };
  const now = Date.now();
  const hit = fresh(methodCache.get(amount), now);
  if (hit) return { ok: true, http: 200, code: 'PAYMENT_METHOD_LIST_OK', data: hit };
  const res = await call<{ items?: LynkPaymentMethod[] }>(`/v1/payment-methods?amount=${encodeURIComponent(String(amount))}`);
  const items = Array.isArray(res.data?.items) ? res.data.items : null;
  if (res.ok && items) {
    methodCache.set(amount, { value: items, until: now + TEN_MINUTES });
    return { ...res, data: items };
  }
  return { ...res, ok: false, data: null };
}

/** One product with its questions and its checkout mode. */
export async function getBlock(blockId: string): Promise<LynkResult<LynkBlockDetail>> {
  if (lynkApiMode() === 'mock') return { ok: true, http: 200, code: 'BLOCK_DETAIL_OK', data: mock.block(blockId) };
  const now = Date.now();
  const hit = fresh(blockCache.get(blockId), now);
  if (hit) return { ok: true, http: 200, code: 'BLOCK_DETAIL_OK', data: hit };
  const res = await call<LynkBlockDetail>(`/v1/blocks/${encodeURIComponent(blockId)}`);
  if (res.ok && res.data) blockCache.set(blockId, { value: res.data, until: now + TEN_MINUTES });
  return res;
}

const previewCache = new Map<string, Cached<LynkResult<LynkPreview>>>();
const PREVIEW_CACHE_MS = 60_000;

/**
 * The exact price of an order (add-ons and voucher included) without making
 * it. Lynk refuses here what it would refuse at checkout, such as an unknown
 * voucher (VOUCHER_INVALID). Answers are kept a minute, because the same
 * basket is often asked for again while the buyer ticks boxes.
 */
export async function previewCheckout(body: LynkCheckoutRequest): Promise<LynkResult<LynkPreview>> {
  if (lynkApiMode() === 'mock') return mock.previewCheckout(body);
  const now = Date.now();
  const key = JSON.stringify(body);
  if (previewCache.size > 200) for (const [k, v] of previewCache) if (v.until <= now) previewCache.delete(k);
  const hit = fresh(previewCache.get(key), now);
  if (hit) return hit;
  const res = await call<LynkPreview>('/v1/checkouts/preview', { method: 'POST', body });
  // Refusals are kept too: a wrong voucher typed twice costs Lynk one call.
  if (res.ok || res.http === 422) previewCache.set(key, { value: res, until: now + PREVIEW_CACHE_MS });
  return res;
}

/**
 * Creates the order and returns how the buyer pays. Safe to retry with the
 * same `idempotencyKey`: Lynk answers with the first order again.
 * A 202 (code CHECKOUT_PENDING) means "ask again with getCheckout".
 */
export async function createCheckout(body: LynkCheckoutRequest, idempotencyKey: string): Promise<LynkResult<LynkCheckout>> {
  if (lynkApiMode() === 'mock') return mock.createCheckout(body, idempotencyKey);
  // Lynk itself waits up to about 50 seconds before it answers 202.
  return call<LynkCheckout>('/v1/checkouts', { method: 'POST', body, idempotencyKey, timeoutMs: 55_000 });
}

/** The stored result of a checkout that first answered 202. */
export async function getCheckout(checkoutId: string): Promise<LynkResult<LynkCheckout>> {
  if (lynkApiMode() === 'mock') return mock.getCheckout(checkoutId);
  return call<LynkCheckout>(`/v1/checkouts/${encodeURIComponent(checkoutId)}`);
}

/** Whether an order is paid, and how to pay it while it is not. */
export async function getOrder(orderId: string): Promise<LynkResult<LynkOrder>> {
  if (lynkApiMode() === 'mock') return mock.getOrder(orderId);
  const now = Date.now();
  if (orderCache.size > 500) for (const [k, v] of orderCache) if (v.until <= now) orderCache.delete(k);
  const hit = fresh(orderCache.get(orderId), now);
  if (hit) return hit;
  const res = await call<LynkOrder>(`/v1/orders/${encodeURIComponent(orderId)}`);
  if (res.ok) orderCache.set(orderId, { value: res, until: now + ORDER_CACHE_MS });
  return res;
}
