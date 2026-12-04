import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import gsap from 'gsap';
import { motion } from '../design/tokens';
import { eyePosition, seatedEyeHeight, type RoomLayout, type Seat } from '../domain/layout';
import { useCinemaStore, type CameraMode } from '../store/useCinemaStore';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { deviceLook, lookStep, type Look } from '../domain/orientation';

interface Pose {
  position: THREE.Vector3;
  target: THREE.Vector3;
  fov: number;
}

const SEAT_FOV = 62;
const SEAT_FOV_MIN = 22;
/** Head plus a turn in the seat: far enough to glance at the rows behind over your shoulder. */
const LOOK_YAW_LIMIT = THREE.MathUtils.degToRad(120);
const LOOK_PITCH_UP = THREE.MathUtils.degToRad(28);
const LOOK_PITCH_DOWN = THREE.MathUtils.degToRad(38);

function seatHead(seat: Seat, heightCm: number) {
  return new THREE.Vector3(seat.x, seat.floorY + seatedEyeHeight(heightCm) - 0.2, seat.z);
}

/** Yaw / pitch of the direction from `eye` to `aim` (yaw 0 = towards the screen, -z). */
function anglesTo(eye: THREE.Vector3, aim: THREE.Vector3) {
  const d = aim.clone().sub(eye);
  return { yaw: Math.atan2(d.x, -d.z), pitch: Math.atan2(d.y, Math.hypot(d.x, d.z)) };
}

/** Vertical FOV that keeps ~74° of horizontal view, so portrait phones still see the whole screen. */
function seatFovFor(aspect: number): number {
  const v = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(37)) / aspect));
  return THREE.MathUtils.clamp(v, SEAT_FOV, 88);
}

function poseFor(mode: CameraMode, seat: Seat, layout: RoomLayout, seatFov: number, heightCm: number): Pose {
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
  return { position: new THREE.Vector3(-7.9, 8.1, 2.4), target: new THREE.Vector3(0.6, 1.0, 10.6), fov: 54 };
}

/**
 * Owns the camera.
 *  - room / me: OrbitControls with per-mode limits.
 *  - seat: custom "look around" (drag / arrows / device later) with yaw & pitch limits,
 *    wheel or pinch zooms by narrowing the FOV.
 * Mode or seat changes tween position, look target and FOV together (GSAP), lifting
 * the path in an arc so the camera glides over the seats instead of through them.
 */
export function CameraRig() {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const gl = useThree((s) => s.gl);
  const invalidate = useThree((s) => s.invalidate);
  const mode = useCinemaStore((s) => s.mode);
  const selected = useCinemaStore((s) => s.selected);
  const layout = useCinemaStore((s) => s.layout);
  const recenterTick = useCinemaStore((s) => s.recenterTick);
  const reduced = useReducedMotion();
  const aspect = useThree((s) => s.size.width / Math.max(1, s.size.height));
  const seatFov = useRef(seatFovFor(aspect));

  const controls = useRef<OrbitControls | null>(null);
  const transitioning = useRef(false);
  const lookTarget = useRef(new THREE.Vector3());
  // First-person look state
  const look = useRef({ yaw: 0, pitch: 0, wantYaw: 0, wantPitch: 0, fov: SEAT_FOV, wantFov: SEAT_FOV });
  const base = useRef({ yaw: 0, pitch: 0, eye: new THREE.Vector3(), eyeGoal: new THREE.Vector3(), aim: new THREE.Vector3() });
  const modeRef = useRef(mode);
  modeRef.current = mode;
  // Your height moves the eyes without restarting the camera transition.
  const myHeight = useCinemaStore((s) => s.myHeightCm);
  const heightRef = useRef(myHeight);
  heightRef.current = myHeight;

  // --- OrbitControls lifecycle ---------------------------------------------------------
  useEffect(() => {
    const c = new OrbitControls(camera, gl.domElement);
    c.enableDamping = true;
    c.dampingFactor = 0.08;
    c.enablePan = false;
    c.rotateSpeed = 0.6;
    c.zoomSpeed = 0.7;
    c.enabled = false;
    c.addEventListener('change', () => invalidate());
    controls.current = c;
    return () => c.dispose();
  }, [camera, gl, invalidate]);

  // --- First-person look: pointer, wheel, pinch, keyboard ------------------------------
  useEffect(() => {
    const el = gl.domElement;
    const pointers = new Map<number, { x: number; y: number }>();
    let pinchDist = 0;

    const active = () => modeRef.current === 'seat' && !transitioning.current;
    const radPerPx = () => THREE.MathUtils.degToRad(look.current.fov) / el.clientHeight;

    const clampLook = () => {
      const l = look.current;
      l.wantYaw = THREE.MathUtils.clamp(l.wantYaw, -LOOK_YAW_LIMIT, LOOK_YAW_LIMIT);
      l.wantPitch = THREE.MathUtils.clamp(l.wantPitch, -LOOK_PITCH_DOWN, LOOK_PITCH_UP);
      l.wantFov = THREE.MathUtils.clamp(l.wantFov, SEAT_FOV_MIN, seatFov.current);
      invalidate();
    };

    const down = (e: PointerEvent) => {
      if (!active()) return;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      el.setPointerCapture(e.pointerId);
      if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        pinchDist = Math.hypot(a.x - b.x, a.y - b.y);
      }
    };
    const move = (e: PointerEvent) => {
      if (!active() || !pointers.has(e.pointerId)) return;
      const prev = pointers.get(e.pointerId)!;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 1) {
        const k = radPerPx();
        // Drag the world: moving right turns the view left.
        look.current.wantYaw -= (e.clientX - prev.x) * k;
        look.current.wantPitch += (e.clientY - prev.y) * k;
        clampLook();
      } else if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinchDist > 0) look.current.wantFov *= pinchDist / d;
        pinchDist = d;
        clampLook();
      }
    };
    const up = (e: PointerEvent) => {
      pointers.delete(e.pointerId);
      if (pointers.size < 2) pinchDist = 0;
    };
    const wheel = (e: WheelEvent) => {
      if (!active()) return;
      e.preventDefault();
      look.current.wantFov *= Math.exp(e.deltaY * 0.0012);
      clampLook();
    };
    const key = (e: KeyboardEvent) => {
      const step = THREE.MathUtils.degToRad(6);
      if (active()) {
        const l = look.current;
        if (e.key === 'ArrowLeft') l.wantYaw -= step;
        else if (e.key === 'ArrowRight') l.wantYaw += step;
        else if (e.key === 'ArrowUp') l.wantPitch += step;
        else if (e.key === 'ArrowDown') l.wantPitch -= step;
        else if (e.key === '+' || e.key === '=') l.wantFov *= 0.85;
        else if (e.key === '-') l.wantFov /= 0.85;
        else return;
        e.preventDefault();
        clampLook();
      } else if (controls.current?.enabled) {
        // Keyboard orbit for room / me modes
        const c = controls.current;
        const offset = camera.position.clone().sub(c.target);
        if (e.key === 'ArrowLeft') offset.applyAxisAngle(new THREE.Vector3(0, 1, 0), -step);
        else if (e.key === 'ArrowRight') offset.applyAxisAngle(new THREE.Vector3(0, 1, 0), step);
        else if (e.key === 'ArrowUp') offset.multiplyScalar(0.92);
        else if (e.key === 'ArrowDown') offset.multiplyScalar(1.08);
        else return;
        e.preventDefault();
        camera.position.copy(c.target).add(offset);
        c.update();
        invalidate();
      }
    };

    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('wheel', wheel, { passive: false });
    const focusTarget = el.parentElement?.closest<HTMLElement>('[data-scene]') ?? el;
    focusTarget.addEventListener('keydown', key);
    return () => {
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
      el.removeEventListener('wheel', wheel);
      focusTarget.removeEventListener('keydown', key);
    };
  }, [gl, camera, invalidate]);

  // --- Gyroscope: the phone turns the seated view ---------------------------------------
  // Adds how far the phone turned since the last reading, so dragging keeps working on top
  // and the yaw / pitch limits act as soft stops instead of a hard reset.
  const gyro = useCinemaStore((s) => s.gyro);
  const setGyro = useCinemaStore((s) => s.setGyro);
  useEffect(() => {
    if (gyro !== 'on') return;
    let prev: Look | null = null;
    let gotData = false;
    const onOrient = (e: DeviceOrientationEvent) => {
      if (e.alpha == null || e.beta == null || e.gamma == null) return;
      gotData = true;
      const next = deviceLook(e.alpha, e.beta, e.gamma);
      if (!next.reliable) {
        prev = null; // pointing at the floor or ceiling: wait for a usable reading
        return;
      }
      if (prev && modeRef.current === 'seat' && !transitioning.current) {
        const step = lookStep(prev, next);
        const l = look.current;
        l.wantYaw = THREE.MathUtils.clamp(l.wantYaw + step.yaw, -LOOK_YAW_LIMIT, LOOK_YAW_LIMIT);
        l.wantPitch = THREE.MathUtils.clamp(l.wantPitch + step.pitch, -LOOK_PITCH_DOWN, LOOK_PITCH_UP);
        invalidate();
      }
      prev = next;
    };
    window.addEventListener('deviceorientation', onOrient);
    // Desktops expose the event but never fire it; some phones send only nulls.
    const timer = window.setTimeout(() => !gotData && setGyro('unavailable'), 1500);
    return () => {
      window.removeEventListener('deviceorientation', onOrient);
      window.clearTimeout(timer);
    };
  }, [gyro, setGyro, invalidate]);

  // Portrait / landscape changes: widen or narrow the seated view.
  useEffect(() => {
    seatFov.current = seatFovFor(aspect);
    if (modeRef.current === 'seat' && !transitioning.current) {
      look.current.wantFov = seatFov.current;
      invalidate();
    }
  }, [aspect, invalidate]);

  // --- Mode / seat transitions ----------------------------------------------------------
  const first = useRef(true);
  useEffect(() => {
    const seat = layout.seats[selected];
    const to = poseFor(mode, seat, layout, seatFov.current, heightRef.current);
    const c = controls.current!;
    c.enabled = false;
    transitioning.current = true;

    if (mode === 'seat') {
      const b = base.current;
      b.eye.copy(to.position);
      b.eyeGoal.copy(to.position);
      b.aim.copy(to.target);
      Object.assign(b, anglesTo(b.eye, b.aim));
      Object.assign(look.current, { yaw: 0, pitch: 0, wantYaw: 0, wantPitch: 0, fov: to.fov, wantFov: to.fov });
    }

    const finish = () => {
      transitioning.current = false;
      if (mode !== 'seat') {
        c.target.copy(to.target);
        if (mode === 'room') {
          c.minDistance = 4;
          c.maxDistance = 12;
          c.minPolarAngle = 0.35;
          c.maxPolarAngle = 1.42;
          c.minAzimuthAngle = 0.85;
          c.maxAzimuthAngle = Math.PI * 2 - 0.85; // keep the camera on the screen half
        } else {
          c.minDistance = 2;
          c.maxDistance = 8;
          c.minPolarAngle = 0.2;
          c.maxPolarAngle = 1.38;
          c.minAzimuthAngle = -Infinity;
          c.maxAzimuthAngle = Infinity;
        }
        c.enabled = true;
        c.update();
      }
      invalidate();
    };

    const fromPos = camera.position.clone();
    const fromFov = camera.fov;
    const dir = new THREE.Vector3();
    camera.getWorldDirection(dir);
    const fromTarget = fromPos.clone().add(dir.multiplyScalar(fromPos.distanceTo(to.target)));
    const travel = fromPos.distanceTo(to.position);
    const arc = Math.min(2.2, travel * 0.18);

    const apply = (t: number) => {
      camera.position.lerpVectors(fromPos, to.position, t);
      camera.position.y += Math.sin(Math.PI * t) * arc;
      lookTarget.current.lerpVectors(fromTarget, to.target, t);
      camera.fov = THREE.MathUtils.lerp(fromFov, to.fov, t);
      camera.updateProjectionMatrix();
      camera.lookAt(lookTarget.current);
      invalidate();
    };

    if (first.current || reduced) {
      first.current = false;
      apply(1);
      finish();
      return;
    }

    const proxy = { t: 0 };
    const duration = travel < 1 ? 0.5 : Math.min(motion.cameraSec, 0.6 + travel * 0.05);
    const tween = gsap.to(proxy, {
      t: 1,
      duration,
      ease: 'power2.inOut',
      onUpdate: () => apply(proxy.t),
      onComplete: finish,
    });
    return () => {
      tween.kill();
    };
  }, [mode, selected, layout, camera, invalidate, reduced, recenterTick]);

  // Height slider: new eye goal; the frame loop glides there and keeps aiming at the screen.
  useEffect(() => {
    // Only the height triggers this; seat changes go through the transition above.
    const e = eyePosition(layout.seats[selected], myHeight);
    base.current.eyeGoal.set(e.x, e.y, e.z);
    invalidate();
  }, [myHeight]); // eslint-disable-line react-hooks/exhaustive-deps

  // --- Per-frame updates ----------------------------------------------------------------
  useFrame(() => {
    if (transitioning.current) return;
    if (mode === 'seat') {
      const b = base.current;
      let gliding = false;
      if (b.eye.distanceToSquared(b.eyeGoal) > 1e-8) {
        b.eye.lerp(b.eyeGoal, reduced ? 1 : 0.2);
        Object.assign(b, anglesTo(b.eye, b.aim));
        gliding = true;
      }
      const l = look.current;
      const k = 0.18;
      l.yaw += (l.wantYaw - l.yaw) * k;
      l.pitch += (l.wantPitch - l.pitch) * k;
      l.fov += (l.wantFov - l.fov) * k;
      const yaw = base.current.yaw + l.yaw;
      const pitch = base.current.pitch + l.pitch;
      const d = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
      camera.position.copy(base.current.eye);
      camera.lookAt(lookTarget.current.copy(base.current.eye).add(d));
      if (Math.abs(camera.fov - l.fov) > 1e-3) {
        camera.fov = l.fov;
        camera.updateProjectionMatrix();
      }
      const moving =
        Math.abs(l.wantYaw - l.yaw) > 1e-4 || Math.abs(l.wantPitch - l.pitch) > 1e-4 || Math.abs(l.wantFov - l.fov) > 1e-3;
      if (moving || gliding) invalidate();
    } else if (controls.current?.enabled) {
      if (controls.current.update()) invalidate();
    }
  });

  return null;
}
