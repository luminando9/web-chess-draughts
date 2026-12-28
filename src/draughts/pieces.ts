import type { Piece } from './rules';

const DETAILS: Record<Piece['kind'], string> = {
  man: '<circle cx="50" cy="50" r="26"/>',
  king: '<path d="M30 66 25 38 39 48 50 30 61 48 75 38 70 66Z"/>',
};

export function draughtsPieceSvg({ color, kind }: Piece): string {
  return `<svg class="piece ${color}" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="40"/>${DETAILS[kind]}</svg>`;
}
