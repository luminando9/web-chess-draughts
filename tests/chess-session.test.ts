import { describe, expect, it } from 'vitest';
import type { Mark } from '../src/board/types';
import { startGame } from '../src/chess/game';
import { createChessSession } from '../src/chess/session';
import { translator } from '../src/i18n';
import { fromFen, squareIndex } from './chess-helpers';

const t = translator('en');
const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq -';

function open(fen = START) {
  let time = 0;
  const session = createChessSession(() => startGame(fromFen(fen)), () => time);
  const name = ({ row, col }: { row: number; col: number }) => `${String.fromCharCode(97 + col)}${8 - row}`;
  return {
    session,
    click: (...names: string[]) => {
      for (const square of names) {
        const index = squareIndex(square);
        session.activate({ row: Math.floor(index / 8), col: index % 8 });
      }
    },
    wait: (seconds: number) => {
      time += seconds * 1000;
    },
    marked: (mark: Mark) => session.content(t).marks.filter((item) => item.mark === mark).map(name).sort(),
    piece: (square: string) => session.content(t).pieces.find((piece) => name(piece) === square)?.label,
    slides: () => (session.content(t).slides ?? []).map(({ from, to }) => name(from) + name(to)),
    status: () => session.status(t),
    clock: () => session.clock?.(t),
  };
}

describe('playing chess with clicks', () => {
  it('shows destinations and captures', () => {
    const game = open();
    expect(game.marked('movable')).toEqual([]);
    game.click('e2');
    expect(game.marked('target')).toEqual(['e3', 'e4']);
    game.click('e4', 'd7', 'd5', 'e4');
    expect(game.marked('capture')).toEqual(['d5']);
    game.click('d5');
    expect(game.session.players(t).white.taken).toHaveLength(1);
    expect(game.status()).toBe('Black to move.');
  });

  it('slides both pieces when castling', () => {
    const game = open('4k3/8/8/8/8/8/8/4K2R w K -');
    game.click('e1', 'g1');
    expect(game.slides()).toEqual(['e1g1', 'h1f1']);
  });

  it('marks the king in check and the pieces that can answer', () => {
    const game = open('4r1k1/8/8/8/8/8/3P4/R3K3 w - -');
    expect(game.marked('check')).toEqual(['e1']);
    expect(game.marked('movable')).toEqual(['e1']);
    expect(game.status()).toBe('Check. White to move.');
  });

  it('asks for the promoted piece, and the move can be cancelled', () => {
    const game = open('8/P3k3/8/8/8/8/8/4K3 w - -');
    game.click('a7', 'a8');
    expect(game.piece('a7')).toBe('white pawn');
    game.session.choice?.(t)?.cancel();
    expect(game.session.choice?.(t)).toBeNull();
    game.click('a7', 'a8');
    const choice = game.session.choice?.(t);
    expect(choice?.options.map((option) => option.label)).toEqual(['white queen', 'white rook', 'white bishop', 'white knight']);
    choice?.options[3]?.choose();
    expect(game.piece('a8')).toBe('white knight');
    expect(game.session.choice?.(t)).toBeNull();
  });

  it('announces checkmate and can start again', () => {
    const game = open();
    game.click('f2', 'f3', 'e7', 'e5', 'g2', 'g4', 'd8', 'h4');
    expect(game.status()).toBe('Checkmate. Black wins.');
    game.session.restart();
    expect(game.status()).toBe('White to move.');
  });
});

describe('optional clock', () => {
  it('is off by default and never ends the game', () => {
    const game = open();
    expect(game.clock()?.times()).toBeNull();
    game.click('e2', 'e4');
    game.wait(100_000);
    expect(game.clock()?.checkTime()).toBe(false);
  });

  it('starts with the first move, adds the increment and can no longer be changed', () => {
    const game = open();
    game.clock()?.changeSetting('3+2');
    game.wait(30);
    expect(game.clock()?.times()?.white.text).toBe('3:00');
    game.click('e2', 'e4');
    expect(game.clock()?.canChange()).toBe(false);
    game.clock()?.changeSetting('none');
    game.wait(10);
    game.click('e7', 'e5');
    expect(game.clock()?.times()).toEqual({ white: { text: '3:00', low: false }, black: { text: '2:52', low: false } });
  });

  it('ends the game on time, even before the screen refreshes', () => {
    const game = open();
    game.clock()?.changeSetting('5+0');
    game.click('e2', 'e4');
    game.wait(290);
    expect(game.clock()?.times()?.black).toEqual({ text: '0:10', low: true });
    game.wait(11);
    game.click('e7', 'e5');
    expect(game.piece('e7')).toBe('black pawn');
    expect(game.status()).toBe('Time is up. White wins.');
  });

  it('keeps the chosen time for the next game and stops at checkmate', () => {
    const game = open();
    game.clock()?.changeSetting('5+0');
    game.click('f2', 'f3', 'e7', 'e5', 'g2', 'g4', 'd8', 'h4');
    game.wait(1000);
    expect(game.clock()?.checkTime()).toBe(false);
    expect(game.status()).toBe('Checkmate. Black wins.');
    game.session.restart();
    expect(game.clock()?.setting()).toBe('5+0');
    expect(game.clock()?.canChange()).toBe(true);
    expect(game.clock()?.times()?.white.text).toBe('5:00');
  });
});
