import { describe, expect, it } from 'vitest';
import { isDarkSquare, squareName } from '../src/board/geometry';
import { draughtsSetup } from '../src/draughts/setup';
import { english } from '../src/draughts/variants/english';
import { international } from '../src/draughts/variants/international';
import { spanish } from '../src/draughts/variants/spanish';

const cases = [
  {
    name: 'english',
    variant: english,
    size: 8,
    white: 'a1 c1 e1 g1 b2 d2 f2 h2 a3 c3 e3 g3',
    black: 'b6 d6 f6 h6 a7 c7 e7 g7 b8 d8 f8 h8',
  },
  {
    name: 'spanish',
    variant: spanish,
    size: 8,
    white: 'b1 d1 f1 h1 a2 c2 e2 g2 b3 d3 f3 h3',
    black: 'a6 c6 e6 g6 b7 d7 f7 h7 a8 c8 e8 g8',
  },
  {
    name: 'international',
    variant: international,
    size: 10,
    white: 'a1 c1 e1 g1 i1 b2 d2 f2 h2 j2 a3 c3 e3 g3 i3 b4 d4 f4 h4 j4',
    black: 'a7 c7 e7 g7 i7 b8 d8 f8 h8 j8 a9 c9 e9 g9 i9 b10 d10 f10 h10 j10',
  },
];

describe.each(cases)('$name draughts', ({ variant, size, white, black }) => {
  const pieces = draughtsSetup(variant);
  const squaresOf = (color: 'white' | 'black') =>
    pieces.filter((piece) => piece.color === color).map((piece) => squareName(size, piece)).sort();

  it('uses the expected board size', () => {
    expect(variant.size).toBe(size);
  });

  it('gives each player the right number of pieces', () => {
    const expected = size === 10 ? 20 : 12;
    expect(squaresOf('white')).toHaveLength(expected);
    expect(squaresOf('black')).toHaveLength(expected);
  });

  it('starts from the exact expected squares', () => {
    expect(squaresOf('white')).toEqual(white.split(' ').sort());
    expect(squaresOf('black')).toEqual(black.split(' ').sort());
  });

  it('uses only dark squares, without duplicates', () => {
    expect(pieces.every((piece) => isDarkSquare(size, variant.orientation, piece))).toBe(true);
    expect(new Set(pieces.map((piece) => squareName(size, piece))).size).toBe(pieces.length);
  });
});
