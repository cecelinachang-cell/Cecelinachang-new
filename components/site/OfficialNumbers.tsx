import { BadgeCheck } from 'lucide-react';
import { OFFICIAL_NUMBERS } from '@/lib/links';

/**
 * For visitors who were contacted by someone claiming to be Cece's admin.
 * The numbers are text to compare with, not links: the chat button is above.
 */
const RULES = [
  'Kelas online dibayar hanya di website ini, tidak pernah lewat transfer ke rekening pribadi.',
  'Barang toko dan kelas langsung: transfer hanya setelah chat dengan nomor di atas.',
  'Kami tidak pernah minta kode OTP atau PIN, dan tidak pernah kirim file APK.',
];

export function OfficialNumbers() {
  return (
    <section id="nomor-resmi" aria-labelledby="judul-nomor-resmi" className="plate scroll-mt-28 p-5 sm:p-6">
      <h2 id="judul-nomor-resmi" className="text-[1.75rem] font-extrabold leading-tight">Nomor WhatsApp resmi kami</h2>
      <p className="mt-2 text-lg leading-relaxed">Sebelum transfer, cocokkan dulu nomornya dengan daftar ini.</p>
      <ul className="mt-3 divide-y-2 divide-line">
        {OFFICIAL_NUMBERS.map((n) => (
          <li key={n.display} className="py-4">
            <p className="text-lg font-extrabold">{n.name}</p>
            <p className="figures whitespace-nowrap text-2xl font-extrabold leading-snug">{n.display}</p>
            <p className="text-lg text-ink-soft">{n.use}</p>
          </li>
        ))}
      </ul>
      <h3 className="mt-3 text-xl font-extrabold leading-snug">Ada yang mengaku admin Cece?</h3>
      <ul className="mt-3 space-y-3 text-lg leading-relaxed">
        {RULES.map((rule) => (
          <li key={rule} className="flex items-start gap-3">
            <BadgeCheck className="mt-1 h-6 w-6 shrink-0 text-green" aria-hidden="true" />
            <span>{rule}</span>
          </li>
        ))}
      </ul>
      <p className="mt-4 rounded-[12px] bg-band p-4 text-lg leading-relaxed">
        <strong>Nomornya tidak ada di sini?</strong> Jangan transfer dulu. Tanya Cece lewat tombol WhatsApp di atas.
      </p>
    </section>
  );
}
