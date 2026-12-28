import { createBoardPreview } from '../board/board';
import { GAMES, type GameId } from '../games';
import type { Translate } from '../i18n';

const ORDER: readonly GameId[] = ['english', 'spanish', 'international', 'chess'];

/** Each game is chosen by its own board, set up and ready to play. */
export function createMenu(
  t: Translate,
  isInProgress: (game: GameId) => boolean,
  onChoose: (game: GameId) => void,
): HTMLElement {
  const menu = document.createElement('div');
  menu.className = 'menu';

  const heading = document.createElement('h1');
  heading.textContent = t('menu.choose');

  const games = document.createElement('div');
  games.className = 'menu-games';
  for (const id of ORDER) {
    const { size, orientation, createSession } = GAMES[id];
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'game-button';
    button.dataset.game = id;
    const name = document.createElement('span');
    name.className = 'game-name';
    name.textContent = t(`game.${id}`);
    const detail = document.createElement('span');
    if (isInProgress(id)) {
      detail.className = 'game-in-progress';
      detail.textContent = t('menu.inProgress');
    } else {
      detail.textContent = `${size} × ${size}`;
    }
    const preview = createBoardPreview(size, orientation, createSession().content(t).pieces);
    button.append(preview, name, ' ', detail);
    button.addEventListener('click', () => onChoose(id));
    games.append(button);
  }

  menu.append(heading, games);
  return menu;
}
