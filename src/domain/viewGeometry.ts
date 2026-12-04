import type { RoomConfig } from '../config/room.schema';
import { eyePosition, type Seat } from './layout';

const DEG = 180 / Math.PI;

export interface ViewGeometry {
  /** Straight-line distance from the eye to the screen centre (m). */
  distance: number;
  /** Horizontal angle the screen occupies in the field of view (degrees). */
  horizontalFov: number;
  /** Horizontal angle between straight ahead (perpendicular to the screen) and the screen centre (degrees, signed: + = screen is to the right). */
  offAxis: number;
  /** Vertical angle from the eye up to the screen centre (degrees, + = looking up). */
  neckPitch: number;
}

export function viewGeometry(seat: Seat, cfg: RoomConfig, heightCm?: number): ViewGeometry {
  const eye = eyePosition(seat, heightCm);
  const cy = cfg.screen.bottomHeight + cfg.screen.height / 2;
  const halfW = cfg.screen.width / 2;

  const dx = 0 - eye.x;
  const dy = cy - eye.y;
  const dz = eye.z; // screen at z = 0

  const left = Math.atan2(-halfW - eye.x, dz);
  const right = Math.atan2(halfW - eye.x, dz);

  return {
    distance: Math.hypot(dx, dy, dz),
    horizontalFov: (right - left) * DEG,
    offAxis: Math.atan2(dx, dz) * DEG,
    neckPitch: Math.atan2(dy, Math.hypot(dx, dz)) * DEG,
  };
}
