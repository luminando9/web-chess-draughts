import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AiRequest } from '../src/ai/choose';
import { createChessSession } from '../src/chess/session';
import { GAMES, type GameId } from '../src/games';
import { startGame } from '../src/draughts/game';
import { createDraughtsSession } from '../src/draughts/session';
import { english } from '../src/draughts/variants/english';
import { translator } from '../src/i18n';
import { createMatch, type Opponent } from '../src/match';
import type { GameSession } from '../src/session';
import { moveName, squareIndex as chessIndex } from './chess-helpers';
import { place } from './draughts-helpers';

const t = translator('en');

function open(session: GameSession, random = () => 0, opponent: Opponent = 'easy') {
  const requests: AiRequest[] = [];
  let answer: (index: number) => void = () => {};
  const cancelled = vi.fn();
  const match = createMatch(session, (request, onMove) => {
    requests.push(request);
    answer = onMove;
    return cancelled;
  }, opponent, random);
  const changed = vi.fn();
  match.onChange(changed);
  const click = (name: string) => {
    const index = chessIndex(name);
    match.activate({ row: Math.floor(index / 8), col: index % 8 });
  };
  return { match, requests, cancelled, changed, click, answer: (index: number) => answer(index) };
}

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe('match', () => {
  it.each(Object.keys(GAMES) as GameId[])('lets the person open against the computer without pressing a button: %s', (id) => {
    const game = open(GAMES[id].createSession());
    const { match } = game;
    const opening = match.session.turn();
    expect(match.colorChoice()).toBe(opening);
    expect(match.computer()).toBe(opening === 'white' ? 'black' : 'white');
    expect(match.isFlipped()).toBe(opening === 'black');
    expect(match.needsStart()).toBe(false);
    expect(match.isThinking()).toBe(false);
    const find = (mark: string) => match.content(t).marks.find((item) => item.mark === mark);
    for (const { row, col } of match.content(t).pieces) {
      match.activate({ row, col });
      if (find('target')) break;
    }
    const target = find('target');
    if (!target) throw new Error('No move found');
    match.activate(target);
    expect(match.isThinking()).toBe(true);
    expect(game.requests).toMatchObject([{ level: 'easy' }]);
  });

  it('can be between two people', () => {
    const game = open(createChessSession(), undefined, 'human');
    game.click('e2');
    game.click('e4');
    expect(game.requests).toHaveLength(0);
    expect(game.match.computer()).toBeNull();
    expect(game.match.isFlipped()).toBe(false);
  });

  it('lets the computer answer and ignores clicks meanwhile', () => {
    const game = open(createChessSession());
    game.match.setOpponent('easy');
    expect(game.match.needsStart()).toBe(false);
    game.click('e2');
    game.click('e4');
    expect(game.match.isThinking()).toBe(true);
    game.click('e7');
    expect(game.match.content(t).selected).toBeNull();
    const position = game.requests[0]?.position;
    if (position?.game !== 'chess') throw new Error('Wrong game');
    game.answer(position.state.moves.findIndex((move) => moveName(move) === 'e7e5'));
    vi.runAllTimers();
    expect(game.match.isThinking()).toBe(false);
    expect(game.match.lastMove()).toEqual([{ row: 1, col: 4 }, { row: 3, col: 4 }]);
    expect(game.changed).toHaveBeenCalled();
    expect(game.match.canConfigure()).toBe(false);
  });

  it('is in progress from the first move until the end', () => {
    let time = 0;
    const session = createChessSession(undefined, () => time);
    session.clock(t).changeSetting('3+2');
    const game = open(session);
    expect(game.match.isInProgress()).toBe(false);
    game.click('e2');
    expect(game.match.isInProgress()).toBe(false);
    game.click('e4');
    expect(game.match.isInProgress()).toBe(true);
    time = 181_000;
    session.clock(t).checkTime();
    expect(session.finished()).toBe(true);
    expect(game.match.isInProgress()).toBe(false);
    game.match.restart();
    expect(game.match.isInProgress()).toBe(false);
  });

  it('is in progress once the computer has been told to open', () => {
    const game = open(createChessSession());
    game.match.setColorChoice('black');
    expect(game.match.isInProgress()).toBe(false);
    game.match.start();
    expect(game.match.isInProgress()).toBe(true);
  });

  it('waits for the start button when the computer opens', () => {
    const game = open(createChessSession());
    game.match.setOpponent('hard');
    game.match.setColorChoice('black');
    expect(game.match.needsStart()).toBe(true);
    expect(game.match.isFlipped()).toBe(true);
    expect(game.requests).toHaveLength(0);
    game.match.start();
    expect(game.requests).toHaveLength(1);
    expect(game.match.canConfigure()).toBe(false);
  });

  it('draws a random colour when starting', () => {
    const game = open(createChessSession(), () => 0.9);
    game.match.setOpponent('easy');
    game.match.setColorChoice('random');
    expect(game.match.computer()).toBeNull();
    game.match.start();
    expect(game.match.computer()).toBe('white');
  });

  it('forgets the pending answer when a new game starts', () => {
    const game = open(createChessSession());
    game.match.setOpponent('easy');
    game.click('e2');
    game.click('e4');
    game.match.restart();
    expect(game.cancelled).toHaveBeenCalled();
    expect(game.match.opponent()).toBe('easy');
    expect(game.match.canConfigure()).toBe(true);
    game.click('d2');
    game.click('d4');
    game.answer(0);
    game.match.restart();
    vi.runAllTimers();
    expect(game.match.session.started()).toBe(false);
  });

  it('plays the jumps of a multiple capture one by one', () => {
    const session = createDraughtsSession(english, () => startGame(english, place(english, 'c3', 'd4 f6 a7'), 'white'));
    const game = open(session);
    game.match.setOpponent('easy');
    game.match.setColorChoice('black');
    game.match.start();
    game.answer(0);
    vi.advanceTimersByTime(500);
    expect(game.match.isThinking()).toBe(true);
    expect(game.match.content(t).marks.filter(({ mark }) => mark === 'removed')).toHaveLength(1);
    vi.advanceTimersByTime(400);
    expect(session.turn()).toBe('black');
    expect(game.match.lastMove()).toHaveLength(3);
  });

  it('stops thinking when time runs out', () => {
    let time = 0;
    const session = createChessSession(undefined, () => time);
    session.clock(t).changeSetting('3+2');
    const game = open(session);
    game.match.setOpponent('hard');
    game.click('e2');
    game.click('e4');
    expect(game.requests[0]?.timeLeft).toBe(180_000);
    time = 181_000;
    session.clock(t).checkTime();
    game.match.advance();
    expect(game.cancelled).toHaveBeenCalled();
    expect(session.finished()).toBe(true);
  });
});
