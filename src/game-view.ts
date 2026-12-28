import { createBoard } from './board/board';
import { GAMES, type GameId } from './games';
import type { Translate } from './i18n';
import { createPlayerStrip } from './player-strip';
import type { Choice, GameSession } from './session';

const CLOCK_REFRESH_MS = 100;

/** The screen of a game in progress. It only knows the session, not the game's rules. */
export function createGameView(id: GameId, session: GameSession, t: Translate, onBack: () => void): HTMLElement {
  const { size, orientation } = GAMES[id];
  const clock = session.clock?.(t);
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
      check: t('board.check'),
    },
    content: session.content(t),
    onActivate: (square) => {
      session.activate(square);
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
    session.restart();
    refresh();
  });

  const clockSetting = document.createElement('label');
  clockSetting.className = 'clock-setting';
  clockSetting.hidden = true;
  if (clock) {
    const select = document.createElement('select');
    for (const { id: value, label } of clock.settings) select.add(new Option(label, value));
    select.value = clock.setting();
    select.addEventListener('change', () => {
      clock.changeSetting(select.value);
      refresh();
    });
    clockSetting.append(t('clock.label'), select);
  }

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
    const times = clock?.times() ?? null;
    black.updateTime(times?.black ?? null);
    white.updateTime(times?.white ?? null);
  }

  function refreshInfo(moveFocus: boolean): void {
    const players = session.players(t);
    black.update(players.black);
    white.update(players.white);
    refreshTimes();
    const finished = session.finished();
    restart.className = finished ? 'new-game finished' : 'new-game';
    clockSetting.hidden = !clock?.canChange();
    // During the game the players' strips show this; screen readers still get the full message.
    status.className = finished ? 'result' : 'visually-hidden';
    const message = session.status(t);
    // Rewriting the same text could make screen readers repeat it.
    if (status.textContent !== message) status.textContent = message;
    showChoice(session.choice?.(t) ?? null, moveFocus);
  }

  function refresh(): void {
    board.update(session.content(t));
    refreshInfo(true);
  }

  choicePanel.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    session.choice?.(t)?.cancel();
    refresh();
  });

  if (clock) {
    const timer = window.setInterval(() => {
      if (!view.isConnected) window.clearInterval(timer);
      else if (clock.checkTime()) refresh();
      else refreshTimes();
    }, CLOCK_REFRESH_MS);
  }

  refreshInfo(false);
  view.append(back, heading, black.element, board.element, white.element, choicePanel, status, clockSetting, restart);
  return view;
}
