import { describe, expect, it } from 'vitest';
import { room4 } from '../../config/room.schema';
import { buildLayout } from '../layout';
import { HEAT_LAYERS, heatMap } from '../heatmap';
import { groupAnchor, groupAround, groupBlocks, groupStandUp, rateGroup, suggestGroups, type SeatMaps } from '../groups';
import { occupiedSet } from '../occupancy';

const layout = buildLayout(room4);
const id = (i: number) => layout.seats[i].id;
const idx = (seatId: string) => layout.byId.get(seatId)!.index;
const maps = Object.fromEntries(
  HEAT_LAYERS.map((l) => [l, heatMap(l, layout, room4, { heightCm: 175, tallCm: 195 })]),
) as SeatMaps;
const none = new Set<number>();

describe('groupBlocks', () => {
  it('only returns free seats side by side in one row, never across an aisle', () => {
    const taken = new Set([idx('F5')]);
    for (const block of groupBlocks(layout, taken, 3)) {
      const seats = block.map((i) => layout.seats[i]);
      expect(seats.every((s) => s.rowIndex === seats[0].rowIndex && s.block === seats[0].block)).toBe(true);
      seats.slice(1).forEach((s, k) => expect(s.number).toBe(seats[k].number + 1));
      expect(block).not.toContain(idx('F5'));
    }
  });

  it('finds nothing when the room is full', () => {
    const full = new Set(layout.seats.map((s) => s.index));
    expect(groupBlocks(layout, full, 2)).toHaveLength(0);
  });
});

describe('groupStandUp', () => {
  it('counts the people between the group and the nearer free aisle', () => {
    // Row F, left block: seats 1..7. A group in 3–4 with someone in 1 and 2 on the left, nobody on the right.
    const block = [idx('F3'), idx('F4')];
    const taken = new Set([idx('F1'), idx('F2')]);
    expect(groupStandUp(layout, block, taken)).toBe(0); // the right side (F5–F7) is empty
    taken.add(idx('F6'));
    expect(groupStandUp(layout, block, taken)).toBe(1);
  });
});

describe('suggestGroups', () => {
  it('returns non-overlapping blocks of the right size, best first', () => {
    const plans = suggestGroups(layout, none, 3, maps);
    expect(plans).toHaveLength(3);
    const all = plans.flatMap((p) => p.seats);
    expect(new Set(all).size).toBe(all.length);
    plans.forEach((p) => expect(p.seats).toHaveLength(3));
    expect(plans[0].score).toBeGreaterThanOrEqual(plans[1].score);
    expect(plans[1].score).toBeGreaterThanOrEqual(plans[2].score);
  });

  it('puts an empty room’s best group in the middle rows, away from the front', () => {
    const best = suggestGroups(layout, none, 4, maps)[0];
    const row = layout.seats[best.seats[0]].rowIndex;
    expect(row).toBeGreaterThanOrEqual(3);
    expect(best.worstView).toBeGreaterThanOrEqual(70);
  });

  it('works around the crowd', () => {
    const ranks = new Float32Array(layout.seats.map((_, i) => ((i * 37) % 100) / 100));
    const taken = occupiedSet(ranks, 0.6, null);
    for (const p of suggestGroups(layout, taken, 2, maps)) p.seats.forEach((i) => expect(taken.has(i)).toBe(false));
  });

  it('rates a central middle-row pair above a front-row pair', () => {
    const good = rateGroup(layout, [idx('F7'), idx('F8')], maps, none);
    const front = rateGroup(layout, [idx('A7'), idx('A8')], maps, none);
    expect(good.score).toBeGreaterThan(front.score);
  });
});

describe('groupAround', () => {
  it('always includes the seat that was picked', () => {
    const plan = groupAround(layout, none, 3, maps, idx('G2'))!;
    expect(plan.seats).toContain(idx('G2'));
    expect(plan.seats.map(id).every((s) => s.startsWith('G'))).toBe(true);
  });

  it('returns null when the group does not fit next to that seat', () => {
    const row = layout.seats.filter((s) => s.row === 'G' && s.block === 0);
    const taken = new Set(row.filter((s) => s.number % 2 === 0).map((s) => s.index));
    expect(groupAround(layout, taken, 2, maps, idx('G1'))).toBeNull();
  });
});

describe('groupAnchor', () => {
  it('puts you in the middle, left of centre for even groups', () => {
    expect(groupAnchor([1, 2, 3])).toBe(2);
    expect(groupAnchor([1, 2, 3, 4])).toBe(2);
    expect(groupAnchor([5])).toBe(5);
  });
});
