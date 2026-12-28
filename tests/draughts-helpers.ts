import { squareName } from '../src/board/geometry';
import type { Move, Piece, Position } from '../src/draughts/rules';
import type { DraughtsVariant } from '../src/draughts/variants/types';

export function squareIndex(size: number, name: string): number {
  return (size - Number(name.slice(1))) * size + name.charCodeAt(0) - 97;
}

/** Builds a position from lists such as "c3 Kd4", where K marks a king. */
export function place(variant: DraughtsVariant, white: string, black: string): Position {
  const position: (Piece | null)[] = Array.from({ length: variant.size ** 2 }, () => null);
  for (const [color, list] of [['white', white], ['black', black]] as const) {
    for (const item of list.split(' ').filter(Boolean)) {
      const kind = item.startsWith('K') ? 'king' : 'man';
      position[squareIndex(variant.size, item.replace('K', ''))] = { color, kind };
    }
  }
  return position;
}

export function pathName({ size }: DraughtsVariant, move: Move): string {
  return move.path
    .map((square) => squareName(size, { row: Math.floor(square / size), col: square % size }))
    .join('-');
}
