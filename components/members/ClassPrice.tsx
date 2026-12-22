import { formatRupiah } from "@/lib/ownCheckout";
import type { MemberPrice } from "@/lib/members/offer";

/**
 * The price of a class offered in Kelas Saya. With a member price (checked
 * with Lynk) it leads, and the normal price stands struck behind it.
 */
export function ClassPrice({ price, duration, member }: { price: string; duration: string; member?: MemberPrice }) {
  if (!member) {
    return (
      <p className="mt-1 text-lg">
        <strong className="font-display font-extrabold">{price}</strong>
        <span className="text-steel"> · video {duration}</span>
      </p>
    );
  }
  return (
    <div className="mt-1 text-lg leading-snug">
      <p>
        Harga murid <strong className="font-display text-xl font-extrabold whitespace-nowrap">{formatRupiah(member.price)}</strong>
      </p>
      <p className="text-steel">
        <span className="sr-only">Harga biasa </span>
        <s className="whitespace-nowrap">{formatRupiah(member.normal)}</s>
      </p>
      <p className="text-steel">Video {duration}</p>
    </div>
  );
}

export const MEMBER_PRICE_NOTE = "Harga khusus untuk yang sudah punya kelas Cece. Potongannya terpasang sendiri waktu daftar.";
