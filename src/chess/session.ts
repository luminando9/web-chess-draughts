import type { MarkedSquare, Square } from '../board/types';
import { createClock, formatTime, type Clock, type TimeControl } from '../clock';
import type { Translate } from '../i18n';
import type { GameSession, PlayerView } from '../session';
import { playMove, runOutOfTime, startGame, type ChessState } from './game';
import { chessPieceSvg } from './pieces';
import { kingSquare, type Move, type Piece } from './rules';
import { CHESS_SIZE, type Color } from './setup';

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

const toSquare = (index: number): Square => ({ row: Math.floor(index / CHESS_SIZE), col: index % CHESS_SIZE });

/** Turns clicks into chess moves. The clock is optional and off by default. */
export function createChessSession(
  initialState: () => ChessState = () => startGame(),
  now: () => number = () => performance.now(),
): GameSession {
  let state = initialState();
  let selected: number | null = null;
  /** Moves that differ only in the promoted piece, waiting for the player's choice. */
  let promotions: readonly Move[] = [];
  let taken: Piece[] = [];
  let slides: { from: Square; to: Square }[] = [];
  let started = false;
  let control: TimeControl | null = null;
  let clock: Clock | null = null;

  function commit(move: Move): void {
    const mover = state.position.turn;
    const captured = move.captured === null ? null : state.position.squares[move.captured];
    if (captured) taken = [...taken, captured];
    slides = [move, ...(move.rook ? [move.rook] : [])].map(({ from, to }) => ({
      from: toSquare(from),
      to: toSquare(to),
    }));
    state = playMove(state, move);
    started = true;
    selected = null;
    promotions = [];
    if (state.result) clock?.stop();
    else clock?.press(mover);
  }

  function checkTime(): boolean {
    const running = clock?.running();
    if (!clock || !running || clock.remaining(running) > 0) return false;
    clock.stop();
    state = runOutOfTime(state);
    selected = null;
    promotions = [];
    slides = [];
    return true;
  }

  function reset(): void {
    state = initialState();
    selected = null;
    promotions = [];
    taken = [];
    slides = [];
    started = false;
    clock = control && createClock(control, now);
  }

  function player(color: Color, t: Translate): PlayerView {
    const active = !state.result && state.position.turn === color;
    const own = taken.filter((piece) => piece.color !== color);
    return {
      name: t(`player.${color}`),
      icon: chessPieceSvg({ color, kind: 'king' }),
      active,
      note: active ? t(state.inCheck ? 'chess.check' : 'player.yourTurn') : '',
      urgent: active && state.inCheck,
      taken: own.map(chessPieceSvg),
      takenLabel: `${t('player.taken')}: ${own.length}`,
    };
  }

  return {
    content: (t) => {
      const { squares, turn } = state.position;
      const marks: MarkedSquare[] = [];
      for (const to of new Set(state.moves.filter((move) => move.from === selected).map((move) => move.to))) {
        const captures = state.moves.some((move) => move.from === selected && move.to === to && move.captured !== null);
        marks.push({ ...toSquare(to), mark: captures ? 'capture' : 'target' });
      }
      if (state.inCheck) {
        marks.push({ ...toSquare(kingSquare(squares, turn)), mark: 'check' });
        // Few pieces can answer a check, so it helps to point them out.
        for (const from of new Set(state.moves.map((move) => move.from))) {
          marks.push({ ...toSquare(from), mark: 'movable' });
        }
      }
      return {
        pieces: squares.flatMap((piece, index) =>
          piece
            ? [{ ...toSquare(index), svg: chessPieceSvg(piece), label: t(`chess.${piece.kind}.${piece.color}`) }]
            : [],
        ),
        selected: selected === null ? null : toSquare(selected),
        marks,
        slides,
      };
    },

    activate: ({ row, col }) => {
      if (checkTime()) return;
      const index = row * CHESS_SIZE + col;
      slides = [];
      promotions = [];
      const matching = state.moves.filter((move) => move.from === selected && move.to === index);
      if (matching.length > 1) promotions = matching;
      else if (matching[0]) commit(matching[0]);
      else if (state.position.squares[index]) selected = selected === index ? null : index;
    },

    status: (t) => {
      const { result, inCheck, position } = state;
      if (result?.type === 'win') {
        return `${t(result.reason === 'time' ? 'chess.timeOver' : 'chess.checkmate')} ${t(`win.${result.winner}`)}`;
      }
      if (result) return t(`chess.draw.${result.reason}`);
      const turn = t(`turn.${position.turn}`);
      return inCheck ? `${t('chess.check')} ${turn}` : turn;
    },
    players: (t) => ({ white: player('white', t), black: player('black', t) }),
    turn: () => (state.result ? null : state.position.turn),
    started: () => started,
    finished: () => state.result !== null,
    restart: reset,

    aiPosition: () => ({ game: 'chess', state }),
    timeLeft: () => clock?.remaining(state.position.turn) ?? null,
    automaticMove: (index) => {
      const move = state.moves[index];
      if (!move) throw new Error('Illegal move');
      return {
        squares: [toSquare(move.from), toSquare(move.to)],
        steps: [
          () => {
            if (!checkTime()) commit(move);
          },
        ],
      };
    },

    choice: (t) => {
      if (promotions.length === 0) return null;
      const color = state.position.turn;
      return {
        label: t('chess.promote'),
        options: promotions.flatMap((move) => {
          const kind = move.promotion;
          if (!kind) return [];
          return [
            {
              svg: chessPieceSvg({ color, kind }),
              label: t(`chess.${kind}.${color}`),
              choose: () => {
                if (!checkTime()) commit(move);
              },
            },
          ];
        }),
        cancelLabel: t('chess.cancel'),
        cancel: () => {
          promotions = [];
          selected = null;
        },
      };
    },

    clock: (t) => ({
      settings: [
        { id: NO_CLOCK, label: t('clock.none') },
        ...TIME_CONTROLS.map((option) => ({
          id: controlId(option),
          label: `${option.minutes} min${option.increment ? ` + ${option.increment} s` : ''}`,
        })),
      ],
      setting: () => (control ? controlId(control) : NO_CLOCK),
      changeSetting: (id) => {
        if (started) return;
        control = TIME_CONTROLS.find((option) => controlId(option) === id) ?? null;
        clock = control && createClock(control, now);
      },
      times: () => {
        if (!clock) return null;
        const time = (color: Color) => {
          const left = clock?.remaining(color) ?? 0;
          return { text: formatTime(left), low: left <= LOW_TIME_MS };
        };
        return { white: time('white'), black: time('black') };
      },
      checkTime,
    }),
  };
}
