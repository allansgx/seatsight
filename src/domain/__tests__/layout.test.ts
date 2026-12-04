import { describe, expect, it } from 'vitest';
import { room4, parseRoom } from '../../config/room.schema';
import { buildLayout, eyePosition, seatedEyeHeight } from '../layout';
import { viewGeometry } from '../viewGeometry';
import { arrivalRanks, occupiedSet } from '../occupancy';

const layout = buildLayout(room4);

describe('buildLayout', () => {
  it('creates every seat with a unique id', () => {
    expect(layout.seats).toHaveLength(8 * 14);
    expect(layout.byId.size).toBe(layout.seats.length);
    expect(layout.byId.get('F3')).toMatchObject({ row: 'F', number: 3, rowIndex: 5 });
  });

  it('centres rows on the screen axis and respects the aisle', () => {
    const a1 = layout.byId.get('A1')!;
    const a14 = layout.byId.get('A14')!;
    expect(a1.x).toBeCloseTo(-a14.x, 6);
    const a7 = layout.byId.get('A7')!;
    const a8 = layout.byId.get('A8')!;
    expect(a8.x - a7.x).toBeCloseTo(room4.seating.seatPitch + 1.3, 6);
  });

  it('raises each row by the rake', () => {
    expect(layout.byId.get('B1')!.floorY - layout.byId.get('A1')!.floorY).toBeCloseTo(room4.seating.rake);
  });

  it('bends rows towards the screen and turns edge seats inwards', () => {
    const mid = layout.byId.get('D7')!;
    const edge = layout.byId.get('D14')!;
    expect(edge.z).toBeLessThan(mid.z);
    expect(edge.yaw).toBeGreaterThan(0);
    expect(layout.byId.get('D1')!.yaw).toBeLessThan(0);
  });

  it('flags aisle and accessible seats', () => {
    expect(layout.byId.get('C7')!.aisleSeat).toBe(true);
    expect(layout.byId.get('C8')!.aisleSeat).toBe(true);
    expect(layout.byId.get('C4')!.aisleSeat).toBe(false);
    expect(layout.byId.get('H1')!.pwd).toBe(true);
    expect(layout.byId.get('A1')!.pwd).toBe(false);
  });

  it('puts the eye above the seat', () => {
    const s = layout.byId.get('E5')!;
    expect(eyePosition(s).y).toBeGreaterThan(s.floorY + 1);
  });

  it('raises the eyes with the viewer height, keeping the cushion fixed', () => {
    expect(seatedEyeHeight(175)).toBeCloseTo(1.15, 6);
    expect(seatedEyeHeight(140)).toBeLessThan(seatedEyeHeight(175));
    expect(seatedEyeHeight(210)).toBeGreaterThan(seatedEyeHeight(175));
    // 35 cm of body height moves the seated eyes by much less than 35 cm.
    expect(seatedEyeHeight(210) - seatedEyeHeight(175)).toBeLessThan(0.2);
    const s = layout.byId.get('E5')!;
    expect(eyePosition(s, 150).y).toBeCloseTo(s.floorY + seatedEyeHeight(150), 6);
  });

  it('rejects broken configs', () => {
    expect(() => parseRoom({ ...room4, rows: [] })).toThrow();
  });
});

describe('viewGeometry', () => {
  it('shrinks the screen angle with distance', () => {
    const a = viewGeometry(layout.byId.get('A7')!, room4);
    const h = viewGeometry(layout.byId.get('H7')!, room4);
    expect(a.horizontalFov).toBeGreaterThan(h.horizontalFov);
    expect(a.distance).toBeLessThan(h.distance);
    expect(a.neckPitch).toBeGreaterThan(h.neckPitch);
  });

  it('is symmetric left/right', () => {
    const l = viewGeometry(layout.byId.get('E1')!, room4);
    const r = viewGeometry(layout.byId.get('E14')!, room4);
    expect(l.horizontalFov).toBeCloseTo(r.horizontalFov, 6);
    expect(l.offAxis).toBeCloseTo(-r.offAxis, 6);
    expect(l.offAxis).toBeGreaterThan(0); // the screen is to the right of a left seat
  });
});

describe('occupancy', () => {
  const ranks = arrivalRanks(layout.seats, 42);

  it('is deterministic for a seed', () => {
    expect(Array.from(arrivalRanks(layout.seats, 42))).toEqual(Array.from(ranks));
  });

  it('maps the level to the share of taken seats', () => {
    expect(occupiedSet(ranks, 0, null).size).toBe(0);
    expect(occupiedSet(ranks, 1, null).size).toBe(layout.seats.length);
    expect(occupiedSet(ranks, 0.5, null).size).toBe(layout.seats.length / 2);
  });

  it('fills monotonically and never takes your seat', () => {
    const low = occupiedSet(ranks, 0.3, 10);
    const high = occupiedSet(ranks, 0.7, 10);
    for (const i of low) expect(high.has(i)).toBe(true);
    expect(occupiedSet(ranks, 1, 10).has(10)).toBe(false);
  });
});
