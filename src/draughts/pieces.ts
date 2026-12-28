import type { DraughtsPiece } from './setup';

export function draughtsPieceSvg(color: DraughtsPiece['color']): string {
  return `<svg class="piece ${color}" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="40"/><circle cx="50" cy="50" r="26"/></svg>`;
}
