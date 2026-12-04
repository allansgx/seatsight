import { describe, expect, it } from 'vitest';
import { room4 } from '../../config/room.schema';
import { buildLayout, floorYAt } from '../layout';
import { logistics, pathLength, routeTo, samplePath, seatsToAisle } from '../logistics';

const layout = buildLayout(room4);
const seat = (id: string) => layout.byId.get(id)!;
const nobody = new Set<number>();
const everyoneBut = (id: string) => new Set(layout.seats.filter((s) => s.id !== id).map((s) => s.index));

describe('aisles and floor', () => {
  it('has a side aisle each side and one between the blocks', () => {
    expect(layout.aisleXs).toHaveLength(3);
    expect(layout.aisleXs[1]).toBeCloseTo(0, 5);
    expect(layout.aisleXs[0]).toBeCloseTo(-layout.aisleXs[2], 5);
    expect(Math.abs(layout.aisleXs[0])).toBeGreaterThan(layout.seatingHalfWidth);
  });

  it('floor is flat in front and stepped under the rows', () => {
    expect(floorYAt(layout, 0)).toBe(0);
    expect(floorYAt(layout, layout.seatingFrontZ - 0.01)).toBe(0);
    expect(floorYAt(layout, seat('C5').z)).toBeCloseTo(2 * room4.seating.rake, 5);
    expect(floorYAt(layout, layout.depth - 0.1)).toBeCloseTo(layout.tiers.at(-1)!.floorY, 5);
  });
});

describe('steps on the way', () => {
  const front = room4.exits.find((e) => e.z < layout.seatingFrontZ)!;
  const back = room4.exits.find((e) => e.z > layout.seatingBackZ - room4.seating.rowPitch)!;

  it('counts two aisle steps for every row you walk down', () => {
    // H is 7 rows above the flat front floor.
    expect(routeTo(layout, room4, seat('H7'), 1, front).steps).toBe(7 * layout.stepsPerRow);
    expect(routeTo(layout, room4, seat('C7'), 1, front).steps).toBe(2 * layout.stepsPerRow);
  });

  it('is step-free from the front row to the front door and along the top tier', () => {
    expect(routeTo(layout, room4, seat('A3'), 0, front).steps).toBe(0);
    expect(routeTo(layout, room4, seat('H14'), 2, back).steps).toBe(0);
  });

  it('reports the steps of the exit it picks', () => {
    const l = logistics(layout, room4, seat('A7'), nobody);
    expect(l.exit.steps).toBe(0);
  });
});

describe('logistics', () => {
  it('counts the seats between you and each aisle', () => {
    expect(seatsToAisle(layout, seat('F3'), 'left').map((s) => s.id)).toEqual(['F1', 'F2']);
    expect(seatsToAisle(layout, seat('F3'), 'right')).toHaveLength(4);
    expect(seatsToAisle(layout, seat('F8'), 'left')).toHaveLength(0);
  });

  it('nobody stands up in an empty room', () => {
    expect(logistics(layout, room4, seat('F3'), nobody).standUp).toBe(0);
  });

  it('a full room picks the side with fewer people', () => {
    const l = logistics(layout, room4, seat('F3'), everyoneBut('F3'));
    expect(l.standUp).toBe(2);
    expect(l.aisleKind).toBe('left');
    const mid = logistics(layout, room4, seat('F5'), everyoneBut('F5'));
    expect(mid.standUp).toBe(2);
    expect(mid.aisleKind).toBe('centre');
  });

  it('aisle seats never disturb anyone', () => {
    for (const id of ['A1', 'D7', 'D8', 'H14']) {
      const l = logistics(layout, room4, seat(id), everyoneBut(id));
      expect(l.aisleSeat).toBe(true);
      expect(l.standUp).toBe(0);
    }
  });

  it('uses the nearest door', () => {
    expect(logistics(layout, room4, seat('A1'), nobody).exit.targetId).toBe('exit-front-left');
    const back = logistics(layout, room4, seat('H14'), nobody);
    expect(back.exit.targetId).toBe('exit-back-right');
    expect(back.exit.front).toBe(false);
    expect(back.exit.left).toBe(false);
    expect(back.restroom!.distance).toBeLessThan(8);
  });

  it('routes start at the seat, end at the door and only change depth in an aisle', () => {
    for (const s of layout.seats) {
      const { exit } = logistics(layout, room4, s, nobody);
      const pts = exit.points;
      expect(pts[0].x).toBeCloseTo(s.x, 5);
      const door = room4.exits.find((e) => e.id === exit.targetId)!;
      const end = pts.at(-1)!;
      expect(Math.hypot(end.x - door.x, end.z - door.z)).toBeLessThan(0.5);
      expect(exit.distance).toBeCloseTo(pathLength(pts), 5);
      for (let i = 1; i < pts.length; i++) {
        const dz = Math.abs(pts[i].z - pts[i - 1].z);
        const inSeats = Math.max(pts[i].z, pts[i - 1].z) > layout.seatingFrontZ - 0.3;
        // A long move in depth through the seating area has to happen in an aisle.
        if (dz > 0.5 && inSeats) expect(layout.aisleXs.some((x) => Math.abs(x - pts[i].x) < 1e-6)).toBe(true);
      }
    }
  });

  it('more people standing up means a slower way out', () => {
    const empty = logistics(layout, room4, seat('F4'), nobody);
    const full = logistics(layout, room4, seat('F4'), everyoneBut('F4'));
    expect(full.exitSeconds).toBeGreaterThan(empty.exitSeconds);
  });
});

describe('samplePath', () => {
  it('spaces lights evenly from the start', () => {
    const pts = [
      { x: 0, z: 0 },
      { x: 3, z: 0 },
      { x: 3, z: 2 },
    ];
    const s = samplePath(pts, 0.5);
    expect(s[0]).toMatchObject({ x: 0, z: 0, d: 0 });
    expect(s).toHaveLength(11);
    expect(s.at(-1)).toMatchObject({ x: 3, z: 2, d: 5 });
  });
});
