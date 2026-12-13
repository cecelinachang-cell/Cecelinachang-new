'use client';

import { useEffect } from 'react';
import { trackPixelCustom } from '@/lib/pixels';
import { pageTestEvent, readPageArmCookie, type PageArm } from '@/lib/pageTest';

/**
 * Reports the page test (lib/pageTest.ts) for the page it sits on: LP_View_X
 * once on load and LP_Checkout_X on every tap that opens the checkout (our
 * order page or Lynk), where X is LAMA or BARU. Counts only visitors whose
 * cookie says they were dealt this page, so people who reach the class page
 * any other way (Google, the class list) stay out of the numbers. One
 * capture-phase listener covers every pay button, the sticky bar and the
 * offer sheet included, without touching the buttons themselves.
 */
export function PageTestTracker({ page, contentId }: { page: PageArm; contentId: string }) {
  useEffect(() => {
    if (readPageArmCookie(document.cookie) !== page) return;
    trackPixelCustom(pageTestEvent('View', page), { contentId });

    function onClick(event: MouseEvent) {
      const link = (event.target as Element | null)?.closest?.('a[href*="/daftar/"], a[href*="lynk.id"]');
      if (link) trackPixelCustom(pageTestEvent('Checkout', page), { contentId });
    }

    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, [page, contentId]);

  return null;
}
