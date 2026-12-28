import { GAMES, type GameId } from './games';

/** Other projects may share this origin, so the name says which one it belongs to. */
const STORAGE_KEY = 'web-chess-draughts-reopen';

type ReopenStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/** Remembers the game on screen while the page reloads. It is kept for this tab only. */
export function rememberGame(id: GameId, getStorage: () => ReopenStorage = () => sessionStorage): void {
  try {
    getStorage().setItem(STORAGE_KEY, id);
  } catch {
    // Nothing else to do: the menu will be shown instead.
  }
}

/** The game to open again, only once, or null to show the menu. */
export function takeGame(getStorage: () => ReopenStorage = () => sessionStorage): GameId | null {
  try {
    const storage = getStorage();
    const stored = storage.getItem(STORAGE_KEY);
    storage.removeItem(STORAGE_KEY);
    return (Object.keys(GAMES) as GameId[]).find((id) => id === stored) ?? null;
  } catch {
    return null;
  }
}
