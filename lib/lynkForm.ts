/**
 * The Lynk checkout form is in English only, for every class (read on the
 * live Bakso and Lapis Legit forms, 6 Dec 2026): "Buyer Info", "Select
 * payment method", "Buy Now". Our buyers are mostly Indonesian women over 40.
 *
 * Why this exists (Meta pixel, 3-5 Dec 2026): 281 landing-page views led to
 * 15 taps on "Bayar Sekarang" and 4 paid orders, so about 3 in 4 people who
 * open the form leave it. Lynk's form cannot be translated or pre-filled from
 * our side, so the page says what each English label means before the tap
 * (components/landing/FormGuide.tsx) and again to anyone who comes back
 * without paying (components/landing/CheckoutReturnHelp.tsx).
 *
 * `en` is the label exactly as Lynk prints it, in the order the buyer meets
 * it. Check the live form again before editing: a wrong label here sends the
 * buyer looking for something that is not on the form.
 */
export const LYNK_FORM_TERMS: readonly { en: string; id: string }[] = [
  { en: 'Email', id: 'email kamu, boleh Gmail yang sama' },
  { en: 'Name', id: 'nama kamu' },
  { en: 'Phone number', id: 'nomor WhatsApp' },
  { en: 'Select payment method', id: 'pilih cara bayar' },
  { en: 'Confirm Method', id: 'tombol hijau setelah pilih cara bayar' },
  { en: 'I agree to the Terms of Use', id: 'centang kotaknya' },
  { en: 'Buy Now', id: 'tombol hijau untuk bayar' },
];

/** Where the guide sits on the page; the help card scrolls here. */
export const FORM_GUIDE_ID = 'arti-formulir';
