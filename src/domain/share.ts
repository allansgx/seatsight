import { MAX_PARTY } from './groups';
import type { RoomLayout } from './layout';

/** Seats named by a shared link, as indices into the layout. */
export interface SharedSeats {
  /** The seat "you" are in. */
  selected: number;
  /** Your group, left to right; just `[selected]` when you come alone. */
  group: number[];
}

/**
 * Reads the seat and group ids of a shared link. Returns null when the seat doesn't exist, so the
 * app falls back to its usual first seat. A group that doesn't make sense (unknown ids, too many
 * people, not side by side in one row, or without your seat) is dropped and you sit alone.
 */
export function resolveShared(layout: RoomLayout, seatId: string | null, groupIds: readonly string[]): SharedSeats | null {
  const seat = seatId ? layout.byId.get(seatId.toUpperCase()) : undefined;
  if (!seat) return null;
  const alone = { selected: seat.index, group: [seat.index] };
  if (groupIds.length < 2) return alone;
  if (groupIds.length > MAX_PARTY) return alone;

  const seats = groupIds.map((id) => layout.byId.get(id.toUpperCase()));
  if (seats.some((s) => !s || s.row !== seat.row)) return alone;
  const sorted = seats.map((s) => s!).sort((a, b) => a.number - b.number);
  const sideBySide = sorted.every((s, i) => i === 0 || s.number === sorted[i - 1].number + 1);
  if (!sideBySide || !sorted.includes(seat)) return alone;
  return { selected: seat.index, group: sorted.map((s) => s.index) };
}
