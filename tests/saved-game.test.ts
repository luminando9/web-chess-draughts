import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createChessSession } from '../src/chess/session';
import { startGame } from '../src/draughts/game';
import { createDraughtsSession } from '../src/draughts/session';
import { english } from '../src/draughts/variants/english';
import { GAMES, type GameId } from '../src/games';
import { translator } from '../src/i18n';
import { createMatch } from '../src/match';
import { createGameStore, type SavedGame } from '../src/saved-game';
import type { GameSession } from '../src/session';
import { squareIndex } from './chess-helpers';
import { place } from './draughts-helpers';

const t = translator('en');
const IDS = Object.keys(GAMES) as GameId[];

function memory() {
  const values = new Map<string, string>();
  const storage = {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
    removeItem: (key: string) => void values.delete(key),
  };
  return { values, get: () => storage };
}

/** Always the same numbers, so that a failure can be repeated. */
function randomNumbers(seed: number) {
  let value = seed;
  return () => {
    value = (value * 48271) % 2147483647;
    return value / 2147483647;
  };
}

function play(session: GameSession, index: number) {
  for (const step of session.automaticMove(index).steps) step();
}

const legalMoves = (session: GameSession) => session.aiPosition().state.moves.length;

function click(session: GameSession, ...names: string[]) {
  for (const name of names) {
    const index = squareIndex(name);
    session.activate({ row: Math.floor(index / 8), col: index % 8 });
  }
}

/** Saves as text, as the browser does, and opens the result in another session. */
function reopen(session: GameSession, other: GameSession) {
  const squares = other.restore(JSON.parse(JSON.stringify(session.save())));
  expect(squares).not.toBeNull();
  expect(other.aiPosition()).toEqual(session.aiPosition());
  expect(other.players(t)).toEqual(session.players(t));
  expect(other.status(t)).toBe(session.status(t));
  expect(other.save().moves).toEqual(session.save().moves);
  expect(other.started()).toBe(true);
  return squares;
}

describe('a saved session', () => {
  it.each(IDS)('is the same after any number of moves: %s', (id) => {
    const random = randomNumbers(7);
    for (let game = 0; game < 4; game++) {
      const session = GAMES[id].createSession();
      for (let turn = 1; turn <= 150; turn++) {
        play(session, Math.floor(random() * legalMoves(session)));
        if (session.finished()) break;
        if (turn % 15 === 0 || turn < 3) reopen(session, GAMES[id].createSession());
      }
    }
  });

  it('keeps castling, en passant and promotion in chess', () => {
    const session = createChessSession();
    click(session, 'e2', 'e4', 'a7', 'a6', 'e4', 'e5', 'd7', 'd5');
    const beforeEnPassant = createChessSession();
    reopen(session, beforeEnPassant);
    click(beforeEnPassant, 'e5', 'd6');
    expect(beforeEnPassant.players(t).white.taken).toHaveLength(1);

    click(session, 'e5', 'd6', 'a6', 'a5', 'd6', 'c7', 'a5', 'a4', 'c7', 'b8');
    session.choice?.(t)?.options[3]?.choose();
    click(session, 'a4', 'a3', 'g1', 'f3', 'h7', 'h6', 'f1', 'e2', 'h6', 'h5', 'e1', 'g1');
    const other = createChessSession();
    expect(reopen(session, other)).toEqual([{ row: 7, col: 4 }, { row: 7, col: 6 }]);
    expect(other.content(t).pieces.find(({ row, col }) => row === 0 && col === 1)?.label).toBe('white knight');
  });

  it('still counts repeated positions', () => {
    const session = createChessSession();
    click(session, 'g1', 'f3', 'g8', 'f6', 'f3', 'g1', 'f6', 'g8', 'g1', 'f3', 'g8', 'f6', 'f3', 'g1');
    const other = createChessSession();
    reopen(session, other);
    expect(other.finished()).toBe(false);
    click(other, 'f6', 'g8');
    expect(other.finished()).toBe(true);
  });

  it('goes back to the start of an unfinished multiple capture', () => {
    const start = () => startGame(english, place(english, 'b2 c3 h2', 'd4 f6 a7'), 'black');
    const session = createDraughtsSession(english, start);
    click(session, 'a7', 'b6', 'c3', 'e5');
    expect(session.save().moves).toHaveLength(1);
    const other = createDraughtsSession(english, start);
    expect(other.restore(session.save())).not.toBeNull();
    expect(other.players(t).white.taken).toHaveLength(0);
    click(other, 'c3', 'e5', 'g7');
    expect(other.players(t).white.taken).toHaveLength(2);
    expect(other.save().moves).toHaveLength(2);
  });

  it('stops the clock while it is closed', () => {
    let time = 0;
    const session = createChessSession(undefined, () => time);
    session.clock(t).changeSetting('3+2');
    click(session, 'e2', 'e4');
    time = 30_000;
    const saved = session.save();
    expect(saved.clock).toEqual({ setting: '3+2', white: 180_000, black: 150_000 });

    let laterTime = 9_000_000;
    const other = createChessSession(undefined, () => laterTime);
    other.restore(saved);
    expect(other.clock(t).setting()).toBe('3+2');
    expect(other.timeLeft()).toBe(150_000);
    laterTime += 10_000;
    expect(other.timeLeft()).toBe(140_000);
    click(other, 'e7', 'e5');
    expect(other.save().clock).toEqual({ setting: '3+2', white: 180_000, black: 142_000 });
  });

  it.each([
    ['an illegal move', { moves: ['52-36', '52-36'], clock: null }],
    ['no moves', { moves: [], clock: null }],
    ['nonsense', { moves: ['?'], clock: null }],
    ['an unknown clock', { moves: ['52-36'], clock: { setting: '1+1', white: 1, black: 1 } }],
    ['a finished game', { moves: ['53-45', '12-28', '54-38', '3-39'], clock: null }],
  ])('is refused, changing nothing, with %s', (_, saved) => {
    const session = createChessSession();
    expect(session.restore(saved)).toBeNull();
    expect(session.started()).toBe(false);
    expect(session.aiPosition()).toEqual(createChessSession().aiPosition());
    expect(session.clock(t).setting()).toBe('none');
  });
});

describe('a saved match', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  function open() {
    let answer: (index: number) => void = () => {};
    const think = vi.fn((_: unknown, onMove: (index: number) => void) => {
      answer = onMove;
      return () => {};
    });
    const session = createChessSession();
    const match = createMatch(session, think, 'easy');
    const kept: (SavedGame | null)[] = [];
    match.onSave((game) => kept.push(game));
    const press = (...names: string[]) => {
      for (const name of names) {
        const index = squareIndex(name);
        match.activate({ row: Math.floor(index / 8), col: index % 8 });
      }
    };
    return { match, session, think, kept, press, answer: (index: number) => answer(index) };
  }

  it('is kept after every move of either side, and forgotten in a new game', () => {
    const game = open();
    game.press('e2');
    expect(game.kept).toHaveLength(0);
    game.press('e4');
    expect(game.kept).toHaveLength(1);
    game.answer(0);
    vi.runAllTimers();
    expect(game.kept.map((saved) => saved?.moves.length)).toEqual([1, 2]);
    game.match.restart();
    expect(game.kept.at(-1)).toBeNull();
    expect(game.match.save()).toBeNull();
  });

  it('is forgotten when it ends', () => {
    const game = open();
    game.match.setOpponent('human');
    game.press('f2', 'f3', 'e7', 'e5', 'g2', 'g4', 'd8', 'h4');
    expect(game.session.finished()).toBe(true);
    expect(game.kept.at(-1)).toBeNull();
  });

  it('goes on against the same opponent and with the same side', () => {
    const game = open();
    game.match.setOpponent('hard');
    game.match.setColorChoice('black');
    game.match.start();
    expect(game.match.save()).toBeNull();
    game.answer(0);
    vi.runAllTimers();
    const saved = game.match.save();
    if (!saved) throw new Error('Nothing to keep');

    const { match, think } = open();
    expect(match.restore(saved)).toBe(true);
    expect([match.opponent(), match.computer(), match.isFlipped()]).toEqual(['hard', 'white', true]);
    expect(match.lastMove()).toEqual(game.match.lastMove());
    expect(match.isInProgress()).toBe(true);
    match.advance();
    expect(think).not.toHaveBeenCalled();
  });

  it('lets the computer think again if it was its turn', () => {
    const game = open();
    game.press('e2', 'e4');
    const saved = game.match.save();
    if (!saved) throw new Error('Nothing to keep');
    const { match, think } = open();
    match.restore(saved);
    expect(match.isThinking()).toBe(true);
    expect(match.lastMove()).toEqual([]);
    match.advance();
    expect(think).toHaveBeenCalledOnce();
  });
});

describe('the games kept in the browser', () => {
  const game: SavedGame = { moves: ['52-36'], clock: null, opponent: 'easy', colorChoice: 'white', person: 'white' };

  it('are one of each kind', () => {
    const { get } = memory();
    createGameStore('chess', get).save(game);
    createGameStore('english', get).save({ ...game, moves: ['1-2'] });
    expect(createGameStore('chess', get).load()).toMatchObject(game);
    expect(createGameStore('english', get).load()?.moves).toEqual(['1-2']);
    expect(createGameStore('spanish', get).load()).toBeNull();
  });

  it('are not touched by a tab whose game has been replaced', () => {
    const { get } = memory();
    const [first, second] = [createGameStore('chess', get), createGameStore('chess', get)];
    first.save(game);
    second.load();
    second.save({ ...game, moves: ['52-36', '12-28'] });
    expect([first.isKept(), second.isKept()]).toEqual([false, true]);
    first.update(game);
    first.clear();
    expect(createGameStore('chess', get).load()?.moves).toHaveLength(2);
    second.clear();
    expect(createGameStore('chess', get).load()).toBeNull();
  });

  it.each([
    'nonsense',
    'null',
    '{}',
    JSON.stringify({ ...game, version: 2 }),
    JSON.stringify({ ...game, version: 1, opponent: 'expert' }),
    JSON.stringify({ ...game, version: 1, person: 'red' }),
    JSON.stringify({ ...game, version: 1, moves: [1] }),
    JSON.stringify({ ...game, version: 1, clock: { setting: '3+2', white: -1, black: 5 } }),
    JSON.stringify({ ...game, version: 1, clock: { setting: '3+2', white: null, black: 5 } }),
  ])('are ignored if they cannot be read, and can be removed: %s', (text) => {
    const { values, get } = memory();
    values.set('web-chess-draughts-game-chess', text);
    const store = createGameStore('chess', get);
    expect(store.load()).toBeNull();
    store.clear();
    expect(values.size).toBe(0);
  });

  it('do not cause errors when storage is blocked', () => {
    const store = createGameStore('chess', () => {
      throw new Error('Storage is blocked');
    });
    expect(store.load()).toBeNull();
    store.save(game);
    store.update(game);
    store.clear();
    expect(store.isKept()).toBe(false);
  });
});
