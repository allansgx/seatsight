import { floorYAt, type RoomLayout, type Vec3 } from './layout';

export type RoomSize = { width: number; depth: number; height: number };

/**
 * How close the orbiting camera may come to the room (metres). The walls are drawn single-sided,
 * and behind the screen wall there is only the back of the screen: outside, the picture is lost.
 */
export const ORBIT_CLEARANCE = {
  wall: 0.7, // side walls, clear of the angled panels
  front: 0.8, // screen wall, clear of the curtains
  back: 0.4,
  ceiling: 0.7, // clear of the ceiling beams
  /**
   * Above the floor under the camera: just over the heads seated there (~1.3 m), like standing
   * at the back of the room, low enough to look across the rows at the screen.
   */
  aboveFloor: 1.5,
} as const;

const AXES = ['x', 'y', 'z'] as const;
type Axis = (typeof AXES)[number];

/** The box the camera may stand in: the room, clear of the walls, the screen and the ceiling. */
function cameraBox(room: RoomSize) {
  const c = ORBIT_CLEARANCE;
  return {
    lo: { x: -room.width / 2 + c.wall, y: -Infinity, z: c.front },
    hi: { x: room.width / 2 - c.wall, y: room.height - c.ceiling, z: room.depth - c.back },
  };
}

/** Lifts `p` clear of the stepped floor under it, never through the ceiling. */
function aboveTheFloor(room: RoomSize, layout: RoomLayout, p: Vec3): Vec3 {
  const top = cameraBox(room).hi.y;
  return { ...p, y: Math.min(top, Math.max(p.y, floorYAt(layout, p.z) + ORBIT_CLEARANCE.aboveFloor)) };
}

/**
 * Where an orbiting camera may stand: `eye` pulled back along its line to `target` until it is
 * inside the room, then lifted clear of the stepped floor. Pulling along the line keeps the
 * direction the user dragged to, so the camera slides along the walls instead of stopping.
 */
export function keepInRoom(room: RoomSize, layout: RoomLayout, target: Vec3, eye: Vec3): Vec3 {
  const { lo, hi } = cameraBox(room);
  let t = 1;
  for (const k of AXES) {
    const d = eye[k] - target[k];
    if (eye[k] > hi[k] && d > 0) t = Math.min(t, (hi[k] - target[k]) / d);
    if (eye[k] < lo[k] && d < 0) t = Math.min(t, (lo[k] - target[k]) / d);
  }
  t = Math.max(0, t);
  const clamp = (v: number, k: Axis) => Math.min(hi[k], Math.max(lo[k], v));
  // A target outside the box (it shouldn't be) still leaves the camera inside.
  const along = (k: Axis) => (t >= 1 ? eye[k] : target[k] + (eye[k] - target[k]) * t);
  return aboveTheFloor(room, layout, { x: clamp(along('x'), 'x'), y: clamp(along('y'), 'y'), z: clamp(along('z'), 'z') });
}

/** How far the room lets the camera go from `from` towards `dir` before a wall, the screen or the ceiling. */
export function reachTowards(room: RoomSize, from: Vec3, dir: Vec3): number {
  const { lo, hi } = cameraBox(room);
  let t = Infinity;
  for (const k of AXES) {
    if (dir[k] > 1e-9) t = Math.min(t, (hi[k] - from[k]) / dir[k]);
    if (dir[k] < -1e-9) t = Math.min(t, (lo[k] - from[k]) / dir[k]);
  }
  return Math.max(0, t);
}

/**
 * The room view rides the walls: whatever way the user turns, the camera stands at the room's
 * edge in that direction (against a wall, in a corner, under the ceiling), clear of the floor, and
 * looks back across the whole room at `target`. It never ends up among the seats, and turning
 * from the back to the screen opens the view out again. Placing a camera that is already there
 * leaves it where it is.
 */
export function rideWalls(room: RoomSize, layout: RoomLayout, target: Vec3, eye: Vec3): Vec3 {
  const d = { x: eye.x - target.x, y: eye.y - target.y, z: eye.z - target.z };
  const n = Math.hypot(d.x, d.y, d.z) || 1;
  const dir = { x: d.x / n, y: d.y / n, z: d.z / n };
  const far = reachTowards(room, target, dir);
  return aboveTheFloor(room, layout, { x: target.x + dir.x * far, y: target.y + dir.y * far, z: target.z + dir.z * far });
}
