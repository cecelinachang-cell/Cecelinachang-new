import { FORM_GUIDE_ID, LYNK_FORM_TERMS } from '@/lib/lynkForm';

/**
 * What the English labels on the Lynk checkout form mean, in the order the
 * buyer meets them (lib/lynkForm.ts). Sits with the "Cara daftar" steps so
 * it is read before the tap; the help card for people who come back without
 * paying (CheckoutReturnHelp) scrolls here.
 *
 * Plain text in a list, nothing to open: this is for women 40-60 on a phone.
 * Each meaning stays in one piece: beside its label when it fits, otherwise
 * on the next line.
 */
export function FormGuide({ className = '' }: { className?: string }) {
  return (
    <div id={FORM_GUIDE_ID} className={`scroll-mt-6 ${className}`}>
      <p className="text-lg font-bold leading-snug text-kecap">Formulir bayarnya berbahasa Inggris. Ini artinya:</p>
      <dl className="mt-3 divide-y divide-steel-line border-y border-steel-line">
        {LYNK_FORM_TERMS.map((term) => (
          <div key={term.en} className="py-2.5 text-lg leading-snug text-kecap">
            <dt lang="en" className="inline font-bold">
              {term.en}
            </dt>{' '}
            <dd className="inline-block">
              <span aria-hidden="true">= </span>
              {term.id}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
