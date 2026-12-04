import { describe, expect, it } from 'vitest';
import { room4 } from '../../config/room.schema';
import { buildLayout } from '../layout';
import { HEAT_LAYERS, heatMap, soundScore } from '../heatmap';

const layout = buildLayout(room4);
const seat = (id: string) => layout.byId.get(id)!.index;
const opts = { heightCm: 175, tallCm: 195 };

describe('heatMap', () => {
  it('gives every seat a value on the 0..1 scale, for every layer', () => {
    for (const layer of HEAT_LAYERS) {
      const map = heatMap(layer, layout, room4, opts);
      expect(map.t).toHaveLength(layout.seats.length);
      for (const t of map.t) {
        expect(t).toBeGreaterThanOrEqual(0);
        expect(t).toBeLessThanOrEqual(1);
      }
    }
  });

  it('view: a central middle seat beats a front corner seat', () => {
    const map = heatMap('view', layout, room4, opts);
    expect(map.t[seat('F8')]).toBeGreaterThan(map.t[seat('A1')]);
    expect(map.value[seat('F8')]).toBeGreaterThanOrEqual(85);
  });

  it('tall: nothing hidden from the front row, more from the back rows', () => {
    const map = heatMap('tall', layout, room4, opts);
    for (const s of layout.seats.filter((x) => x.rowIndex === 0)) expect(map.value[s.index]).toBe(0);
    expect(map.value[seat('H8')]).toBeGreaterThan(map.value[seat('E8')]);
  });

  it('tall: a taller person in front hides more, a taller viewer sees more', () => {
    const base = heatMap('tall', layout, room4, opts);
    const taller = heatMap('tall', layout, room4, { ...opts, tallCm: 215 });
    const tallMe = heatMap('tall', layout, room4, { ...opts, heightCm: 200 });
    for (const s of layout.seats) {
      expect(taller.value[s.index]).toBeGreaterThanOrEqual(base.value[s.index]);
      expect(tallMe.value[s.index]).toBeLessThanOrEqual(base.value[s.index]);
    }
    expect(taller.value[seat('H8')]).toBeGreaterThan(base.value[seat('H8')]);
  });

  it('sound: centred seats in the surround field score best', () => {
    const map = heatMap('sound', layout, room4, opts);
    expect(map.t[seat('F8')]).toBeGreaterThan(map.t[seat('A1')]);
  });
});

describe('soundScore', () => {
  it('is 1 for an even mix inside the surround field', () => {
    expect(soundScore(0, 0.47)).toBe(1);
  });
  it('loses half for a mix far to one side, or for sitting outside the surround field', () => {
    expect(soundScore(-0.6, 0.47)).toBe(0.5);
    expect(soundScore(0, 0.2)).toBe(0.5);
  });
});
