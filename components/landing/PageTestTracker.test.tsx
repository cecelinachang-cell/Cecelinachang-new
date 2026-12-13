// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { PAGE_TEST_COOKIE, type PageArm } from '@/lib/pageTest';

const sent: string[] = [];
vi.mock('@/lib/pixels', () => ({ trackPixelCustom: (name: string) => sent.push(name) }));
const { PageTestTracker } = await import('./PageTestTracker');

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let host: HTMLDivElement | null = null;

afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
  sent.length = 0;
  document.cookie = `${PAGE_TEST_COOKIE}=; path=/; max-age=0`;
});

function mount(page: PageArm, cookie: string | null) {
  if (cookie) document.cookie = `${PAGE_TEST_COOKIE}=${cookie}; path=/`;
  host = document.createElement('div');
  host.innerHTML = `
    <a id="pay" href="/daftar/bakso-sapi-premium">Bayar Sekarang</a>
    <a id="lynk" href="https://lynk.id/cecelinachang/x/checkout"><span id="inner">Bayar</span></a>
    <a id="wa" href="https://wa.me/62812">Tanya Cece</a>`;
  document.body.appendChild(host);
  root = createRoot(document.createElement('div'));
  act(() => root!.render(<PageTestTracker page={page} contentId="bakso-sapi-premium" />));
}

function tap(id: string) {
  document.getElementById(id)!.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
}

describe('PageTestTracker', () => {
  it('counts a view and each pay tap for the page the visitor was dealt', () => {
    mount('baru', 'baru');
    tap('pay');
    tap('inner');
    tap('wa');
    expect(sent).toEqual(['LP_View_BARU', 'LP_Checkout_BARU', 'LP_Checkout_BARU']);
  });

  it('works the same on the old page', () => {
    mount('lama', 'lama');
    tap('pay');
    expect(sent).toEqual(['LP_View_LAMA', 'LP_Checkout_LAMA']);
  });

  it('counts nothing for visitors outside the test or dealt the other page', () => {
    mount('baru', null);
    tap('pay');
    act(() => root?.unmount());
    mount('baru', 'lama');
    tap('pay');
    expect(sent).toEqual([]);
  });
});
