import { describe, expect, it } from 'vitest';
import { room4 } from '../../config/room.schema';
import { buildLayout, floorYAt } from '../layout';
import { ORBIT_CLEARANCE, keepInRoom, reachTowards, rideWalls } from '../cameraBounds';

const layout = buildLayout(room4);
const room = room4.room;
const target = { x: 0.6, y: 2.4, z: 10.6 }; // the room view's pivot

describe('keepInRoom', () => {
  it('leaves a camera that is already inside where it is', () => {
    const eye = { x: -7.9, y: 9.0, z: 2.4 };
    expect(keepInRoom(room, layout, target, eye)).toEqual(eye);
  });

  it('never goes behind the screen wall, and keeps the direction of the drag', () => {
    const eye = { x: 0.6, y: 7, z: -3 };
    const p = keepInRoom(room, layout, target, eye);
    expect(p.z).toBeCloseTo(ORBIT_CLEARANCE.front, 6);
    expect(p.x).toBeCloseTo(0.6, 6);
    // Still on the line from the pivot to where the user dragged.
    const along = (p.z - target.z) / (eye.z - target.z);
    expect(p.y).toBeCloseTo(target.y + (eye.y - target.y) * along, 6);
  });

  it('stays in front of the back wall and the side walls', () => {
    const back = keepInRoom(room, layout, target, { x: 0.6, y: 9, z: 24 });
    expect(back.z).toBeLessThanOrEqual(room.depth - ORBIT_CLEARANCE.back + 1e-9);
    const side = keepInRoom(room, layout, target, { x: 14, y: 6, z: 10.6 });
    expect(side.x).toBeCloseTo(room.width / 2 - ORBIT_CLEARANCE.wall, 6);
  });

  it('stays under the ceiling', () => {
    const p = keepInRoom(room, layout, target, { x: 0.6, y: 20, z: 10.6 });
    expect(p.y).toBeCloseTo(room.height - ORBIT_CLEARANCE.ceiling, 6);
  });

  it('lifts a low camera behind the seats clear of the top tier', () => {
    const p = keepInRoom(room, layout, target, { x: 0.6, y: 2, z: 16 });
    expect(p.y).toBeCloseTo(floorYAt(layout, 16) + ORBIT_CLEARANCE.aboveFloor, 6);
  });
});

describe('rideWalls', () => {
  const { width, depth, height } = room;
  const c = ORBIT_CLEARANCE;
  const onAWall = (p: { x: number; y: number; z: number }) =>
    [Math.abs(p.x) - (width / 2 - c.wall), p.z - c.front, depth - c.back - p.z, height - c.ceiling - p.y].some(
      (gap) => Math.abs(gap) < 1e-6,
    );

  it('goes out to the wall in the direction of the drag, however close the camera was', () => {
    // Straight at the screen, a little up, from among the front rows: out to the screen wall.
    const p = rideWalls(room, layout, target, { x: 0.6, y: 3, z: 8 });
    expect(p.z).toBeCloseTo(c.front, 6);
    expect(p.x).toBeCloseTo(0.6, 6);
  });

  it('stays on the walls all the way round', () => {
    for (let a = 0; a < 2 * Math.PI; a += Math.PI / 12) {
      const eye = { x: target.x + Math.sin(a) * 3, y: target.y + 2, z: target.z + Math.cos(a) * 3 };
      const p = rideWalls(room, layout, target, eye);
      expect(onAWall(p)).toBe(true);
      expect(p.y).toBeGreaterThanOrEqual(floorYAt(layout, p.z) + c.aboveFloor - 1e-9);
    }
  });

  it('opens out when it turns from the back to the screen, where there is more room', () => {
    expect(reachTowards(room, target, { x: 0, y: 0, z: -1 })).toBeGreaterThan(reachTowards(room, target, { x: 0, y: 0, z: 1 }));
    const dist = (p: { x: number; y: number; z: number }) => Math.hypot(p.x - target.x, p.y - target.y, p.z - target.z);
    const back = rideWalls(room, layout, target, { x: 0.6, y: 3, z: 12 });
    const front = rideWalls(room, layout, target, { x: 0.6, y: 3, z: 9.2 });
    expect(dist(front)).toBeGreaterThan(dist(back));
  });

  it('leaves a camera that is already on the walls where it is, even lifted off the floor', () => {
    const a = rideWalls(room, layout, target, { x: -3, y: 2.5, z: 16 }); // low at the back: lifted
    expect(a.y).toBeCloseTo(floorYAt(layout, a.z) + c.aboveFloor, 6);
    const b = rideWalls(room, layout, target, a);
    expect(b.x).toBeCloseTo(a.x, 9);
    expect(b.y).toBeCloseTo(a.y, 9);
    expect(b.z).toBeCloseTo(a.z, 9);
  });
});
