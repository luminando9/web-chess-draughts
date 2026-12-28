import { describe, expect, it } from 'vitest';
import { rememberGame, takeGame } from '../src/reopen';

function memory(initial: Record<string, string> = {}) {
  const values = new Map(Object.entries(initial));
  return () => ({
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
    removeItem: (key: string) => void values.delete(key),
  });
}

const blocked = () => {
  throw new Error('Storage is blocked');
};

describe('reopening a game after an update', () => {
  it('happens only once', () => {
    const storage = memory();
    rememberGame('international', storage);
    expect(takeGame(storage)).toBe('international');
    expect(takeGame(storage)).toBeNull();
  });

  it('shows the menu with unknown values or blocked storage', () => {
    expect(takeGame(memory({ 'web-chess-draughts-reopen': 'go' }))).toBeNull();
    expect(takeGame(blocked)).toBeNull();
    expect(() => rememberGame('chess', blocked)).not.toThrow();
  });
});
