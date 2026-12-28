import type { BoardPiece, Orientation } from './board/types';
import { chessPieceSvg } from './chess/pieces';
import { CHESS_ORIENTATION, CHESS_SIZE, chessSetup } from './chess/setup';
import { draughtsPieceSvg } from './draughts/pieces';
import { draughtsSetup } from './draughts/setup';
import { english } from './draughts/variants/english';
import { international } from './draughts/variants/international';
import { spanish } from './draughts/variants/spanish';
import type { DraughtsVariant } from './draughts/variants/types';
import type { Translate } from './i18n';

export type GameId = 'english' | 'spanish' | 'international' | 'chess';

export interface Game {
  readonly size: number;
  readonly orientation: Orientation;
  readonly pieces: (t: Translate) => BoardPiece[];
}

function draughtsGame(variant: DraughtsVariant): Game {
  return {
    size: variant.size,
    orientation: variant.orientation,
    pieces: (t) =>
      draughtsSetup(variant).map(({ row, col, color }) => ({
        row,
        col,
        svg: draughtsPieceSvg(color),
        label: t(`draughts.man.${color}`),
      })),
  };
}

export const GAMES: Record<GameId, Game> = {
  english: draughtsGame(english),
  spanish: draughtsGame(spanish),
  international: draughtsGame(international),
  chess: {
    size: CHESS_SIZE,
    orientation: CHESS_ORIENTATION,
    pieces: (t) =>
      chessSetup().map((piece) => ({
        row: piece.row,
        col: piece.col,
        svg: chessPieceSvg(piece),
        label: t(`chess.${piece.kind}.${piece.color}`),
      })),
  },
};
