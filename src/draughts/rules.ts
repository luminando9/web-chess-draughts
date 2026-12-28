import type { Color, DraughtsVariant } from './variants/types';

export interface Piece {
  readonly color: Color;
  readonly kind: 'man' | 'king';
}

/** One entry per square, row by row from the top left. White plays towards row 0. */
export type Position = readonly (Piece | null)[];

export interface Move {
  /** Starting square followed by each landing square. */
  readonly path: readonly number[];
  /** Captured squares, one per jump and in the same order. Empty for a plain move. */
  readonly captured: readonly number[];
}

const DIRECTIONS = [
  [-1, -1],
  [-1, 1],
  [1, -1],
  [1, 1],
] as const;

type Direction = (typeof DIRECTIONS)[number];

export function opponent(color: Color): Color {
  return color === 'white' ? 'black' : 'white';
}

function forward(color: Color): number {
  return color === 'white' ? -1 : 1;
}

/** Next square in a direction, or -1 when it falls off the board. */
function step(size: number, square: number, [rowStep, colStep]: Direction): number {
  const row = Math.floor(square / size) + rowStep;
  const col = (square % size) + colStep;
  return row < 0 || row >= size || col < 0 || col >= size ? -1 : row * size + col;
}

function plainMovesFrom(variant: DraughtsVariant, position: Position, from: number, piece: Piece): Move[] {
  const moves: Move[] = [];
  for (const direction of DIRECTIONS) {
    if (piece.kind === 'man' && direction[0] !== forward(piece.color)) continue;
    let to = step(variant.size, from, direction);
    while (to >= 0 && position[to] === null) {
      moves.push({ path: [from, to], captured: [] });
      if (piece.kind === 'man' || !variant.flyingKings) break;
      to = step(variant.size, to, direction);
    }
  }
  return moves;
}

/** Every complete capture sequence. Captured pieces stay in the way until the move ends. */
function capturesFrom(variant: DraughtsVariant, position: Position, from: number, piece: Piece): Move[] {
  const { size } = variant;
  const flying = piece.kind === 'king' && variant.flyingKings;
  const board = [...position];
  board[from] = null;
  const moves: Move[] = [];

  function explore(at: number, path: readonly number[], captured: readonly number[]): void {
    let canContinue = false;
    for (const direction of DIRECTIONS) {
      if (piece.kind === 'man' && !variant.menCaptureBackwards && direction[0] !== forward(piece.color)) continue;
      let target = step(size, at, direction);
      while (flying && target >= 0 && board[target] === null) target = step(size, target, direction);
      if (target < 0 || board[target]?.color !== opponent(piece.color) || captured.includes(target)) continue;
      let landing = step(size, target, direction);
      while (landing >= 0 && board[landing] === null) {
        canContinue = true;
        explore(landing, [...path, landing], [...captured, target]);
        if (!flying) break;
        landing = step(size, landing, direction);
      }
    }
    if (!canContinue && captured.length > 0) moves.push({ path, captured });
  }

  explore(from, [from], []);
  return moves;
}

function applyPriority(variant: DraughtsVariant, position: Position, captures: Move[]): Move[] {
  if (variant.capturePriority === 'any') return captures;
  const most = Math.max(...captures.map((move) => move.captured.length));
  const longest = captures.filter((move) => move.captured.length === most);
  if (variant.capturePriority === 'most-pieces') return longest;
  const kings = (move: Move) => move.captured.filter((square) => position[square]?.kind === 'king').length;
  const mostKings = Math.max(...longest.map(kings));
  return longest.filter((move) => kings(move) === mostKings);
}

/** Capturing is compulsory, so plain moves are only returned when there is no capture. */
export function legalMoves(variant: DraughtsVariant, position: Position, turn: Color): Move[] {
  const own = position.flatMap((piece, square) => (piece?.color === turn ? [{ piece, square }] : []));
  const captures = own.flatMap(({ piece, square }) => capturesFrom(variant, position, square, piece));
  if (captures.length > 0) return applyPriority(variant, position, captures);
  return own.flatMap(({ piece, square }) => plainMovesFrom(variant, position, square, piece));
}

/**
 * Plays a move. A man is crowned only if its move ends on the last row. When men cannot capture
 * backwards, reaching that row always ends the move, so this covers every variant.
 */
export function applyMove(variant: DraughtsVariant, position: Position, move: Move): Position {
  const from = move.path[0];
  const to = move.path.at(-1);
  const piece = from === undefined ? null : position[from];
  if (from === undefined || to === undefined || !piece) throw new Error('Invalid move');
  const next = [...position];
  next[from] = null;
  for (const square of move.captured) next[square] = null;
  const lastRow = piece.color === 'white' ? 0 : variant.size - 1;
  const crowned = Math.floor(to / variant.size) === lastRow;
  next[to] = crowned ? { color: piece.color, kind: 'king' } : piece;
  return next;
}
