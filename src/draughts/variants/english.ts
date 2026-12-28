import type { DraughtsVariant } from './types';

export const english: DraughtsVariant = {
  size: 8,
  orientation: 'dark-bottom-left',
  pieceRows: 3,
  firstTurn: 'black',
  menCaptureBackwards: false,
  flyingKings: false,
  capturePriority: 'any',
  quietMovesEach: 40,
  endgameLimits: [],
};
