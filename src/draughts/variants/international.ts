import type { DraughtsVariant } from './types';

export const international: DraughtsVariant = {
  size: 10,
  orientation: 'dark-bottom-left',
  pieceRows: 4,
  firstTurn: 'white',
  menCaptureBackwards: true,
  flyingKings: true,
  capturePriority: 'most-pieces',
  quietMovesEach: 25,
  endgameLimits: [
    { pieces: [3], minKings: 1, movesEach: 16 },
    { pieces: [1, 2], minKings: 1, movesEach: 5 },
  ],
};
