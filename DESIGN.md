---
name: Cece Lina Chang
description: Online cooking and baking classes from Cece, built for Indonesian women about 40-65 on phones.
colors:
  ink: "#13294B"
  ink-soft: "#3A4E68"
  paper: "#FFFFFF"
  band: "#EEF2F6"
  line: "#C5D0DC"
  field-line: "#5B6B82"
  red: "#C8231B"
  red-deep: "#A51A13"
  green: "#145A2A"
  green-soft: "#E6F2EA"
  focus: "#F2C230"
typography:
  display:
    fontFamily: "Atkinson Hyperlegible Next, ui-sans-serif, system-ui, sans-serif"
    fontSize: "2.375rem"
    fontWeight: 800
    lineHeight: 1.15
    letterSpacing: "-0.015em"
  headline:
    fontFamily: "Atkinson Hyperlegible Next, ui-sans-serif, system-ui, sans-serif"
    fontSize: "2rem"
    fontWeight: 800
    lineHeight: 1.2
    letterSpacing: "-0.01em"
  title:
    fontFamily: "Atkinson Hyperlegible Next, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 800
    lineHeight: 1.35
  body-lg:
    fontFamily: "Atkinson Hyperlegible Next, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.3125rem"
    fontWeight: 400
    lineHeight: 1.5
  body:
    fontFamily: "Atkinson Hyperlegible Next, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.1875rem"
    fontWeight: 400
    lineHeight: 1.55
  label:
    fontFamily: "Atkinson Hyperlegible Next, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 700
    lineHeight: 1.25
  price:
    fontFamily: "Atkinson Hyperlegible Next, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.75rem"
    fontWeight: 800
    letterSpacing: "-0.01em"
    fontFeature: "\"tnum\", \"lnum\""
rounded:
  thumb: "10px"
  field: "12px"
  button: "14px"
  plate: "18px"
  full: "9999px"
spacing:
  gutter: "16px"
  gutter-sm: "24px"
  plate-pad: "16px"
  section: "48px"
components:
  button-primary:
    backgroundColor: "{colors.red}"
    textColor: "{colors.paper}"
    typography: "{typography.body-lg}"
    rounded: "{rounded.button}"
    padding: "12px 24px"
    height: "60px"
    width: "100%"
  button-primary-hover:
    backgroundColor: "{colors.red-deep}"
  button-secondary:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.button}"
    padding: "10px 16px"
    height: "56px"
  button-secondary-hover:
    backgroundColor: "{colors.band}"
  plate:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.plate}"
    padding: "{spacing.plate-pad}"
  price-plate:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    typography: "{typography.price}"
    rounded: "{rounded.thumb}"
  sign:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
  nav-item:
    textColor: "{colors.paper}"
    typography: "{typography.label}"
    height: "64px"
  nav-item-current:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
  option-chosen:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    rounded: "{rounded.field}"
    height: "56px"
  option-idle:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.field}"
    height: "56px"
  input-text:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    typography: "{typography.body-lg}"
    rounded: "{rounded.field}"
    height: "56px"
---

# Design System: Cece Lina Chang

## Overview

**Creative North Star: "Enamel Dapur Cece"**

Cece's kitchen enamelware and shop sign, built to research rules for buyers over 40. The audience is Indonesian women about 40-65, mostly ibu rumah tangga, on phones, arriving from a reel. Every choice serves one job: she must see a real teacher, read the full price, tap one obvious button, pay on our own page, and watch in Kelas Saya. The rules come from `CLC-System/elder-web-research-2026-12-11.md` (NN/g, GOV.UK, WCAG, Indonesian studies); where the enamel theme and a rule disagree, the rule wins.

The surface is flat: navy enamel ink on white, an enamel-white band behind alternating sections, rounded plates with a thick navy rim, and red spent on exactly one button per screen. One family, Atkinson Hyperlegible Next, with hierarchy by size and weight only. Pages are one column (max 672px on class pages, 1024px for chrome), built from the same few plates: the sign, the class plate, the help plate, the numbered step list. Nothing moves, floats, or rotates.

The old cream / terracotta / serif look is retired. Its token names (`cream`, `terracotta`, `rust-ink`, `butter`, `charcoal-brown`, `pencil-blue`, `sambal`, `sambal-deep`, `kecap`, `steel`, `steel-line`, `enamel`, `seledri`, `mie`) survive in `app/globals.css` only as aliases onto this palette so older components render on-system; new code uses the real names (`ink`, `red`, `green`, ...). `font-serif`, `font-hand`, `font-display` and `font-lp` all resolve to Atkinson.

**Key Characteristics:**
- Body text 19px (`text-base` is remapped to 1.1875rem); nothing public under 16px.
- 7:1 contrast for all running text; navy on white is 14.5:1.
- Targets at least 48px; the primary button 60px tall and full width.
- One red primary action per screen.
- Visible, worded navigation; every link underlined.
- No carousels, pop-ups, autoplay, countdowns or sticky/floating bars.
- WhatsApp help with Cece's name on every page.
- Cece's real face and real student proof; FAQ answers printed open.
- Instant state swaps; the only motion is the pressed button sinking 2px.

## Colors

Navy enamel and white, with red reserved for the action and green for "done".

### Primary
- **Red Enamel** (red): the single primary action per screen ("Bayar Sekarang"), the error border on a field, the text caret. Nowhere else.
- **Deep Red Enamel** (red-deep): primary button rim, hover and busy state.

### Secondary
- **Enamel Green** (green): ticks, "murid sudah ikut", paid / done states, the guarantee shield. At 8.3:1 on white and 7.4:1 on the band it meets the 7:1 rule even as body text.
- **Pale Green** (green-soft): background behind a success message.

### Neutral
- **Enamel Blue Ink** (ink): all text, plate rims, the sign band, the price plate, a chosen option. 14.5:1 on white, 12.9:1 on band.
- **Soft Ink** (ink-soft): secondary text (student counts, captions, quote sources). 8.5:1 on white, 7.6:1 on band.
- **Paper** (paper): page ground and plate fill.
- **Enamel Band** (band): full-width section bands ("Cara daftar", closing price block), hover fill on plates and secondary buttons.
- **Divider Line** (line): FAQ and list dividers, screenshot frames. 1.6:1, so it never carries text or marks a control boundary.
- **Field Line** (field-line, alias `steel-line`): borders of inputs and unchosen options, 5.4:1 on white for WCAG 1.4.11.
- **Focus Yellow** (focus): the 3px focus outline and text selection.

### Named Rules
**The One Red Button Rule.** Red appears on one action per screen. If a second thing wants to be red, it becomes a navy-rimmed secondary button or an underlined link.

**The Seven-to-One Rule.** Running text is ink or ink-soft on paper or band (7:1 or better). Large bold text and button labels may drop to 4.5:1 (white on red is 5.7:1); nothing smaller may.

**The Solid Plate Rule.** Text never sits on a photo. A photo is framed by a plate rim and the words go on white or navy below it.

## Typography

**Display, Body and Label Font:** Atkinson Hyperlegible Next (fallback `ui-sans-serif, system-ui, sans-serif`), loaded with `next/font/google` as `--font-atkinson` in `app/layout.tsx`.

**Character:** One sturdy, low-vision family (distinct I / l / 1 and O / 0). Hierarchy comes from size and weight 800 versus 400, never from a second face, italics, or letter-spaced caps.

### Hierarchy
The Tailwind scale is remapped in `@theme` so the default utility names give elder-safe sizes: `text-xs` 16px, `text-sm` 17px, `text-base` 19px, `text-lg` 21px, `text-xl` 24px, `text-2xl` 28px, `text-3xl` 32px, `text-4xl` 38px, `text-5xl` 46px.
- **Display** (800, 30px mobile / 38px from `sm`, 1.15): the class name in the first plate (h1).
- **Headline** (800, 28px / 32px, tight, balanced): section heads (h2).
- **Title** (800, 24px, 1.35): FAQ questions, sub-heads, item names in rows.
- **Body large** (400, 21px, 1.5-1.65): the default for paragraphs, lists, steps and quotes on public pages (`text-lg leading-relaxed`); measure about 40ch for the lead.
- **Body** (400, 19px, 1.55): base body, captions, footer address.
- **Label** (700, 17px): the four nav words under their icons.
- **Price** (800, 28px, tabular lining figures): prices on the navy price plate; row prices in 21px bold `figures`.

### Named Rules
**The Nineteen Floor Rule.** Body is 19px or more; prices and steps 21px or more; no public text under 16px. Only the admin (`app/admin/admin.css`, `body.admin-mode`) restores Tailwind's default sizes for its dense tables.

**The Tabular Price Rule.** Prices, durations, counts and step numbers use tabular lining figures (`.figures` or `.price-plate`).

## Layout

Single column, mobile first, sized for a 375px phone. Page gutters 16px, 24px from `sm`. Class pages cap at 672px (`max-w-2xl`); header and footer content cap at 1024px (`max-w-5xl`). Sections are separated by 48px; alternating emphasis uses a full-bleed band with 3px navy top and bottom rules rather than cards on cards.

Class page order (the course-page order buyers know): class plate with photo (2:1), name, student count, price plate, full-width red button, price note and underlined WhatsApp link, all inside the first viewport; then student messages, what you get, what is taught, preview video, "Cara daftar" steps on the band, the teacher with her real photo, FAQ (open), and the price and red button once more at the end.

Lists of classes and products are full-width rows (photo left, name / price / worded link right), never a multi-column grid of small cards. The header is not sticky; on a phone a fixed bar would take a fifth of the screen.

## Elevation & Depth

Flat. Depth comes from 3px navy rims and the band tone, not shadow. The only shadows are on buttons, to read as a physical enamel sign that can be pressed.

### Shadow Vocabulary
- **Button rest** (`box-shadow: 0 3px 8px rgb(19 41 75 / 0.28)`): primary button.
- **Button pressed** (`box-shadow: 0 1px 3px rgb(19 41 75 / 0.3)`): primary button `:active`, with `translateY(2px)`.
- **Secondary rest** (`box-shadow: 0 2px 6px rgb(19 41 75 / 0.16)`): secondary button.

### Named Rules
**The Flat Enamel Rule.** No gradients, shine, texture, glass or blur. Plates are flat white with a navy rim.

**The Sink Rule.** State changes are instant (colour swaps at 80ms or less). The only movement on the site is a pressed button sinking 2px. No entrance animations, no scroll effects.

## Shapes

Rounded rectangles with thick rims, like enamel plates. Plates 18px radius with a 3px navy rim; buttons 14px with a 3px rim; options and inputs 12px; photo thumbnails 10px with a 2px navy rim; Cece's face and step numbers are circles (the face with a 3px white rim on navy). Teacher photo: 14px radius, 3px navy rim.

## Components

### Buttons
- **Shape:** 14px radius, 3px rim.
- **Primary:** red fill, red-deep rim, white 21px weight-800 label, min height 60px, full width on class and checkout pages, a lock icon before "Bayar Sekarang". Hover deepens to red-deep; pressed sinks 2px with a tighter shadow; busy state stays red-deep with a wait cursor.
- **Secondary:** white fill, navy rim, navy 19px weight-800 label, min height 56px. Hover fills band; pressed sinks 2px. Used for "Tanya Cece di WhatsApp" in the footer and "Lihat N pesan murid lainnya".
- **Focus:** every control shows a 3px focus-yellow outline, offset 3px.

### Links
- **Style:** navy, bold, always underlined (2px, offset 0.2em); hover thickens to 3px. Footer links are white underlined on navy. A worded link may end with a chevron, never be an icon alone.

### Cards / Containers
- **Plate:** white, 18px radius, 3px navy rim, 16px padding (20-24px from `sm`). The class plate puts the dish photo across the top above a 3px navy rule.
- **Class / product row:** a whole plate is one link: 112px photo thumb (160px from `sm`), name 24px bold, price 21px bold tabular, "Lihat kelas" / "Lihat detail" underlined. Products add a second full-width worded WhatsApp row (56px) under a divider.
- **Help plates:** guarantee and bonus boxes are plates with a large green shield or navy gift icon beside a 24px bold head.

### Inputs / Fields
- **Style:** white, 2px field-line border, 12px radius, 56px tall, 21px text, label above the field.
- **Focus:** border turns navy plus a 3px focus-yellow outline.
- **Error:** red border with the message in words next to the field.

### Navigation
- **Sign (header):** solid navy band. Cece's round face (56px, white rim), "Cece Lina Chang" at 22px extra-bold, "Guru masak · Kota Tangerang" below. Under a faint white rule, four worded items with 24px icons in a full-width grid, each 64px tall: Kelas, Kelas Saya, Toko, Tanya (WhatsApp). Current page inverts to white with navy text.
- **Footer:** navy. A white-rimmed help plate first ("Ada yang mau ditanyakan?", Cece's number, a secondary WhatsApp button), then three columns of underlined worded links.

### Chosen Option (signature)
Payment method, class part and watched part share one interaction: tap an option and it inverts instantly to a navy plate with white text and a large white tick (stroke 4); unchosen options are white with a field-line rim and band hover. Group headers show a 32px circle that fills with the tick when open. State is never shown by grey or colour alone; payment states are named in words (Belum dibayar, Menunggu pembayaran, Lunas; Perlu diperbaiki).

### Price Plate
The price on a house-number plate: navy fill, white 28px weight-800 tabular figures, 10px radius, no wrap. It appears in the first plate and again in the closing band.

### Step List
Numbered circles (44px, navy, white 24px figures) beside 21px step text; screen readers hear "Langkah N".

### Student Messages
Real WhatsApp messages stacked one under another, no swipe row. Each is a plate with a small framed screenshot (opens full size) beside the typed quote at 21px and the source in ink-soft bold. The first three are open; the rest sit behind one worded secondary button.

### FAQ
A definition list with 2px line dividers: question 24px bold, answer 21px, all printed open. No accordions.

## Do's and Don'ts

### Do:
- **Do** keep body at 19px or more and running text at 7:1 or better.
- **Do** make every tap target at least 48px and the primary button 60px, full width.
- **Do** put exactly one red button on a screen, labelled in plain Indonesian.
- **Do** keep the four worded nav items visible and underline every text link.
- **Do** put WhatsApp help with Cece's name on every page (it is in the header and footer).
- **Do** show Cece's real face: the header uses `public/images/cece-wajah.webp`, a 240x240 crop made with `cwebp -crop 290 50 380 380 -resize 240 240` from `public/images/uploads/settings/hero_image/migrated-0-1784362982350.webp` (Cece's real photo); the teacher section and /tentang use the full photo.
- **Do** use real proof only: student WhatsApp screenshots, catalogue student counts, the Garansi Bakso Kenyal.
- **Do** print FAQ answers open and name every state in words.
- **Do** write in Cece's voice with "kamu", in plain Indonesian, sentences under 20 words.
- **Do** swap states instantly; only the pressed button sinks 2px.

### Don't:
- **Don't** use carousels, swipe rows, autoplay, countdowns, pop-ups or sticky/floating bars.
- **Don't** hide navigation behind a menu icon or use an icon without a word.
- **Don't** put text on a photo or use grey for meaning.
- **Don't** use the `about_image` setting (it still holds a cartoon avatar) on public pages.
- **Don't** bring back cream, terracotta or a serif display face; the old token names are aliases only.
- **Don't** add gradients, shine, texture, glass or entrance animations.
- **Don't** write claims the business cannot back: halal, health claims, "anti gagal", "pasti berhasil", income promises, invented totals or ratings, fake deadlines.
