import { describe, expect, it } from 'vitest';
import { classPath, isClassSlug } from './signIn';

describe('classPath', () => {
  it('sends a buyer straight to the class video', () => {
    expect(classPath('bakso-sapi-premium')).toBe('/belajar/bakso-sapi-premium');
  });

  it('falls back to the class list for anything that is not a slug', () => {
    for (const bad of [null, undefined, '', 'Bakso', '../admin', 'a//b', 'https://evil.example', '-x', 'x-', 'a'.repeat(61), 42]) {
      expect(isClassSlug(bad)).toBe(false);
      expect(classPath(bad)).toBe('/belajar?cek=1');
    }
  });
});
