import { createBoard } from './board/board';
import { GAMES, type GameId } from './games';
import { squareName } from './board/geometry';
import type { Translate } from './i18n';
import type { ColorChoice, Match } from './match';
import { OPPONENTS, saveOpponent } from './opponent';
import { createPlayerStrip } from './player-strip';
import type { Choice, Color, PlayerView } from './session';

const CLOCK_REFRESH_MS = 100;

const COLORS: readonly ColorChoice[] = ['white', 'black', 'random'];

/** The screen of a game in progress. It only knows the match, not the game's rules. */
export function createGameView(id: GameId, match: Match, t: Translate, onBack: () => void): HTMLElement {
  const { session } = match;
  const { size, orientation } = GAMES[id];
  const clock = session.clock(t);
  const view = document.createElement('div');
  view.className = 'game';

  const back = document.createElement('button');
  back.type = 'button';
  back.className = 'back';
  back.textContent = t('game.back');
  back.addEventListener('click', onBack);

  const heading = document.createElement('h1');
  heading.tabIndex = -1;
  heading.textContent = t(`game.${id}`);

  const black = createPlayerStrip('black', t('clock.timeLeft'));
  const white = createPlayerStrip('white', t('clock.timeLeft'));

  const board = createBoard({
    size,
    orientation,
    label: `${t('board.label')} – ${t(`game.${id}`)}`,
    emptyLabel: t('board.empty'),
    markLabels: {
      movable: t('board.movable'),
      target: t('board.target'),
      capture: t('board.capture'),
      removed: t('board.removed'),
      last: t('board.last'),
      check: t('board.check'),
    },
    content: match.content(t),
    onActivate: (square) => {
      match.activate(square);
      refresh();
    },
  });

  const status = document.createElement('p');
  status.setAttribute('role', 'status');

  const choicePanel = document.createElement('div');
  choicePanel.className = 'choice';
  choicePanel.setAttribute('role', 'group');
  choicePanel.hidden = true;

  const restart = document.createElement('button');
  restart.type = 'button';
  restart.textContent = t('game.new');
  restart.addEventListener('click', () => {
    match.restart();
    refresh();
  });

  const settings = document.createElement('div');
  settings.className = 'settings';

  function addSetting<Value extends string>(
    label: string,
    options: readonly { readonly id: Value; readonly label: string }[],
    current: Value,
    onChange: (value: Value) => void,
  ): HTMLElement {
    const element = document.createElement('label');
    const text = document.createElement('span');
    text.textContent = label;
    const select = document.createElement('select');
    for (const option of options) select.add(new Option(option.label, option.id));
    select.value = current;
    select.addEventListener('change', () => {
      const chosen = options.find((option) => option.id === select.value);
      if (chosen) onChange(chosen.id);
      refresh();
    });
    element.append(text, select);
    settings.append(element);
    return element;
  }

  const opponentSetting = addSetting(
    t('opponent.label'),
    OPPONENTS.map((value) => ({ id: value, label: t(`opponent.${value}`) })),
    match.opponent(),
    (value) => {
      match.setOpponent(value);
      saveOpponent(value);
    },
  );
  // Sets two players apart from the computer's levels.
  opponentSetting.querySelector('option[value="human"]')?.before(document.createElement('hr'));
  const colorSetting = addSetting(
    t('opponent.yourColor'),
    COLORS.map((value) => ({ id: value, label: t(value === 'random' ? 'opponent.randomColor' : `player.${value}`) })),
    match.colorChoice(),
    match.setColorChoice,
  );
  addSetting(t('clock.label'), clock.settings, clock.setting(), clock.changeSetting);

  const start = document.createElement('button');
  start.type = 'button';
  start.className = 'start';
  start.textContent = t('opponent.start');
  start.addEventListener('click', () => {
    match.start();
    refresh();
    board.focus();
  });
  settings.append(start);

  function showChoice(choice: Choice | null, moveFocus: boolean): void {
    const wasOpen = !choicePanel.hidden;
    choicePanel.hidden = choice === null;
    choicePanel.replaceChildren();
    if (!choice) {
      if (wasOpen && moveFocus) board.focus();
      return;
    }
    const button = (className: string, action: () => void) => {
      const element = document.createElement('button');
      element.type = 'button';
      element.className = className;
      element.addEventListener('click', () => {
        action();
        match.advance();
        refresh();
      });
      choicePanel.append(element);
      return element;
    };
    const label = document.createElement('span');
    label.className = 'choice-label';
    label.textContent = choice.label;
    choicePanel.setAttribute('aria-label', choice.label);
    choicePanel.append(label);
    for (const option of choice.options) {
      const element = button('choice-option', option.choose);
      element.innerHTML = option.svg;
      element.setAttribute('aria-label', option.label);
      element.title = option.label;
    }
    button('choice-cancel', choice.cancel).textContent = choice.cancelLabel;
    if (moveFocus) choicePanel.querySelector<HTMLElement>('button')?.focus();
  }

  function refreshTimes(): void {
    const times = clock.times();
    black.updateTime(times?.black ?? null);
    white.updateTime(times?.white ?? null);
  }

  /** Adds what only the match knows: which side is the computer and whether play has begun. */
  function describe(color: Color, player: PlayerView): PlayerView {
    const isComputer = match.computer() === color;
    const name = isComputer ? `${player.name} (${t('opponent.computer')})` : player.name;
    if (match.needsStart()) return { ...player, name, active: false, note: '', urgent: false };
    if (isComputer && player.active) return { ...player, name, note: t('opponent.thinking'), urgent: false };
    return { ...player, name };
  }

  function statusMessage(): string {
    if (match.needsStart()) return '';
    if (match.isThinking()) return t('opponent.thinking');
    const move = match.lastMove().map((square) => squareName(size, square));
    const message = session.status(t);
    if (move.length === 0 || session.finished()) return message;
    return `${t('opponent.computer')}: ${move.join(' – ')}. ${message}`;
  }

  /** The person's side is always at the bottom, also in reading order. */
  function arrangeSides(): void {
    const isFlipped = match.isFlipped();
    board.setFlipped(isFlipped);
    const [top, bottom] = isFlipped ? [white, black] : [black, white];
    if (board.element.previousElementSibling !== top.element) {
      board.element.before(top.element);
      board.element.after(bottom.element);
    }
    top.element.classList.add('top');
    bottom.element.classList.add('bottom');
  }

  function refreshInfo(moveFocus: boolean): void {
    const players = session.players(t);
    black.update(describe('black', players.black));
    white.update(describe('white', players.white));
    arrangeSides();
    refreshTimes();
    const finished = session.finished();
    restart.className = finished ? 'new-game finished' : 'new-game';
    settings.hidden = !match.canConfigure();
    colorSetting.hidden = match.opponent() === 'human';
    start.hidden = !match.needsStart();
    // During the game the players' strips show this; screen readers still get the full message.
    status.className = finished ? 'result' : 'visually-hidden';
    const message = statusMessage();
    // Rewriting the same text could make screen readers repeat it.
    if (status.textContent !== message) status.textContent = message;
    showChoice(session.choice?.(t) ?? null, moveFocus);
  }

  function refresh(): void {
    board.update(match.content(t));
    refreshInfo(true);
  }

  choicePanel.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    session.choice?.(t)?.cancel();
    refresh();
  });

  const timer = window.setInterval(() => {
    if (!view.isConnected) window.clearInterval(timer);
    else if (clock.checkTime()) {
      match.advance();
      refresh();
    } else refreshTimes();
  }, CLOCK_REFRESH_MS);

  view.append(back, heading, black.element, board.element, white.element, choicePanel, status, settings, restart);
  refreshInfo(false);
  match.onChange(refresh);
  return view;
}
