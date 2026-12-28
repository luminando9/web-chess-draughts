import type { Move, Piece, Position } from '../src/chess/rules';
import type { ChessKind } from '../src/chess/setup';

const KINDS: Record<string, ChessKind> = {
  k: 'king', q: 'queen', r: 'rook', b: 'bishop', n: 'knight', p: 'pawn',
};

export const squareIndex = (name: string) => (8 - Number(name[1])) * 8 + name.charCodeAt(0) - 97;
const squareName = (index: number) => `${String.fromCharCode(97 + (index % 8))}${8 - Math.floor(index / 8)}`;

/** Reads the first four fields of a position in the standard FEN notation. */
export function fromFen(fen: string): Position {
  const [board = '', turn, castling = '-', enPassant = '-'] = fen.split(' ');
  const squares = [...board.replaceAll('/', '')].flatMap((letter): (Piece | null)[] => {
    if (/\d/.test(letter)) return Array.from({ length: Number(letter) }, () => null);
    const kind = KINDS[letter.toLowerCase()];
    if (!kind) throw new Error(`Unknown piece ${letter}`);
    return [{ color: letter === letter.toLowerCase() ? 'black' : 'white', kind }];
  });
  if (squares.length !== 64) throw new Error('Invalid board');
  return {
    squares,
    turn: turn === 'b' ? 'black' : 'white',
    castling: {
      white: { king: castling.includes('K'), queen: castling.includes('Q') },
      black: { king: castling.includes('k'), queen: castling.includes('q') },
    },
    enPassant: enPassant === '-' ? null : squareIndex(enPassant),
  };
}

/** Names such as "e2e4" or "a7a8=queen". */
export function moveName({ from, to, promotion }: Move): string {
  return `${squareName(from)}${squareName(to)}${promotion ? `=${promotion}` : ''}`;
}
