import type { Orientation } from '../../board/types';

export interface DraughtsVariant {
  readonly size: number;
  readonly orientation: Orientation;
  /** Rows filled with pieces on each side at the start. */
  readonly pieceRows: number;
}
