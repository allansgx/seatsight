import type { Seat } from './layout';

/** Small, fast, seedable PRNG (mulberry32). */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Each seat gets a fixed "arrival rank" in [0, 1). A seat is taken when its rank is below the
 * occupancy level, so moving the slider fills or empties the room monotonically
 * (nobody already seated leaves while the room fills up).
 * Middle rows and centre seats tend to be booked first, like in real life.
 */
export function arrivalRanks(seats: Seat[], seed: number): Float32Array {
  const rand = mulberry32(seed);
  const maxRow = Math.max(...seats.map((s) => s.rowIndex));
  const maxX = Math.max(...seats.map((s) => Math.abs(s.x))) || 1;
  const raw = seats.map((s) => {
    const rowPref = 1 - Math.abs(s.rowIndex / Math.max(maxRow, 1) - 0.6); // favour rows ~60% back
    const centrePref = 1 - Math.abs(s.x) / maxX;
    const preference = 0.55 * rowPref + 0.45 * centrePref;
    return rand() * 1.6 - preference * 0.6;
  });
  // Convert scores to evenly spread ranks so `level` maps to the exact share of seats.
  const order = raw.map((v, i) => [v, i] as const).sort((a, b) => a[0] - b[0]);
  const ranks = new Float32Array(seats.length);
  order.forEach(([, i], pos) => {
    ranks[i] = (pos + 0.5) / seats.length;
  });
  return ranks;
}

/** Seats taken by other people at this level; `exclude` (your seat or your group's) always stays free. */
export function occupiedSet(ranks: Float32Array, level: number, exclude: number | readonly number[] | null): Set<number> {
  const mine = new Set(exclude === null ? [] : typeof exclude === 'number' ? [exclude] : exclude);
  const out = new Set<number>();
  for (let i = 0; i < ranks.length; i++) {
    if (!mine.has(i) && ranks[i] < level) out.add(i);
  }
  return out;
}

/** Deterministic per-seat look for the audience member (skin, hair, shirt, height). */
export function personLook(index: number, seed: number) {
  const r = mulberry32(seed * 7919 + index * 104729);
  return {
    skin: r(),
    hair: r(),
    shirt: r(),
    bald: r() < 0.12,
    height: 0.94 + r() * 0.14, // relative body scale
    lean: (r() - 0.5) * 0.12, // tiny head tilt so the crowd doesn't look cloned
  };
}
