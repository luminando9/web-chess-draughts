import { GAMES, type GameId } from '../games';
import type { MessageKey, Translate } from '../i18n';

const SECTIONS: readonly { readonly title: MessageKey; readonly games: readonly GameId[] }[] = [
  { title: 'menu.draughts', games: ['english', 'spanish', 'international'] },
  { title: 'menu.chess', games: ['chess'] },
];

export function createMenu(t: Translate, onChoose: (game: GameId) => void): HTMLElement {
  const menu = document.createElement('div');
  menu.className = 'menu';

  const heading = document.createElement('h1');
  heading.textContent = t('menu.choose');
  menu.append(heading);

  for (const { title, games } of SECTIONS) {
    const section = document.createElement('section');
    const sectionTitle = document.createElement('h2');
    sectionTitle.textContent = t(title);
    section.append(sectionTitle);

    for (const id of games) {
      const { size } = GAMES[id];
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'game-button';
      button.dataset.game = id;
      const name = document.createElement('span');
      name.textContent = t(`game.${id}`);
      const dimensions = document.createElement('span');
      dimensions.className = 'dimensions';
      dimensions.textContent = `${size} × ${size}`;
      button.append(name, ' ', dimensions);
      button.addEventListener('click', () => onChoose(id));
      section.append(button);
    }
    menu.append(section);
  }
  return menu;
}
