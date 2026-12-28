import { chessModel } from '../chess/evaluate';
import type { ChessState } from '../chess/game';
import { draughtsModel } from '../draughts/evaluate';
import type { DraughtsState } from '../draughts/game';
import type { DraughtsVariant } from '../draughts/variants/types';
import { search, type SearchOptions } from './search';

export type Level = 'easy' | 'medium' | 'hard';

export const LEVELS: readonly Level[] = ['easy', 'medium', 'hard'];

/** A game position, as plain data that can be sent to a worker. */
export type AiPosition =
  | { readonly game: 'chess'; readonly state: ChessState }
  | { readonly game: 'draughts'; readonly variant: DraughtsVariant; readonly state: DraughtsState };

export interface AiRequest {
  readonly position: AiPosition;
  readonly level: Level;
  /** Time left on the clock in milliseconds, or null without a clock. */
  readonly timeLeft: number | null;
}

interface Strength {
  readonly depth: Readonly<Record<AiPosition['game'], number>>;
  readonly timeMs: number;
  readonly margin: number;
  /** How often a move is picked without thinking. */
  readonly carelessness: number;
}

const STRENGTHS: Record<Level, Strength> = {
  easy: { depth: { chess: 1, draughts: 1 }, timeMs: 1000, margin: 40, carelessness: 0.2 },
  medium: { depth: { chess: 2, draughts: 4 }, timeMs: 1000, margin: 12, carelessness: 0 },
  hard: { depth: { chess: 30, draughts: 40 }, timeMs: 2000, margin: 4, carelessness: 0 },
};

/** Share of the remaining time that one move may use. */
const MOVES_TO_PLAN_FOR = 25;

/** Returns the index of the chosen move in `state.moves`. */
export function chooseMove(
  { position, level, timeLeft }: AiRequest,
  random: () => number = Math.random,
  now: () => number = () => performance.now(),
): number {
  const { depth, timeMs, margin, carelessness } = STRENGTHS[level];
  const { state } = position;
  if (random() < carelessness) return Math.floor(random() * state.moves.length);
  const options: SearchOptions = {
    maxDepth: depth[position.game],
    timeMs: timeLeft === null ? timeMs : Math.min(timeMs, timeLeft / MOVES_TO_PLAN_FOR),
    margin,
    seen: new Set(state.occurrences.keys()),
    random,
    now,
  };
  if (position.game === 'chess') {
    return search(chessModel, position.state.position, position.state.moves, options).index;
  }
  const { variant } = position;
  const root = { position: position.state.position, turn: position.state.turn };
  return search(draughtsModel(variant), root, position.state.moves, options).index;
}
