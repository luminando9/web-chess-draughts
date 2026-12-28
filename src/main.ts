import './style.css';
import { thinkInWorker } from './ai/thinker';
import { createGameView } from './game-view';
import { GAMES, type GameId } from './games';
import { DEFAULT_LANGUAGE, LANGUAGES, translator } from './i18n';
import { createMenu } from './menu/menu';
import { createMatch, type Match } from './match';

let language = DEFAULT_LANGUAGE;
let current: { readonly id: GameId; readonly match: Match } | null = null;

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
  language = LANGUAGES.find(({ code }) => code === languageSelect.value)?.code ?? DEFAULT_LANGUAGE;
  render();
});
languageLabel.append(languageText, languageSelect);
header.append(title, languageLabel);

const content = document.createElement('main');

function closeGame(): void {
  const id = current?.id;
  current?.match.dispose();
  current = null;
  render();
  content.querySelector<HTMLElement>(`[data-game="${id}"]`)?.focus();
}

function openGame(id: GameId): void {
  current = { id, match: createMatch(GAMES[id].createSession(), thinkInWorker) };
  render();
  content.querySelector<HTMLElement>('h1')?.focus();
}

function render(): void {
  const t = translator(language);
  document.documentElement.lang = language;
  document.title = t('app.title');
  title.textContent = t('app.title');
  languageText.textContent = t('app.language');
  content.replaceChildren(current ? createGameView(current.id, current.match, t, closeGame) : createMenu(t, openGame));
}

document.querySelector('#app')?.append(header, content);
render();
