import type { Piece } from './rules';

/** Turned discs with a milled edge. A king is two discs, one on top of the other. */
const SHAPES: Record<Piece['kind'], string> = {
  man:
    '<circle cx="50" cy="50" r="42"/><circle class="line" cx="50" cy="50" r="35" stroke-dasharray="2 9" stroke-linecap="butt" stroke-width="7"/><circle cx="50" cy="50" r="25"/>',
  king:
    '<circle cx="50" cy="62" r="34"/><path d="M16 38v24M84 38v24"/><circle cx="50" cy="38" r="34"/><circle class="line" cx="50" cy="38" r="28" stroke-dasharray="2 9" stroke-linecap="butt" stroke-width="6"/><circle cx="50" cy="38" r="19"/><circle class="crown" cx="50" cy="38" r="9"/>',
};

export function draughtsPieceSvg({ color, kind }: Piece): string {
  return `<svg class="piece ${color}" viewBox="0 0 100 100" aria-hidden="true">${SHAPES[kind]}</svg>`;
}
