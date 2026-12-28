import './style.css';
import { thinkInWorker } from './ai/thinker';
import { PAGES } from './i18n/page';
import { detectLanguage, pathAfterChoosing, readLanguage, saveLanguage } from './language';
import { createCredit } from './credit';
import { createInstallButton } from './install';
import { createGameView } from './game-view';
import { GAMES, type GameId } from './games';
import { LANGUAGES, translator } from './i18n';
import { createMenu } from './menu/menu';
import { createMatch, type Match } from './match';
import { readOpponent } from './opponent';
import { rememberGame, takeGame } from './reopen';
import { createGameStore, type GameStore } from './saved-game';
import { startTheme, THEME_CHOICES } from './theme';
import { startUpdates, type Updates } from './updates';

const BASE = import.meta.env.BASE_URL;

let language = detectLanguage({
  path: location.pathname,
  search: location.search,
  base: BASE,
  saved: readLanguage(),
  device: navigator.languages[0] ?? navigator.language,
});
let updates: Updates | null = null;
/** `isTouched` is true once the person has done anything in the game that a reload would lose. */
let current: { readonly id: GameId; readonly match: Match; readonly store: GameStore; isTouched: boolean } | null = null;

// The header stays in place so that the language selector keeps the focus.
const header = document.createElement('header');
const title = document.createElement('span');
title.className = 'title';
const languageLabel = document.createElement('label');
const languageText = document.createElement('span');
const languageSelect = document.createElement('select');
for (const { code, name } of LANGUAGES) {
  const option = new Option(name, code);
  option.lang = code;
  languageSelect.add(option);
}
languageSelect.value = language;
languageSelect.addEventListener('change', () => {
  language = LANGUAGES.find(({ code }) => code === languageSelect.value)?.code ?? language;
  saveLanguage(language);
  const path = pathAfterChoosing(language, location.pathname, BASE);
  if (path !== location.pathname) history.replaceState(null, '', path);
  render();
});
languageLabel.append(languageText, languageSelect);
const theme = startTheme();
const themeLabel = document.createElement('label');
const themeText = document.createElement('span');
const themeSelect = document.createElement('select');
const themeOptions = THEME_CHOICES.map((choice) => ({ choice, option: new Option('', choice) }));
themeSelect.append(...themeOptions.map(({ option }) => option));
themeSelect.value = theme.choice();
themeSelect.addEventListener('change', () => {
  theme.change(THEME_CHOICES.find((choice) => choice === themeSelect.value) ?? 'auto');
});
themeLabel.append(themeText, themeSelect);

const preferences = document.createElement('div');
preferences.className = 'preferences';
preferences.append(languageLabel, themeLabel);
header.append(title, preferences);

const content = document.createElement('main');

/** Keeps the time left too, which changes between moves. */
function keepGame(): void {
  const saved = current?.match.save();
  if (saved) current?.store.update(saved);
}

function closeGame(): void {
  const id = current?.id;
  keepGame();
  current?.match.dispose();
  current = null;
  render();
  content.querySelector<HTMLElement>(`[data-game="${id}"]`)?.focus();
  updates?.apply();
  updates?.check();
}

function openGame(id: GameId): void {
  const match = createMatch(GAMES[id].createSession(), thinkInWorker, readOpponent());
  const store = createGameStore(id);
  const saved = store.load();
  if (!saved || !match.restore(saved)) store.clear();
  match.onSave((game) => (game ? store.save(game) : store.clear()));
  current = { id, match, store, isTouched: false };
  render();
  // It may be the computer's turn in a game that was left unfinished.
  match.advance();
  content.querySelector<HTMLElement>('h1')?.focus();
}

function render(): void {
  const t = translator(language);
  document.documentElement.lang = language;
  document.title = t('app.title');
  // The installed game takes its name from these.
  manifest.href = BASE + PAGES[language].manifest;
  document.querySelector('meta[name="apple-mobile-web-app-title"]')?.setAttribute('content', PAGES[language].shortName);
  title.textContent = t('app.title');
  languageText.textContent = t('app.language');
  themeText.textContent = t('theme.label');
  for (const { choice, option } of themeOptions) option.textContent = t(`theme.${choice}`);
  header.classList.toggle('in-game', current !== null);
  install.translate(t);
  install.element.hidden = current !== null;
  credit.translate(t);
  credit.element.hidden = current !== null;
  if (current) {
    const game = current;
    const view = createGameView(game.id, game.match, t, game.store.isKept, closeGame);
    for (const event of ['click', 'change', 'keydown']) view.addEventListener(event, () => (game.isTouched = true));
    content.replaceChildren(view);
  } else {
    content.replaceChildren(createMenu(t, (id) => createGameStore(id).load() !== null, openGame));
  }
}

// Not in index.html: the browser could read the English one before the language is known.
const manifest = document.createElement('link');
manifest.rel = 'manifest';

const install = createInstallButton();
const credit = createCredit();
document.querySelector('#app')?.append(header, content, install.element, credit.element);
render();
document.head.append(manifest);
const reopened = takeGame();
if (reopened) openGame(reopened);

// Phones can close a hidden page without further notice.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') keepGame();
});
window.addEventListener('pagehide', keepGame);
window.addEventListener('pageshow', ({ persisted }) => {
  // The browser brings back the page as it was, but the clock should have been stopped.
  if (!persisted || !current?.match.save() || !current.store.isKept()) return;
  const { id, match } = current;
  match.dispose();
  openGame(id);
});

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  startUpdates({
    container: navigator.serviceWorker,
    url: `${BASE}service-worker.js`,
    isBusy: () => current?.isTouched ?? false,
    reload: () => {
      if (current) rememberGame(current.id);
      location.reload();
    },
  }).then(
    (started) => {
      updates = started;
      // An installed game can stay open for days without being loaded again.
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') started.check();
      });
    },
    // The game works the same without it, but only online.
    () => {},
  );
}
