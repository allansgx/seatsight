import { describe, expect, it } from 'vitest';
import { median, pickDpr, slowerCap, SLOW_STEP } from '../resolution';

const limits = { maxDpr: 2, minDpr: 0.6 };

describe('pickDpr', () => {
  it('keeps the device ratio when the canvas fits the budget', () => {
    expect(pickDpr(880, 680, 1, 3.2e6, limits)).toBe(1);
    expect(pickDpr(880, 680, 1.25, 3.2e6, limits)).toBe(1.25);
  });

  it('never goes above maxDpr', () => {
    expect(pickDpr(300, 200, 3, 3.2e6, limits)).toBe(2);
  });

  it('caps the drawing buffer of a big canvas', () => {
    // Retina laptop in full screen: 1440 × 900 CSS px at 2x would be 5.2 MP.
    const dpr = pickDpr(1440, 900, 2, 3.2e6, limits);
    expect(dpr).toBeLessThan(2);
    expect(1440 * 900 * dpr * dpr).toBeLessThanOrEqual(3.2e6);
    expect(dpr).toBeGreaterThan(1.3);
  });

  it('snaps to 0.05 steps', () => {
    const dpr = pickDpr(1920, 1080, 1, 1.5e6, limits);
    expect(Math.abs(dpr * 20 - Math.round(dpr * 20))).toBeLessThan(1e-9);
  });

  it('never drops below minDpr', () => {
    expect(pickDpr(3840, 2160, 1, 1e5, limits)).toBe(0.6);
  });
});

describe('slowerCap', () => {
  it('steps below what was actually drawn', () => {
    expect(slowerCap(3.2e6, 2e6)).toBeCloseTo(2e6 * SLOW_STEP);
  });

  it('keeps stepping down from the old cap when the canvas filled it', () => {
    expect(slowerCap(1e6, 1e6)).toBeCloseTo(1e6 * SLOW_STEP);
  });

  it('lets a smaller canvas return to full sharpness under the new cap', () => {
    const cap = slowerCap(3.2e6, 1920 * 1080); // slow in full screen at 1080p
    expect(pickDpr(880, 680, 1, cap, limits)).toBe(1); // back in the page: sharp again
  });
});

describe('median', () => {
  it('ignores a single hitch', () => {
    expect(median([16, 17, 16, 120, 17])).toBe(17);
    expect(median([10, 20])).toBe(15);
    expect(median([])).toBe(0);
  });
});
