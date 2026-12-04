import type { RoomConfig } from '../config/room.schema';
import { walkFloorYAt, type RoomLayout, type Seat } from './layout';

/** Point on the floor plan (y comes from `walkFloorYAt`). */
export type P2 = { x: number; z: number };
export type AisleKind = 'left' | 'centre' | 'right';

export interface Route {
  targetId: string;
  /** Polyline from the front of the seat to just inside the door. */
  points: P2[];
  /** Walking distance in metres (floor plan length; the steps are shallow). */
  distance: number;
  /** Aisle steps climbed or descended on the way (none for a step-free route). */
  steps: number;
}

export interface ExitRoute extends Route {
  front: boolean;
  left: boolean;
}

export interface Logistics {
  aisleSeat: boolean;
  /** People who have to stand up so you can reach the aisle (on the side you'd take). */
  standUp: number;
  /** Empty seats you pass on the way to that aisle. */
  emptyPassed: number;
  aisleIndex: number;
  aisleKind: AisleKind;
  exit: ExitRoute;
  restroom: Route | null;
  /** Rough time to reach the exit, including people getting up. */
  exitSeconds: number;
}

/** Legroom lane, measured forward from the seat centre. */
const LANE_OFFSET = 0.36;
/** The route stops this far inside the room, in front of the door. */
const DOOR_CLEARANCE = 0.4;
/** Unhurried walk in a dim room with steps. */
export const WALK_SPEED = 1.1;
/** Time lost per person who stands up to let you through. */
export const STAND_UP_SECONDS = 1.5;

export const pathLength = (pts: P2[]) =>
  pts.reduce((sum, p, i) => (i ? sum + Math.hypot(p.x - pts[i - 1].x, p.z - pts[i - 1].z) : 0), 0);

/** Seats in the same row and block between `seat` and its aisle on one side. */
export function seatsToAisle(layout: RoomLayout, seat: Seat, towards: 'left' | 'right'): Seat[] {
  return layout.seats.filter(
    (s) =>
      s.rowIndex === seat.rowIndex &&
      s.block === seat.block &&
      (towards === 'left' ? s.number < seat.number : s.number > seat.number),
  );
}

function doorApproach(target: P2, cfg: RoomConfig): P2 {
  const halfW = cfg.room.width / 2;
  if (Math.abs(target.x) >= halfW - 0.05) return { x: target.x - Math.sign(target.x) * DOOR_CLEARANCE, z: target.z };
  if (target.z <= 0.05) return { x: target.x, z: DOOR_CLEARANCE };
  return { x: target.x, z: target.z - DOOR_CLEARANCE };
}

/** Walk from the seat along the row to an aisle, then along the aisle and cross-walks to a door. */
export function routeTo(
  layout: RoomLayout,
  cfg: RoomConfig,
  seat: Seat,
  aisleIndex: number,
  target: P2 & { id: string },
): Route {
  const tier = layout.tiers[seat.rowIndex];
  const rowZ = (tier.zFront + tier.zBack) / 2;
  const c = cfg.seating.curvature;
  // The lane follows the row's curve but never drops off the front of its step.
  const lane = (x: number) => Math.max(tier.zFront + 0.1, rowZ - c * x * x - LANE_OFFSET);
  const aisleX = layout.aisleXs[aisleIndex];

  const pts: P2[] = [{ x: seat.x, z: lane(seat.x) }];
  const passed = layout.seats
    .filter((s) => s.rowIndex === seat.rowIndex && (s.x - seat.x) * (aisleX - s.x) > 0)
    .sort((a, b) => Math.abs(a.x - seat.x) - Math.abs(b.x - seat.x));
  for (const s of passed) pts.push({ x: s.x, z: lane(s.x) });
  pts.push({ x: aisleX, z: lane(aisleX) });

  const door = doorApproach(target, cfg);
  // Walking straight across at the door's depth is only possible in front of or behind the seats.
  const clear = target.z < layout.seatingFrontZ - 0.3 || target.z > layout.seatingBackZ + 0.3;
  if (!clear) {
    const sideIndex = target.x < 0 ? 0 : layout.aisleXs.length - 1;
    const sideX = layout.aisleXs[sideIndex];
    if (sideIndex !== aisleIndex) {
      const crossZ = layout.seatingFrontZ - 0.8;
      pts.push({ x: aisleX, z: crossZ }, { x: sideX, z: crossZ });
    }
    pts.push({ x: sideX, z: door.z });
  } else {
    pts.push({ x: aisleX, z: door.z });
  }
  pts.push(door);

  const points = pts.filter((p, i) => i === 0 || Math.hypot(p.x - pts[i - 1].x, p.z - pts[i - 1].z) > 1e-3);
  return { targetId: target.id, points, distance: pathLength(points), steps: countSteps(layout, points) };
}

/** Steps along a route: every change of floor height, in units of one aisle step. */
export function countSteps(layout: RoomLayout, points: P2[]): number {
  const tierRise = layout.tiers.length > 1 ? layout.tiers[1].floorY - layout.tiers[0].floorY : 0;
  const rise = tierRise / layout.stepsPerRow;
  if (rise <= 0) return 0;
  let steps = 0;
  let prev: number | null = null;
  // Treads are a fraction of a metre deep; 5 cm samples can't jump over one.
  for (const p of samplePath(points, 0.05)) {
    const y = walkFloorYAt(layout, p.x, p.z);
    if (prev !== null) steps += Math.round(Math.abs(y - prev) / rise);
    prev = y;
  }
  return steps;
}

function nearest(routes: Route[]): Route | null {
  return routes.reduce<Route | null>((best, r) => (!best || r.distance < best.distance ? r : best), null);
}

/**
 * Getting in and out of a seat: who has to stand up, which aisle and door to use,
 * and how far the exit and the restrooms are.
 */
export function logistics(layout: RoomLayout, cfg: RoomConfig, seat: Seat, occupied: Set<number>): Logistics {
  const options = (['left', 'right'] as const).map((side) => {
    const between = seatsToAisle(layout, seat, side);
    const people = between.filter((s) => occupied.has(s.index)).length;
    const aisleIndex = seat.block + (side === 'left' ? 0 : 1);
    const exit = nearest(cfg.exits.map((e) => routeTo(layout, cfg, seat, aisleIndex, e)))!;
    return { people, empty: between.length - people, aisleIndex, exit };
  });
  // Disturb as few people as possible; if equal, take the shorter way out.
  options.sort((a, b) => a.people - b.people || a.exit.distance - b.exit.distance);
  const best = options[0];

  const exitCfg = cfg.exits.find((e) => e.id === best.exit.targetId)!;
  const restroom = nearest(cfg.restrooms.map((r) => routeTo(layout, cfg, seat, best.aisleIndex, r)));
  const last = layout.aisleXs.length - 1;

  return {
    aisleSeat: seat.aisleSeat,
    standUp: best.people,
    emptyPassed: best.empty,
    aisleIndex: best.aisleIndex,
    aisleKind: best.aisleIndex === 0 ? 'left' : best.aisleIndex === last ? 'right' : 'centre',
    exit: { ...best.exit, front: exitCfg.z < layout.seatingFrontZ, left: exitCfg.x < 0 },
    restroom,
    exitSeconds: Math.round(best.exit.distance / WALK_SPEED + best.people * STAND_UP_SECONDS),
  };
}

/** Evenly spaced points along a polyline, with the distance travelled to each (for floor lights). */
export function samplePath(points: P2[], spacing: number): { x: number; z: number; d: number }[] {
  const out: { x: number; z: number; d: number }[] = [];
  let travelled = 0;
  let next = 0;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    while (next <= travelled + len) {
      const t = len ? (next - travelled) / len : 0;
      out.push({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, d: next });
      next += spacing;
    }
    travelled += len;
  }
  return out;
}
