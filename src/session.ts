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

/** A decision needed to complete a move, such as the piece a pawn becomes. */
export interface Choice {
  readonly label: string;
  readonly options: readonly { readonly svg: string; readonly label: string; readonly choose: () => void }[];
  readonly cancelLabel: string;
  readonly cancel: () => void;
}

export interface ClockView {
  readonly settings: readonly { readonly id: string; readonly label: string }[];
  readonly setting: () => string;
  readonly changeSetting: (id: string) => void;
  /** The setting can be changed until the first move. */
  readonly canChange: () => boolean;
  /** Time left for each player, or null when playing without a clock. */
  readonly times: () => Readonly<Record<'white' | 'black', { readonly text: string; readonly low: boolean }>> | null;
  /** Ends the game if time has run out. Returns whether it has just done so. */
  readonly checkTime: () => boolean;
}

/** A game in progress, independent of how it is displayed. */
export interface GameSession {
  readonly content: (t: Translate) => BoardContent;
  /** Reacts to a click or key press on a square. */
  readonly activate: (square: Square) => void;
  /** Full description of the situation, also announced by screen readers. */
  readonly status: (t: Translate) => string;
  readonly players: (t: Translate) => Readonly<Record<'white' | 'black', PlayerView>>;
  readonly finished: () => boolean;
  readonly restart: () => void;
  readonly choice?: (t: Translate) => Choice | null;
  /** Present only in games that offer a clock. */
  readonly clock?: (t: Translate) => ClockView;
}
