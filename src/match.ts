import type { Level } from './ai/choose';
import type { Thinker } from './ai/thinker';
import type { BoardContent, Square } from './board/types';
import type { SavedGame } from './saved-game';
import type { Color, GameSession } from './session';

export type Opponent = 'human' | Level;
export type ColorChoice = Color | 'random';

export interface Match {
  readonly session: GameSession;
  readonly opponent: () => Opponent;
  readonly colorChoice: () => ColorChoice;
  readonly setOpponent: (opponent: Opponent) => void;
  readonly setColorChoice: (choice: ColorChoice) => void;
  /** Settings can be changed until the game begins. */
  readonly canConfigure: () => boolean;
  /** Whether there is a game that would be lost by leaving it. */
  readonly isInProgress: () => boolean;
  /** Whether the player has to press a button, because the computer may make the first move. */
  readonly needsStart: () => boolean;
  readonly start: () => void;
  /** Side played by the computer, or null with two players or before a random draw. */
  readonly computer: () => Color | null;
  readonly isThinking: () => boolean;
  /** Squares of the computer's last move, in order. */
  readonly lastMove: () => readonly Square[];
  /** Whether black should be shown at the bottom. */
  readonly isFlipped: () => boolean;
  readonly content: (...args: Parameters<GameSession['content']>) => BoardContent;
  readonly activate: (square: Square) => void;
  /** Must be called after anything else that changes the session, such as choosing a promotion. */
  readonly advance: () => void;
  readonly restart: () => void;
  /** What to keep of the game, or null if no move has been completed or it has ended. */
  readonly save: () => SavedGame | null;
  /** Goes on with a saved game. Returns false, changing nothing, if it is not valid. */
  readonly restore: (saved: SavedGame) => boolean;
  /** Stops the computer for good when leaving the game. */
  readonly dispose: () => void;
  /** Sets who is told when the computer changes the game. */
  readonly onChange: (listener: () => void) => void;
  /** Sets who keeps the game: it is told after every move, and gets null when there is nothing to keep. */
  readonly onSave: (keeper: (game: SavedGame | null) => void) => void;
}

/** Shortest time the computer seems to think, so that its moves can be followed. */
const MIN_THINKING_MS = 500;
/** Pause between the jumps of a multiple capture. */
const STEP_MS = 400;
/** With less time than this on the clock, the computer does not wait. */
const HURRY_MS = 15_000;

function opposite(color: Color): Color {
  return color === 'white' ? 'black' : 'white';
}

/** Adds an optional computer player to a game. The person starts with the side that moves first. */
export function createMatch(
  session: GameSession,
  think: Thinker,
  initialOpponent: Opponent,
  random: () => number = Math.random,
): Match {
  const opening = session.turn() ?? 'white';
  let opponent = initialOpponent;
  let choice: ColorChoice = opening;
  /** The person's colour once it is known. */
  let person: Color | null = opening;
  let begun = false;
  let lastMove: readonly Square[] = [];
  let listener: () => void = () => {};
  let keeper: (game: SavedGame | null) => void = () => {};
  /** Moves in the game when it was last kept. */
  let keptMoves = 0;
  /** Cancels whatever the computer is doing. */
  let cancel: (() => void) | null = null;

  const computer = () => (opponent === 'human' || !person ? null : opposite(person));
  const isComputerTurn = () => computer() !== null && session.turn() === computer();
  const canConfigure = () => !begun && !session.started();
  const needsStart = () => canConfigure() && opponent !== 'human' && (choice === 'random' || isComputerTurn());

  function save(): SavedGame | null {
    const saved = session.save();
    if (saved.moves.length === 0 || session.finished() || !person) return null;
    return { ...saved, opponent, colorChoice: choice, person };
  }

  /** Has the game kept if a move has been completed, or forgotten if it has ended. */
  function keep(): void {
    const { length } = session.save().moves;
    if (length === keptMoves && !session.finished()) return;
    keptMoves = length;
    keeper(save());
  }

  function stop(): void {
    cancel?.();
    cancel = null;
  }

  function wait(milliseconds: number, action: () => void): void {
    const timer = setTimeout(action, milliseconds);
    cancel = () => clearTimeout(timer);
  }

  function playSteps(steps: readonly (() => void)[]): void {
    const [step, ...rest] = steps;
    step?.();
    keep();
    if (rest.length > 0 && !session.finished()) wait(STEP_MS, () => playSteps(rest));
    else cancel = null;
    listener();
  }

  function advance(): void {
    if (cancel || needsStart() || opponent === 'human' || !isComputerTurn()) return;
    lastMove = [];
    const timeLeft = session.timeLeft();
    const startedAt = performance.now();
    const cancelThinking = think({ position: session.aiPosition(), level: opponent, timeLeft }, (index) => {
      const isHurried = timeLeft !== null && timeLeft < HURRY_MS;
      const pause = isHurried ? 0 : Math.max(0, MIN_THINKING_MS - (performance.now() - startedAt));
      wait(pause, () => {
        const move = session.automaticMove(index);
        lastMove = move.squares;
        playSteps(move.steps);
      });
    });
    // `think` may already have answered, and then `cancel` belongs to the pause that follows.
    cancel ??= cancelThinking;
  }

  function reset(): void {
    stop();
    begun = false;
    lastMove = [];
    person = choice === 'random' ? null : choice;
  }

  return {
    session,
    opponent: () => opponent,
    colorChoice: () => choice,
    setOpponent: (value) => {
      if (canConfigure()) opponent = value;
    },
    setColorChoice: (value) => {
      if (!canConfigure()) return;
      choice = value;
      person = value === 'random' ? null : value;
    },
    canConfigure,
    isInProgress: () => !canConfigure() && !session.finished(),
    needsStart,
    start: () => {
      if (!needsStart()) return;
      person ??= random() < 0.5 ? 'white' : 'black';
      begun = true;
      advance();
    },
    computer,
    isThinking: () => !session.finished() && isComputerTurn() && !needsStart(),
    lastMove: () => lastMove,
    isFlipped: () => opponent !== 'human' && person === 'black',
    content: (t) => {
      const content = session.content(t);
      const isWaiting = needsStart() || isComputerTurn();
      return {
        ...content,
        marks: [
          ...content.marks.filter(({ mark }) => !isWaiting || mark === 'check' || mark === 'removed'),
          ...lastMove.map((square) => ({ ...square, mark: 'last' as const })),
        ],
      };
    },
    activate: (square) => {
      if (needsStart() || isComputerTurn()) return;
      session.activate(square);
      keep();
      advance();
    },
    advance: () => {
      keep();
      if (session.finished()) stop();
      else advance();
    },
    restart: () => {
      session.restart();
      reset();
      keptMoves = 0;
      keeper(null);
    },
    save,
    restore: (saved) => {
      const squares = session.restore(saved);
      if (!squares) return false;
      stop();
      ({ opponent, colorChoice: choice, person } = saved);
      begun = true;
      keptMoves = saved.moves.length;
      const isComputerMove = computer() !== null && !isComputerTurn();
      lastMove = isComputerMove ? squares : [];
      return true;
    },
    dispose: () => {
      stop();
      listener = () => {};
    },
    onChange: (value) => {
      listener = value;
    },
    onSave: (value) => {
      keeper = value;
    },
  };
}
