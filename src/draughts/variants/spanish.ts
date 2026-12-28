import type { DraughtsVariant } from './types';

export const spanish: DraughtsVariant = {
  size: 8,
  orientation: 'dark-bottom-right',
  pieceRows: 3,
  firstTurn: 'white',
  menCaptureBackwards: false,
  flyingKings: true,
  capturePriority: 'most-pieces-then-kings',
  quietMovesEach: null,
  endgameLimits: [{ pieces: [3], minKings: 3, movesEach: 12 }],
};
