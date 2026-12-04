import type { HeatLayer, HeatMap } from './heatmap';
import type { RoomLayout, Seat } from './layout';
import { seatsToAisle } from './logistics';

export const MAX_PARTY = 6;

export interface GroupPlan {
  /** Seat indices, left to right. */
  seats: number[];
  /** Overall rating, 0..100. */
  score: number;
  /** Mean view score of the group's seats, and the worst one. */
  view: number;
  worstView: number;
  /** Mean share of the subtitle band a tall person in front would hide. */
  subtitles: number;
  /** Mean sound score, 0..1. */
  sound: number;
  /** People who stand up for the whole group to reach the aisle (best side). */
  standUp: number;
}

export type SeatMaps = Record<HeatLayer, HeatMap>;

/** How much each measure counts towards a group's rating (they add up to 1). */
export const GROUP_WEIGHTS = { view: 0.55, tall: 0.2, sound: 0.15, access: 0.1 } as const;
/** Standing up this many people (or more) costs the whole access share. */
const STAND_UP_ZERO = 4;

/** Seats of each row and block between aisles, left to right: runs of neighbours never cross an aisle. */
function seatRuns(layout: RoomLayout): Seat[][] {
  const runs = new Map<string, Seat[]>();
  for (const s of layout.seats) {
    const key = `${s.rowIndex}:${s.block}`;
    const run = runs.get(key) ?? [];
    run.push(s);
    runs.set(key, run);
  }
  return [...runs.values()].map((run) => run.sort((a, b) => a.number - b.number));
}

/** Every set of `size` free seats side by side (same row, no aisle in between), left to right. */
export function groupBlocks(layout: RoomLayout, occupied: Set<number>, size: number): number[][] {
  const out: number[][] = [];
  for (const run of seatRuns(layout)) {
    for (let i = 0; i + size <= run.length; i++) {
      const block = run.slice(i, i + size);
      if (block.every((s) => !occupied.has(s.index))) out.push(block.map((s) => s.index));
    }
  }
  return out;
}

/** The fewest people the group disturbs on its way to an aisle, from either end of the block. */
export function groupStandUp(layout: RoomLayout, seats: number[], occupied: Set<number>): number {
  const first = layout.seats[seats[0]];
  const last = layout.seats[seats[seats.length - 1]];
  const count = (list: Seat[]) => list.filter((s) => occupied.has(s.index)).length;
  return Math.min(count(seatsToAisle(layout, first, 'left')), count(seatsToAisle(layout, last, 'right')));
}

const mean = (seats: number[], values: Float32Array) => seats.reduce((sum, i) => sum + values[i], 0) / seats.length;

/**
 * Rates a block of seats for a group: mostly the view, then the risk of a tall person in front,
 * the sound and how many people have to stand up. The worst view in the group pulls the rating
 * down, so nobody gets stuck with a bad seat for the others' sake.
 */
export function rateGroup(layout: RoomLayout, seats: number[], maps: SeatMaps, occupied: Set<number>): GroupPlan {
  const standUp = groupStandUp(layout, seats, occupied);
  const worstT = Math.min(...seats.map((i) => maps.view.t[i]));
  const raw =
    GROUP_WEIGHTS.view * mean(seats, maps.view.t) +
    GROUP_WEIGHTS.tall * mean(seats, maps.tall.t) +
    GROUP_WEIGHTS.sound * mean(seats, maps.sound.t) +
    GROUP_WEIGHTS.access * (1 - Math.min(1, standUp / STAND_UP_ZERO));
  return {
    seats,
    score: 100 * raw * (0.8 + 0.2 * worstT),
    view: mean(seats, maps.view.value),
    worstView: Math.min(...seats.map((i) => maps.view.value[i])),
    subtitles: mean(seats, maps.tall.value),
    sound: mean(seats, maps.sound.value),
    standUp,
  };
}

/** Best first; equal ratings go to the block nearer the centre line. */
function byRating(layout: RoomLayout) {
  const offCentre = (p: GroupPlan) => Math.abs(p.seats.reduce((sum, i) => sum + layout.seats[i].x, 0) / p.seats.length);
  return (a: GroupPlan, b: GroupPlan) => b.score - a.score || offCentre(a) - offCentre(b);
}

/** The `count` best blocks for a group of `size`, never overlapping each other. */
export function suggestGroups(
  layout: RoomLayout,
  occupied: Set<number>,
  size: number,
  maps: SeatMaps,
  count = 3,
): GroupPlan[] {
  const plans = groupBlocks(layout, occupied, size)
    .map((seats) => rateGroup(layout, seats, maps, occupied))
    .sort(byRating(layout));
  const used = new Set<number>();
  const out: GroupPlan[] = [];
  for (const p of plans) {
    if (p.seats.some((i) => used.has(i))) continue;
    out.push(p);
    p.seats.forEach((i) => used.add(i));
    if (out.length === count) break;
  }
  return out;
}

/** The best block for a group of `size` that includes `seat` (where the user clicked), or null. */
export function groupAround(
  layout: RoomLayout,
  occupied: Set<number>,
  size: number,
  maps: SeatMaps,
  seat: number,
): GroupPlan | null {
  const plans = groupBlocks(layout, occupied, size)
    .filter((b) => b.includes(seat))
    .map((seats) => rateGroup(layout, seats, maps, occupied))
    .sort(byRating(layout));
  return plans[0] ?? null;
}

/** Where "you" sit inside the group: the middle seat (left of centre for even groups). */
export const groupAnchor = (seats: number[]) => seats[Math.floor((seats.length - 1) / 2)];
