import type { RoomConfig } from '../config/room.schema';
import { personBlockers } from './body';
import { eyePosition, type RoomLayout } from './layout';
import { screenOcclusion, seatInFront } from './occlusion';
import { SURROUND_LIMITS, soundBalance } from './sound';
import { viewQuality } from './viewQuality';

/** What the seats can be coloured by. */
export type HeatLayer = 'view' | 'tall' | 'sound';
export const HEAT_LAYERS: HeatLayer[] = ['view', 'tall', 'sound'];

export interface HeatMap {
  layer: HeatLayer;
  /** Per seat (by index), 0 = worst end of the scale, 1 = best. */
  t: Float32Array;
  /** Per seat, the measured value in the layer's own unit (score, share hidden, sound score). */
  value: Float32Array;
}

/**
 * Fixed scales, so a colour always means the same thing (they don't stretch to whatever the room
 * happens to contain). Values past either end are clamped.
 */
export const HEAT_SCALES = {
  /** View score, 0..100. */
  view: { worst: 40, best: 100 },
  /** Share of the subtitle band hidden by the tall person in front. */
  tall: { worst: 0.25, best: 0 },
  /** Sound score, 0..1 (see soundScore). */
  sound: { worst: 0, best: 1 },
} as const;

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const along = (v: number, s: { worst: number; best: number }) => clamp01((v - s.worst) / (s.best - s.worst));

/** Coarser than the Height check card: 112 seats × 800 rays still takes a few ms. */
const HEAT_GRID = { nx: 40, ny: 20 };

/** How far past the "immersive" band the surround share can go before it scores 0. */
const SURROUND_FALLOFF = 0.1;
/** Left–right imbalance that still counts as perfect, and the one that scores 0. */
const LR_PERFECT = 0.05;
const LR_ZERO = 0.4;

/**
 * One number for "how good does it sound from here": half for an even left–right balance, half for
 * sitting inside the surround field (neither all-screen nor all-surround).
 */
export function soundScore(lr: number, surround: number): number {
  const balance = 1 - clamp01((Math.abs(lr) - LR_PERFECT) / (LR_ZERO - LR_PERFECT));
  const outside = Math.max(SURROUND_LIMITS.front - surround, surround - SURROUND_LIMITS.back, 0);
  const envelopment = 1 - clamp01(outside / SURROUND_FALLOFF);
  return 0.5 * balance + 0.5 * envelopment;
}

export function heatMap(
  layer: HeatLayer,
  layout: RoomLayout,
  cfg: RoomConfig,
  opts: { heightCm: number; tallCm: number },
): HeatMap {
  const n = layout.seats.length;
  const t = new Float32Array(n);
  const value = new Float32Array(n);
  for (const s of layout.seats) {
    let v: number;
    if (layer === 'view') v = viewQuality(s, cfg, opts.heightCm).score;
    else if (layer === 'tall') {
      // Nobody can sit in front of the first row or behind an aisle: nothing hidden.
      const front = seatInFront(layout, s);
      v = front
        ? screenOcclusion(eyePosition(s, opts.heightCm), personBlockers(front, opts.tallCm), cfg.screen, HEAT_GRID)
            .subtitleBlocked
        : 0;
    } else {
      const b = soundBalance(s, cfg, opts.heightCm);
      v = soundScore(b.lr, b.surround);
    }
    value[s.index] = v;
    t[s.index] = along(v, HEAT_SCALES[layer]);
  }
  return { layer, t, value };
}
