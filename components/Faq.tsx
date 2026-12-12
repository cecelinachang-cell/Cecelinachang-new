import { faqs, type FaqCategory } from '@/app/data/faq';

/**
 * Questions and answers, all open. Older readers miss answers hidden behind
 * a tap (NN/g), so every answer is on the page in large text.
 */
export default function Faq({
  categories,
  items,
  title = 'Pertanyaan yang sering masuk',
}: {
  categories?: FaqCategory[];
  items?: { q: string; a: string }[];
  title?: string;
}) {
  const filtered = items ?? faqs.filter((f) => categories?.includes(f.category));

  return (
    <section className="mx-auto mt-12 w-full max-w-2xl px-4 sm:mt-16 sm:px-6">
      <h2 className="text-[1.75rem] font-extrabold leading-tight tracking-[-0.01em] text-balance sm:text-[2rem]">{title}</h2>
      <dl className="mt-3 divide-y-2 divide-line">
        {filtered.map((faq) => (
          <div key={faq.q} className="py-5">
            <dt className="text-xl font-extrabold leading-snug">{faq.q}</dt>
            <dd className="mt-2 text-lg leading-relaxed">{faq.a}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
