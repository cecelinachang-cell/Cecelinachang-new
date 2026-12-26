export const WHATSAPP_NUMBER = '6281284250718';

/**
 * Every WhatsApp number that really is ours, shown on /kontak#nomor-resmi so
 * buyers can recognise someone who only claims to be Cece's admin. A new
 * number must be added here before anyone uses it with customers.
 */
export const OFFICIAL_NUMBERS = [
  { name: 'Cece', display: '0812-8425-0718', use: 'Tanya soal kelas dan masakan' },
  { name: 'Admin toko', display: '0811-1305-2129', use: 'Alat masak, stok, dan ongkir' },
  { name: 'Asisten kelas', display: '0877-9121-5932', use: 'Balasan otomatis dan kabar pesanan kelas' },
] as const;

/** The contact email shown to visitors and used as Reply-To on our emails. */
export const CONTACT_EMAIL = 'cecelinachang@gmail.com';

/** The Facebook Page "Cece Lina Chang" (no vanity URL yet). */
export const FACEBOOK_URL = 'https://www.facebook.com/profile.php?id=61593280396044';

/** Canonical host. The apex 308s to www, so every absolute URL we emit must be www. */
export const SITE_URL = 'https://www.cecelinachang.com';

/** Shop-wide Shopee store URL, used when a product has no specific Shopee link. */
export const SHOPEE_SHOP_URL =
  process.env.NEXT_PUBLIC_SHOPEE_SHOP_URL || 'https://shopee.co.id/cecelinachang';

export function waLink(message: string): string {
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
}

/** Per-product Shopee link, falling back to the shop URL when empty. */
export function shopeeLink(productUrl?: string | null): string {
  return productUrl?.trim() || SHOPEE_SHOP_URL;
}
