import { describe, expect, it } from 'vitest';
import { applyMove, legalMoves, type Position } from '../src/chess/rules';
import { fromFen } from './chess-helpers';

function countSequences(position: Position, depth: number): number {
  const moves = legalMoves(position);
  if (depth === 1) return moves.length;
  return moves.reduce((total, move) => total + countSequences(applyMove(position, move), depth - 1), 0);
}

// Reference positions and values widely used to check chess programs.
describe('number of possible sequences', () => {
  it.each([
    { name: 'the start', fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq -', expected: [20, 400, 8902, 197281] },
    { name: 'castling and pins', fen: 'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq -', expected: [48, 2039, 97862] },
    { name: 'en passant and discovered checks', fen: '8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - -', expected: [14, 191, 2812, 43238] },
    { name: 'promotions', fen: 'r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq -', expected: [6, 264, 9467] },
    { name: 'promotion with capture', fen: 'rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ -', expected: [44, 1486, 62379] },
  ])('matches the published values for $name', ({ fen, expected }) => {
    const position = fromFen(fen);
    expect(expected.map((_, index) => countSequences(position, index + 1))).toEqual(expected);
  }, 60_000);
});
