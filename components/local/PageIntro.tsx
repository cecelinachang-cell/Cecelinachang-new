import Link from 'next/link';

export default function PageIntro({
  crumbs,
  title,
  note,
  lede,
}: {
  crumbs: { name: string; path: string }[];
  title: string;
  note: string;
  lede: string;
}) {
  return (
    <header className="mb-8 max-w-2xl sm:mb-10">
      <nav aria-label="Breadcrumb" className="mb-4 text-lg">
        <ol className="flex flex-wrap gap-x-2 gap-y-1">
          {crumbs.map((crumb, index) => {
            const last = index === crumbs.length - 1;
            return (
              <li key={crumb.path} className="flex items-center gap-2">
                {last ? (
                  <span aria-current="page">{crumb.name}</span>
                ) : (
                  <>
                    <Link href={crumb.path} className="link inline-flex min-h-12 items-center">
                      {crumb.name}
                    </Link>
                    <span aria-hidden="true">›</span>
                  </>
                )}
              </li>
            );
          })}
        </ol>
      </nav>
      <h1 className="text-[2rem] font-extrabold leading-[1.15] tracking-[-0.015em] text-balance sm:text-[2.875rem]">{title}</h1>
      <p className="mt-3 text-xl font-bold leading-snug">{note}</p>
      <p className="mt-3 text-lg leading-relaxed">{lede}</p>
    </header>
  );
}
