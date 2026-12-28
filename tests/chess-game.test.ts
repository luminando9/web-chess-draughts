import { describe, expect, it } from 'vitest';
import { playMove, runOutOfTime, startGame, type ChessState } from '../src/chess/game';
import { fromFen, moveName, squareIndex } from './chess-helpers';

const start = (fen: string) => startGame(fromFen(fen));

function play(state: ChessState, names: string): ChessState {
  return names.split(' ').reduce((current, name) => {
    const move = current.moves.find((candidate) => moveName(candidate) === name);
    if (!move) throw new Error(`${name} is not legal`);
    return playMove(current, move);
  }, state);
}

const movesFrom = (state: ChessState, square: string) =>
  state.moves.map(moveName).filter((name) => name.startsWith(square)).map((name) => name.slice(2)).sort();

const at = (state: ChessState, square: string) => state.position.squares[squareIndex(square)];

describe('castling', () => {
  it('moves the king two squares and the rook next to it', () => {
    const state = start('r3k2r/8/8/8/8/8/8/R3K2R w KQkq -');
    const short = play(state, 'e1g1');
    expect([at(short, 'g1')?.kind, at(short, 'f1')?.kind, at(short, 'h1')]).toEqual(['king', 'rook', null]);
    const long = play(state, 'e1c1');
    expect([at(long, 'c1')?.kind, at(long, 'd1')?.kind, at(long, 'a1')]).toEqual(['king', 'rook', null]);
  });

  it.each([
    { why: 'in check', fen: '4r1k1/8/8/8/8/8/8/R3K2R w KQ -', short: false, long: false },
    { why: 'through an attacked square', fen: '5rk1/8/8/8/8/8/8/R3K2R w KQ -', short: false, long: true },
    { why: 'into an attacked square', fen: '2r3k1/8/8/8/8/8/8/R3K2R w KQ -', short: true, long: false },
    { why: 'with a piece in between', fen: '6k1/8/8/8/8/8/8/RN2K1NR w KQ -', short: false, long: false },
    { why: 'only the rook crosses an attacked square', fen: '1r4k1/8/8/8/8/8/8/R3K2R w KQ -', short: true, long: true },
  ])('$why', ({ fen, short, long }) => {
    const targets = movesFrom(start(fen), 'e1');
    expect([targets.includes('g1'), targets.includes('c1')]).toEqual([short, long]);
  });

  it('is lost when the king or the rook has moved, or the rook is captured', () => {
    const state = start('r3k2r/8/8/8/8/8/8/R3K2R w KQkq -');
    const king = movesFrom(play(state, 'e1e2 a8a7 e2e1 a7a8'), 'e1');
    expect(king.includes('g1') || king.includes('c1')).toBe(false);
    const rook = movesFrom(play(state, 'h1h2 a8b8 h2h1 b8a8'), 'e1');
    expect([rook.includes('g1'), rook.includes('c1')]).toEqual([false, true]);
    expect(play(state, 'h1h8').position.castling.black).toEqual({ king: false, queen: true });
  });
});

describe('pawns', () => {
  it('capture en passant only on the next move', () => {
    const state = start('4k3/3p4/8/4P3/8/8/8/4K3 b - -');
    const after = play(state, 'd7d5');
    expect(movesFrom(after, 'e5')).toEqual(['d6', 'e6']);
    expect(at(play(after, 'e5d6'), 'd5')).toBeNull();
    expect(movesFrom(play(after, 'e1e2 e8e7'), 'e5')).toEqual(['e6']);
  });

  it('cannot capture en passant when it would expose the king', () => {
    expect(movesFrom(play(start('4k3/3p4/8/K3P2r/8/8/8/8 b - -'), 'd7d5'), 'e5')).toEqual(['e6']);
  });

  it('promote to one of four pieces', () => {
    const state = start('8/P3k3/8/8/8/8/8/4K3 w - -');
    expect(movesFrom(state, 'a7')).toEqual(['a8=bishop', 'a8=knight', 'a8=queen', 'a8=rook']);
    expect(at(play(state, 'a7a8=rook'), 'a8')).toEqual({ color: 'white', kind: 'rook' });
  });
});

describe('check', () => {
  it('must be answered, and pinned pieces cannot expose their king', () => {
    const state = start('4r1k1/8/8/8/8/8/3P4/R3K3 w - -');
    expect(state.inCheck).toBe(true);
    expect(state.moves.map(moveName).sort()).toEqual(['e1d1', 'e1f1', 'e1f2']);
    expect(movesFrom(start('4r1k1/8/8/8/8/8/4N3/4K3 w - -'), 'e2')).toEqual([]);
  });
});

describe('end of the game', () => {
  it('recognises checkmate', () => {
    const state = play(startGame(), 'f2f3 e7e5 g2g4 d8h4');
    expect(state.result).toEqual({ type: 'win', winner: 'black', reason: 'checkmate' });
    expect(state.moves).toEqual([]);
  });

  it('recognises stalemate', () => {
    expect(play(start('7k/8/6K1/8/8/8/8/5Q2 w - -'), 'f1f7').result).toEqual({ type: 'draw', reason: 'stalemate' });
  });

  it('is a draw when a position occurs for the third time', () => {
    const cycle = 'g1f3 g8f6 f3g1 f6g8';
    const once = play(startGame(), cycle);
    expect(once.result).toBeNull();
    expect(play(once, cycle).result).toEqual({ type: 'draw', reason: 'repetition' });
  });

  it('does not treat positions with different castling rights as the same', () => {
    const state = start('4k3/p7/8/8/8/8/8/4K2R w K -');
    const cycle = 'h1h2 e8e7 h2h1 e7e8';
    expect(play(state, `${cycle} ${cycle}`).result).toBeNull();
    expect(play(state, `${cycle} ${cycle} h1h2`).result).toEqual({ type: 'draw', reason: 'repetition' });
  });

  it('is a draw after 50 moves each without captures or pawn moves', () => {
    const state = start('4k3/p7/8/8/8/8/8/R3K3 w - -');
    expect(play({ ...state, quietTurns: 98 }, 'a1a2').result).toBeNull();
    expect(play({ ...state, quietTurns: 99 }, 'a1a2').result).toEqual({ type: 'draw', reason: 'fifty-moves' });
    expect(play({ ...state, quietTurns: 99 }, 'a1a7')).toMatchObject({ result: null, quietTurns: 0 });
  });

  it('prefers checkmate to the 50-move draw', () => {
    const state = { ...start('6k1/5ppp/8/8/8/8/8/R3K3 w - -'), quietTurns: 99 };
    expect(play(state, 'a1a8').result).toMatchObject({ type: 'win', reason: 'checkmate' });
  });

  it.each([
    { fen: '4k3/8/8/8/8/8/8/4K3 w - -', draw: true },
    { fen: '4k3/8/8/8/8/8/8/2B1K3 w - -', draw: true },
    { fen: '4k3/8/8/8/8/8/8/1N2K3 w - -', draw: true },
    { fen: '4kb2/8/8/8/8/8/8/2B1K3 w - -', draw: true },
    { fen: '2b1k3/8/8/8/8/8/8/2B1K3 w - -', draw: false },
    { fen: '4k3/8/8/8/8/8/8/1NN1K3 w - -', draw: false },
    { fen: '4k3/7p/8/8/8/8/8/4K3 w - -', draw: false },
  ])('checks for insufficient material: $fen', ({ fen, draw }) => {
    expect(start(fen).result).toEqual(draw ? { type: 'draw', reason: 'material' } : null);
  });

  it('is lost on time, unless the opponent only has a king', () => {
    expect(runOutOfTime(startGame()).result).toEqual({ type: 'win', winner: 'black', reason: 'time' });
    expect(runOutOfTime(start('4k3/8/8/8/8/8/8/R3K3 w - -')).result).toEqual({ type: 'draw', reason: 'time' });
  });
});
