/** Which bottom corner of the board is a dark square. */
export type Orientation = 'dark-bottom-left' | 'dark-bottom-right';

/** Row 0 is the top row and column 0 the left column, as seen on screen. */
export interface Square {
  readonly row: number;
  readonly col: number;
}

/** What the board needs to draw a piece. It knows nothing else about it. */
export interface BoardPiece extends Square {
  readonly svg: string;
  readonly label: string;
}

/** Ways to mark a square. The board shows them without knowing why they apply. */
export type Mark = 'movable' | 'target' | 'capture' | 'removed' | 'check' | 'last';

export interface MarkedSquare extends Square {
  readonly mark: Mark;
}

/** Everything that can change on a board while it is on screen. */
export interface BoardContent {
  readonly pieces: readonly BoardPiece[];
  readonly selected: Square | null;
  /** A square may have several marks. */
  readonly marks: readonly MarkedSquare[];
  /** The steps just taken, shown as pieces sliding between squares. */
  readonly slides?: readonly { readonly from: Square; readonly to: Square }[];
}
