import { describe, expect, it } from 'vitest';
import { barcode } from '../barcode';

describe('barcode', () => {
  it('prints the same code for the same seat', () => {
    expect(barcode('F8')).toEqual(barcode('F8'));
  });

  it('prints different codes for different seats', () => {
    expect(barcode('F8').bars).not.toEqual(barcode('F9').bars);
  });

  it('has guard bars, then bars 1–3 wide that never touch', () => {
    const { bars, width } = barcode('A1', 20);
    expect(bars).toHaveLength(22);
    expect(bars[0]).toEqual({ x: 0, w: 1 });
    expect(bars.at(-1)!.w).toBe(1);
    for (let i = 1; i < bars.length; i++) {
      expect(bars[i].w).toBeGreaterThanOrEqual(1);
      expect(bars[i].w).toBeLessThanOrEqual(3);
      expect(bars[i].x).toBeGreaterThan(bars[i - 1].x + bars[i - 1].w); // at least one unit of gap
    }
    expect(width).toBe(bars.at(-1)!.x + 1);
  });
});
