import type { Orientation } from './board/types';
import { createChessSession } from './chess/session';
import { CHESS_ORIENTATION, CHESS_SIZE } from './chess/setup';
import { createDraughtsSession } from './draughts/session';
import { english } from './draughts/variants/english';
import { international } from './draughts/variants/international';
import { spanish } from './draughts/variants/spanish';
import type { DraughtsVariant } from './draughts/variants/types';
import type { GameSession } from './session';

export type GameId = 'english' | 'spanish' | 'international' | 'chess';

export interface Game {
  readonly size: number;
  readonly orientation: Orientation;
  readonly createSession: () => GameSession;
}

function draughtsGame(variant: DraughtsVariant): Game {
  return {
    size: variant.size,
    orientation: variant.orientation,
    createSession: () => createDraughtsSession(variant),
  };
}

export const GAMES: Record<GameId, Game> = {
  english: draughtsGame(english),
  spanish: draughtsGame(spanish),
  international: draughtsGame(international),
  chess: { size: CHESS_SIZE, orientation: CHESS_ORIENTATION, createSession: createChessSession },
};
