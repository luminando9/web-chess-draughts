import type { SearchModel } from '../ai/search';
import { isMaterialInsufficient, positionKey } from './game';
import { applyMove, isInCheck, kingSquare, pseudoLegalMoves, type Move, type Piece, type Position } from './rules';
import type { ChessKind, Color } from './setup';

const VALUES: Record<ChessKind, number> = { pawn: 100, knight: 320, bishop: 335, rook: 500, queen: 950, king: 0 };

/** 0 in the four central squares, 3 on the edge. */
const fromCentre = (line: number) => Math.max(3 - line, line - 4);

/** Value of a piece's place, with rows counted from its own side of the board. */
function placeValue(kind: ChessKind, row: number, col: number): number {
  const edge = fromCentre(row) + fromCentre(col);
  switch (kind) {
    case 'pawn':
      return row * 4 + (fromCentre(col) === 0 ? row * 5 : 0) - (fromCentre(col) === 0 && row === 1 ? 15 : 0);
    case 'knight':
      return 25 - edge * 10 - (row === 0 ? 10 : 0);
    case 'bishop':
      return 15 - edge * 4 - (row === 0 ? 12 : 0);
    case 'rook':
      return (row === 6 ? 20 : 0) + (row === 0 && fromCentre(col) <= 1 ? 8 : 0);
    case 'queen':
      return 5 - edge * 2;
    case 'king':
      return 0;
  }
}

const KINDS: readonly ChessKind[] = ['king', 'queen', 'rook', 'bishop', 'knight', 'pawn'];

function buildTable(kind: ChessKind, color: Color): number[] {
  return Array.from({ length: 64 }, (_, square) => {
    const row = Math.floor(square / 8);
    return VALUES[kind] + placeValue(kind, color === 'white' ? 7 - row : row, square % 8);
  });
}

const buildTables = (color: Color) =>
  Object.fromEntries(KINDS.map((kind) => [kind, buildTable(kind, color)])) as Record<ChessKind, number[]>;

const TABLES: Record<Color, Record<ChessKind, number[]>> = {
  white: buildTables('white'),
  black: buildTables('black'),
};

function kingSafety(squares: Position['squares'], king: number, color: Color): number {
  const row = Math.floor(king / 8);
  const col = king % 8;
  const homeDistance = color === 'white' ? 7 - row : row;
  let score = -homeDistance * 25;
  // A castled king behind its own pawns is safe; one left in the centre is not.
  score += col <= 2 || col >= 6 ? 25 : col === 4 ? 0 : -10;
  const ahead = color === 'white' ? -8 : 8;
  for (const side of [-1, 0, 1]) {
    if (col + side < 0 || col + side > 7) continue;
    const shield = squares[king + ahead + side];
    if (shield?.kind === 'pawn' && shield.color === color) score += 10;
  }
  return score;
}

/** Pawns with no enemy pawn in front of them, on their own or a neighbouring file. */
function passedPawns(pawns: readonly number[], enemies: readonly number[], color: Color): number {
  let score = 0;
  for (const pawn of pawns) {
    const row = Math.floor(pawn / 8);
    const blocked = enemies.some((enemy) => {
      const enemyRow = Math.floor(enemy / 8);
      return Math.abs((enemy % 8) - (pawn % 8)) <= 1 && (color === 'white' ? enemyRow < row : enemyRow > row);
    });
    const advance = color === 'white' ? 6 - row : row - 1;
    if (!blocked) score += 10 + advance * advance * 5;
  }
  return score;
}

function doubledPawns(pawns: readonly number[]): number {
  return pawns.length - new Set(pawns.map((pawn) => pawn % 8)).size;
}

/** Score of a position in hundredths of a pawn, for the player to move. */
export function evaluateChess(position: Position): number {
  const { squares, turn } = position;
  if (isMaterialInsufficient(squares)) return 0;
  const score = { white: 0, black: 0 };
  /** Value of the pieces other than pawns, which tells how close the endgame is. */
  const force = { white: 0, black: 0 };
  const pawns: Record<Color, number[]> = { white: [], black: [] };
  const bishops = { white: 0, black: 0 };
  for (let square = 0; square < 64; square++) {
    const piece = squares[square];
    if (!piece) continue;
    const { color, kind } = piece;
    score[color] += TABLES[color][kind][square] ?? 0;
    if (kind === 'pawn') pawns[color].push(square);
    else force[color] += VALUES[kind];
    if (kind === 'bishop') bishops[color]++;
  }
  const kings = { white: kingSquare(squares, 'white'), black: kingSquare(squares, 'black') };
  for (const color of ['white', 'black'] as const) {
    const enemy = color === 'white' ? 'black' : 'white';
    if (bishops[color] >= 2) score[color] += 30;
    score[color] += passedPawns(pawns[color], pawns[enemy], color) - doubledPawns(pawns[color]) * 12;
    const king = kings[color];
    if (force[enemy] >= 1300) {
      score[color] += kingSafety(squares, king, color);
    } else {
      score[color] -= (fromCentre(Math.floor(king / 8)) + fromCentre(king % 8)) * 8;
    }
    // With a decisive advantage, drive the lone king to the edge and bring the own king closer.
    if (force[enemy] === 0 && pawns[enemy].length === 0) {
      const other = kings[enemy];
      const distance =
        Math.abs(Math.floor(king / 8) - Math.floor(other / 8)) + Math.abs((king % 8) - (other % 8));
      score[color] += (fromCentre(Math.floor(other / 8)) + fromCentre(other % 8)) * 20 - distance * 6;
    }
  }
  const difference = score.white - score.black;
  return turn === 'white' ? difference : -difference;
}

/** Beyond this many extra turns, checks are no longer followed, only captures. */
const CHECK_LIMIT = 6;

const isTactical = (move: Move) => move.captured !== null || move.promotion === 'queen';

export const chessModel: SearchModel<Position, Move> = {
  moves: pseudoLegalMoves,
  tacticalMoves: (position, extra) => {
    const moves = pseudoLegalMoves(position);
    return extra < CHECK_LIMIT && isInCheck(position.squares, position.turn)
      ? { moves, mustMove: true }
      : { moves: moves.filter(isTactical), mustMove: false };
  },
  play: (position, move) => {
    const next = applyMove(position, move);
    return isInCheck(next.squares, position.turn) ? null : next;
  },
  evaluate: evaluateChess,
  isLostWithoutMoves: ({ squares, turn }) => isInCheck(squares, turn),
  key: positionKey,
  priority: ({ squares }, { from, captured, promotion }) => {
    const value = (piece: Piece | null | undefined) => (piece ? VALUES[piece.kind] / 10 : 0);
    // Taking a valuable piece with a cheap one is the most promising.
    const capture = captured === null ? 0 : 10 + value(squares[captured]) * 10 - value(squares[from]);
    return Math.max(0, capture + (promotion ? VALUES[promotion] : 0)) + (captured === null ? 0 : 1);
  },
  moveId: ({ from, to }) => from * 64 + to,
};
