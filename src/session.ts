import type { AiPosition } from './ai/choose';
import type { BoardContent, Square } from './board/types';
import type { Translate } from './i18n';

export type Color = 'white' | 'black';

/** A move the program can play, split into the steps shown on screen. */
export interface AutomaticMove {
  readonly squares: readonly Square[];
  readonly steps: readonly (() => void)[];
}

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
  /** Player to move, or null once the game is over. */
  readonly turn: () => Color | null;
  readonly started: () => boolean;
  readonly finished: () => boolean;
  readonly restart: () => void;
  /** The current position, for the computer to think about. */
  readonly aiPosition: () => AiPosition;
  /** Time left in milliseconds for the player to move, or null without a clock. */
  readonly timeLeft: () => number | null;
  /** The legal move with this index in the current position. */
  readonly automaticMove: (index: number) => AutomaticMove;
  readonly choice?: (t: Translate) => Choice | null;
  /** Present only in games that offer a clock. */
  readonly clock?: (t: Translate) => ClockView;
}
