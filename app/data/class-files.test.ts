import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { CLASS_FILES, classFilesFor, findClassFile } from './class-files';

describe('class printouts', () => {
  it('only serves listed files', () => {
    expect(findClassFile('bakso-sapi-premium', 'kartu-resep-bakso-sapi.pdf')?.label).toBe('Kartu resep huruf besar');
    expect(findClassFile('bakso-sapi-premium', '../package.json')).toBeNull();
    expect(findClassFile('otak-otak', 'kartu-resep-bakso-sapi.pdf')).toBeNull();
    expect(classFilesFor('__proto__')).toEqual([]);
    expect(classFilesFor('constructor')).toEqual([]);
  });

  it('every listed file exists in private/class-files', () => {
    for (const [slug, files] of Object.entries(CLASS_FILES)) {
      for (const f of files) {
        expect(f.file).toMatch(/^[a-z0-9-]+\.pdf$/);
        expect(existsSync(path.join(process.cwd(), 'private', 'class-files', slug, f.file))).toBe(true);
      }
    }
  });
});
