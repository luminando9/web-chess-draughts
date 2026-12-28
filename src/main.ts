import './style.css';
import { createBoard } from './board/board';
import type { Square } from './board/types';
import { GAMES, type GameId } from './games';
import { DEFAULT_LANGUAGE, LANGUAGES, translator, type Translate } from './i18n';
import { createMenu } from './menu/menu';

let language = DEFAULT_LANGUAGE;
let currentGame: GameId | null = null;
let selected: Square | null = null;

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

function createGameView(id: GameId, t: Translate): HTMLElement {
  const game = GAMES[id];
  const view = document.createElement('div');
  view.className = 'game';

  const back = document.createElement('button');
  back.type = 'button';
  back.className = 'back';
  back.textContent = `← ${t('game.back')}`;
  back.addEventListener('click', () => {
    currentGame = null;
    selected = null;
    render();
    content.querySelector<HTMLElement>(`[data-game="${id}"]`)?.focus();
  });

  const heading = document.createElement('h1');
  heading.tabIndex = -1;
  heading.textContent = t(`game.${id}`);

  const board = createBoard({
    size: game.size,
    orientation: game.orientation,
    pieces: game.pieces(t),
    label: `${t('board.label')} – ${t(`game.${id}`)}`,
    emptyLabel: t('board.empty'),
    selected,
    onSelect: (square) => {
      selected = square;
    },
  });

  view.append(back, heading, board);
  return view;
}

function openGame(id: GameId): void {
  currentGame = id;
  selected = null;
  render();
  content.querySelector<HTMLElement>('h1')?.focus();
}

function render(): void {
  const t = translator(language);
  document.documentElement.lang = language;
  document.title = t('app.title');
  title.textContent = t('app.title');
  languageText.textContent = t('app.language');
  content.replaceChildren(currentGame ? createGameView(currentGame, t) : createMenu(t, openGame));
}

document.querySelector('#app')?.append(header, content);
render();
