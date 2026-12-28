import { CHESS_SIZE, type ChessKind, type Color } from './setup';

export interface Piece {
  readonly color: Color;
  readonly kind: ChessKind;
}

/** One entry per square, row by row from a8 to h1. White plays towards row 0. */
export type Squares = readonly (Piece | null)[];

export interface CastlingRights {
  readonly king: boolean;
  readonly queen: boolean;
}

export interface Position {
  readonly squares: Squares;
  readonly turn: Color;
  readonly castling: Readonly<Record<Color, CastlingRights>>;
  /** Square a pawn has just passed over with a double step. */
  readonly enPassant: number | null;
}

export type Promotion = 'queen' | 'rook' | 'bishop' | 'knight';

export interface Move {
  readonly from: number;
  readonly to: number;
  /** Square of the captured piece. It differs from `to` when capturing en passant. */
  readonly captured: number | null;
  readonly promotion?: Promotion;
  /** The rook's part of a castling move. */
  readonly rook?: { readonly from: number; readonly to: number };
}

export const PROMOTIONS: readonly Promotion[] = ['queen', 'rook', 'bishop', 'knight'];

type Direction = readonly [row: number, col: number];

const STRAIGHT: readonly Direction[] = [[-1, 0], [1, 0], [0, -1], [0, 1]];
const DIAGONAL: readonly Direction[] = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
const ALL_DIRECTIONS = [...STRAIGHT, ...DIAGONAL];
const KNIGHT: readonly Direction[] = [
  [-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1],
];

const KING_COL = 4;

export function opponent(color: Color): Color {
  return color === 'white' ? 'black' : 'white';
}

const homeRow = (color: Color) => (color === 'white' ? CHESS_SIZE - 1 : 0);
const forward = (color: Color) => (color === 'white' ? -1 : 1);
const rowOf = (square: number) => Math.floor(square / CHESS_SIZE);

/** Square reached with one step, or -1 when it falls off the board. */
function step(square: number, [rowStep, colStep]: Direction): number {
  const row = rowOf(square) + rowStep;
  const col = (square % CHESS_SIZE) + colStep;
  return row < 0 || row >= CHESS_SIZE || col < 0 || col >= CHESS_SIZE ? -1 : row * CHESS_SIZE + col;
}

function isAttacked(squares: Squares, square: number, by: Color): boolean {
  const holds = (at: number, ...kinds: ChessKind[]) => {
    const piece = squares[at];
    return piece?.color === by && kinds.includes(piece.kind);
  };
  // Pawns attack forwards, so look for them one row behind the square.
  if ([-1, 1].some((col) => holds(step(square, [-forward(by), col]), 'pawn'))) return true;
  if (KNIGHT.some((direction) => holds(step(square, direction), 'knight'))) return true;
  if (ALL_DIRECTIONS.some((direction) => holds(step(square, direction), 'king'))) return true;
  const slides = (directions: readonly Direction[], kind: ChessKind) =>
    directions.some((direction) => {
      let at = step(square, direction);
      while (at >= 0 && squares[at] === null) at = step(at, direction);
      return holds(at, kind, 'queen');
    });
  return slides(STRAIGHT, 'rook') || slides(DIAGONAL, 'bishop');
}

export function kingSquare(squares: Squares, color: Color): number {
  return squares.findIndex((piece) => piece?.kind === 'king' && piece.color === color);
}

export function isInCheck(squares: Squares, color: Color): boolean {
  return isAttacked(squares, kingSquare(squares, color), opponent(color));
}

function pawnMoves({ squares, enPassant }: Position, from: number, color: Color): Move[] {
  const moves: Move[] = [];
  const add = (to: number, captured: number | null) => {
    if (rowOf(to) === homeRow(opponent(color))) {
      for (const promotion of PROMOTIONS) moves.push({ from, to, captured, promotion });
    } else {
      moves.push({ from, to, captured });
    }
  };
  const one = step(from, [forward(color), 0]);
  if (one >= 0 && squares[one] === null) {
    add(one, null);
    const two = step(one, [forward(color), 0]);
    if (rowOf(from) === homeRow(color) + forward(color) && squares[two] === null) add(two, null);
  }
  for (const col of [-1, 1]) {
    const to = step(from, [forward(color), col]);
    if (to < 0) continue;
    if (squares[to]?.color === opponent(color)) add(to, to);
    else if (to === enPassant) add(to, step(to, [-forward(color), 0]));
  }
  return moves;
}

function castlingMoves({ squares, castling }: Position, color: Color): Move[] {
  const start = homeRow(color) * CHESS_SIZE;
  const from = start + KING_COL;
  const isFree = (col: number) => squares[start + col] === null;
  const isSafe = (col: number) => !isAttacked(squares, start + col, opponent(color));
  const moves: Move[] = [];
  if (castling[color].king && [5, 6].every(isFree) && [4, 5, 6].every(isSafe)) {
    moves.push({ from, to: start + 6, captured: null, rook: { from: start + 7, to: start + 5 } });
  }
  // The rook may pass over an attacked square (b1 or b8), but the king may not.
  if (castling[color].queen && [1, 2, 3].every(isFree) && [4, 3, 2].every(isSafe)) {
    moves.push({ from, to: start + 2, captured: null, rook: { from: start, to: start + 3 } });
  }
  return moves;
}

function pieceMoves(position: Position, from: number, { kind, color }: Piece): Move[] {
  if (kind === 'pawn') return pawnMoves(position, from, color);
  const { squares } = position;
  const moves: Move[] = [];
  const directions =
    kind === 'knight' ? KNIGHT : kind === 'rook' ? STRAIGHT : kind === 'bishop' ? DIAGONAL : ALL_DIRECTIONS;
  const slides = kind !== 'knight' && kind !== 'king';
  for (const direction of directions) {
    let to = step(from, direction);
    while (to >= 0) {
      const target = squares[to];
      if (target?.color === color) break;
      moves.push({ from, to, captured: target ? to : null });
      if (target || !slides) break;
      to = step(to, direction);
    }
  }
  return kind === 'king' ? [...moves, ...castlingMoves(position, color)] : moves;
}

/** Plays a move without checking that it is legal. */
export function applyMove(position: Position, move: Move): Position {
  const { from, to, captured, promotion, rook } = move;
  const piece = position.squares[from];
  if (!piece) throw new Error('Invalid move');
  const { color, kind } = piece;
  const squares = [...position.squares];
  if (captured !== null) squares[captured] = null;
  squares[from] = null;
  squares[to] = promotion ? { color, kind: promotion } : piece;
  if (rook) {
    squares[rook.to] = squares[rook.from] ?? null;
    squares[rook.from] = null;
  }

  // A right is lost when its king moves, or when its rook moves or is captured.
  const rights = (side: Color): CastlingRights => {
    const start = homeRow(side) * CHESS_SIZE;
    const untouched = (col: number) => from !== start + col && to !== start + col;
    const { king, queen } = position.castling[side];
    return {
      king: king && untouched(KING_COL) && untouched(7),
      queen: queen && untouched(KING_COL) && untouched(0),
    };
  };

  return {
    squares,
    turn: opponent(position.turn),
    castling: { white: rights('white'), black: rights('black') },
    enPassant: kind === 'pawn' && Math.abs(to - from) === 2 * CHESS_SIZE ? (from + to) / 2 : null,
  };
}

/** Moves that follow how each piece moves but may leave the player's own king in check. */
export function pseudoLegalMoves(position: Position): Move[] {
  return position.squares.flatMap((piece, from) =>
    piece?.color === position.turn ? pieceMoves(position, from, piece) : [],
  );
}

export function legalMoves(position: Position): Move[] {
  return pseudoLegalMoves(position).filter(
    (move) => !isInCheck(applyMove(position, move).squares, position.turn),
  );
}
