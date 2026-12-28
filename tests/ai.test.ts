import { describe, expect, it } from 'vitest';
import { chooseMove, LEVELS, type AiPosition, type Level } from '../src/ai/choose';
import { playMove as playChess, startGame as startChess } from '../src/chess/game';
import { playMove as playDraughts, startGame as startDraughts, type DraughtsState } from '../src/draughts/game';
import { english } from '../src/draughts/variants/english';
import { international } from '../src/draughts/variants/international';
import { spanish } from '../src/draughts/variants/spanish';
import type { DraughtsVariant } from '../src/draughts/variants/types';
import { fromFen, moveName } from './chess-helpers';
import { pathName, place } from './draughts-helpers';

/** Repeatable random numbers. */
function seeded(seed: number): () => number {
  let state = seed;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
}

function chessMove(fen: string, level: Level, timeLeft: number | null = null): string {
  const state = startChess(fromFen(fen));
  const move = state.moves[chooseMove({ position: { game: 'chess', state }, level, timeLeft }, seeded(1))];
  return move ? moveName(move) : 'none';
}

describe('chess computer', () => {
  it.each(['medium', 'hard'] as const)('finds a mate in one at the %s level', (level) => {
    expect(chessMove('6k1/5ppp/8/8/8/8/8/R3K3 w - -', level)).toBe('a1a8');
  });

  it('finds a mate in two', () => {
    let state = startChess(fromFen('7k/8/8/8/8/8/R7/1R2K3 w - -'));
    for (let turn = 0; turn < 3; turn++) {
      const index = chooseMove({ position: { game: 'chess', state }, level: 'hard', timeLeft: null }, seeded(turn));
      const move = state.moves[index];
      if (!move) throw new Error('No move');
      state = playChess(state, move);
    }
    expect(state.result).toEqual({ type: 'win', winner: 'white', reason: 'checkmate' });
  }, 15_000);

  it('takes a piece left undefended but not a defended one with its queen', () => {
    expect(chessMove('4k3/8/8/3n4/8/8/8/3QK3 w - -', 'medium')).toBe('d1d5');
    expect(chessMove('4k3/8/4p3/3n4/8/8/8/3QK3 w - -', 'medium')).not.toBe('d1d5');
  });

  it('uses only a small part of the time left', () => {
    const before = performance.now();
    chessMove('r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq -', 'hard', 5000);
    expect(performance.now() - before).toBeLessThan(600);
  });
});

describe('draughts computer', () => {
  it('avoids giving a man away', () => {
    // c3-d4 would be captured by e5; the other moves are safe.
    const state = startDraughts(english, place(english, 'c3 g1', 'e5 h8'), 'white');
    const index = chooseMove({ position: { game: 'draughts', variant: english, state }, level: 'medium', timeLeft: null }, seeded(1));
    const move = state.moves[index];
    expect(move && pathName(english, move)).not.toBe('c3-d4');
  });
});

describe('levels', () => {
  const VARIANTS = { english, spanish, international };

  it.each(LEVELS.filter((level) => level !== 'hard'))('%s always answers with a legal move', (level) => {
    const random = seeded(3);
    for (const variant of Object.values(VARIANTS)) {
      let state = startDraughts(variant);
      for (let turn = 0; turn < 40 && !state.result; turn++) {
        const move = state.moves[chooseMove({ position: { game: 'draughts', variant, state }, level, timeLeft: null }, random)];
        if (!move) throw new Error('No move');
        state = playDraughts(variant, state, move);
      }
    }
    let state = startChess();
    for (let turn = 0; turn < 20 && !state.result; turn++) {
      const move = state.moves[chooseMove({ position: { game: 'chess', state }, level, timeLeft: null }, random)];
      if (!move) throw new Error('No move');
      state = playChess(state, move);
    }
  }, 60_000);

  /** Points of `strong` in a series against `weak`, with one point per win and half per draw. */
  function series(variant: DraughtsVariant, strong: Level, weak: Level, games: number): number {
    const random = seeded(5);
    let points = 0;
    for (let game = 0; game < games; game++) {
      let state: DraughtsState = startDraughts(variant);
      const strongSide = game % 2 === 0 ? 'white' : 'black';
      for (let turn = 0; turn < 200 && !state.result; turn++) {
        const position: AiPosition = { game: 'draughts', variant, state };
        const move = state.moves[chooseMove({ position, level: state.turn === strongSide ? strong : weak, timeLeft: null }, random)];
        if (!move) throw new Error('No move');
        state = playDraughts(variant, state, move);
      }
      if (state.result?.type === 'win') points += state.result.winner === strongSide ? 1 : 0;
      else points += 0.5;
    }
    return points;
  }

  it.each(Object.entries(VARIANTS))('medium clearly beats easy in %s draughts', (_, variant) => {
    expect(series(variant, 'medium', 'easy', 6)).toBeGreaterThanOrEqual(4.5);
  }, 60_000);
});
