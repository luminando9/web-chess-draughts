import { createClock, formatTime, type Clock, type TimeControl } from './clock';
import type { Translate } from './i18n';
import type { ClockView, Color, SavedClock } from './session';

const NO_CLOCK = 'none';
const LOW_TIME_MS = 20_000;

const TIME_CONTROLS: readonly TimeControl[] = [
  { minutes: 3, increment: 2 },
  { minutes: 5, increment: 0 },
  { minutes: 10, increment: 0 },
  { minutes: 15, increment: 10 },
  { minutes: 30, increment: 0 },
];

const controlId = ({ minutes, increment }: TimeControl) => `${minutes}+${increment}`;

export interface SessionClock {
  readonly view: (t: Translate) => ClockView;
  /** Milliseconds left, or null when playing without a clock. */
  readonly remaining: (color: Color) => number | null;
  /** Ends a player's turn. */
  readonly press: (color: Color) => void;
  readonly stop: () => void;
  /** Goes back to the full time, keeping the chosen setting. */
  readonly reset: () => void;
  /** The setting and the time left, or null when playing without a clock. */
  readonly save: () => SavedClock | null;
  /** Goes on from the saved time with this player's turn. Returns false if the setting is unknown. */
  readonly restore: (saved: SavedClock | null, turn: Color) => boolean;
  /** Stops the clock and calls `onTimeOver` if time has run out. Returns whether it has just done so. */
  readonly checkTime: () => boolean;
}

/** The clock of a game session. It is optional and off by default. */
export function createSessionClock(
  now: () => number,
  hasStarted: () => boolean,
  onTimeOver: () => void,
): SessionClock {
  let control: TimeControl | null = null;
  let clock: Clock | null = null;

  const reset = () => {
    clock = control && createClock(control, now);
  };

  function checkTime(): boolean {
    const running = clock?.running();
    if (!clock || !running || clock.remaining(running) > 0) return false;
    clock.stop();
    onTimeOver();
    return true;
  }

  return {
    remaining: (color) => clock?.remaining(color) ?? null,
    press: (color) => clock?.press(color),
    stop: () => clock?.stop(),
    reset,
    save: () =>
      control && clock
        ? { setting: controlId(control), white: clock.remaining('white'), black: clock.remaining('black') }
        : null,
    restore: (saved, turn) => {
      const found = saved && TIME_CONTROLS.find((option) => controlId(option) === saved.setting);
      if (found === undefined) return false;
      control = found;
      clock = saved && found && createClock(found, now, saved);
      clock?.start(turn);
      return true;
    },
    checkTime,
    view: (t) => ({
      settings: [
        { id: NO_CLOCK, label: t('clock.none') },
        ...TIME_CONTROLS.map((option) => ({
          id: controlId(option),
          label: `${option.minutes} min${option.increment ? ` + ${option.increment} s` : ''}`,
        })),
      ],
      setting: () => (control ? controlId(control) : NO_CLOCK),
      changeSetting: (id) => {
        if (hasStarted()) return;
        control = TIME_CONTROLS.find((option) => controlId(option) === id) ?? null;
        reset();
      },
      times: () => {
        if (!clock) return null;
        const time = (left: number) => ({ text: formatTime(left), low: left <= LOW_TIME_MS });
        return { white: time(clock.remaining('white')), black: time(clock.remaining('black')) };
      },
      checkTime,
    }),
  };
}
