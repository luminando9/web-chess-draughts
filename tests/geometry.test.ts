import { describe, expect, it } from 'vitest';
import { isDarkSquare } from '../src/board/geometry';
import { GAMES, type GameId } from '../src/games';

const cases: { id: GameId; size: number; leftIsDark: boolean }[] = [
  { id: 'english', size: 8, leftIsDark: true },
  { id: 'spanish', size: 8, leftIsDark: false },
  { id: 'international', size: 10, leftIsDark: true },
  { id: 'chess', size: 8, leftIsDark: true },
];

describe.each(cases)('$id board', ({ id, size, leftIsDark }) => {
  const { orientation, size: actualSize } = GAMES[id];

  it('has the expected size and bottom corner colours', () => {
    expect(actualSize).toBe(size);
    const row = size - 1;
    expect(isDarkSquare(size, orientation, { row, col: 0 })).toBe(leftIsDark);
    expect(isDarkSquare(size, orientation, { row, col: size - 1 })).toBe(!leftIsDark);
  });

  it('alternates colours between neighbouring squares', () => {
    for (let row = 0; row < size - 1; row++) {
      for (let col = 0; col < size - 1; col++) {
        const dark = isDarkSquare(size, orientation, { row, col });
        expect(isDarkSquare(size, orientation, { row, col: col + 1 })).toBe(!dark);
        expect(isDarkSquare(size, orientation, { row: row + 1, col })).toBe(!dark);
      }
    }
  });
});
