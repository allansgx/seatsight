/**
 * Phone orientation → where the camera on its back points.
 *
 * DeviceOrientationEvent gives Z-X'-Y'' Euler angles (alpha, beta, gamma, in degrees) that rotate
 * the device frame into the earth frame (x east, y north, z up). The back camera looks along the
 * device's -z axis; that direction is the same in portrait and landscape, so the screen orientation
 * only affects roll, which we ignore to keep the horizon level.
 */
export interface Look {
  /** Heading, clockwise from north (radians). Only differences matter: alpha may be relative. */
  yaw: number;
  /** Up from the horizon (radians). */
  pitch: number;
  /** False near straight up/down, where the heading is meaningless. */
  reliable: boolean;
}

const DEG = Math.PI / 180;

export function deviceLook(alpha: number, beta: number, gamma: number): Look {
  const a = alpha * DEG;
  const b = beta * DEG;
  const g = gamma * DEG;
  // R = Rz(a) · Rx(b) · Ry(g) applied to (0, 0, -1)
  const fx = -Math.sin(g) * Math.cos(a) - Math.cos(g) * Math.sin(b) * Math.sin(a);
  const fy = -Math.sin(g) * Math.sin(a) + Math.cos(g) * Math.sin(b) * Math.cos(a);
  const fz = -Math.cos(g) * Math.cos(b);
  return {
    yaw: Math.atan2(fx, fy),
    pitch: Math.asin(Math.max(-1, Math.min(1, fz))),
    reliable: Math.abs(fz) < 0.97,
  };
}

/** Wraps an angle to (-π, π]. */
export function wrapAngle(a: number): number {
  const t = (a + Math.PI) % (2 * Math.PI);
  return (t <= 0 ? t + 2 * Math.PI : t) - Math.PI;
}

/** How far the view turned between two readings: positive yaw = to the right, positive pitch = up. */
export function lookStep(prev: Look, next: Look): { yaw: number; pitch: number } {
  return { yaw: wrapAngle(next.yaw - prev.yaw), pitch: next.pitch - prev.pitch };
}
