import { describe, expect, it } from 'vitest';
import { readThemeChoice, resolveTheme, saveThemeChoice } from '../src/theme';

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

describe('theme', () => {
  it('follows the system only when automatic', () => {
    expect([resolveTheme('auto', true), resolveTheme('auto', false)]).toEqual(['dark', 'light']);
    expect([resolveTheme('light', true), resolveTheme('dark', false)]).toEqual(['light', 'dark']);
  });

  it('remembers the choice', () => {
    const storage = memory();
    expect(readThemeChoice(storage)).toBe('auto');
    saveThemeChoice('dark', storage);
    expect(readThemeChoice(storage)).toBe('dark');
  });

  it('falls back to automatic with unknown values or blocked storage', () => {
    expect(readThemeChoice(memory({ theme: 'purple' }))).toBe('auto');
    expect(readThemeChoice(blocked)).toBe('auto');
    expect(() => saveThemeChoice('dark', blocked)).not.toThrow();
  });
});
