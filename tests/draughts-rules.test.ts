import { describe, expect, it } from 'vitest';
import { initialPosition } from '../src/draughts/game';
import { applyMove, legalMoves, opponent, type Position } from '../src/draughts/rules';
import { english } from '../src/draughts/variants/english';
import { international } from '../src/draughts/variants/international';
import { spanish } from '../src/draughts/variants/spanish';
import type { Color, DraughtsVariant } from '../src/draughts/variants/types';
import { pathName, place, squareIndex } from './draughts-helpers';

function whiteMoves(variant: DraughtsVariant, white: string, black: string): string[] {
  return legalMoves(variant, place(variant, white, black), 'white')
    .map((move) => pathName(variant, move))
    .sort();
}

/** Counts move sequences. Routes with the same ends and captures count once, as is customary. */
function countSequences(variant: DraughtsVariant, position: Position, turn: Color, depth: number): number {
  const unique = new Map(
    legalMoves(variant, position, turn).map((move) => [
      `${move.path[0]}-${move.path.at(-1)}-${[...move.captured].sort((a, b) => a - b).join()}`,
      move,
    ]),
  );
  if (depth === 1) return unique.size;
  let total = 0;
  for (const move of unique.values()) {
    total += countSequences(variant, applyMove(variant, position, move), opponent(turn), depth - 1);
  }
  return total;
}

describe('number of possible sequences from the start', () => {
  it.each([
    { name: 'english', variant: english, expected: [7, 49, 302, 1469, 7361, 36768, 179740] },
    { name: 'international', variant: international, expected: [9, 81, 658, 4265, 27117, 167140] },
  ])('matches the published values for $name draughts', ({ variant, expected }) => {
    const counts = expected.map((_, index) =>
      countSequences(variant, initialPosition(variant), variant.firstTurn, index + 1),
    );
    expect(counts).toEqual(expected);
  }, 60_000);
});

describe('moves without captures', () => {
  it('moves men one square forwards in every variant', () => {
    expect(whiteMoves(english, 'c3', '')).toEqual(['c3-b4', 'c3-d4']);
    expect(whiteMoves(spanish, 'd3', '')).toEqual(['d3-c4', 'd3-e4']);
    expect(whiteMoves(international, 'c3', '')).toEqual(['c3-b4', 'c3-d4']);
  });

  it('moves black men down the board', () => {
    const moves = legalMoves(english, place(english, '', 'd6'), 'black');
    expect(moves.map((move) => pathName(english, move)).sort()).toEqual(['d6-c5', 'd6-e5']);
  });

  it('moves english kings one square and the others any distance', () => {
    expect(whiteMoves(english, 'Kd4', '')).toEqual(['d4-c3', 'd4-c5', 'd4-e3', 'd4-e5']);
    expect(whiteMoves(spanish, 'Kb1', '')).toHaveLength(7);
    expect(whiteMoves(international, 'Ka1', '')).toHaveLength(9);
  });
});

describe('captures', () => {
  it('are compulsory in every variant', () => {
    expect(whiteMoves(english, 'c3 g1', 'd4')).toEqual(['c3-e5']);
    expect(whiteMoves(spanish, 'd3 h1', 'e4')).toEqual(['d3-f5']);
    expect(whiteMoves(international, 'c3 g1', 'd4')).toEqual(['c3-e5']);
  });

  it('let men capture backwards only in international draughts', () => {
    expect(whiteMoves(english, 'c3', 'b2')).toEqual(['c3-b4', 'c3-d4']);
    expect(whiteMoves(spanish, 'd3', 'c2')).toEqual(['d3-c4', 'd3-e4']);
    expect(whiteMoves(international, 'c3', 'b2')).toEqual(['c3-a1']);
  });

  it('let english kings capture backwards but only next to them', () => {
    expect(whiteMoves(english, 'Kc3', 'b2')).toEqual(['c3-a1']);
    expect(whiteMoves(english, 'Ka1', 'd4')).toEqual(['a1-b2']);
  });

  it('let flying kings capture at a distance and choose where to land', () => {
    expect(whiteMoves(spanish, 'Kb1', 'e4')).toEqual(['b1-f5', 'b1-g6', 'b1-h7']);
    expect(whiteMoves(international, 'Ka1', 'g7')).toEqual(['a1-h8', 'a1-i9', 'a1-j10']);
  });

  it('cannot jump two pieces in a row or a piece of the same colour', () => {
    expect(whiteMoves(spanish, 'Kb1', 'd3 e4')).toEqual(['b1-a2', 'b1-c2']);
    expect(whiteMoves(english, 'c3 d4', '')).not.toContain('c3-e5');
  });

  it('must be completed', () => {
    expect(whiteMoves(english, 'c3', 'd4 f6')).toEqual(['c3-e5-g7']);
  });

  it('can return to the starting square but never jump a piece twice', () => {
    expect(whiteMoves(international, 'c3', 'd4 d6 b6 b4')).toEqual(['c3-a5-c7-e5-c3', 'c3-e5-c7-a5-c3']);
  });

  it('leave captured pieces in the way until the move ends', () => {
    // From e1 the king could also take b4 if c3, already captured, were no longer there.
    expect(whiteMoves(international, 'Ka1', 'c3 f4 f2 b4')).toEqual(['a1-e5-g3-e1']);
  });
});

describe('choice between captures', () => {
  it('is free in english draughts', () => {
    expect(whiteMoves(english, 'c3 g1', 'd4 f6 h2')).toEqual(['c3-e5-g7']);
    expect(whiteMoves(english, 'c3 e1', 'd4 f6 f2')).toEqual(['c3-e5-g7', 'e1-g3']);
  });

  it('requires the most pieces in spanish and international draughts', () => {
    expect(whiteMoves(spanish, 'b3 f1', 'c4 e6 g2')).toEqual(['b3-d5-f7']);
    expect(whiteMoves(international, 'c3 e1', 'd4 f6 f2')).toEqual(['c3-e5-g7']);
  });

  it('then requires the most kings only in spanish draughts', () => {
    expect(whiteMoves(spanish, 'b3 f1', 'c4 Kg2')).toEqual(['f1-h3']);
    expect(whiteMoves(international, 'c3 g1', 'd4 Kh2')).toEqual(['c3-e5', 'g1-i3']);
  });
});

describe('crowning', () => {
  function play(variant: DraughtsVariant, white: string, black: string, path: string) {
    const position = place(variant, white, black);
    const move = legalMoves(variant, position, 'white').find((candidate) => pathName(variant, candidate) === path);
    if (!move) throw new Error(`${path} is not legal`);
    const last = path.split('-').at(-1) ?? '';
    return applyMove(variant, position, move)[squareIndex(variant.size, last)];
  }

  it('happens on the last row', () => {
    expect(play(english, 'c7', '', 'c7-d8')?.kind).toBe('king');
    expect(play(spanish, 'b7', '', 'b7-c8')?.kind).toBe('king');
    expect(play(international, 'c9', '', 'c9-d10')?.kind).toBe('king');
  });

  it('ends the turn in english and spanish draughts even if a king could go on', () => {
    expect(play(english, 'd6', 'e7 g7', 'd6-f8')?.kind).toBe('king');
    expect(play(spanish, 'c6', 'd7 f7', 'c6-e8')?.kind).toBe('king');
  });

  it('does not happen when an international man passes over the last row', () => {
    expect(play(international, 'd8', 'e9 g9', 'd8-f10-h8')?.kind).toBe('man');
    expect(play(international, 'd8', 'e9', 'd8-f10')?.kind).toBe('king');
  });
});
