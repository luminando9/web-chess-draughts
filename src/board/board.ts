import { isDarkSquare, sameSquare, squareName } from './geometry';
import type { BoardContent, BoardPiece, Mark, Orientation, Square } from './types';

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
  /** Turns the board around, which does not change the colour of its corners. */
  readonly setFlipped: (flipped: boolean) => void;
  /** Returns keyboard focus to the last square used. */
  readonly focus: () => void;
}

const MARKS: readonly Mark[] = ['last', 'check', 'movable', 'target', 'capture', 'removed'];
const SLIDE_MS = 180;

function squareClass(size: number, orientation: Orientation, square: Square): string {
  return `square ${isDarkSquare(size, orientation, square) ? 'dark' : 'light'}`;
}

/** A small, purely visual board without interaction. */
export function createBoardPreview(
  size: number,
  orientation: Orientation,
  pieces: readonly BoardPiece[],
): HTMLElement {
  const board = document.createElement('span');
  board.className = 'board';
  board.style.setProperty('--size', String(size));
  board.setAttribute('aria-hidden', 'true');
  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      const cell = document.createElement('span');
      cell.className = squareClass(size, orientation, { row, col });
      cell.innerHTML = pieces.find((piece) => piece.row === row && piece.col === col)?.svg ?? '';
      board.append(cell);
    }
  }
  return board;
}

/** Draws a board and handles clicks and keyboard focus. Contains no game rules. */
export function createBoard(options: BoardOptions): Board {
  const { size, orientation, onActivate } = options;
  const cells: HTMLElement[] = [];
  const rows: HTMLElement[] = [];
  let isFlipped = false;
  const drawnSvg: string[] = [];

  const board = document.createElement('div');
  board.className = 'board';
  board.style.setProperty('--size', String(size));
  board.setAttribute('role', 'grid');
  board.setAttribute('aria-label', options.label);

  function draw({ pieces, selected, marks }: BoardContent): void {
    const indexOf = ({ row, col }: Square) => row * size + col;
    const pieceAt = new Map(pieces.map((piece) => [indexOf(piece), piece]));
    cells.forEach((cell, index) => {
      const square = { row: Math.floor(index / size), col: index % size };
      const piece = pieceAt.get(index);
      const ownMarks = MARKS.filter((mark) => marks.some((marked) => marked.mark === mark && indexOf(marked) === index));
      const svg = piece?.svg ?? '';
      if (drawnSvg[index] !== svg) {
        cell.innerHTML = svg;
        drawnSvg[index] = svg;
      }
      cell.classList.toggle('occupied', piece !== undefined);
      for (const name of MARKS) cell.classList.toggle(name, ownMarks.includes(name));
      const label = [squareName(size, square), piece?.label ?? options.emptyLabel];
      label.push(...ownMarks.map((mark) => options.markLabels[mark]));
      cell.setAttribute('aria-label', label.join(', '));
      if (piece) cell.setAttribute('aria-selected', String(sameSquare(square, selected)));
      else cell.removeAttribute('aria-selected');
    });
  }

  function slide(from: Square, to: Square): void {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const cell = cells[to.row * size + to.col];
    const piece = cell?.querySelector('.piece');
    if (!cell || !piece) return;
    const { width, height } = cell.getBoundingClientRect();
    const sign = isFlipped ? -1 : 1;
    const start = `translate(${sign * (from.col - to.col) * width}px, ${sign * (from.row - to.row) * height}px)`;
    cell.classList.add('sliding');
    const animation = piece.animate([{ transform: start }, { transform: 'none' }], {
      duration: SLIDE_MS,
      easing: 'ease-out',
    });
    const stop = () => cell.classList.remove('sliding');
    animation.addEventListener('finish', stop);
    animation.addEventListener('cancel', stop);
  }

  function update(content: BoardContent): void {
    draw(content);
    for (const { from, to } of content.slides ?? []) slide(from, to);
  }

  function setFlipped(flipped: boolean): void {
    if (flipped === isFlipped) return;
    isFlipped = flipped;
    // Reordering the elements keeps reading order and appearance the same.
    for (const row of rows) row.replaceChildren(...[...row.children].reverse());
    board.replaceChildren(...[...board.children].reverse());
    makeTabStop(bottomLeft());
  }

  const bottomLeft = (): Square => (isFlipped ? { row: 0, col: size - 1 } : { row: size - 1, col: 0 });

  // Only one square is in the tab order; the arrow keys move between squares.
  function makeTabStop(square: Square): void {
    const target = square.row * size + square.col;
    cells.forEach((cell, index) => {
      cell.tabIndex = index === target ? 0 : -1;
    });
  }

  function onKeyDown(event: KeyboardEvent, { row, col }: Square): void {
    if (event.ctrlKey || event.altKey || event.metaKey) return;
    const step = isFlipped ? -1 : 1;
    let next: Square;
    switch (event.key) {
      case 'ArrowUp':
        next = { row: row - step, col };
        break;
      case 'ArrowDown':
        next = { row: row + step, col };
        break;
      case 'ArrowLeft':
        next = { row, col: col - step };
        break;
      case 'ArrowRight':
        next = { row, col: col + step };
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
      cell.className = squareClass(size, orientation, square);
      cell.setAttribute('role', 'gridcell');
      cell.addEventListener('click', () => onActivate(square));
      cell.addEventListener('focus', () => makeTabStop(square));
      cell.addEventListener('keydown', (event) => onKeyDown(event, square));
      cells.push(cell);
      rowElement.append(cell);
    }
    rows.push(rowElement);
    board.append(rowElement);
  }

  makeTabStop(options.content.selected ?? bottomLeft());
  draw(options.content);
  return { element: board, update, setFlipped, focus: () => cells.find((cell) => cell.tabIndex === 0)?.focus() };
}
