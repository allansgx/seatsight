import { mulberry32 } from './occupancy';

/** FNV-1a hash of a string, as a 32-bit seed. */
function hash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export type Bar = { x: number; w: number };

/**
 * Decorative ticket barcode: bars and gaps 1–3 units wide, seeded by the text so each seat
 * always prints the same code. Starts and ends with a thin guard bar, like a real barcode.
 * Returns the bars and the total width in units.
 */
export function barcode(text: string, bars = 26): { bars: Bar[]; width: number } {
  const rand = mulberry32(hash(text));
  const out: Bar[] = [{ x: 0, w: 1 }];
  let x = 2; // guard bar + one gap
  for (let i = 0; i < bars; i++) {
    const w = 1 + Math.floor(rand() * 3);
    out.push({ x, w });
    x += w + 1 + Math.floor(rand() * 2);
  }
  out.push({ x, w: 1 });
  return { bars: out, width: x + 1 };
}
