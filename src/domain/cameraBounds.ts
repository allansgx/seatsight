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
  ceiling: 0.4,
  /**
   * Above the floor under the camera: well over the heads seated there (~1.3 m), so a low orbit
   * behind the seats still looks down over the rows instead of into the backrests.
   */
  aboveFloor: 2.4,
} as const;

/**
 * Where an orbiting camera may stand: `eye` pulled back along its line to `target` until it is
 * inside the room, then lifted clear of the stepped floor. Pulling along the line keeps the
 * direction the user dragged to, so the camera slides along the walls instead of stopping.
 */
export function keepInRoom(room: RoomSize, layout: RoomLayout, target: Vec3, eye: Vec3): Vec3 {
  const c = ORBIT_CLEARANCE;
  const lo = { x: -room.width / 2 + c.wall, y: -Infinity, z: c.front };
  const hi = { x: room.width / 2 - c.wall, y: room.height - c.ceiling, z: room.depth - c.back };

  let t = 1;
  for (const k of ['x', 'y', 'z'] as const) {
    const d = eye[k] - target[k];
    if (eye[k] > hi[k] && d > 0) t = Math.min(t, (hi[k] - target[k]) / d);
    if (eye[k] < lo[k] && d < 0) t = Math.min(t, (lo[k] - target[k]) / d);
  }
  t = Math.max(0, t);
  const clamp = (v: number, k: 'x' | 'y' | 'z') => Math.min(hi[k], Math.max(lo[k], v));
  // A target outside the box (it shouldn't be) still leaves the camera inside.
  const along = (k: 'x' | 'y' | 'z') => (t >= 1 ? eye[k] : target[k] + (eye[k] - target[k]) * t);
  const p = { x: clamp(along('x'), 'x'), y: clamp(along('y'), 'y'), z: clamp(along('z'), 'z') };
  p.y = Math.min(hi.y, Math.max(p.y, floorYAt(layout, p.z) + c.aboveFloor));
  return p;
}
