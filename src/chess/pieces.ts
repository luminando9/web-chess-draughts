import type { ChessKind, ChessPiece } from './setup';

const CROWNED_BODY = '<path d="M33 78c6-7 9-16 9-27h16c0 11 3 20 9 27Z"/>';
const COLLAR = '<path d="M35 53h30v-6H35Z"/>';

const SHAPES: Record<ChessKind, string> = {
  king: `${CROWNED_BODY}<path d="M46 6h8v6h6v8h-6v8h-8v-8h-6v-8h6Z"/><path d="M38 47 30 28c7-4 33-4 40 0l-8 19Z"/>${COLLAR}`,
  queen: `${CROWNED_BODY}<path d="M38 47 26 20l13 11 4-17 7 15 7-15 4 17 13-11-12 27Z"/>${COLLAR}<circle cx="26" cy="19" r="4"/><circle cx="43" cy="13" r="4"/><circle cx="57" cy="13" r="4"/><circle cx="74" cy="19" r="4"/>`,
  rook: '<path d="M33 78c4-8 5-18 5-29h24c0 11 1 21 5 29Z"/><path d="M30 49V24h10v8h5v-8h10v8h5v-8h10v25Z"/>',
  bishop:
    '<path d="M34 78c7-5 10-12 10-22h12c0 10 3 17 10 22Z"/><path d="M50 18c11 9 16 17 16 25 0 5-3 9-7 12H41c-4-3-7-7-7-12 0-8 5-16 16-25Z"/><circle cx="50" cy="14" r="5"/><path d="M36 59h28v-6H36Z"/><path class="line" d="M57 30 49 42"/>',
  knight:
    '<path d="M32 78c0-15 17-19 16-32l-13 8c-4 2-8 0-10-4l-2-4 13-19 2-14 12 9c20 3 28 22 22 56Z"/><circle cx="44" cy="32" r="1.5"/>',
  pawn: '<path d="M34 78c7-6 10-14 10-24h12c0 10 3 18 10 24Z"/><circle cx="50" cy="37" r="14"/><path d="M36 56h28v-6H36Z"/>',
};

const BASE = '<path d="M22 91v-7c0-4 3-6 7-6h42c4 0 7 2 7 6v7Z"/>';

export function chessPieceSvg({ kind, color }: Pick<ChessPiece, 'kind' | 'color'>): string {
  return `<svg class="piece ${color}" viewBox="0 0 100 100" aria-hidden="true">${SHAPES[kind]}${BASE}</svg>`;
}
