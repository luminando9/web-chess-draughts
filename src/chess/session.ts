import { sameSquare } from '../board/geometry';
import type { Square } from '../board/types';
import type { GameSession } from '../session';
import { chessPieceSvg } from './pieces';
import { chessSetup } from './setup';

/** Shows the starting position and highlights pieces. Chess has no rules yet. */
export function createChessSession(): GameSession {
  const pieces = chessSetup();
  let selected: Square | null = null;
  return {
    content: (t) => ({
      pieces: pieces.map((piece) => ({
        row: piece.row,
        col: piece.col,
        svg: chessPieceSvg(piece),
        label: t(`chess.${piece.kind}.${piece.color}`),
      })),
      selected,
      marks: [],
    }),
    activate: (square) => {
      if (!pieces.some((piece) => sameSquare(piece, square))) return;
      selected = sameSquare(square, selected) ? null : square;
    },
  };
}
