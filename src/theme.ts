export type ThemeChoice = 'light' | 'dark' | 'auto';

export const THEME_CHOICES: readonly ThemeChoice[] = ['light', 'dark', 'auto'];

/** Also used by the script in index.html, which sets the theme before the first paint. */
const STORAGE_KEY = 'theme';

type ThemeStorage = Pick<Storage, 'getItem' | 'setItem'>;

export function resolveTheme(choice: ThemeChoice, systemIsDark: boolean): 'light' | 'dark' {
  if (choice === 'auto') return systemIsDark ? 'dark' : 'light';
  return choice;
}

/** Browsers can block storage, and then the choice simply lasts until the page is closed. */
export function readThemeChoice(getStorage: () => ThemeStorage = () => localStorage): ThemeChoice {
  try {
    const stored = getStorage().getItem(STORAGE_KEY);
    return THEME_CHOICES.find((choice) => choice === stored) ?? 'auto';
  } catch {
    return 'auto';
  }
}

export function saveThemeChoice(choice: ThemeChoice, getStorage: () => ThemeStorage = () => localStorage): void {
  try {
    getStorage().setItem(STORAGE_KEY, choice);
  } catch {
    // Nothing else to do: the theme still applies to this visit.
  }
}

/** Applies the stored theme, follows system changes and returns how to read and change the choice. */
export function startTheme(): { readonly choice: () => ThemeChoice; readonly change: (choice: ThemeChoice) => void } {
  const system = window.matchMedia('(prefers-color-scheme: dark)');
  let choice = readThemeChoice();
  const apply = () => {
    document.documentElement.dataset.theme = resolveTheme(choice, system.matches);
    // Gives the system bars of phones the colour of the page.
    const color = getComputedStyle(document.documentElement).getPropertyValue('--page').trim();
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', color);
  };
  system.addEventListener('change', apply);
  apply();
  return {
    choice: () => choice,
    change: (value) => {
      choice = value;
      saveThemeChoice(value);
      apply();
    },
  };
}
