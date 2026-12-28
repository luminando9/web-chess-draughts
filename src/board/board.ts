import { isDarkSquare, sameSquare, squareName } from './geometry';
import type { BoardContent, Mark, Orientation, Square } from './types';

export interface BoardOptions {
  readonly size: number;
  readonly orientation: Orientation;
  readonly label: string;
  readonly emptyLabel: string;
  readonly markLabels: Readonly<Record<Mark, string>>;
  readonly content: BoardContent;
  /** Called when a square is clicked or activated with the keyboard. */
  readonly onActivate: (square: Square) => void;
}

export interface Board {
  readonly element: HTMLElement;
  /** Redraws in place, so that keyboard focus is not lost. */
  readonly update: (content: BoardContent) => void;
}

const MARKS: readonly Mark[] = ['movable', 'target', 'removed'];

/** Draws a board and handles clicks and keyboard focus. Contains no game rules. */
export function createBoard(options: BoardOptions): Board {
  const { size, orientation, onActivate } = options;
  const cells: HTMLElement[] = [];
  const drawnSvg: string[] = [];

  const board = document.createElement('div');
  board.className = 'board';
  board.style.setProperty('--size', String(size));
  board.setAttribute('role', 'grid');
  board.setAttribute('aria-label', options.label);

  function update({ pieces, selected, marks }: BoardContent): void {
    const indexOf = ({ row, col }: Square) => row * size + col;
    const pieceAt = new Map(pieces.map((piece) => [indexOf(piece), piece]));
    const markAt = new Map(marks.map((marked) => [indexOf(marked), marked.mark]));
    cells.forEach((cell, index) => {
      const square = { row: Math.floor(index / size), col: index % size };
      const piece = pieceAt.get(index);
      const mark = markAt.get(index);
      const svg = piece?.svg ?? '';
      if (drawnSvg[index] !== svg) {
        cell.innerHTML = svg;
        drawnSvg[index] = svg;
      }
      cell.classList.toggle('occupied', piece !== undefined);
      for (const name of MARKS) cell.classList.toggle(name, name === mark);
      const label = [squareName(size, square), piece?.label ?? options.emptyLabel];
      if (mark) label.push(options.markLabels[mark]);
      cell.setAttribute('aria-label', label.join(', '));
      if (piece) cell.setAttribute('aria-selected', String(sameSquare(square, selected)));
      else cell.removeAttribute('aria-selected');
    });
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
        if (!event.repeat) onActivate({ row, col });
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
      const cell = document.createElement('div');
      cell.className = `square ${isDarkSquare(size, orientation, square) ? 'dark' : 'light'}`;
      cell.setAttribute('role', 'gridcell');
      cell.addEventListener('click', () => onActivate(square));
      cell.addEventListener('focus', () => makeTabStop(square));
      cell.addEventListener('keydown', (event) => onKeyDown(event, square));
      cells.push(cell);
      rowElement.append(cell);
    }
    board.append(rowElement);
  }

  makeTabStop(options.content.selected ?? { row: size - 1, col: 0 });
  update(options.content);
  return { element: board, update };
}
