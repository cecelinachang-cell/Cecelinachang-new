import { Fragment } from 'react';

/** Shows each "[CEK]" (text still waiting for the owner's answer) as a yellow marker. */
export function Cek({ text }: { text: string }) {
  const parts = text.split('[CEK]');
  return (
    <>
      {parts.map((part, i) => (
        <Fragment key={i}>
          {i > 0 && <mark className="rounded bg-mie px-1 font-bold text-kecap">[CEK]</mark>}
          {part}
        </Fragment>
      ))}
    </>
  );
}
