import { MapPin, MessageCircle } from 'lucide-react';
import { waLink } from '@/lib/links';
import { STORE } from '@/lib/localStore';
import { POLICIES } from '@/lib/policies';

export default function VisitStore({ message }: { message: string }) {
  return (
    <aside className="plate mb-10 p-5 sm:mb-14 sm:p-6">
      <h2 className="flex items-center gap-2 text-2xl font-extrabold leading-tight">
        <MapPin className="h-7 w-7 shrink-0" aria-hidden="true" />
        {STORE.name}
      </h2>
      <div className="text-lg leading-relaxed">
        <div>
          <p className="mt-2">
            <a href={STORE.mapsUrl} target="_blank" rel="noopener noreferrer" className="link font-normal">
              {STORE.addressLine}
            </a>
          </p>
          <p className="mt-2">
            Sabtu 10.00–13.30. Minggu tutup. Senin buka pukul 10.00. Jam hari lain ada di Google Maps. Janjian dulu lewat WhatsApp, biar unitnya siap.
          </p>
          <p className="mt-2">
            {POLICIES.PRODUCT_WARRANTY} Kalau nggak sempat datang, kami kirim ke seluruh Indonesia. Balasan admin jam 09.00–17.00.
          </p>
          <a href={waLink(message)} target="_blank" rel="noopener noreferrer" className="btn-secondary mt-4 w-full sm:w-auto">
            <MessageCircle className="h-6 w-6 shrink-0" aria-hidden="true" />
            Chat <span className="whitespace-nowrap">{STORE.phoneDisplay}</span>
          </a>
        </div>
      </div>
    </aside>
  );
}
