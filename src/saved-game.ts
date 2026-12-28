import type { GameId } from './games';
import type { ColorChoice, Opponent } from './match';
import { OPPONENTS } from './opponent';
import type { Color, SavedSession } from './session';

/** Everything needed to go on with a game later. */
export interface SavedGame extends SavedSession {
  readonly opponent: Opponent;
  readonly colorChoice: ColorChoice;
  /** The person's side when playing against the computer. */
  readonly person: Color;
}

export interface GameStore {
  /** The game to go on with, or null if there is none or it cannot be read. */
  readonly load: () => SavedGame | null;
  /** Keeps the game, instead of any other one kept before. */
  readonly save: (game: SavedGame) => void;
  /** Updates the game kept from here, unless another tab has replaced it. */
  readonly update: (game: SavedGame) => void;
  /** Forgets the game kept from here, unless another tab has replaced it. */
  readonly clear: () => void;
  /** Whether the game kept is still the one from here. */
  readonly isKept: () => boolean;
}

/** Changes if older versions of the data can no longer be read. */
const VERSION = 1;
const COLORS: readonly unknown[] = ['white', 'black'] satisfies Color[];

type GameStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isTime(value: unknown): boolean {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

/** Checks the shape of the data. Whether the moves are legal is up to the game. */
function parse(text: string | null): SavedGame | null {
  if (text === null) return null;
  const data: unknown = JSON.parse(text);
  if (!isRecord(data) || data.version !== VERSION) return null;
  const { opponent, colorChoice, person, moves, clock } = data;
  const isValid =
    OPPONENTS.some((value) => value === opponent) &&
    (colorChoice === 'random' || COLORS.includes(colorChoice)) &&
    COLORS.includes(person) &&
    Array.isArray(moves) &&
    moves.length > 0 &&
    moves.every((move) => typeof move === 'string') &&
    (clock === null ||
      (isRecord(clock) && typeof clock.setting === 'string' && isTime(clock.white) && isTime(clock.black)));
  return isValid ? (data as unknown as SavedGame) : null;
}

/** Keeps one unfinished game of each kind in the browser. Nothing is sent anywhere. */
export function createGameStore(id: GameId, getStorage: () => GameStorage = () => localStorage): GameStore {
  /** Other projects may share this origin, so the name says which one it belongs to. */
  const key = `web-chess-draughts-game-${id}`;
  /** What was last read or written here, to notice changes made by other tabs. */
  let own: string | null = null;

  const isKept = () => {
    try {
      return own !== null && getStorage().getItem(key) === own;
    } catch {
      return false;
    }
  };

  function save(game: SavedGame): void {
    const text = JSON.stringify({ version: VERSION, ...game });
    try {
      getStorage().setItem(key, text);
      own = text;
    } catch {
      // Without storage the game goes on, but it is lost on leaving it.
      own = null;
    }
  }

  return {
    load: () => {
      try {
        own = getStorage().getItem(key);
        return parse(own);
      } catch {
        return null;
      }
    },
    save,
    update: (game) => {
      if (isKept()) save(game);
    },
    clear: () => {
      if (isKept()) getStorage().removeItem(key);
      own = null;
    },
    isKept,
  };
}
