import { describe, expect, it } from 'vitest';
import { playMove, startGame, type DraughtsState } from '../src/draughts/game';
import { english } from '../src/draughts/variants/english';
import { international } from '../src/draughts/variants/international';
import { spanish } from '../src/draughts/variants/spanish';
import type { DraughtsVariant } from '../src/draughts/variants/types';
import { pathName, place } from './draughts-helpers';

function play(variant: DraughtsVariant, state: DraughtsState, ...paths: string[]): DraughtsState {
  return paths.reduce((current, path) => {
    const move = current.moves.find((candidate) => pathName(variant, candidate) === path);
    if (!move) throw new Error(`${path} is not legal`);
    return playMove(variant, current, move);
  }, state);
}

const start = (variant: DraughtsVariant, white: string, black: string) =>
  startGame(variant, place(variant, white, black), 'white');

describe('turns', () => {
  it('starts with black in english draughts and white in the others', () => {
    expect(startGame(english).turn).toBe('black');
    expect(startGame(spanish).turn).toBe('white');
    expect(startGame(international).turn).toBe('white');
  });

  it('alternate, also after a multiple capture', () => {
    const state = play(english, start(english, 'c3', 'd4 f6 a7'), 'c3-e5-g7');
    expect(state.turn).toBe('black');
    expect(state.position.filter((piece) => piece?.color === 'black')).toHaveLength(1);
  });

  it('reject moves that are not legal', () => {
    const state = startGame(english);
    expect(() => playMove(english, state, { path: [0, 1], captured: [] })).toThrow();
  });
});

describe('winning', () => {
  it('happens when the opponent has no pieces left', () => {
    const state = play(english, start(english, 'c3', 'd4'), 'c3-e5');
    expect(state.result).toEqual({ type: 'win', winner: 'white' });
    expect(state.moves).toEqual([]);
  });

  it('happens when the opponent cannot move', () => {
    const state = play(english, start(english, 'a1 c1', 'a3'), 'a1-b2');
    expect(state.result).toEqual({ type: 'win', winner: 'white' });
  });
});

describe('draws', () => {
  it('happen when a position occurs for the third time', () => {
    const cycle = ['a1-b2', 'h8-g7', 'b2-a1', 'g7-h8'];
    const once = play(english, start(english, 'Ka1', 'Kh8'), ...cycle);
    expect(once.result).toBeNull();
    expect(play(english, once, ...cycle).result).toEqual({ type: 'draw', reason: 'repetition' });
  });

  it.each([
    { name: 'english, 40 quiet moves each', variant: english, white: 'Ka1 a3', black: 'Kh8 h6', last: 79 },
    { name: 'international, 25 quiet moves each', variant: international, white: 'Ka1 a3', black: 'Kj8 j6', last: 49 },
  ])('$name', ({ variant, white, black, last }) => {
    const state = start(variant, white, black);
    expect(play(variant, { ...state, quietTurns: last - 1 }, 'a1-b2').result).toBeNull();
    expect(play(variant, { ...state, quietTurns: last }, 'a1-b2').result).toEqual({
      type: 'draw',
      reason: 'move-limit',
    });
    expect(play(variant, { ...state, quietTurns: last }, 'a3-b4')).toMatchObject({ result: null, quietTurns: 0 });
  });

  it.each([
    { name: 'spanish, three kings against one', variant: spanish, white: 'Kb1 Kd1 Kf1', black: 'Ka8', move: 'b1-a2', last: 23 },
    { name: 'international, three pieces against a king', variant: international, white: 'Ka1 a3 a5', black: 'Kj8', move: 'a1-b2', last: 31 },
    { name: 'international, two pieces against a king', variant: international, white: 'Ka1 a3', black: 'Kj8', move: 'a1-b2', last: 9 },
    { name: 'international, one king each', variant: international, white: 'Ka1', black: 'Kj8', move: 'a1-b2', last: 9 },
  ])('$name', ({ variant, white, black, move, last }) => {
    const state = start(variant, white, black);
    expect(play(variant, state, move).endgameTurns).toBe(1);
    expect(play(variant, { ...state, endgameTurns: last - 1 }, move).result).toBeNull();
    expect(play(variant, { ...state, endgameTurns: last }, move).result).toEqual({
      type: 'draw',
      reason: 'move-limit',
    });
  });

  it('do not apply the spanish limit when the three pieces are not all kings', () => {
    expect(play(spanish, start(spanish, 'Kb1 Kd1 f1', 'Ka8'), 'b1-a2').endgameTurns).toBe(0);
  });
});
