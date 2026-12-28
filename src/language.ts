import { LANGUAGES, type Language } from './i18n';
import { PAGES } from './i18n/page';

/** Other projects may share this origin, so the name says which one it belongs to. */
const STORAGE_KEY = 'web-chess-draughts-language';

type LanguageStorage = Pick<Storage, 'getItem' | 'setItem'>;

const asLanguage = (code: string | null | undefined): Language | null =>
  LANGUAGES.find((language) => language.code === code)?.code ?? null;

/** Language of an address such as /es/, or null for the main one. */
export function languageOfPath(path: string, base: string): Language | null {
  const [first] = path.slice(base.length).split('/');
  return LANGUAGES.find(({ code }) => PAGES[code].path !== '' && code === first)?.code ?? null;
}

export interface LanguageSources {
  readonly path: string;
  readonly search: string;
  readonly base: string;
  /** Language chosen by hand on an earlier visit. */
  readonly saved: Language | null;
  /** Preferred language of the device, such as "es-MX". */
  readonly device: string;
}

/**
 * An address in a given language always wins. At the main address, a choice made by hand comes
 * first, then the language the game was installed in, and then the device's.
 */
export function detectLanguage({ path, search, base, saved, device }: LanguageSources): Language {
  return (
    languageOfPath(path, base) ??
    saved ??
    asLanguage(new URLSearchParams(search).get('app')) ??
    asLanguage(device.toLowerCase().split('-')[0]) ??
    'en'
  );
}

/** Address to show after choosing a language, so that reloading the page does not undo the choice. */
export function pathAfterChoosing(language: Language, path: string, base: string): string {
  return languageOfPath(path, base) === null ? path : base + PAGES[language].path;
}

/** Browsers can block storage, and then the choice simply lasts until the page is closed. */
export function readLanguage(getStorage: () => LanguageStorage = () => localStorage): Language | null {
  try {
    return asLanguage(getStorage().getItem(STORAGE_KEY));
  } catch {
    return null;
  }
}

export function saveLanguage(language: Language, getStorage: () => LanguageStorage = () => localStorage): void {
  try {
    getStorage().setItem(STORAGE_KEY, language);
  } catch {
    // Nothing else to do: the language still applies to this visit.
  }
}
