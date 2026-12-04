import { body } from '../design/tokens';
import type { Seat, Vec3 } from './layout';

/**
 * Seated person proportions (metres, for a 175 cm adult, measured from the seat's floor).
 * Shared by the 3D audience and the occlusion maths so what you see is what we measure.
 * The top of the hair sits ~10.5 cm above the eyes (sightline guides use 10 cm).
 */
export const PERSON = {
  refHeightCm: body.refHeightCm,
  headY: 1.13,
  headR: 0.118,
  hairR: 0.125,
  headBack: 0.12,
  torsoY0: 0.44,
  torsoH: 0.56,
  torsoRTop: 0.15,
  torsoRBottom: 0.2,
  torsoBack: 0.1,
} as const;

export const heightScale = (heightCm: number) => heightCm / PERSON.refHeightCm;

export type Blocker =
  | { kind: 'sphere'; c: Vec3; r: number }
  | { kind: 'cylinder'; x: number; z: number; r: number; y0: number; y1: number };

/** Simplified volumes of someone sitting in `seat`: head (with hair) + shoulders/torso. */
export function personBlockers(seat: Seat, heightCm: number): Blocker[] {
  const s = heightScale(heightCm);
  const bx = Math.sin(seat.yaw);
  const bz = Math.cos(seat.yaw);
  const head = PERSON.headBack * s;
  const torso = PERSON.torsoBack * s;
  return [
    {
      kind: 'sphere',
      c: { x: seat.x + bx * head, y: seat.floorY + PERSON.headY * s, z: seat.z + bz * head },
      r: PERSON.hairR * s,
    },
    {
      kind: 'cylinder',
      x: seat.x + bx * torso,
      z: seat.z + bz * torso,
      r: ((PERSON.torsoRTop + PERSON.torsoRBottom) / 2) * s,
      y0: seat.floorY + PERSON.torsoY0 * s,
      y1: seat.floorY + (PERSON.torsoY0 + PERSON.torsoH) * s,
    },
  ];
}
