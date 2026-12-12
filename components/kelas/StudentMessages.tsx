import Image from 'next/image';
import { extraUploads, testimonialsFor } from '@/app/data/student-testimonials';
import { getTestimonials } from '@/lib/testimonials';

interface Shot {
  src: string;
  alt: string;
  width: number;
  height: number;
}

/**
 * Real messages from students, one under another: no swipe row, no carousel.
 * Each typed quote is set large next to a small copy of the original
 * WhatsApp screenshot, which opens full size. Older readers can read the
 * words; the screenshot is the proof. The first `shown` are open, the rest
 * sit behind one worded button.
 */
export async function StudentMessages({
  courseSlug,
  shots = [],
  shown = 3,
}: {
  courseSlug?: string;
  /** Screenshots from the class's landing copy (copy.testimonials). */
  shots?: Shot[];
  shown?: number;
}) {
  const curated = testimonialsFor(courseSlug);
  const curatedImages = new Set(curated.map((t) => t.image));
  const extraShots = shots.filter((s) => !curatedImages.has(s.src));
  const uploads = extraUploads((await getTestimonials()).map((t) => t.image)).filter(
    (src) => !extraShots.some((s) => s.src === src),
  );

  const quoted = curated.map((t) => ({
    key: t.image,
    image: { src: t.image, alt: `Pesan WhatsApp asli dari murid ${t.courseLabel}`, width: t.width, height: t.height },
    quote: t.quote,
    source: `Murid ${t.courseLabel}`,
  }));
  const plain = [
    ...extraShots.map((s) => ({ key: s.src, image: s })),
    ...uploads.map((src) => ({ key: src, image: { src, alt: 'Pesan WhatsApp asli dari murid Cece', width: 720, height: 900 } })),
  ];

  const first = quoted.slice(0, shown);
  const restQuoted = quoted.slice(shown);
  const restCount = restQuoted.length + plain.length;

  return (
    <div>
      <ul className="space-y-5">
        {first.map((m) => (
          <QuotedMessage key={m.key} image={m.image} quote={m.quote} source={m.source} />
        ))}
      </ul>
      {restCount > 0 && (
        <details className="group mt-5">
          <summary className="btn-secondary w-full cursor-pointer list-none [&::-webkit-details-marker]:hidden">
            <span className="group-open:hidden">Lihat {restCount} pesan murid lainnya</span>
            <span className="hidden group-open:inline">Tutup pesan lainnya</span>
          </summary>
          <ul className="mt-5 space-y-5">
            {restQuoted.map((m) => (
              <QuotedMessage key={m.key} image={m.image} quote={m.quote} source={m.source} />
            ))}
            {plain.map((m) => (
              <li key={m.key} className="plate overflow-hidden p-3">
                <Image
                  src={m.image.src}
                  alt={m.image.alt}
                  width={m.image.width}
                  height={m.image.height}
                  sizes="(max-width: 640px) 80vw, 320px"
                  className="mx-auto h-auto w-full max-w-xs rounded-[10px]"
                />
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

function QuotedMessage({ image, quote, source }: { image: Shot; quote: string; source: string }) {
  return (
    <li className="plate flex flex-wrap gap-4 p-4">
      <a
        href={image.src}
        target="_blank"
        rel="noopener noreferrer"
        className="block w-24 shrink-0 self-start sm:w-32"
        aria-label={`Buka pesan aslinya: ${source}`}
      >
        <Image
          src={image.src}
          alt={image.alt}
          width={image.width}
          height={image.height}
          sizes="128px"
          className="h-auto w-full rounded-[8px] border-2 border-line"
        />
      </a>
      <figure className="min-w-[min(10rem,100%)] flex-1">
        <blockquote className="text-lg leading-relaxed">“{quote}”</blockquote>
        <figcaption className="mt-2 text-base font-bold text-ink-soft">{source}</figcaption>
      </figure>
    </li>
  );
}
