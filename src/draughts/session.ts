import type { MarkedSquare, Square } from '../board/types';
import type { Translate } from '../i18n';
import type { GameSession, PlayerView } from '../session';
import { createSessionClock } from '../session-clock';
import { playMove, runOutOfTime, startGame, type DraughtsState } from './game';
import { draughtsPieceSvg } from './pieces';
import type { Move, Piece } from './rules';
import type { Color, DraughtsVariant } from './variants/types';

/** Identifies a move among the legal ones. */
const moveKey = ({ path }: Move) => path.join('-');

/**
 * Turns clicks into moves. Multiple captures are entered one jump at a time, and the player's time
 * runs until the last one. The clock is optional and off by default.
 */
export function createDraughtsSession(
  variant: DraughtsVariant,
  initialState: () => DraughtsState = () => startGame(variant),
  now: () => number = () => performance.now(),
): GameSession {
  const { size } = variant;
  let state = initialState();
  /** Selected square, followed by the landing squares already chosen. */
  let path: number[] = [];
  let taken: Piece[] = [];
  let started = false;
  let played: readonly string[] = [];
  let slide: { from: Square; to: Square } | null = null;

  const clock = createSessionClock(now, () => started, () => {
    state = runOutOfTime(state);
    path = [];
    slide = null;
  });

  const toSquare = (index: number): Square => ({ row: Math.floor(index / size), col: index % size });

  function candidates(): Move[] {
    return state.moves.filter((move) => path.every((square, index) => move.path[index] === square));
  }

  function targets(): number[] {
    if (path.length === 0) return [];
    return candidates().flatMap((move) => move.path[path.length] ?? []);
  }

  /** Pieces taken so far in an unfinished capture. They stay on the board until it ends. */
  function takenSoFar(): readonly number[] {
    return path.length > 1 ? (candidates()[0]?.captured.slice(0, path.length - 1) ?? []) : [];
  }

  function shownPosition(): (Piece | null)[] {
    const shown = [...state.position];
    const from = path[0];
    const at = path.at(-1);
    if (from !== undefined && at !== undefined && at !== from) {
      shown[at] = shown[from] ?? null;
      shown[from] = null;
    }
    return shown;
  }

  /** Moves the selected piece to its next landing square, and ends the turn if the move is complete. */
  function advance(to: number): void {
    const from = path.at(-1);
    if (from === undefined) return;
    path = [...path, to];
    slide = { from: toSquare(from), to: toSquare(to) };
    started = true;
    const finished = candidates().find((move) => move.path.length === path.length);
    if (!finished) return;
    taken = [...taken, ...finished.captured.flatMap((square) => state.position[square] ?? [])];
    const mover = state.turn;
    state = playMove(variant, state, finished);
    played = [...played, moveKey(finished)];
    path = [];
    if (state.result) clock.stop();
    else clock.press(mover);
  }

  const mustCapture = () => state.moves.some((move) => move.captured.length > 0);

  function player(color: Color, t: Translate): PlayerView {
    const active = !state.result && state.turn === color;
    const own = taken.filter((piece) => piece.color !== color);
    let note = '';
    if (active) {
      if (path.length > 1) note = t('draughts.continueCapture');
      else note = t(mustCapture() ? 'draughts.mustCapture' : 'player.yourTurn');
    }
    return {
      name: t(`player.${color}`),
      icon: draughtsPieceSvg({ color, kind: 'man' }),
      active,
      note,
      urgent: active && mustCapture(),
      taken: own.map(draughtsPieceSvg),
      takenLabel: `${t('player.taken')}: ${own.length}`,
    };
  }

  return {
    content: (t) => {
      const at = path.at(-1);
      const marks: MarkedSquare[] = [
        ...takenSoFar().map((index) => ({ ...toSquare(index), mark: 'removed' as const })),
        ...targets().map((index) => ({ ...toSquare(index), mark: 'target' as const })),
      ];
      if (path.length <= 1) {
        for (const from of new Set(state.moves.map((move) => move.path[0]))) {
          if (from !== undefined) marks.push({ ...toSquare(from), mark: 'movable' });
        }
      }
      return {
        pieces: shownPosition().flatMap((piece, index) =>
          piece
            ? [
                {
                  ...toSquare(index),
                  svg: draughtsPieceSvg(piece),
                  label: t(`draughts.${piece.kind}.${piece.color}`),
                },
              ]
            : [],
        ),
        selected: at === undefined ? null : toSquare(at),
        marks,
        slides: slide ? [slide] : [],
      };
    },

    activate: ({ row, col }) => {
      if (clock.checkTime()) return;
      const index = row * size + col;
      slide = null;
      if (targets().includes(index)) {
        advance(index);
      } else if (path.length <= 1 && state.position[index]) {
        // Once a capture has started it has to be finished with the same piece.
        path = path[0] === index ? [] : [index];
      }
    },

    status: (t) => {
      const { result, turn } = state;
      if (result?.type === 'win') {
        const winner = t(`win.${result.winner}`);
        return result.reason === 'time' ? `${t('clock.timeOver')} ${winner}` : winner;
      }
      if (result) return t(`draughts.draw.${result.reason}`);
      const messages = [t(`turn.${turn}`)];
      if (path.length > 1) messages.push(t('draughts.continueCapture'));
      else if (mustCapture()) messages.push(t('draughts.mustCapture'));
      return messages.join(' ');
    },
    players: (t) => ({ white: player('white', t), black: player('black', t) }),
    turn: () => (state.result ? null : state.turn),
    started: () => started,
    finished: () => state.result !== null,
    aiPosition: () => ({ game: 'draughts', variant, state }),
    timeLeft: () => clock.remaining(state.turn),
    automaticMove: (index) => {
      const move = state.moves[index];
      const [from, ...landings] = move?.path ?? [];
      if (!move || from === undefined) throw new Error('Illegal move');
      return {
        squares: move.path.map(toSquare),
        steps: landings.map((to, step) => () => {
          if (clock.checkTime()) return;
          if (step === 0) path = [from];
          advance(to);
        }),
      };
    },
    save: () => ({ moves: played, clock: clock.save() }),
    restore: (saved) => {
      let next = initialState();
      const nextTaken: Piece[] = [];
      let last: Move | undefined;
      for (const key of saved.moves) {
        last = next.moves.find((move) => moveKey(move) === key);
        if (!last) return null;
        for (const square of last.captured) nextTaken.push(...(next.position[square] ? [next.position[square]] : []));
        next = playMove(variant, next, last);
      }
      if (!last || next.result || !clock.restore(saved.clock, next.turn)) return null;
      state = next;
      taken = nextTaken;
      played = saved.moves;
      started = true;
      return last.path.map(toSquare);
    },
    restart: () => {
      taken = [];
      started = false;
      played = [];
      clock.reset();
      slide = null;
      state = initialState();
      path = [];
    },
    clock: clock.view,
  };
}
