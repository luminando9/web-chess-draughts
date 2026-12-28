import type { BoardContent, Square } from './board/types';
import type { Translate } from './i18n';

export interface PlayerView {
  readonly name: string;
  readonly icon: string;
  /** Whether it is this player's turn. */
  readonly active: boolean;
  /** What the player has to do now, if anything. */
  readonly note: string;
  /** Whether the note states an obligation. */
  readonly urgent: boolean;
  /** Pieces this player has captured. */
  readonly taken: readonly string[];
  readonly takenLabel: string;
}

/** A game in progress, independent of how it is displayed. */
export interface GameSession {
  readonly content: (t: Translate) => BoardContent;
  /** Reacts to a click or key press on a square. */
  readonly activate: (square: Square) => void;
  /** Present only in games that can be played. */
  readonly play?: {
    /** Full description of the situation, also announced by screen readers. */
    readonly status: (t: Translate) => string;
    readonly players: (t: Translate) => Readonly<Record<'white' | 'black', PlayerView>>;
    readonly finished: () => boolean;
    readonly restart: () => void;
  };
}
