import * as THREE from 'three';
import { eyePosition, seatedEyeHeight, type RoomLayout, type Seat } from '../../domain/layout';
import type { CameraMode } from '../../store/useCinemaStore';
import { keepInRoom, rideWalls, type RoomSize } from '../../domain/cameraBounds';

export interface Pose {
  position: THREE.Vector3;
  target: THREE.Vector3;
  fov: number;
}

export const SEAT_FOV = 62;
export const SEAT_FOV_MIN = 22;
/** Head plus a turn in the seat: far enough to glance at the rows behind over your shoulder. */
export const LOOK_YAW_LIMIT = THREE.MathUtils.degToRad(120);
export const LOOK_PITCH_UP = THREE.MathUtils.degToRad(28);
export const LOOK_PITCH_DOWN = THREE.MathUtils.degToRad(38);

function seatHead(seat: Seat, heightCm: number) {
  return new THREE.Vector3(seat.x, seat.floorY + seatedEyeHeight(heightCm) - 0.2, seat.z);
}

/** Yaw / pitch of the direction from `eye` to `aim` (yaw 0 = towards the screen, -z). */
export function anglesTo(eye: THREE.Vector3, aim: THREE.Vector3) {
  const d = aim.clone().sub(eye);
  return { yaw: Math.atan2(d.x, -d.z), pitch: Math.atan2(d.y, Math.hypot(d.x, d.z)) };
}

/** Vertical FOV that keeps ~74° of horizontal view, so portrait phones still see the whole screen. */
export function seatFovFor(aspect: number): number {
  const v = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(37)) / aspect));
  return THREE.MathUtils.clamp(v, SEAT_FOV, 88);
}

/**
 * Orbit limits per mode. The room itself also bounds both, so the polar limits are loose. The room
 * view's distance is set by the walls (rideWalls), so its controls' distance limits stay out of the
 * way: there, zooming narrows the field of view instead, from the pose's FOV down to ROOM_FOV_MIN.
 */
export const ROOM_FOV = 54;
export const ROOM_FOV_MIN = 20;
export const ORBIT_LIMITS = {
  room: { minDistance: 0.5, maxDistance: 40, minPolarAngle: 0.05, maxPolarAngle: 1.42 },
  me: { minDistance: 1.2, maxDistance: 8, minPolarAngle: 0.05, maxPolarAngle: 1.38 },
} as const;

export function poseFor(
  mode: CameraMode,
  seat: Seat,
  layout: RoomLayout,
  room: RoomSize,
  seatFov: number,
  heightCm: number,
): Pose {
  const pose = rawPose(mode, seat, layout, seatFov, heightCm);
  // Orbit poses start inside the room: from a back row, "See me" would sit behind the back wall.
  // The room view starts on the walls, where it stays.
  if (mode === 'me') pose.position.copy(keepInRoom(room, layout, pose.target, pose.position));
  if (mode === 'room') pose.position.copy(rideWalls(room, layout, pose.target, pose.position));
  return pose;
}

function rawPose(mode: CameraMode, seat: Seat, layout: RoomLayout, seatFov: number, heightCm: number): Pose {
  const sc = layout.screenCenter;
  if (mode === 'seat') {
    const e = eyePosition(seat, heightCm);
    // People look slightly below the centre of a big screen; it also frames the rows ahead.
    return { position: new THREE.Vector3(e.x, e.y, e.z), target: new THREE.Vector3(sc.x, sc.y - 0.6, sc.z), fov: seatFov };
  }
  if (mode === 'me') {
    const up = new THREE.Vector3(0, 1, 0);
    // Pivot a little in front of the avatar so both you and the screen are in frame.
    const target = seatHead(seat, heightCm).add(new THREE.Vector3(0, -0.2, -1.4).applyAxisAngle(up, seat.yaw));
    // Behind and above, slightly towards the centre line.
    const side = seat.x <= 0 ? 1 : -1;
    const offset = new THREE.Vector3(side * 1.3, 2.5, 5.2).applyAxisAngle(up, seat.yaw);
    return { position: target.clone().add(offset), target, fov: 50 };
  }
  // Pivot at head height over the middle rows: from the front corner it frames the room; from the
  // back, brought down low, it looks across the heads at the screen.
  return { position: new THREE.Vector3(-7.9, 9.0, 2.4), target: new THREE.Vector3(0.6, 2.4, 10.6), fov: ROOM_FOV };
}
