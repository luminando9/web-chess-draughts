import { applyMove, isInCheck, legalMoves, opponent, type Move, type Position, type Squares } from './rules';
import { CHESS_SIZE, chessSetup, type Color } from './setup';

export type DrawReason = 'stalemate' | 'repetition' | 'fifty-moves' | 'material' | 'time';

export type Result =
  | { readonly type: 'win'; readonly winner: Color; readonly reason: 'checkmate' | 'time' }
  | { readonly type: 'draw'; readonly reason: DrawReason };

export interface ChessState {
  readonly position: Position;
  /** Empty once the game is over. */
  readonly moves: readonly Move[];
  readonly inCheck: boolean;
  readonly result: Result | null;
  /** How often each position has occurred since the last capture or pawn move. */
  readonly occurrences: ReadonlyMap<string, number>;
  /** Turns, counting both players, since the last capture or pawn move. */
  readonly quietTurns: number;
}

const QUIET_TURNS_LIMIT = 100;

const LETTERS = { king: 'k', queen: 'q', rook: 'r', bishop: 'b', knight: 'n', pawn: 'p' } as const;
const CAPITALS = { king: 'K', queen: 'Q', rook: 'R', bishop: 'B', knight: 'N', pawn: 'P' } as const;

/** Short text that identifies a position. */
export function positionKey({ squares, turn, castling, enPassant }: Position): string {
  let key = turn === 'white' ? 'w' : 'b';
  for (const piece of squares) {
    key += piece ? (piece.color === 'white' ? CAPITALS : LETTERS)[piece.kind] : '.';
  }
  const { white, black } = castling;
  return `${key}${+white.king}${+white.queen}${+black.king}${+black.queen}${enPassant ?? ''}`;
}

/** Positions are the same when the same moves are possible, so en passant counts only if legal. */
function repetitionKey(position: Position, moves: readonly Move[]): string {
  const canTakeEnPassant = moves.some(({ to, captured }) => captured !== null && captured !== to);
  return positionKey(canTakeEnPassant ? position : { ...position, enPassant: null });
}

/** Whether checkmate is impossible: bare kings, one minor piece, or bishops all on one colour. */
export function isMaterialInsufficient(squares: Squares): boolean {
  const others = squares.flatMap((piece, square) => (piece && piece.kind !== 'king' ? [{ kind: piece.kind, square }] : []));
  if (others.length === 0) return true;
  if (others.length === 1) return others[0]?.kind === 'bishop' || others[0]?.kind === 'knight';
  const shades = new Set(others.map(({ square }) => (Math.floor(square / CHESS_SIZE) + square) % 2));
  return others.every(({ kind }) => kind === 'bishop') && shades.size === 1;
}

export function initialPosition(): Position {
  const squares: (Squares[number])[] = Array.from({ length: CHESS_SIZE ** 2 }, () => null);
  for (const { row, col, color, kind } of chessSetup()) squares[row * CHESS_SIZE + col] = { color, kind };
  const both = { king: true, queen: true };
  return { squares, turn: 'white', castling: { white: both, black: both }, enPassant: null };
}

function evaluate(position: Position, previous: ReadonlyMap<string, number>, quietTurns: number): ChessState {
  const { squares, turn } = position;
  const moves = legalMoves(position);
  const inCheck = isInCheck(squares, turn);
  const key = repetitionKey(position, moves);
  const timesSeen = (previous.get(key) ?? 0) + 1;
  const occurrences = new Map(previous).set(key, timesSeen);

  let result: Result | null = null;
  if (moves.length === 0) {
    result = inCheck
      ? { type: 'win', winner: opponent(turn), reason: 'checkmate' }
      : { type: 'draw', reason: 'stalemate' };
  } else if (isMaterialInsufficient(squares)) {
    result = { type: 'draw', reason: 'material' };
  } else if (timesSeen >= 3) {
    result = { type: 'draw', reason: 'repetition' };
  } else if (quietTurns >= QUIET_TURNS_LIMIT) {
    result = { type: 'draw', reason: 'fifty-moves' };
  }
  return { position, moves: result ? [] : moves, inCheck, result, occurrences, quietTurns };
}

export function startGame(position: Position = initialPosition()): ChessState {
  return evaluate(position, new Map(), 0);
}

/** Plays one of `state.moves` and works out whether the game has ended. */
export function playMove(state: ChessState, move: Move): ChessState {
  if (!state.moves.includes(move)) throw new Error('Illegal move');
  const isQuiet = move.captured === null && state.position.squares[move.from]?.kind !== 'pawn';
  return evaluate(
    applyMove(state.position, move),
    isQuiet ? state.occurrences : new Map(),
    isQuiet ? state.quietTurns + 1 : 0,
  );
}

/** Ends the game when the player to move runs out of time. A lone king cannot win on time. */
export function runOutOfTime(state: ChessState): ChessState {
  if (state.result) return state;
  const winner = opponent(state.position.turn);
  const canWin = state.position.squares.some((piece) => piece?.color === winner && piece.kind !== 'king');
  return {
    ...state,
    moves: [],
    result: canWin ? { type: 'win', winner, reason: 'time' } : { type: 'draw', reason: 'time' },
  };
}
