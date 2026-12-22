import { describe, expect, it } from 'vitest';
import { otherClasses, ownedClasses } from './classes';

const courses = [
  { slug: 'bakso-sapi-premium', students: 469 },
  { slug: 'lapis-legit', students: 120 },
  { slug: 'fu-kian', students: 13 },
  { slug: 'go-hiong-roll', students: 47 },
  { slug: 'ogura-softcake', students: 60 },
];

describe('otherClasses', () => {
  it('leaves out what the buyer owns, most-bought first', () => {
    expect(otherClasses(courses, ['bakso-sapi-premium']).map((c) => c.slug)).toEqual([
      'lapis-legit',
      'ogura-softcake',
      'go-hiong-roll',
      'fu-kian',
    ]);
  });
  it('puts the same kind of dish first after a class', () => {
    expect(otherClasses(courses, ['bakso-sapi-premium'], 'bakso-sapi-premium').map((c) => c.slug)).toEqual([
      'go-hiong-roll',
      'fu-kian',
      'lapis-legit',
      'ogura-softcake',
    ]);
    expect(otherClasses(courses, ['lapis-legit'], 'lapis-legit')[0].slug).toBe('ogura-softcake');
  });
  it('puts the class they came for before everything, unless they own it', () => {
    expect(otherClasses(courses, ['bakso-sapi-premium'], 'bakso-sapi-premium', 'lapis-legit').map((c) => c.slug)).toEqual([
      'lapis-legit',
      'go-hiong-roll',
      'fu-kian',
      'ogura-softcake',
    ]);
    expect(otherClasses(courses, ['lapis-legit'], 'lapis-legit', 'lapis-legit')[0].slug).toBe('ogura-softcake');
  });
});

describe('ownedClasses', () => {
  it('keeps catalogue order and ignores unknown slugs', () => {
    expect(ownedClasses(courses, ['fu-kian', 'nope', 'bakso-sapi-premium']).map((c) => c.slug)).toEqual(['bakso-sapi-premium', 'fu-kian']);
  });
});
