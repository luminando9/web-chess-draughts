import type { Language } from './index';

/** Address of the published game, which previews of shared links need in full. */
export const SITE = 'https://luminando9.github.io/web-chess-draughts/';

interface PageTexts {
  readonly title: string;
  /** Name under the icon of the installed game, where phones cut long ones. */
  readonly shortName: string;
  readonly description: string;
  readonly imageAlt: string;
  readonly image: string;
  readonly locale: string;
  readonly manifest: string;
  /** Path of the page that always opens in this language. English has the main address. */
  readonly path: string;
}

export const PAGES: Record<Language, PageTexts> = {
  fr: {
    title: 'Échecs et dames',
    shortName: 'Échecs',
    description:
      'Jouez aux échecs et aux dames anglaises, espagnoles ou internationales, à deux ou contre l’ordinateur, même sans connexion.',
    imageAlt: 'Un plateau avec des pièces d’échecs et des pions de dames.',
    image: 'preview.fr.png',
    locale: 'fr_FR',
    manifest: 'manifest.fr.webmanifest',
    path: 'fr/',
  },
  en: {
    title: 'Chess and Draughts',
    shortName: 'Chess',
    description:
      'Play chess and English, Spanish or international draughts, with two players or against the computer, even offline.',
    imageAlt: 'A board with chess and draughts pieces.',
    image: 'preview.png',
    locale: 'en_GB',
    manifest: 'manifest.webmanifest',
    path: '',
  },
  es: {
    title: 'Ajedrez y damas',
    shortName: 'Ajedrez',
    description:
      'Juega al ajedrez y a las damas inglesas, españolas o internacionales, entre dos o contra el ordenador, incluso sin conexión.',
    imageAlt: 'Un tablero con piezas de ajedrez y de damas.',
    image: 'preview.es.png',
    locale: 'es_ES',
    manifest: 'manifest.es.webmanifest',
    path: 'es/',
  },
};

/** Turns the English page into the page of another language. Fails if a text is not found. */
export function translatePage(html: string, language: Language): string {
  const from = PAGES.en;
  const to = PAGES[language];
  const replacements: readonly (readonly [string, string])[] = [
    ['<html lang="en"', `<html lang="${language}"`],
    [`>${from.title}<`, `>${to.title}<`],
    [`content="${from.title}"`, `content="${to.title}"`],
    [`content="${from.shortName}"`, `content="${to.shortName}"`],
    [`content="${from.description}"`, `content="${to.description}"`],
    [`content="${from.imageAlt}"`, `content="${to.imageAlt}"`],
    [`content="${from.locale}"`, `content="${to.locale}"`],
    [`content="${SITE}${from.image}"`, `content="${SITE}${to.image}"`],
    [`rel="canonical" href="${SITE}"`, `rel="canonical" href="${SITE}${to.path}"`],
    [`property="og:url" content="${SITE}"`, `property="og:url" content="${SITE}${to.path}"`],
  ];
  return replacements.reduce((page, [search, replacement]) => {
    if (!page.includes(search)) throw new Error(`index.html does not contain: ${search}`);
    return page.replaceAll(search, replacement);
  }, html);
}
