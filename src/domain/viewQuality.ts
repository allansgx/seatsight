import type { RoomConfig } from '../config/room.schema';
import type { Seat } from './layout';
import { viewGeometry, type ViewGeometry } from './viewGeometry';

export type QualityLabel = 'great' | 'good' | 'offCenter' | 'tooClose';
export type Weakest = 'size' | 'centring' | 'neck';

export interface ViewQuality {
  score: number; // 0..100
  label: QualityLabel;
  /** Which factor costs the most points; drives the explanation. */
  weakest: Weakest;
  parts: { size: number; centring: number; neck: number }; // each 0..1
  geometry: ViewGeometry;
  /** Distance divided by screen width (1.0 = one screen-width away). */
  distanceRatio: number;
}

/** 1 inside [lo, hi], falling linearly to 0 at loZero / hiZero. */
function plateau(v: number, loZero: number, lo: number, hi: number, hiZero: number): number {
  if (v < lo) return Math.max(0, (v - loZero) / (lo - loZero));
  if (v > hi) return Math.max(0, (hiZero - v) / (hiZero - hi));
  return 1;
}

export const WEIGHTS = { size: 0.4, centring: 0.3, neck: 0.3 } as const;

/**
 * Scores a seat from three factors:
 *  - size: horizontal angle the screen fills (sweet spot ~45–60°, THX/SMPTE-style guidance)
 *  - centring: horizontal angle between straight ahead and the screen centre
 *  - neck: vertical angle up to the screen centre
 */
export function viewQuality(seat: Seat, cfg: RoomConfig, heightCm?: number): ViewQuality {
  const g = viewGeometry(seat, cfg, heightCm);
  const parts = {
    size: plateau(g.horizontalFov, 22, 45, 60, 100),
    centring: plateau(Math.abs(g.offAxis), -1, 0, 8, 45),
    neck: plateau(g.neckPitch, -25, -6, 12, 36),
  };
  const raw = WEIGHTS.size * parts.size + WEIGHTS.centring * parts.centring + WEIGHTS.neck * parts.neck;
  // A single very bad factor should drag the score down more than a weighted sum alone would.
  const worst = Math.min(parts.size, parts.centring, parts.neck);
  const score = Math.round(100 * raw * (0.75 + 0.25 * worst));

  const losses: [Weakest, number][] = [
    ['size', WEIGHTS.size * (1 - parts.size)],
    ['centring', WEIGHTS.centring * (1 - parts.centring)],
    ['neck', WEIGHTS.neck * (1 - parts.neck)],
  ];
  losses.sort((a, b) => b[1] - a[1]);
  const weakest = losses[0][0];

  let label: QualityLabel;
  if (g.horizontalFov > 72 || g.neckPitch > 20) label = 'tooClose';
  else if (Math.abs(g.offAxis) > 20) label = 'offCenter';
  else if (score >= 85) label = 'great';
  else label = 'good';

  return { score, label, weakest, parts, geometry: g, distanceRatio: g.distance / cfg.screen.width };
}
