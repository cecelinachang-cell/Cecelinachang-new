import { batchSteps, type CourseBatch } from '@/app/data/bakso-batch';

/** "Cara ikutnya": the four dated steps of a practice batch (app/data/bakso-batch.ts). */
export function BatchSteps({ batch, headingClass, className = '' }: { batch: CourseBatch; headingClass: string; className?: string }) {
  return (
    <div className={className} data-batch-steps>
      <h2 className={headingClass}>Cara ikutnya</h2>
      <ol className="mt-5 max-w-[44ch] space-y-5">
        {batchSteps(batch).map((step, i) => (
          <li key={step.title} className="flex gap-4 text-lg leading-relaxed">
            <span
              className="figures flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-ink text-xl font-extrabold text-white"
              aria-hidden="true"
            >
              {i + 1}
            </span>
            <span className="min-w-0 pt-1.5">
              <span className="sr-only">Langkah {i + 1}: </span>
              <strong>{step.title}</strong> {step.body}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}
