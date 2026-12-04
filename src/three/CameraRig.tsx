import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { eyePosition } from '../domain/layout';
import { keepInRoom, rideWalls } from '../domain/cameraBounds';
import { useCinemaStore } from '../store/useCinemaStore';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { anglesTo, ROOM_FOV, ROOM_FOV_MIN, seatFovFor } from './camera/poses';
import { createRig, type Rig } from './camera/rig';
import { useLookControls } from './camera/useLookControls';
import { useGyroLook } from './camera/useGyroLook';
import { useCameraTransition } from './camera/useCameraTransition';

/** How fast turning the room view undoes its zoom, per radian turned (90° leaves ~10% of it). */
const ZOOM_LETS_GO = 1.5;

/**
 * Owns the camera.
 *  - room / me: OrbitControls all the way round, kept inside the room (domain/cameraBounds). The
 *    room view also rides the walls, so it always looks across the whole room; there, zoom is the
 *    field of view.
 *  - seat: custom "look around" (drag, arrows, wheel or pinch to zoom, the phone's gyroscope)
 *    with yaw & pitch limits.
 * The pieces live in ./camera: poses and limits, the shared rig state, input, gyroscope and the
 * transitions between modes and seats. This component wires them up and runs the frame loop.
 */
export function CameraRig() {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const gl = useThree((s) => s.gl);
  const invalidate = useThree((s) => s.invalidate);
  const mode = useCinemaStore((s) => s.mode);
  const selected = useCinemaStore((s) => s.selected);
  const layout = useCinemaStore((s) => s.layout);
  const room = useCinemaStore((s) => s.cfg.room);
  const myHeight = useCinemaStore((s) => s.myHeightCm);
  const reduced = useReducedMotion();
  const aspect = useThree((s) => s.size.width / Math.max(1, s.size.height));

  const rig = useRef<Rig>(null!);
  if (!rig.current) rig.current = createRig(mode, myHeight, seatFovFor(aspect));
  rig.current.mode = mode;
  // Your height moves the eyes without restarting the camera transition.
  rig.current.heightCm = myHeight;

  // --- OrbitControls lifecycle (before the transition, which hands the camera to it) --------
  useEffect(() => {
    const c = new OrbitControls(camera, gl.domElement);
    c.enableDamping = true;
    c.dampingFactor = 0.08;
    c.enablePan = false;
    c.rotateSpeed = 0.6;
    c.zoomSpeed = 0.7;
    c.enabled = false;
    c.addEventListener('change', () => invalidate());
    rig.current.controls = c;
    return () => c.dispose();
  }, [camera, gl, invalidate]);

  useLookControls(rig, gl, camera, invalidate);
  useGyroLook(rig, invalidate);

  // Portrait / landscape changes: widen or narrow the seated view.
  useEffect(() => {
    const r = rig.current;
    r.seatFov = seatFovFor(aspect);
    if (r.mode === 'seat' && !r.transitioning) {
      r.look.wantFov = r.seatFov;
      invalidate();
    }
  }, [aspect, invalidate]);

  useCameraTransition(rig, camera, invalidate, reduced);

  // Height slider: new eye goal; the frame loop glides there and keeps aiming at the screen.
  useEffect(() => {
    // Only the height triggers this; seat changes go through the transition above.
    const e = eyePosition(layout.seats[selected], myHeight);
    rig.current.base.eyeGoal.set(e.x, e.y, e.z);
    invalidate();
  }, [myHeight]); // eslint-disable-line react-hooks/exhaustive-deps

  // --- Per-frame updates ----------------------------------------------------------------
  useFrame(() => {
    const r = rig.current;
    if (r.transitioning) return;
    if (mode === 'seat') {
      const b = r.base;
      let gliding = false;
      if (b.eye.distanceToSquared(b.eyeGoal) > 1e-8) {
        b.eye.lerp(b.eyeGoal, reduced ? 1 : 0.2);
        Object.assign(b, anglesTo(b.eye, b.aim));
        gliding = true;
      }
      const l = r.look;
      const k = 0.18;
      l.yaw += (l.wantYaw - l.yaw) * k;
      l.pitch += (l.wantPitch - l.pitch) * k;
      l.fov += (l.wantFov - l.fov) * k;
      const yaw = b.yaw + l.yaw;
      const pitch = b.pitch + l.pitch;
      const d = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
      camera.position.copy(b.eye);
      camera.lookAt(r.lookTarget.copy(b.eye).add(d));
      if (Math.abs(camera.fov - l.fov) > 1e-3) {
        camera.fov = l.fov;
        camera.updateProjectionMatrix();
      }
      const moving =
        Math.abs(l.wantYaw - l.yaw) > 1e-4 || Math.abs(l.wantPitch - l.pitch) > 1e-4 || Math.abs(l.wantFov - l.fov) > 1e-3;
      if (moving || gliding) invalidate();
    } else if (r.controls?.enabled) {
      const target = r.controls.target;
      // Orbit all the way round, but never out of the room: behind the screen wall or under the
      // tiers there is nothing to see. Next frame the controls read the corrected position.
      // The controls also move the camera straight from their input events (wheel, drag), outside
      // this loop, so update()'s answer is not enough: check where the camera is every frame.
      let changed = r.controls.update();
      if (mode === 'room') {
        // The room view rides the walls and never comes in among the seats. The controls zoom by
        // scaling the distance; here that scale narrows or widens the field of view instead, and
        // turning lets the zoom go again: a quarter turn opens the whole room back out.
        const dir = new THREE.Vector3().subVectors(camera.position, target).normalize();
        if (!r.ride) {
          r.ride = { dist: camera.position.distanceTo(target), dir: dir.clone() };
          changed = true;
        }
        const zoom = camera.position.distanceTo(target) / r.ride.dist;
        const turned = r.ride.dir.angleTo(dir);
        if (changed || Math.abs(zoom - 1) > 1e-6 || turned > 1e-6) {
          changed = true;
          const half = Math.atan(Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * zoom);
          let fov = THREE.MathUtils.clamp(THREE.MathUtils.radToDeg(2 * half), ROOM_FOV_MIN, ROOM_FOV);
          fov = ROOM_FOV - (ROOM_FOV - fov) * Math.exp(-ZOOM_LETS_GO * turned);
          if (Math.abs(fov - camera.fov) > 1e-3) {
            camera.fov = fov;
            camera.updateProjectionMatrix();
          }
          camera.position.copy(rideWalls(room, layout, target, camera.position));
          r.ride.dist = camera.position.distanceTo(target);
          r.ride.dir.subVectors(camera.position, target).normalize();
        }
      } else {
        const p = keepInRoom(room, layout, target, camera.position);
        const c = camera.position;
        if (Math.hypot(p.x - c.x, p.y - c.y, p.z - c.z) > 1e-5) changed = true;
        if (changed) camera.position.set(p.x, p.y, p.z);
      }
      if (changed) {
        camera.lookAt(target);
        invalidate();
      }
    }
  });

  return null;
}
