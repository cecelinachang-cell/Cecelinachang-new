/**
 * Printable files that come with a class, shown under the video in Kelas Saya
 * (/belajar/[slug]) and served only to a signed-in buyer who owns the class
 * (app/api/belajar/berkas/[slug]/[file]). The files live in
 * private/class-files/<slug>/, never in public/, so a shared link alone
 * opens nothing.
 *
 * Bakso since 12 Dec 2026: the class is no longer shared through Google
 * Drive, so its printouts have to be here. The large-print recipe card was
 * checked by Cece (19 Nov 2026). The e-book is still to be added.
 */
export type ClassFile = {
  /** File name inside private/class-files/<slug>/. Letters, digits and dashes, ending in .pdf. */
  file: string;
  label: string;
  note: string;
};

export const CLASS_FILES: Record<string, ClassFile[]> = {
  'bakso-sapi-premium': [
    {
      file: 'kartu-resep-bakso-sapi.pdf',
      label: 'Kartu resep huruf besar',
      note: 'Takaran dan langkahnya, tinggal dicetak dan ditempel di dapur.',
    },
  ],
};

export function classFilesFor(slug: string): ClassFile[] {
  return Object.hasOwn(CLASS_FILES, slug) ? CLASS_FILES[slug] : [];
}

export function findClassFile(slug: string, file: string): ClassFile | null {
  return classFilesFor(slug).find((f) => f.file === file) ?? null;
}
