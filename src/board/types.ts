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
