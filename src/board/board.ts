import { isDarkSquare, sameSquare, squareName } from './geometry';
import type { BoardPiece, Orientation, Square } from './types';

export interface BoardOptions {
  readonly size: number;
  readonly orientation: Orientation;
  readonly pieces: readonly BoardPiece[];
  readonly label: string;
  readonly emptyLabel: string;
  readonly selected: Square | null;
  readonly onSelect: (square: Square | null) => void;
}

/** Draws a board and handles highlighting and keyboard focus. Contains no game rules. */
export function createBoard(options: BoardOptions): HTMLElement {
  const { size, orientation, pieces, onSelect } = options;
  let selected = options.selected;
  const cells: HTMLElement[] = [];
  const pieceAt = new Map(pieces.map((piece) => [piece.row * size + piece.col, piece]));

  const board = document.createElement('div');
  board.className = 'board';
  board.style.setProperty('--size', String(size));
  board.setAttribute('role', 'grid');
  board.setAttribute('aria-label', options.label);

  function paintSelection(): void {
    for (const index of pieceAt.keys()) {
      const square = { row: Math.floor(index / size), col: index % size };
      cells[index]?.setAttribute('aria-selected', String(sameSquare(square, selected)));
    }
  }

  function toggle(square: Square): void {
    if (!pieceAt.has(square.row * size + square.col)) return;
    selected = sameSquare(square, selected) ? null : square;
    paintSelection();
    onSelect(selected);
  }

  // Only one square is in the tab order; the arrow keys move between squares.
  function makeTabStop(square: Square): void {
    const target = square.row * size + square.col;
    cells.forEach((cell, index) => {
      cell.tabIndex = index === target ? 0 : -1;
    });
  }

  function onKeyDown(event: KeyboardEvent, { row, col }: Square): void {
    if (event.ctrlKey || event.altKey || event.metaKey) return;
    let next: Square;
    switch (event.key) {
      case 'ArrowUp':
        next = { row: row - 1, col };
        break;
      case 'ArrowDown':
        next = { row: row + 1, col };
        break;
      case 'ArrowLeft':
        next = { row, col: col - 1 };
        break;
      case 'ArrowRight':
        next = { row, col: col + 1 };
        break;
      case 'Enter':
      case ' ':
        event.preventDefault();
        if (!event.repeat) toggle({ row, col });
        return;
      default:
        return;
    }
    event.preventDefault();
    if (next.row < 0 || next.row >= size || next.col < 0 || next.col >= size) return;
    cells[next.row * size + next.col]?.focus();
  }

  for (let row = 0; row < size; row++) {
    const rowElement = document.createElement('div');
    rowElement.className = 'board-row';
    rowElement.setAttribute('role', 'row');
    for (let col = 0; col < size; col++) {
      const square = { row, col };
      const piece = pieceAt.get(row * size + col);
      const cell = document.createElement('div');
      cell.className = `square ${isDarkSquare(size, orientation, square) ? 'dark' : 'light'}`;
      cell.setAttribute('role', 'gridcell');
      cell.setAttribute('aria-label', `${squareName(size, square)}, ${piece?.label ?? options.emptyLabel}`);
      if (piece) {
        cell.classList.add('occupied');
        cell.innerHTML = piece.svg;
      }
      cell.addEventListener('click', () => toggle(square));
      cell.addEventListener('focus', () => makeTabStop(square));
      cell.addEventListener('keydown', (event) => onKeyDown(event, square));
      cells.push(cell);
      rowElement.append(cell);
    }
    board.append(rowElement);
  }

  makeTabStop(selected ?? { row: size - 1, col: 0 });
  paintSelection();
  return board;
}
