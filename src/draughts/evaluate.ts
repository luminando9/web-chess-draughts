import type { SearchModel } from '../ai/search';
import { positionKey } from './game';
import { applyMove, legalMoves, opponent, type Move, type Position } from './rules';
import type { Color, DraughtsVariant } from './variants/types';

export interface DraughtsNode {
  readonly position: Position;
  readonly turn: Color;
}

const MAN = 100;

/** Score of a position, where a man is worth 100, for the player to move. */
export function evaluateDraughts(variant: DraughtsVariant, { position, turn }: DraughtsNode): number {
  const { size } = variant;
  const king = variant.flyingKings ? 320 : 150;
  const score = { white: 0, black: 0 };
  const count = { white: 0, black: 0 };
  const kings: Record<Color, number[]> = { white: [], black: [] };
  const squares: Record<Color, number[]> = { white: [], black: [] };
  position.forEach((piece, square) => {
    if (!piece) return;
    const { color, kind } = piece;
    const row = Math.floor(square / size);
    const col = square % size;
    count[color]++;
    squares[color].push(square);
    const isCentral = col >= 2 && col < size - 2;
    if (kind === 'king') {
      score[color] += king + (isCentral ? 4 : 0);
      kings[color].push(square);
      return;
    }
    const advance = color === 'white' ? size - 1 - row : row;
    score[color] += MAN + advance * 2 + (isCentral ? 3 : 0);
    // Men on the back row keep the opponent from getting kings.
    if (advance === 0) score[color] += 8;
    // Mobility: free squares in front of the man.
    const ahead = square + (color === 'white' ? -size : size);
    if (col > 0 && position[ahead - 1] === null) score[color] += 2;
    if (col < size - 1 && position[ahead + 1] === null) score[color] += 2;
  });

  let difference = score.white - score.black;
  const lead = count.white - count.black;
  // Exchanges favour the side with more pieces.
  difference += (lead * 60) / (count.white + count.black);
  if (Math.abs(difference) > MAN / 2 && count.white + count.black <= size) {
    // The stronger side has to chase the remaining pieces to win.
    const strong: Color = difference > 0 ? 'white' : 'black';
    for (const from of kings[strong]) {
      for (const to of squares[opponent(strong)]) {
        const rows = Math.abs(Math.floor(from / size) - Math.floor(to / size));
        const distance = Math.max(rows, Math.abs((from % size) - (to % size)));
        difference += strong === 'white' ? -distance : distance;
      }
    }
  }
  return turn === 'white' ? difference : -difference;
}

export function draughtsModel(variant: DraughtsVariant): SearchModel<DraughtsNode, Move> {
  const moves = ({ position, turn }: DraughtsNode) => legalMoves(variant, position, turn);
  return {
    moves,
    tacticalMoves: (node) => {
      const legal = moves(node);
      // Captures are compulsory, so a position with captures is never judged as it stands.
      const mustMove = legal.length === 0 || legal.some((move) => move.captured.length > 0);
      return { moves: mustMove ? legal : [], mustMove };
    },
    play: ({ position, turn }, move) => ({
      position: applyMove(variant, position, move),
      turn: opponent(turn),
    }),
    evaluate: (node) => evaluateDraughts(variant, node),
    isLostWithoutMoves: () => true,
    key: ({ position, turn }) => positionKey(position, turn),
    priority: (_, move) => move.captured.length,
    moveId: (move) => (move.path[0] ?? 0) * 100 + (move.path.at(-1) ?? 0),
  };
}
