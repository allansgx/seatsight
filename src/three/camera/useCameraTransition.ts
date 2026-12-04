import { useEffect, useRef, type RefObject } from 'react';
import * as THREE from 'three';
import gsap from 'gsap';
import { motion } from '../../design/tokens';
import { useCinemaStore } from '../../store/useCinemaStore';
import { anglesTo, poseFor } from './poses';
import type { Rig } from './rig';

/**
 * Mode or seat changes tween position, look target and FOV together (GSAP), lifting the path in
 * an arc so the camera glides over the seats instead of through them. At the end, room and me
 * hand the camera to OrbitControls with that mode's limits. The first pose and reduced motion
 * jump straight there.
 */
export function useCameraTransition(
  rig: RefObject<Rig>,
  camera: THREE.PerspectiveCamera,
  invalidate: () => void,
  reduced: boolean,
) {
  const mode = useCinemaStore((s) => s.mode);
  const selected = useCinemaStore((s) => s.selected);
  const layout = useCinemaStore((s) => s.layout);
  const recenterTick = useCinemaStore((s) => s.recenterTick);
  const first = useRef(true);

  useEffect(() => {
    const r = rig.current;
    const seat = layout.seats[selected];
    const to = poseFor(mode, seat, layout, r.seatFov, r.heightCm);
    const c = r.controls!;
    c.enabled = false;
    r.transitioning = true;

    if (mode === 'seat') {
      const b = r.base;
      b.eye.copy(to.position);
      b.eyeGoal.copy(to.position);
      b.aim.copy(to.target);
      Object.assign(b, anglesTo(b.eye, b.aim));
      Object.assign(r.look, { yaw: 0, pitch: 0, wantYaw: 0, wantPitch: 0, fov: to.fov, wantFov: to.fov });
    }

    const finish = () => {
      r.transitioning = false;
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
      r.lookTarget.lerpVectors(fromTarget, to.target, t);
      camera.fov = THREE.MathUtils.lerp(fromFov, to.fov, t);
      camera.updateProjectionMatrix();
      camera.lookAt(r.lookTarget);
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
  }, [rig, mode, selected, layout, camera, invalidate, reduced, recenterTick]);
}
