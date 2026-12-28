import type { Orientation, Square } from '../board/types';

export type Color = 'white' | 'black';
export type ChessKind = 'king' | 'queen' | 'rook' | 'bishop' | 'knight' | 'pawn';

export interface ChessPiece extends Square {
  readonly color: Color;
  readonly kind: ChessKind;
}

export const CHESS_SIZE = 8;
export const CHESS_ORIENTATION: Orientation = 'dark-bottom-left';

const BACK_RANK: readonly ChessKind[] = [
  'rook', 'knight', 'bishop', 'queen', 'king', 'bishop', 'knight', 'rook',
];

/** Standard starting position, white at the bottom. */
export function chessSetup(): ChessPiece[] {
  return BACK_RANK.flatMap((kind, col): ChessPiece[] => [
    { row: 0, col, color: 'black', kind },
    { row: 1, col, color: 'black', kind: 'pawn' },
    { row: 6, col, color: 'white', kind: 'pawn' },
    { row: 7, col, color: 'white', kind },
  ]);
}
