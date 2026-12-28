import { describe, expect, it } from 'vitest';
import { OPPONENTS, readOpponent, saveOpponent } from '../src/opponent';

function memory(initial: Record<string, string> = {}) {
  const values = new Map(Object.entries(initial));
  return () => ({
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
  });
}

const blocked = () => {
  throw new Error('Storage is blocked');
};

describe('opponent', () => {
  it('offers the computer first and two players last', () => {
    expect(OPPONENTS).toEqual(['easy', 'medium', 'hard', 'human']);
  });

  it('is the easy computer until another one is chosen', () => {
    expect(readOpponent(memory())).toBe('easy');
  });

  it.each(OPPONENTS)('is remembered: %s', (opponent) => {
    const storage = memory();
    saveOpponent(opponent, storage);
    expect(readOpponent(storage)).toBe(opponent);
  });

  it('falls back to the easy computer with unknown values or blocked storage', () => {
    expect(readOpponent(memory({ 'web-chess-draughts-opponent': 'expert' }))).toBe('easy');
    expect(readOpponent(blocked)).toBe('easy');
    expect(() => saveOpponent('human', blocked)).not.toThrow();
  });
});
