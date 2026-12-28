import type { Orientation, Square } from './types';

export function isDarkSquare(size: number, orientation: Orientation, { row, col }: Square): boolean {
  const fromBottom = size - 1 - row;
  const fromDarkCorner = orientation === 'dark-bottom-left' ? col : size - 1 - col;
  return (fromBottom + fromDarkCorner) % 2 === 0;
}

/** Coordinates such as "a1", with a1 at the bottom left. */
export function squareName(size: number, { row, col }: Square): string {
  return `${String.fromCharCode(97 + col)}${size - row}`;
}

export function sameSquare(a: Square | null, b: Square | null): boolean {
  return a !== null && b !== null && a.row === b.row && a.col === b.col;
}
