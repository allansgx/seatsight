import * as THREE from 'three';
import type { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { CameraMode } from '../../store/useCinemaStore';
import { LOOK_PITCH_DOWN, LOOK_PITCH_UP, LOOK_YAW_LIMIT, SEAT_FOV, SEAT_FOV_MIN } from './poses';

/**
 * The camera rig's mutable state, shared by its input hooks and its frame loop. It lives in a
 * ref: inputs change it many times a second, and none of it should re-render React.
 */
export interface Rig {
  controls: OrbitControls | null;
  /** A mode or seat change is gliding the camera; inputs wait. */
  transitioning: boolean;
  mode: CameraMode;
  heightCm: number;
  /** Widest seated FOV for the current aspect ratio. */
  seatFov: number;
  lookTarget: THREE.Vector3;
  /** First-person look relative to `base`: where it is and where input wants it. */
  look: { yaw: number; pitch: number; wantYaw: number; wantPitch: number; fov: number; wantFov: number };
  /** Seated eye and the direction that faces the screen from it. */
  base: { yaw: number; pitch: number; eye: THREE.Vector3; eyeGoal: THREE.Vector3; aim: THREE.Vector3 };
  /**
   * Room view on the walls (domain/cameraBounds rideWalls): the camera's distance and direction
   * from the pivot when last placed, to read the controls' zoom and turn from. Null until its first
   * frame after a transition.
   */
  ride: { dist: number; dir: THREE.Vector3 } | null;
}

export function createRig(mode: CameraMode, heightCm: number, seatFov: number): Rig {
  return {
    controls: null,
    transitioning: false,
    mode,
    heightCm,
    seatFov,
    lookTarget: new THREE.Vector3(),
    look: { yaw: 0, pitch: 0, wantYaw: 0, wantPitch: 0, fov: SEAT_FOV, wantFov: SEAT_FOV },
    base: { yaw: 0, pitch: 0, eye: new THREE.Vector3(), eyeGoal: new THREE.Vector3(), aim: new THREE.Vector3() },
    ride: null,
  };
}

/** Seated look-around only takes input when it's in charge of the camera. */
export const lookActive = (rig: Rig) => rig.mode === 'seat' && !rig.transitioning;

/** Keeps the wanted look inside the seat's limits. */
export function clampLook(rig: Rig) {
  const l = rig.look;
  l.wantYaw = THREE.MathUtils.clamp(l.wantYaw, -LOOK_YAW_LIMIT, LOOK_YAW_LIMIT);
  l.wantPitch = THREE.MathUtils.clamp(l.wantPitch, -LOOK_PITCH_DOWN, LOOK_PITCH_UP);
  l.wantFov = THREE.MathUtils.clamp(l.wantFov, SEAT_FOV_MIN, rig.seatFov);
}
