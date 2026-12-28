import { applyMove, legalMoves, opponent, type Move, type Position } from './rules';
import { draughtsSetup } from './setup';
import type { Color, DraughtsVariant, EndgameLimit } from './variants/types';

export type Result =
  | { readonly type: 'win'; readonly winner: Color; readonly reason?: 'time' }
  | { readonly type: 'draw'; readonly reason: 'repetition' | 'move-limit' };

export interface DraughtsState {
  readonly position: Position;
  readonly turn: Color;
  /** Empty once the game is over. */
  readonly moves: readonly Move[];
  readonly result: Result | null;
  /** How often each position has occurred since the last capture or man move. */
  readonly occurrences: ReadonlyMap<string, number>;
  /** Turns, counting both players, since the last capture or man move. */
  readonly quietTurns: number;
  /** Turns, counting both players, spent under the current endgame limit. */
  readonly endgameTurns: number;
}

export function positionKey(position: Position, turn: Color): string {
  const squares = position.map((piece) => {
    if (!piece) return '.';
    const letter = piece.color === 'white' ? 'w' : 'b';
    return piece.kind === 'king' ? letter.toUpperCase() : letter;
  });
  return `${turn}:${squares.join('')}`;
}

function endgameLimit(variant: DraughtsVariant, position: Position): EndgameLimit | undefined {
  const count = (color: Color) => {
    const own = position.filter((piece) => piece?.color === color);
    return { pieces: own.length, kings: own.filter((piece) => piece?.kind === 'king').length };
  };
  const white = count('white');
  const black = count('black');
  return variant.endgameLimits.find((limit) =>
    [
      [white, black] as const,
      [black, white] as const,
    ].some(
      ([lone, other]) =>
        lone.pieces === 1 &&
        lone.kings === 1 &&
        limit.pieces.includes(other.pieces) &&
        other.kings >= limit.minKings,
    ),
  );
}

export function initialPosition(variant: DraughtsVariant): Position {
  const position: (Position[number])[] = Array.from({ length: variant.size ** 2 }, () => null);
  for (const { row, col, color } of draughtsSetup(variant)) {
    position[row * variant.size + col] = { color, kind: 'man' };
  }
  return position;
}

export function startGame(
  variant: DraughtsVariant,
  position: Position = initialPosition(variant),
  turn: Color = variant.firstTurn,
): DraughtsState {
  return {
    position,
    turn,
    moves: legalMoves(variant, position, turn),
    result: null,
    occurrences: new Map([[positionKey(position, turn), 1]]),
    quietTurns: 0,
    endgameTurns: 0,
  };
}

/** Plays one of `state.moves` and works out whether the game has ended. */
export function playMove(variant: DraughtsVariant, state: DraughtsState, move: Move): DraughtsState {
  if (!state.moves.includes(move)) throw new Error('Illegal move');
  const position = applyMove(variant, state.position, move);
  const turn = opponent(state.turn);
  const isCapture = move.captured.length > 0;
  const isQuiet = !isCapture && state.position[move.path[0] ?? -1]?.kind === 'king';

  const key = positionKey(position, turn);
  const occurrences = new Map(isQuiet ? state.occurrences : []);
  const timesSeen = (occurrences.get(key) ?? 0) + 1;
  occurrences.set(key, timesSeen);

  const quietTurns = isQuiet ? state.quietTurns + 1 : 0;
  const limit = endgameLimit(variant, position);
  const sameLimit = !isCapture && limit !== undefined && limit === endgameLimit(variant, state.position);
  const endgameTurns = sameLimit ? state.endgameTurns + 1 : 0;

  const moves = legalMoves(variant, position, turn);
  let result: Result | null = null;
  if (moves.length === 0) {
    result = { type: 'win', winner: state.turn };
  } else if (timesSeen >= 3) {
    result = { type: 'draw', reason: 'repetition' };
  } else if (
    (variant.quietMovesEach !== null && quietTurns >= variant.quietMovesEach * 2) ||
    (limit !== undefined && endgameTurns >= limit.movesEach * 2)
  ) {
    result = { type: 'draw', reason: 'move-limit' };
  }
  return { position, turn, moves: result ? [] : moves, result, occurrences, quietTurns, endgameTurns };
}

/** Ends the game when the player to move runs out of time. */
export function runOutOfTime(state: DraughtsState): DraughtsState {
  if (state.result) return state;
  return { ...state, moves: [], result: { type: 'win', winner: opponent(state.turn), reason: 'time' } };
}
