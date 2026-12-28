import './style.css';
import { createBoard } from './board/board';
import { GAMES, type GameId } from './games';
import { DEFAULT_LANGUAGE, LANGUAGES, translator, type Translate } from './i18n';
import { createMenu } from './menu/menu';
import type { GameSession, PlayerView } from './session';

let language = DEFAULT_LANGUAGE;
let current: { readonly id: GameId; readonly session: GameSession } | null = null;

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

function createPlayer(color: 'white' | 'black') {
  const element = document.createElement('div');
  const [icon, name, note, taken] = ['player-icon', 'player-name', 'player-note', 'taken'].map((className) => {
    const part = document.createElement('span');
    part.className = className;
    element.append(part);
    return part;
  }) as [HTMLElement, HTMLElement, HTMLElement, HTMLElement];
  taken.setAttribute('role', 'img');

  function update(player: PlayerView): void {
    element.className = `player ${color}`;
    element.classList.toggle('active', player.active);
    icon.innerHTML = player.icon;
    name.textContent = player.name;
    note.textContent = player.note;
    note.classList.toggle('urgent', player.urgent);
    taken.innerHTML = player.taken.join('');
    taken.setAttribute('aria-label', player.takenLabel);
  }
  return { element, update };
}

function createGameView(id: GameId, session: GameSession, t: Translate): HTMLElement {
  const game = GAMES[id];
  const { play } = session;
  const view = document.createElement('div');
  view.className = 'game';

  const back = document.createElement('button');
  back.type = 'button';
  back.className = 'back';
  back.textContent = t('game.back');
  back.addEventListener('click', () => {
    current = null;
    render();
    content.querySelector<HTMLElement>(`[data-game="${id}"]`)?.focus();
  });

  const heading = document.createElement('h1');
  heading.tabIndex = -1;
  heading.textContent = t(`game.${id}`);
  view.append(back, heading);

  const status = document.createElement('p');
  status.setAttribute('role', 'status');

  const board = createBoard({
    size: game.size,
    orientation: game.orientation,
    label: `${t('board.label')} – ${t(`game.${id}`)}`,
    emptyLabel: t('board.empty'),
    markLabels: {
      movable: t('board.movable'),
      target: t('board.target'),
      removed: t('board.removed'),
    },
    content: session.content(t),
    onActivate: (square) => {
      session.activate(square);
      refresh();
    },
  });

  const black = createPlayer('black');
  const white = createPlayer('white');
  const restart = document.createElement('button');

  function refreshPlay(): void {
    if (!play) return;
    const players = play.players(t);
    black.update(players.black);
    white.update(players.white);
    const finished = play.finished();
    restart.className = finished ? 'new-game finished' : 'new-game';
    // During the game the players' strips show this; screen readers still get the full message.
    status.className = finished ? 'result' : 'visually-hidden';
    const message = play.status(t);
    // Rewriting the same text could make screen readers repeat it.
    if (status.textContent !== message) status.textContent = message;
  }

  function refresh(): void {
    board.update(session.content(t));
    refreshPlay();
  }

  if (play) {
    restart.type = 'button';
    restart.textContent = t('game.new');
    restart.addEventListener('click', () => {
      play.restart();
      refresh();
    });
    refreshPlay();
    view.append(black.element, board.element, white.element, status, restart);
  } else {
    view.append(board.element);
  }
  return view;
}

function openGame(id: GameId): void {
  current = { id, session: GAMES[id].createSession() };
  render();
  content.querySelector<HTMLElement>('h1')?.focus();
}

function render(): void {
  const t = translator(language);
  document.documentElement.lang = language;
  document.title = t('app.title');
  title.textContent = t('app.title');
  languageText.textContent = t('app.language');
  content.replaceChildren(current ? createGameView(current.id, current.session, t) : createMenu(t, openGame));
}

document.querySelector('#app')?.append(header, content);
render();
