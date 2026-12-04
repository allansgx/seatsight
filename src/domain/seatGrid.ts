import type { RoomLayout, Seat } from './layout';

/** Keyboard moves in the 2D seat map (ARIA grid pattern). */
export type GridMove =
  | 'left'
  | 'right'
  | 'up' // towards the screen
  | 'down'
  | 'rowStart'
  | 'rowEnd'
  | 'first' // first seat of the front row
  | 'last' // last seat of the back row
  | 'frontRow' // same position, front row
  | 'backRow';

/** Seats grouped by row (front first), each row ordered left to right. */
export function seatRows(layout: RoomLayout): Seat[][] {
  const rows: Seat[][] = layout.rowLabels.map(() => []);
  for (const s of layout.seats) rows[s.rowIndex].push(s);
  for (const r of rows) r.sort((a, b) => a.number - b.number);
  return rows;
}

/** The seat in `row` closest to x: rows can differ in length and curve, so match by position, not by number. */
function nearest(row: Seat[], x: number): Seat {
  let best = row[0];
  for (const s of row) if (Math.abs(s.x - x) < Math.abs(best.x - x)) best = s;
  return best;
}

/** Index of the seat a key moves to. Edges stop rather than wrap, as the grid pattern recommends. */
export function moveInGrid(rows: Seat[][], from: Seat, move: GridMove): number {
  const row = rows[from.rowIndex];
  const col = row.indexOf(from);
  switch (move) {
    case 'left':
      return row[Math.max(0, col - 1)].index;
    case 'right':
      return row[Math.min(row.length - 1, col + 1)].index;
    case 'up':
      return from.rowIndex === 0 ? from.index : nearest(rows[from.rowIndex - 1], from.x).index;
    case 'down':
      return from.rowIndex === rows.length - 1 ? from.index : nearest(rows[from.rowIndex + 1], from.x).index;
    case 'rowStart':
      return row[0].index;
    case 'rowEnd':
      return row[row.length - 1].index;
    case 'first':
      return rows[0][0].index;
    case 'last': {
      const back = rows[rows.length - 1];
      return back[back.length - 1].index;
    }
    case 'frontRow':
      return nearest(rows[0], from.x).index;
    case 'backRow':
      return nearest(rows[rows.length - 1], from.x).index;
  }
}

/** Maps a key press to a grid move, or null when the grid should ignore it. */
export function gridMoveForKey(key: string, ctrl: boolean): GridMove | null {
  switch (key) {
    case 'ArrowLeft':
      return 'left';
    case 'ArrowRight':
      return 'right';
    case 'ArrowUp':
      return 'up';
    case 'ArrowDown':
      return 'down';
    case 'Home':
      return ctrl ? 'first' : 'rowStart';
    case 'End':
      return ctrl ? 'last' : 'rowEnd';
    case 'PageUp':
      return 'frontRow';
    case 'PageDown':
      return 'backRow';
    default:
      return null;
  }
}
