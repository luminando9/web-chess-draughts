import { LEVELS } from './ai/choose';
import type { Opponent } from './match';

/** In the order they are offered. */
export const OPPONENTS: readonly Opponent[] = [...LEVELS, 'human'];

const DEFAULT_OPPONENT: Opponent = 'easy';

/** Other projects may share this origin, so the name says which one it belongs to. */
const STORAGE_KEY = 'web-chess-draughts-opponent';

type OpponentStorage = Pick<Storage, 'getItem' | 'setItem'>;

/** Opponent chosen last, in any of the games. */
export function readOpponent(getStorage: () => OpponentStorage = () => localStorage): Opponent {
  try {
    const stored = getStorage().getItem(STORAGE_KEY);
    return OPPONENTS.find((opponent) => opponent === stored) ?? DEFAULT_OPPONENT;
  } catch {
    return DEFAULT_OPPONENT;
  }
}

export function saveOpponent(opponent: Opponent, getStorage: () => OpponentStorage = () => localStorage): void {
  try {
    getStorage().setItem(STORAGE_KEY, opponent);
  } catch {
    // Nothing else to do: the opponent still applies to this game.
  }
}
