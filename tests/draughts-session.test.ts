import { describe, expect, it } from 'vitest';
import { squareName } from '../src/board/geometry';
import type { Mark } from '../src/board/types';
import { startGame } from '../src/draughts/game';
import { createDraughtsSession } from '../src/draughts/session';
import { english } from '../src/draughts/variants/english';
import { translator } from '../src/i18n';
import { place, squareIndex } from './draughts-helpers';

const t = translator('en');

function open(white: string, black: string) {
  const session = createDraughtsSession(english, () => startGame(english, place(english, white, black), 'white'));
  return {
    click: (name: string) => {
      const index = squareIndex(8, name);
      session.activate({ row: Math.floor(index / 8), col: index % 8 });
    },
    marked: (mark: Mark) =>
      session.content(t).marks.filter((item) => item.mark === mark).map((item) => squareName(8, item)).sort(),
    pieces: () => session.content(t).pieces.map((piece) => `${squareName(8, piece)} ${piece.label}`).sort(),
    selected: () => {
      const { selected } = session.content(t);
      return selected && squareName(8, selected);
    },
    player: (color: 'white' | 'black') => session.players(t)[color],
    status: () => session.status(t),
    restart: () => session.restart(),
  };
}

describe('playing draughts with clicks', () => {
  it('shows destinations and moves the piece', () => {
    const game = open('c3', 'h8');
    expect(game.marked('movable')).toEqual(['c3']);
    game.click('c3');
    expect(game.marked('target')).toEqual(['b4', 'd4']);
    game.click('d4');
    expect(game.pieces()).toEqual(['d4 white man', 'h8 black man']);
    expect(game.selected()).toBeNull();
    expect(game.status()).toBe('Black to move.');
  });

  it('highlights a piece that cannot move without offering destinations', () => {
    const game = open('c3 g1', 'd4');
    expect(game.status()).toBe('White to move. You must capture.');
    game.click('g1');
    expect(game.selected()).toBe('g1');
    expect(game.marked('target')).toEqual([]);
    game.click('g1');
    expect(game.selected()).toBeNull();
  });

  it('plays multiple captures jump by jump and does not let them be abandoned', () => {
    const game = open('c3 a1', 'd4 f6 a7');
    game.click('c3');
    game.click('e5');
    expect(game.status()).toBe('White to move. Continue the capture.');
    expect(game.marked('removed')).toEqual(['d4']);
    game.click('a1');
    game.click('e5');
    expect(game.selected()).toBe('e5');
    game.click('g7');
    expect(game.pieces()).toEqual(['a1 white man', 'a7 black man', 'g7 white man']);
    expect(game.status()).toBe('Black to move.');
  });

  it('shows whose turn it is and what each player has captured', () => {
    const game = open('c3 a1', 'd4 Kf6 a7');
    expect(game.player('white')).toMatchObject({ active: true, urgent: true, note: 'You must capture.' });
    expect(game.player('black')).toMatchObject({ active: false, note: '' });
    game.click('c3');
    game.click('e5');
    expect(game.player('white').taken).toHaveLength(0);
    game.click('g7');
    expect(game.player('white').taken).toHaveLength(2);
    expect(game.player('white').takenLabel).toBe('Captured pieces: 2');
    expect(game.player('black')).toMatchObject({ active: true, urgent: false, taken: [] });
    game.restart();
    expect(game.player('white').taken).toHaveLength(0);
  });

  it('announces the winner, stops the game and can start again', () => {
    const game = open('c3', 'd4');
    game.click('c3');
    game.click('e5');
    expect(game.status()).toBe('White wins.');
    expect(game.marked('movable')).toEqual([]);
    game.restart();
    expect(game.pieces()).toHaveLength(2);
    expect(game.status()).toBe('White to move. You must capture.');
  });
});

describe('optional clock', () => {
  function openTimed(white: string, black: string) {
    let time = 0;
    const session = createDraughtsSession(english, () => startGame(english, place(english, white, black), 'white'), () => time);
    return {
      session,
      clock: session.clock(t),
      wait: (seconds: number) => {
        time += seconds * 1000;
      },
      click: (...names: string[]) => {
        for (const name of names) {
          const index = squareIndex(8, name);
          session.activate({ row: Math.floor(index / 8), col: index % 8 });
        }
      },
    };
  }

  it('is off by default', () => {
    const game = openTimed('c3', 'h8');
    game.click('c3', 'd4');
    game.wait(100_000);
    expect(game.clock.times()).toBeNull();
    expect(game.session.timeLeft()).toBeNull();
    expect(game.clock.checkTime()).toBe(false);
  });

  /** White has just been offered a double capture: c3 over d4 and f6, landing on e5 and g7. */
  function openDoubleCapture(setting: string) {
    const game = openTimed('c3 g1', 'e5 f6 a7');
    game.clock.changeSetting(setting);
    game.click('g1', 'h2', 'e5', 'd4');
    return game;
  }

  it('keeps running during a multiple capture and adds the increment once', () => {
    const game = openDoubleCapture('3+2');
    game.wait(5);
    game.click('c3', 'e5');
    game.wait(5);
    expect(game.session.turn()).toBe('white');
    expect(game.clock.times()?.white.text).toBe('2:50');
    game.click('g7');
    expect(game.session.turn()).toBe('black');
    expect(game.clock.times()?.white.text).toBe('2:52');
  });

  it('loses the game on time halfway through a capture', () => {
    const game = openDoubleCapture('5+0');
    game.click('c3', 'e5');
    game.wait(301);
    game.click('g7');
    expect(game.session.status(t)).toBe('Time is up. Black wins.');
    expect(game.session.content(t).marks).toEqual([]);
    game.session.restart();
    expect(game.clock.setting()).toBe('5+0');
    expect(game.clock.times()?.white.text).toBe('5:00');
  });
});
