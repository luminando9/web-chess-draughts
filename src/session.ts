import type { BoardContent, Square } from './board/types';
import type { Translate } from './i18n';

/** A game in progress, independent of how it is displayed. */
export interface GameSession {
  readonly content: (t: Translate) => BoardContent;
  /** Reacts to a click or key press on a square. */
  readonly activate: (square: Square) => void;
  /** Present only in games that can be played. */
  readonly play?: {
    readonly status: (t: Translate) => string;
    readonly restart: () => void;
  };
}
