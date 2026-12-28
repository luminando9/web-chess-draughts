import { describe, expect, it } from 'vitest';
import { AUTHOR_URL } from '../src/credit';
import { translator } from '../src/i18n';

describe('author credit', () => {
  it.each([
    ['fr', 'Créé par Lucas Gaitan'],
    ['en', 'Created by Lucas Gaitan'],
    ['es', 'Creado por Lucas Gaitan'],
  ] as const)('is translated: %s', (language, text) => {
    expect(translator(language)('credit.author')).toBe(text);
  });

  it('links to the profile without tracking parameters', () => {
    const { protocol, search, hash } = new URL(AUTHOR_URL);
    expect({ protocol, search, hash }).toEqual({ protocol: 'https:', search: '', hash: '' });
  });
});
