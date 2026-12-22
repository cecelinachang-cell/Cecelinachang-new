# Page test: old plain page against the new class page (Dec 2026)

**Ended 22 Dec 2026: every visitor gets the new page.** Counts from Meta, 13 to 22 Dec:

| Page | Visits | Tapped "Bayar" | Share | Paid |
|---|---|---|---|---|
| lama | 525 | 17 | 3,2% | 4 |
| baru | 367 | 19 | 5,2% | 7 |

The new page leads on taps and sales, but by less than the "double" that rule 2 asks for, so this is not a proven win. Rule 2 keeps the new page in that case too. To run the test again, put the slug back in `PAGE_TEST_SLUGS`.

Code: `lib/pageTest.ts`, `middleware.ts`, `components/landing/PageTestTracker.tsx`. Class: Bakso Sapi Premium only.

## Why

Ad visitors who tap "Bayar" (InitiateCheckout per landing-page view, Meta):

| Days | Page visits | Tapped "Bayar" | Share |
|---|---|---|---|
| 3–7 Dec 2026 | 466 | 25 | 5,4% |
| 8–13 Dec 2026 | 562 | 6 | 1,1% |

In those days our own order page (8 Dec), the guarantee lines (9 Dec) and the whole-site redesign (12 Dec) went live, and the ad traffic changed too. The numbers can't say which one caused the drop. This test puts the page question on its own.

The order page is not part of the question: "Bayar" is counted on the tap, before the order page opens, and both pages send the tap to the same order page.

## The two pages

Every ad links to `/lp/bakso-sapi-premium`. Each new visitor there is dealt one page at random, 50/50, and keeps it for 30 days (cookie `uji_halaman`).

- **lama**: the plain page ads opened until 12 Dec (`components/landing/PlainLandingBody.tsx`, arm C of the November test), with the guarantee lines of 9 Dec. Shown by rewrite: the address bar stays on `/lp/bakso-sapi-premium`, and the page has no site header or footer.
- **baru**: today's class page, `/kursus/bakso-sapi-premium`. Visitors are redirected there, exactly as every visitor was before this test.

Ad tags (utm_*, fbclid) are kept on both. Visitors who reach the class page any other way (Google, the class list, Instagram bio) are not in the test and are not counted.

To look at a page yourself: `/lp/bakso-sapi-premium?lp=lama` or `?lp=baru`. This also switches your own cookie.

## How to read the result

Meta Events Manager → dataset `CeceLinaChang.com` → Overview, custom events:

| Event | Meaning |
|---|---|
| `LP_View_LAMA` / `LP_View_BARU` | a visitor in the test opened that page |
| `LP_Checkout_LAMA` / `LP_Checkout_BARU` | that visitor tapped a pay button (opens the order page) |
| `LP_Purchase_LAMA` / `LP_Purchase_BARU` | that visitor paid on the order page, while the page was still open |

- **Main number:** `LP_Checkout_X ÷ LP_View_X`, the share who tap "Bayar".
- **Sales:** `LP_Purchase_X`. Too few to decide on (expect a handful per page), but a page that wins on taps and loses badly on sales needs a second look. A buyer who closes the order page and pays later is not counted on either side.

## Rules

1. **Read after about 200 visits per page.** At Rp 244.000 a day that is about 4 days.
2. **A winner:** one page's tap share is at least double the other's, with at least 8 taps. Otherwise run to about 400 visits per page (about 8 days). Still not double: call it a tie and keep the new page.
3. **Stop early** only if, after about 100 visits each, one page has 0 taps and the other 6 or more.
4. **During the test** don't edit either page, the price or the order page. Ad, budget and targeting changes are fine: visitors are dealt at random, so both pages get the same traffic.
5. **Afterwards:** empty `PAGE_TEST_SLUGS` in `lib/pageTest.ts` (everyone gets the new page), or, if the old page wins, make it the page the ads open.
