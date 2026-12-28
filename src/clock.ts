type Color = 'white' | 'black';

export interface TimeControl {
  readonly minutes: number;
  /** Seconds added after each move. */
  readonly increment: number;
}

export interface Clock {
  /** Milliseconds left, never below zero. */
  readonly remaining: (color: Color) => number;
  readonly running: () => Color | null;
  /** Ends a player's turn and starts the other player's time. */
  readonly press: (color: Color) => void;
  readonly stop: () => void;
}

/** Measures elapsed time instead of counting ticks, so a slow or hidden tab stays accurate. */
export function createClock({ minutes, increment }: TimeControl, now: () => number): Clock {
  const left = { white: minutes * 60_000, black: minutes * 60_000 };
  let running: Color | null = null;
  let since = 0;

  const remaining = (color: Color) => Math.max(0, left[color] - (running === color ? now() - since : 0));

  function stop(): void {
    if (running) left[running] = remaining(running);
    running = null;
  }

  return {
    remaining,
    running: () => running,
    stop,
    press: (color) => {
      // The first move is free: it only starts the opponent's time.
      const wasRunning = running === color;
      stop();
      if (wasRunning) left[color] += increment * 1000;
      running = color === 'white' ? 'black' : 'white';
      since = now();
    },
  };
}

/** Rounds up, so that 0:00 is only shown when time is really over. */
export function formatTime(milliseconds: number): string {
  const seconds = Math.ceil(milliseconds / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}
