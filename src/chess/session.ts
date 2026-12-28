import type { MarkedSquare, Square } from '../board/types';
import type { Translate } from '../i18n';
import type { GameSession, PlayerView } from '../session';
import { createSessionClock } from '../session-clock';
import { playMove, runOutOfTime, startGame, type ChessState } from './game';
import { chessPieceSvg } from './pieces';
import { kingSquare, type Move, type Piece } from './rules';
import { CHESS_SIZE, type Color } from './setup';

const toSquare = (index: number): Square => ({ row: Math.floor(index / CHESS_SIZE), col: index % CHESS_SIZE });

/** Identifies a move among the legal ones. */
const moveKey = ({ from, to, promotion }: Move) => `${from}-${to}${promotion ? `=${promotion}` : ''}`;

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
  let played: readonly string[] = [];

  function commit(move: Move): void {
    const mover = state.position.turn;
    const captured = move.captured === null ? null : state.position.squares[move.captured];
    if (captured) taken = [...taken, captured];
    slides = [move, ...(move.rook ? [move.rook] : [])].map(({ from, to }) => ({
      from: toSquare(from),
      to: toSquare(to),
    }));
    state = playMove(state, move);
    played = [...played, moveKey(move)];
    started = true;
    selected = null;
    promotions = [];
    if (state.result) clock.stop();
    else clock.press(mover);
  }

  const clock = createSessionClock(now, () => started, () => {
    state = runOutOfTime(state);
    selected = null;
    promotions = [];
    slides = [];
  });

  function reset(): void {
    state = initialState();
    selected = null;
    promotions = [];
    taken = [];
    slides = [];
    started = false;
    played = [];
    clock.reset();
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
      if (clock.checkTime()) return;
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
        return `${t(result.reason === 'time' ? 'clock.timeOver' : 'chess.checkmate')} ${t(`win.${result.winner}`)}`;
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
    save: () => ({ moves: played, clock: clock.save() }),
    restore: (saved) => {
      let next = initialState();
      const nextTaken: Piece[] = [];
      let last: Move | undefined;
      for (const key of saved.moves) {
        last = next.moves.find((move) => moveKey(move) === key);
        if (!last) return null;
        const captured = last.captured === null ? null : next.position.squares[last.captured];
        if (captured) nextTaken.push(captured);
        next = playMove(next, last);
      }
      if (!last || next.result || !clock.restore(saved.clock, next.position.turn)) return null;
      state = next;
      taken = nextTaken;
      played = saved.moves;
      started = true;
      return [toSquare(last.from), toSquare(last.to)];
    },

    aiPosition: () => ({ game: 'chess', state }),
    timeLeft: () => clock.remaining(state.position.turn),
    automaticMove: (index) => {
      const move = state.moves[index];
      if (!move) throw new Error('Illegal move');
      return {
        squares: [toSquare(move.from), toSquare(move.to)],
        steps: [
          () => {
            if (!clock.checkTime()) commit(move);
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
                if (!clock.checkTime()) commit(move);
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

    clock: clock.view,
  };
}
