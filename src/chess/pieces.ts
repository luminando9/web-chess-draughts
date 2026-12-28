import type { ChessKind, ChessPiece } from './setup';

const SHAPES: Record<ChessKind, string> = {
  king: '<path d="M45 5h10v8h8v9h-8v18H45V22h-8v-9h8Z"/><path d="M31 78 24 49C21 32 42 30 50 43 58 30 79 32 76 49L69 78Z"/>',
  queen:
    '<path d="M31 78 20 32 36 52 38 22 50 48 62 22 64 52 80 32 69 78Z"/><circle cx="20" cy="28" r="5"/><circle cx="38" cy="18" r="5"/><circle cx="62" cy="18" r="5"/><circle cx="80" cy="28" r="5"/>',
  rook: '<path d="M33 78 36 48 28 41V20H39V29H45V20H55V29H61V20H72V41L64 48 67 78Z"/>',
  bishop:
    '<circle cx="50" cy="15" r="5"/><path d="M34 78 42 57C29 48 34 31 50 20 66 31 71 48 58 57L66 78Z"/><path d="M50 32v16M42 40h16"/>',
  knight:
    '<path d="M33 78C33 62 48 58 47 46L32 54 22 45 36 27 39 13 50 22C71 26 77 50 69 78Z"/><circle class="detail" cx="43" cy="33" r="2"/>',
  pawn: '<path d="M33 78 43 46H57L67 78Z"/><circle cx="50" cy="35" r="14"/>',
};

export function chessPieceSvg({ kind, color }: Pick<ChessPiece, 'kind' | 'color'>): string {
  return `<svg class="piece ${color}" viewBox="0 0 100 100" aria-hidden="true">${SHAPES[kind]}<rect x="23" y="78" width="54" height="11" rx="3"/></svg>`;
}
