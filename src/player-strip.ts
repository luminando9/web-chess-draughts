import type { PlayerView } from './session';

export interface PlayerStrip {
  readonly element: HTMLElement;
  readonly update: (player: PlayerView) => void;
  readonly updateTime: (time: { readonly text: string; readonly low: boolean } | null) => void;
}

/** One player's side of the board: name, turn, captured pieces and, if used, the clock. */
export function createPlayerStrip(color: 'white' | 'black', timeLabel: string): PlayerStrip {
  const element = document.createElement('div');
  const part = (className: string) => {
    const child = document.createElement('span');
    child.className = className;
    element.append(child);
    return child;
  };
  const icon = part('player-icon');
  const name = part('player-name');
  const note = part('player-note');
  const time = part('player-time');
  const taken = part('taken');
  time.setAttribute('role', 'timer');
  time.setAttribute('aria-label', timeLabel);
  time.hidden = true;
  taken.setAttribute('role', 'img');

  return {
    element,
    update: (player) => {
      element.className = `player ${color}`;
      element.classList.toggle('active', player.active);
      icon.innerHTML = player.icon;
      name.textContent = player.name;
      note.textContent = player.note;
      note.classList.toggle('urgent', player.urgent);
      taken.innerHTML = player.taken.join('');
      taken.setAttribute('aria-label', player.takenLabel);
    },
    updateTime: (view) => {
      time.hidden = view === null;
      if (!view) return;
      if (time.textContent !== view.text) time.textContent = view.text;
      time.classList.toggle('low', view.low);
    },
  };
}
