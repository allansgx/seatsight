import type { RoomConfig } from '../config/room.schema';
import type { Blocker } from './body';
import type { RoomLayout, Seat, Vec3 } from './layout';

export interface Occlusion {
  /** Share of the screen area hidden, 0..1. */
  blocked: number;
  /** Share of the bottom 20% of the screen (where subtitles live) hidden, 0..1. */
  subtitleBlocked: number;
  /** Per-sample hit mask, row-major, row 0 = bottom of the screen (1 = hidden). */
  mask: Uint8Array;
  nx: number;
  ny: number;
}

/** The seat directly ahead: previous row, closest in x (rows may differ in length). */
export function seatInFront(layout: RoomLayout, seat: Seat): Seat | null {
  if (seat.rowIndex === 0) return null;
  let best: Seat | null = null;
  for (const s of layout.seats) {
    if (s.rowIndex !== seat.rowIndex - 1) continue;
    if (!best || Math.abs(s.x - seat.x) < Math.abs(best.x - seat.x)) best = s;
  }
  // Behind an aisle there is nobody directly in front.
  if (best && Math.abs(best.x - seat.x) > 0.45) return null;
  return best;
}

/** Same seat ahead, but on our floor level: what a flat (non-stadium) room would give. */
export function withoutRake(front: Seat, ours: Seat): Seat {
  return { ...front, floorY: ours.floorY };
}

/** Does the segment eye→p (t in [0,1]) hit the blocker? */
function hits(eye: Vec3, p: Vec3, b: Blocker): boolean {
  const dx = p.x - eye.x;
  const dy = p.y - eye.y;
  const dz = p.z - eye.z;
  if (b.kind === 'sphere') {
    const ox = eye.x - b.c.x;
    const oy = eye.y - b.c.y;
    const oz = eye.z - b.c.z;
    const a = dx * dx + dy * dy + dz * dz;
    const hb = ox * dx + oy * dy + oz * dz;
    const c = ox * ox + oy * oy + oz * oz - b.r * b.r;
    const disc = hb * hb - a * c;
    if (disc < 0) return false;
    const sq = Math.sqrt(disc);
    const t1 = (-hb - sq) / a;
    const t2 = (-hb + sq) / a;
    return t2 > 0 && t1 < 1;
  }
  // Vertical cylinder: intersect in the xz plane, then check the y range of the overlap.
  const ox = eye.x - b.x;
  const oz = eye.z - b.z;
  const a = dx * dx + dz * dz;
  if (a < 1e-12) return false;
  const hb = ox * dx + oz * dz;
  const c = ox * ox + oz * oz - b.r * b.r;
  const disc = hb * hb - a * c;
  if (disc < 0) return false;
  const sq = Math.sqrt(disc);
  const t1 = Math.max(0, (-hb - sq) / a);
  const t2 = Math.min(1, (-hb + sq) / a);
  if (t1 >= t2) return false;
  const ya = eye.y + dy * t1;
  const yb = eye.y + dy * t2;
  return Math.max(ya, yb) >= b.y0 && Math.min(ya, yb) <= b.y1;
}

/**
 * Samples a grid over the screen and casts a ray from the eye to every sample.
 * Accounts for the rake automatically, since positions include each row's floor height.
 */
export function screenOcclusion(
  eye: Vec3,
  blockers: Blocker[],
  screen: RoomConfig['screen'],
  grid = { nx: 64, ny: 28 },
): Occlusion {
  let blocked = 0;
  let subBlocked = 0;
  let subTotal = 0;
  const mask = new Uint8Array(grid.nx * grid.ny);
  const subRows = Math.max(1, Math.round(grid.ny * 0.2));
  for (let j = 0; j < grid.ny; j++) {
    const y = screen.bottomHeight + ((j + 0.5) / grid.ny) * screen.height;
    for (let i = 0; i < grid.nx; i++) {
      const x = -screen.width / 2 + ((i + 0.5) / grid.nx) * screen.width;
      const p = { x, y, z: 0 };
      const hit = blockers.some((b) => hits(eye, p, b));
      if (hit) {
        blocked++;
        mask[j * grid.nx + i] = 1;
      }
      if (j < subRows) {
        subTotal++;
        if (hit) subBlocked++;
      }
    }
  }
  return { blocked: blocked / (grid.nx * grid.ny), subtitleBlocked: subBlocked / subTotal, mask, nx: grid.nx, ny: grid.ny };
}
