import { isDarkSquare } from '../board/geometry';
import type { Square } from '../board/types';
import type { DraughtsVariant } from './variants/types';

export interface DraughtsPiece extends Square {
  readonly color: 'white' | 'black';
}

/** Pieces on the dark squares of the outer rows, white at the bottom. */
export function draughtsSetup({ size, orientation, pieceRows }: DraughtsVariant): DraughtsPiece[] {
  const pieces: DraughtsPiece[] = [];
  for (let row = 0; row < size; row++) {
    const isBlackRow = row < pieceRows;
    const isWhiteRow = row >= size - pieceRows;
    if (!isBlackRow && !isWhiteRow) continue;
    for (let col = 0; col < size; col++) {
      if (isDarkSquare(size, orientation, { row, col })) {
        pieces.push({ row, col, color: isBlackRow ? 'black' : 'white' });
      }
    }
  }
  return pieces;
}
