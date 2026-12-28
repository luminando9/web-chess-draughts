import { describe, expect, it } from 'vitest';
import indexHtml from '../index.html?raw';
import { LANGUAGES, translator } from '../src/i18n';
import { PAGES, SITE, translatePage } from '../src/i18n/page';
import { detectLanguage, pathAfterChoosing, readLanguage, saveLanguage, type LanguageSources } from '../src/language';

const BASE = '/web-chess-draughts/';

const detect = (sources: Partial<LanguageSources>) =>
  detectLanguage({ path: BASE, search: '', base: BASE, saved: null, device: 'fr-FR', ...sources });

describe('language on opening the game', () => {
  it.each([
    ['fr-CA', 'fr'],
    ['es-MX', 'es'],
    ['en-US', 'en'],
    ['ES', 'es'],
    ['de-DE', 'en'],
    ['', 'en'],
  ])('uses the device language: %s', (device, expected) => {
    expect(detect({ device })).toBe(expected);
  });

  it('prefers a choice made by hand', () => {
    expect(detect({ saved: 'es', search: '?app=en' })).toBe('es');
  });

  it('prefers the language it was installed in to the device language', () => {
    expect(detect({ search: '?app=es' })).toBe('es');
    expect(detect({ search: '?app=de' })).toBe('fr');
  });

  it.each(['es/', 'es', 'es/index.html'])('always obeys an address with a language: %s', (path) => {
    expect(detect({ path: BASE + path, saved: 'fr' })).toBe('es');
  });

  it('works with another base, as in development', () => {
    expect(detect({ path: '/fr/', device: 'es-ES', base: '/' })).toBe('fr');
    expect(detect({ path: '/', base: '/' })).toBe('fr');
  });
});

describe('choosing a language by hand', () => {
  it('is remembered', () => {
    const values = new Map<string, string>();
    const storage = () => ({
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => void values.set(key, value),
    });
    expect(readLanguage(storage)).toBeNull();
    saveLanguage('en', storage);
    expect(readLanguage(storage)).toBe('en');
  });

  it('does not fail when storage is blocked', () => {
    const blocked = () => {
      throw new Error('Storage is blocked');
    };
    expect(readLanguage(blocked)).toBeNull();
    expect(() => saveLanguage('es', blocked)).not.toThrow();
  });

  it('changes the address only if it had a language', () => {
    expect(pathAfterChoosing('es', BASE, BASE)).toBe(BASE);
    expect(pathAfterChoosing('fr', `${BASE}es/`, BASE)).toBe(`${BASE}fr/`);
    expect(pathAfterChoosing('en', `${BASE}es/`, BASE)).toBe(BASE);
  });
});

describe('pages', () => {
  const images = Object.keys(import.meta.glob('../public/*.png'));

  it('have the expected addresses', () => {
    expect(PAGES.en).toMatchObject({ path: '', title: 'Chess and Draughts' });
    expect(PAGES.fr).toMatchObject({ path: 'fr/', title: 'Échecs et dames' });
    expect(PAGES.es).toMatchObject({ path: 'es/', title: 'Ajedrez y damas' });
  });

  it.each(['en', 'fr', 'es'] as const)('have their own preview: %s', (language) => {
    const page = language === 'en' ? indexHtml : translatePage(indexHtml, language);
    const { title, shortName, description, image, path } = PAGES[language];
    expect(page).toContain(`<html lang="${language}"`);
    expect(page).toContain(`<title>${title}</title>`);
    expect(page).toContain(`property="og:title" content="${title}"`);
    expect(page).toContain(`name="apple-mobile-web-app-title" content="${shortName}"`);
    expect(page).toContain(`name="description" content="${description}"`);
    expect(page).toContain(`property="og:description" content="${description}"`);
    expect(page).toContain(`property="og:image" content="${SITE}${image}"`);
    expect(page).toContain(`property="og:url" content="${SITE}${path}"`);
    // Added by src/main.ts once the language is known, or the app could install with the wrong name.
    expect(page).not.toContain('rel="manifest"');
    expect(images).toContain(`../public/${image}`);
    for (const { code } of LANGUAGES) {
      expect(page).toContain(`hreflang="${code}" href="${SITE}${PAGES[code].path}"`);
      if (code === language) continue;
      expect(page).not.toContain(PAGES[code].title);
      expect(page).not.toContain(PAGES[code].description);
    }
    expect(page).toContain('name="darkreader-lock"');
  });

  it('fail to build if a text is missing', () => {
    expect(() => translatePage('<html lang="en">', 'es')).toThrow();
  });
});

describe('installed game', () => {
  const manifests = import.meta.glob<string>('../public/*.webmanifest', { query: '?raw', import: 'default', eager: true });

  it.each(LANGUAGES)('has its name in $name', ({ code }) => {
    const manifest = JSON.parse(manifests[`../public/${PAGES[code].manifest}`] ?? '{}');
    expect(manifest).toMatchObject({
      id: BASE,
      name: PAGES[code].title,
      short_name: PAGES[code].shortName,
      lang: code,
      start_url: `./?app=${code}`,
      scope: './',
      display: 'standalone',
    });
    // Longer names can be cut under the icon.
    expect(PAGES[code].shortName.length).toBeLessThanOrEqual(12);
    expect(translator(code)('app.title')).toBe(PAGES[code].title);
  });
});
