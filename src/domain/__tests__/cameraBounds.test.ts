import { describe, expect, it } from 'vitest';
import { room4 } from '../../config/room.schema';
import { buildLayout, floorYAt } from '../layout';
import { ORBIT_CLEARANCE, keepInRoom } from '../cameraBounds';

const layout = buildLayout(room4);
const room = room4.room;
const target = { x: 0.6, y: 2.4, z: 10.6 }; // the room view's pivot

describe('keepInRoom', () => {
  it('leaves a camera that is already inside where it is', () => {
    const eye = { x: -7.9, y: 9.0, z: 2.4 }; // the room view's starting pose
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
