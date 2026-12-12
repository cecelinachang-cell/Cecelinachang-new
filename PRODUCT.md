# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Class buyers:** Indonesian home cooks, mostly women aged about 40 to 65. Cece's Instagram audience is 85% women aged 35 to 54. They buy on an Android phone or iPhone, often straight from an Instagram, TikTok or Facebook video. Many are not confident online: English payment forms, Google Drive and hidden menus lose them. Some cook for family and grandchildren; some want to sell what they make.
- **Store buyers:** people who want kitchen appliances and bakeware from the CeceLinaChang Store in Kota Tangerang, mostly the Signora brand. They mostly order through WhatsApp, or visit the store by appointment. The store also ships across Indonesia.
- Buyers ask for help on WhatsApp (0812-8425-0718). Every question a page leaves unanswered turns into a chat.

## Product Purpose

cecelinachang.com sells and delivers Cece Lina Chang's recorded cooking and baking classes, and shows the store's products.

- **Classes:** 8 video classes, Rp 199.000 to Rp 599.000, with lifetime access: Bakso Sapi Premium, Lapis Legit, Otak-Otak, Meat Pie, Ogura Softcake, Mocha & Pandan Sponge Cake, Fu Kian, Go Hiong Roll. A buyer picks a class, pays on the site, and watches it.
- **Store:** product pages that lead to a WhatsApp order.
- **Offline:** hands-on classes at the store (page `/kelas-masak-tangerang`).
- **Recipes:** recipe pages bring search traffic.
- **Success means:** more paid class orders, fewer "how do I pay" and "where is my class" chats, and more buyers coming back for a second class.

## Positioning

Cece Lina Chang is the teacher. She is a cooking teacher and content creator with about 88.000 Instagram followers. The Bakso class description says she has run a bakso factory since 1998.

The classes teach from zero, in short videos a buyer can replay. Cece answers questions on WhatsApp, and the Bakso class carries a refund guarantee (Garansi Bakso Kenyal). No neighbouring cooking site can truthfully claim Cece herself, her factory experience, or her students' WhatsApp messages.

## Operating Context

- **Traffic:** Instagram, TikTok and Meta ads (all Meta campaigns paused since 10 Dec 2026), plus Google search for recipes and the store.
- **Ads:** they currently point at `/lp/<slug>` URLs, which must keep working.
- **Payment:** our own order page `/daftar/<slug>` creates the order through the Lynk Open API (QRIS, e-wallet, virtual account) and shows the QR or payment code on the site. If that fails, the buyer goes to Lynk's own page instead. The switch is `NEXT_PUBLIC_OWN_CHECKOUT_SLUGS`.
- **After payment:** Lynk's webhook calls Cece's Apps Script, which shares the class's Google Drive folder with the buyer's Gmail and sends Purchase to Meta.
- **Watching:** "Kelas Saya" (`/belajar`) plays the classes on the site through Mux once the videos are uploaded. Until then, buyers watch on Google Drive.
- **Tracking:** Meta pixel and TikTok events must keep firing: ViewContent, InitiateCheckout, AddPaymentInfo and Purchase, plus the custom events LP_*, OC_* and LP_CheckoutBack/Help.
- **Catalogue:** classes and store items are edited in `/admin` (Supabase/Neon). Some prices are forced in `lib/price-overrides.ts`.

## Capabilities and Constraints

- Stack: Next.js 15 App Router on Vercel, Tailwind 4. Deploys come from `main` in GitHub `cecelinachang-cell/Cecelinachang-new`.
- One page per class (decided 11 Dec 2026). The old `/kursus/<slug>` and `/lp/<slug>` links must open that page, with their query strings and ad tags kept.
- Claims the site must never make:
  - "halal" or health claims
  - "anti gagal" or "pasti berhasil"
  - income promises
  - made-up totals or "value" stacks
  - deadlines that aren't real
- Testimonials must be real student messages only.
- Prices come from the catalogue and the overrides. They are never typed into the page copy.
- Open: Cece's Mux account and uploads, and the Apps Script access check, are not set up yet.

## Brand Commitments

- Name: **Cece Lina Chang**. The store is CeceLinaChang Store.
- Voice (confirmed 11 Dec 2026): Cece talks about herself as "Cece" and calls the buyer "kamu". Plain, warm Indonesian, as in a WhatsApp chat. Buttons and labels are in Indonesian only.

## Evidence on Hand

- **Student counts:** 469 Bakso students, from the catalogue's students field; "750+ murid" across classes, as stated on the site today.
- **Testimonials:** real student WhatsApp messages and photos, in `public/images/testimonials/` (bakso, lapis) and in the testimonials table in `/admin`.
- **Photos:** a photo of each class's dish in `public/images/*.webp`, and Cece's portraits `public/images/lina-avatar.jpeg` and `lina-avatar-240.jpg`.
- **Videos:** four short clips of Cece in `public/videos/`.
- **Guarantee:** Garansi Bakso Kenyal. Practise twice within 30 days and get Cece's help; if the bakso still isn't kenyal, the class is refunded.
- **Absent, so never fabricate:**
  - star ratings
  - press mentions
  - certificates
  - a total value
- **Inconsistency to fix with the owner:** the home page says "18 thn pengalaman pabrik bakso", but the class description says the factory has run since 1998.

## Product Principles

1. One obvious next step on every screen. A buyer should never wonder where to tap.
2. Say it the way Cece would in a WhatsApp chat: short Indonesian sentences, no English labels, no jargon.
3. Keep the buyer on the site to pay and to watch. Send them elsewhere only when there is no other way.
4. Show real proof only: Cece, her dishes, her students' own messages.
5. Help is always one tap away, on WhatsApp.

## Accessibility & Inclusion

Most buyers are over 40, on a phone, often reading without glasses at arm's length. That means:
- large body text and high contrast
- big tap targets
- no hover-only controls and no gestures that can't be seen
- no carousel as the only way to reach content
- no truncated text or small grey print
- captions and speed controls on videos

Aim for WCAG 2.2 AA as the floor.
