import { beforeEach, describe, expect, it, vi } from 'vitest';

// A tiny stand-in for the two tables, answering the exact queries buyers.ts sends.
type Order = { order_id: string; email: string; course_slug: string; paid: boolean; closed: boolean; sent: boolean; value: unknown; fbc: unknown; addons?: unknown };
type Buyer = { email: string; course_slug: string; emailed: boolean };
const db = { orders: [] as Order[], buyers: [] as Buyer[] };

function fakeSql(strings: TemplateStringsArray, ...values: unknown[]): Promise<Record<string, unknown>[]> {
  const q = strings.join('?').replace(/\s+/g, ' ').trim();
  const v = values as string[];
  const open = (o: Order) => !o.paid && !o.closed;
  if (q.startsWith('create') || q.startsWith('alter') || q.startsWith('update own_orders set capi_sent_at = paid_at')) return Promise.resolve([]);
  if (q.startsWith('insert into own_orders')) {
    if (!db.orders.some((o) => o.order_id === v[0])) db.orders.push({ order_id: v[0], email: v[1], course_slug: v[2], paid: false, closed: false, sent: false, value: v[3], fbc: v[4], addons: v[10] });
    return Promise.resolve([]);
  }
  if (q.startsWith('update own_orders set paid_at')) {
    const o = db.orders.find((x) => x.order_id === v[0]);
    if (!o) return Promise.resolve([]);
    o.paid = true;
    return Promise.resolve([{ email: o.email, course_slug: o.course_slug, addon_slugs: o.addons }]);
  }
  if (q.startsWith('insert into class_buyers')) {
    if (db.buyers.some((b) => b.email === v[0] && b.course_slug === v[1])) return Promise.resolve([]);
    db.buyers.push({ email: v[0], course_slug: v[1], emailed: false });
    return Promise.resolve([{ email: v[0] }]);
  }
  if (q.startsWith('update own_orders set closed_at = now() where order_id')) {
    const o = db.orders.find((x) => x.order_id === v[0] && open(x));
    if (o) o.closed = true;
    return Promise.resolve([]);
  }
  if (q.startsWith('select order_id from own_orders where email')) {
    return Promise.resolve(db.orders.filter((o) => o.email === v[0] && open(o)).map((o) => ({ order_id: o.order_id })));
  }
  if (q.startsWith('select order_id from own_orders where paid_at is null')) {
    return Promise.resolve(db.orders.filter(open).map((o) => ({ order_id: o.order_id })));
  }
  if (q.startsWith('update own_orders set closed_at = now() where paid_at is null')) return Promise.resolve([]);
  if (q.startsWith('update own_orders set phone = null')) return Promise.resolve([]);
  if (q.startsWith('select course_slug from class_buyers')) {
    return Promise.resolve(db.buyers.filter((b) => b.email === v[0]).map((b) => ({ course_slug: b.course_slug })));
  }
  if (q.startsWith('update class_buyers set ready_email_sent_at = now()')) {
    const b = db.buyers.find((x) => x.email === v[0] && x.course_slug === v[1] && !x.emailed);
    if (!b) return Promise.resolve([]);
    b.emailed = true;
    return Promise.resolve([{ email: b.email }]);
  }
  if (q.startsWith('update class_buyers set ready_email_sent_at = null')) {
    const b = db.buyers.find((x) => x.email === v[0] && x.course_slug === v[1]);
    if (b) b.emailed = false;
    return Promise.resolve([]);
  }
  if (q.startsWith('update own_orders set capi_sent_at = now()')) {
    const o = db.orders.find((x) => x.order_id === v[0] && x.paid && !x.sent);
    if (!o) return Promise.resolve([]);
    o.sent = true;
    return Promise.resolve([
      { email: o.email, course_slug: o.course_slug, value: o.value, fbc: o.fbc, fbp: null, client_ip: null, user_agent: null, source_url: null, phone_hash: null, paid_at: new Date(0) },
    ]);
  }
  if (q.startsWith('update own_orders set capi_sent_at = null')) {
    const o = db.orders.find((x) => x.order_id === v[0]);
    if (o) o.sent = false;
    return Promise.resolve([]);
  }
  throw new Error(`unexpected query: ${q}`);
}

const lynk = new Map<string, string>();
vi.mock('@/lib/db', () => ({ getSql: () => fakeSql, isDbConfigured: () => true }));
vi.mock('@/lib/lynkApi', () => ({
  getOrder: async (id: string) => {
    const status = lynk.get(id);
    return status
      ? { ok: true, http: 200, code: 'ORDER_STATUS_OK', data: { order_id: id, status } }
      : { ok: false, http: 404, code: 'ORDER_NOT_FOUND', data: null };
  },
}));

const capi = { configured: true, accept: true, sent: [] as { orderId: string; value: unknown; fbc: unknown }[] };
vi.mock('@/lib/metaCapi', () => ({
  isCapiConfigured: () => capi.configured,
  sendPurchase: async (o: { orderId: string; value: unknown; fbc: unknown }) => {
    if (capi.accept) capi.sent.push({ orderId: o.orderId, value: o.value, fbc: o.fbc });
    return capi.accept;
  },
}));

const buyers = await import('./buyers');

beforeEach(() => {
  db.orders = [];
  db.buyers = [];
  lynk.clear();
  capi.configured = true;
  capi.accept = true;
  capi.sent = [];
});

describe('buyer list', () => {
  it('gives the class to the email on the form once Lynk says PAID, with any email provider', async () => {
    await buyers.recordOrder('o1', '  Ibu.Ani@Yahoo.co.id ', 'bakso-sapi-premium');
    expect(await buyers.ownedFromBuyerList('ibu.ani@yahoo.co.id')).toEqual([]);
    const grant = await buyers.grantPaidOrder('o1');
    expect(grant).toEqual({ email: 'ibu.ani@yahoo.co.id', courseSlug: 'bakso-sapi-premium', isNew: true });
    expect(await buyers.ownedFromBuyerList('IBU.ANI@yahoo.co.id')).toEqual(['bakso-sapi-premium']);
  });

  it('opens the classes bought as add-ons together with the main one', async () => {
    await buyers.recordOrder('o1', 'a@gmail.com', 'bakso-sapi-premium', { addonSlugs: ['go-hiong-roll', 'fu-kian'] });
    expect(await buyers.ownedFromBuyerList('a@gmail.com')).toEqual([]);
    const grant = await buyers.grantPaidOrder('o1');
    expect(grant).toEqual({ email: 'a@gmail.com', courseSlug: 'bakso-sapi-premium', isNew: true, alsoSlugs: ['go-hiong-roll', 'fu-kian'] });
    await buyers.grantPaidOrder('o1');
    expect(await buyers.ownedFromBuyerList('a@gmail.com')).toEqual(['bakso-sapi-premium', 'go-hiong-roll', 'fu-kian']);
  });

  it('is safe to grant the same order twice, and ignores orders not made on our page', async () => {
    await buyers.recordOrder('o1', 'a@gmail.com', 'otak-otak');
    await buyers.grantPaidOrder('o1');
    expect((await buyers.grantPaidOrder('o1'))?.isNew).toBe(false);
    expect(await buyers.ownedFromBuyerList('a@gmail.com')).toEqual(['otak-otak']);
    expect(await buyers.grantPaidOrder('from-lynk-page')).toBeNull();
  });

  it('on sign-in, turns a paid open order into access and closes an expired one', async () => {
    await buyers.recordOrder('paid', 'b@gmail.com', 'meat-pie');
    await buyers.recordOrder('expired', 'b@gmail.com', 'fu-kian');
    lynk.set('paid', 'PAID');
    lynk.set('expired', 'EXPIRED');
    const grants = await buyers.checkOpenOrdersFor('b@gmail.com');
    expect(grants.map((g) => g.courseSlug)).toEqual(['meat-pie']);
    expect(await buyers.ownedFromBuyerList('b@gmail.com')).toEqual(['meat-pie']);
    expect(db.orders.find((o) => o.order_id === 'expired')?.closed).toBe(true);
  });

  it('leaves a still-pending order open for the next check', async () => {
    await buyers.recordOrder('later', 'c@gmail.com', 'lapis-legit');
    lynk.set('later', 'PENDING');
    const sweep = await buyers.sweepOpenOrders();
    expect(sweep.checked).toBe(1);
    expect(sweep.grants).toEqual([]);
    lynk.set('later', 'PAID');
    expect((await buyers.sweepOpenOrders()).grants.map((g) => g.email)).toEqual(['c@gmail.com']);
  });

  it('lets only one request send the "kelas siap" email, and retries after a failed send', async () => {
    await buyers.recordOrder('o1', 'd@gmail.com', 'ogura-softcake');
    await buyers.grantPaidOrder('o1');
    expect(await buyers.claimReadyEmail('d@gmail.com', 'ogura-softcake')).toBe(true);
    expect(await buyers.claimReadyEmail('d@gmail.com', 'ogura-softcake')).toBe(false);
    await buyers.releaseReadyEmail('d@gmail.com', 'ogura-softcake');
    expect(await buyers.claimReadyEmail('d@gmail.com', 'ogura-softcake')).toBe(true);
  });

  it('sends one Purchase to Meta when an order is paid, with the click data from the order page', async () => {
    const click = { fbc: 'fb.1.1797000000000.abc', fbp: null, ip: null, userAgent: null, sourceUrl: null, phoneHash: null };
    await buyers.recordOrder('p1', 'e@gmail.com', 'bakso-sapi-premium', { value: 599000, click });
    expect(capi.sent).toEqual([]);
    await buyers.grantPaidOrder('p1');
    await buyers.grantPaidOrder('p1');
    expect(capi.sent).toEqual([{ orderId: 'p1', value: 599000, fbc: 'fb.1.1797000000000.abc' }]);
  });

  it('tries the Purchase again on the next check when Meta refuses it, and sends nothing without a token', async () => {
    await buyers.recordOrder('p2', 'f@gmail.com', 'otak-otak', { value: 499000 });
    capi.accept = false;
    await buyers.grantPaidOrder('p2');
    expect(capi.sent).toEqual([]);
    capi.accept = true;
    await buyers.grantPaidOrder('p2');
    expect(capi.sent.map((x) => x.orderId)).toEqual(['p2']);

    capi.configured = false;
    await buyers.recordOrder('p3', 'g@gmail.com', 'otak-otak');
    await buyers.grantPaidOrder('p3');
    expect(capi.sent.map((x) => x.orderId)).toEqual(['p2']);
  });
});

describe('grantClass', () => {
  it('gives a class once per email and reports whether it is new', async () => {
    const { grantClass, ownedFromBuyerList } = await import('@/lib/members/buyers');
    const first = await grantClass(' Lama@Gmail.com ', 'meat-pie', 'drive');
    expect(first).toEqual({ email: 'lama@gmail.com', courseSlug: 'meat-pie', isNew: true });
    const again = await grantClass('lama@gmail.com', 'meat-pie', 'hadiah');
    expect(again.isNew).toBe(false);
    expect(await ownedFromBuyerList('lama@gmail.com')).toEqual(['meat-pie']);
  });
});
