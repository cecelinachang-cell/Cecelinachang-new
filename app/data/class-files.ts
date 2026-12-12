/**
 * Printable files that come with a class, shown under the video in Kelas Saya
 * (/belajar/[slug]) and served only to a signed-in buyer who owns the class
 * (app/api/belajar/berkas/[slug]/[file]). The files live in
 * private/class-files/<slug>/, never in public/, so a shared link alone
 * opens nothing.
 *
 * Bakso since 12 Dec 2026: the class is no longer shared through Google
 * Drive, so its printouts have to be here. The e-book is still to be added.
 * Recipe cards: the same large-print PDFs that sit in every class Drive
 * folder since 19 Nov 2026 (CLC-System/kartu-resep). Cece checked the Bakso
 * card; the other 7 were transcribed from each class e-book and not yet
 * checked by her.
 */
export type ClassFile = {
  /** File name inside private/class-files/<slug>/. Letters, digits and dashes, ending in .pdf. */
  file: string;
  label: string;
  note: string;
};

const NOTE = 'Takaran dan langkahnya, tinggal dicetak dan ditempel di dapur.';

export const CLASS_FILES: Record<string, ClassFile[]> = {
  'bakso-sapi-premium': [
    {
      file: 'kartu-resep-bakso-sapi.pdf',
      label: 'Kartu resep huruf besar',
      note: NOTE,
    },
  ],
  'fu-kian': [
    {
      file: 'kartu-resep-fu-kian.pdf',
      label: 'Kartu resep huruf besar',
      note: NOTE,
    },
  ],
  'go-hiong-roll': [
    {
      file: 'kartu-resep-go-hiong-roll.pdf',
      label: 'Kartu resep huruf besar',
      note: NOTE,
    },
  ],
  'lapis-legit': [
    {
      file: 'kartu-resep-lapis-legit.pdf',
      label: 'Kartu resep huruf besar',
      note: NOTE,
    },
  ],
  'meat-pie': [
    {
      file: 'kartu-resep-meat-pie.pdf',
      label: 'Kartu resep huruf besar',
      note: NOTE,
    },
  ],
  'mocha-pandan-sponge': [
    {
      file: 'kartu-resep-mocha-pandan.pdf',
      label: 'Kartu resep huruf besar',
      note: NOTE,
    },
  ],
  'ogura-softcake': [
    {
      file: 'kartu-resep-ogura.pdf',
      label: 'Kartu resep huruf besar',
      note: NOTE,
    },
  ],
  'otak-otak': [
    {
      file: 'kartu-resep-otak-otak.pdf',
      label: 'Kartu resep huruf besar',
      note: NOTE,
    },
  ],
};

export function classFilesFor(slug: string): ClassFile[] {
  return Object.hasOwn(CLASS_FILES, slug) ? CLASS_FILES[slug] : [];
}

export function findClassFile(slug: string, file: string): ClassFile | null {
  return classFilesFor(slug).find((f) => f.file === file) ?? null;
}
