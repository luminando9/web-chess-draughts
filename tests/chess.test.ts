import { describe, expect, it } from 'vitest';
import { isDarkSquare, squareName } from '../src/board/geometry';
import { CHESS_ORIENTATION, CHESS_SIZE, chessSetup, type ChessPiece } from '../src/chess/setup';

describe('chess', () => {
  const pieces = chessSetup();
  const position = (color: ChessPiece['color']) =>
    Object.fromEntries(
      pieces.filter((piece) => piece.color === color).map((piece) => [squareName(CHESS_SIZE, piece), piece.kind]),
    );

  it('gives each player 16 pieces on different squares', () => {
    expect(pieces.filter(({ color }) => color === 'white')).toHaveLength(16);
    expect(pieces.filter(({ color }) => color === 'black')).toHaveLength(16);
    expect(new Set(pieces.map((piece) => squareName(CHESS_SIZE, piece))).size).toBe(32);
  });

  it('starts from the standard position', () => {
    expect(position('white')).toEqual({
      a1: 'rook', b1: 'knight', c1: 'bishop', d1: 'queen', e1: 'king', f1: 'bishop', g1: 'knight', h1: 'rook',
      a2: 'pawn', b2: 'pawn', c2: 'pawn', d2: 'pawn', e2: 'pawn', f2: 'pawn', g2: 'pawn', h2: 'pawn',
    });
    expect(position('black')).toEqual({
      a8: 'rook', b8: 'knight', c8: 'bishop', d8: 'queen', e8: 'king', f8: 'bishop', g8: 'knight', h8: 'rook',
      a7: 'pawn', b7: 'pawn', c7: 'pawn', d7: 'pawn', e7: 'pawn', f7: 'pawn', g7: 'pawn', h7: 'pawn',
    });
  });

  it('puts each queen on her own colour', () => {
    const queens = pieces.filter(({ kind }) => kind === 'queen');
    expect(queens).toHaveLength(2);
    for (const queen of queens) {
      expect(isDarkSquare(CHESS_SIZE, CHESS_ORIENTATION, queen)).toBe(queen.color === 'black');
    }
  });
});
