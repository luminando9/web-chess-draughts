import type { Orientation } from '../../board/types';

export type Color = 'white' | 'black';

/** Draw when one side has a lone king and the other has the material described here. */
export interface EndgameLimit {
  /** Number of pieces the other side may have. */
  readonly pieces: readonly number[];
  /** How many of those must at least be kings. */
  readonly minKings: number;
  /** Moves allowed to each player before the draw. */
  readonly movesEach: number;
}

export interface DraughtsVariant {
  readonly size: number;
  readonly orientation: Orientation;
  /** Rows filled with pieces on each side at the start. */
  readonly pieceRows: number;
  readonly firstTurn: Color;
  readonly menCaptureBackwards: boolean;
  /** Flying kings move and capture at any distance along a diagonal. */
  readonly flyingKings: boolean;
  /**
   * Which captures are allowed when there are several: any of them, those taking the most
   * pieces, or those taking the most pieces and, among these, the most kings.
   */
  readonly capturePriority: 'any' | 'most-pieces' | 'most-pieces-then-kings';
  /** Moves each player may make without a capture or a man move before a draw. */
  readonly quietMovesEach: number | null;
  readonly endgameLimits: readonly EndgameLimit[];
}
