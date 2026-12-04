import type { RoomConfig } from '../config/room.schema';
import { eyePosition, type Seat, type Vec3 } from './layout';

/**
 * Distance model shared by the Web Audio PannerNodes and by the numbers shown in the UI,
 * so what you read is what you hear ("inverse" model, as in the Web Audio spec).
 */
export const PANNER = { refDistance: 4, rolloffFactor: 1, maxDistance: 60 } as const;

export function inverseGain(distance: number): number {
  const d = Math.max(distance, PANNER.refDistance);
  return PANNER.refDistance / (PANNER.refDistance + PANNER.rolloffFactor * (d - PANNER.refDistance));
}

export interface Listener {
  position: Vec3;
  /** Unit vector the listener faces (towards the screen centre line). */
  forward: Vec3;
}

/** Ears of someone sitting in the seat, facing the way the seat faces. */
export function listenerFor(seat: Seat, heightCm?: number): Listener {
  return { position: eyePosition(seat, heightCm), forward: { x: -Math.sin(seat.yaw), y: 0, z: -Math.cos(seat.yaw) } };
}

export interface HeardSpeaker {
  id: string;
  /** Horizontal angle from straight ahead, degrees; + = to the right. */
  azimuth: number;
  distance: number;
  gain: number;
  /** This speaker's part of the total level (all shares add up to 1). */
  share: number;
  surround: boolean;
}

const isSurround = (id: string) => id.startsWith('S');

export function hearSpeakers(listener: Listener, speakers: RoomConfig['speakers']): HeardSpeaker[] {
  const f = listener.forward;
  // Right-hand vector on the floor plane (y up): forward × up.
  const right = { x: -f.z, z: f.x };
  const raw = speakers.map((s) => {
    const dx = s.x - listener.position.x;
    const dy = s.y - listener.position.y;
    const dz = s.z - listener.position.z;
    const distance = Math.hypot(dx, dy, dz);
    const ahead = dx * f.x + dz * f.z;
    const side = dx * right.x + dz * right.z;
    return {
      id: s.id,
      azimuth: (Math.atan2(side, ahead) * 180) / Math.PI,
      distance,
      gain: inverseGain(distance),
      surround: isSurround(s.id),
    };
  });
  const total = raw.reduce((sum, r) => sum + r.gain, 0) || 1;
  return raw.map((r) => ({ ...r, share: r.gain / total }));
}

export type BalanceLabel = 'balanced' | 'left' | 'right';
export type SurroundLabel = 'front' | 'immersive' | 'back';

export interface SoundBalance {
  speakers: HeardSpeaker[];
  /** -1 = everything from the left, +1 = everything from the right. */
  lr: number;
  /** Share of the level that comes from the surround speakers (0..1). */
  surround: number;
  balance: BalanceLabel;
  envelopment: SurroundLabel;
}

export const BALANCE_LIMIT = 0.15;
export const SURROUND_LIMITS = { front: 0.42, back: 0.53 } as const;

/** How the room's speakers reach a seat: left/right balance and how much comes from the surrounds. */
export function soundBalance(seat: Seat, cfg: RoomConfig, heightCm?: number): SoundBalance {
  const speakers = hearSpeakers(listenerFor(seat, heightCm), cfg.speakers);
  // Balance = how much louder the right-hand speakers are than the left-hand ones (centre excluded).
  const sideOf = (id: string) => Math.sign(cfg.speakers.find((s) => s.id === id)!.x);
  const left = speakers.filter((s) => sideOf(s.id) < 0).reduce((sum, s) => sum + s.gain, 0);
  const right = speakers.filter((s) => sideOf(s.id) > 0).reduce((sum, s) => sum + s.gain, 0);
  const lr = left + right > 0 ? (right - left) / (right + left) : 0;
  const surround = speakers.filter((s) => s.surround).reduce((sum, s) => sum + s.share, 0);
  return {
    speakers,
    lr,
    surround,
    balance: Math.abs(lr) < BALANCE_LIMIT ? 'balanced' : lr < 0 ? 'left' : 'right',
    envelopment: surround < SURROUND_LIMITS.front ? 'front' : surround > SURROUND_LIMITS.back ? 'back' : 'immersive',
  };
}
