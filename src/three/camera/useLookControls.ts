import { useEffect, type RefObject } from 'react';
import * as THREE from 'three';
import { clampLook, lookActive, type Rig } from './rig';

/**
 * Mouse, touch and keyboard for the camera.
 *  - seated: drag to look around, wheel or pinch to zoom (narrows the FOV), arrows and +/-.
 *  - room / me: OrbitControls handles the pointer; arrows orbit and zoom from the keyboard.
 */
export function useLookControls(
  rig: RefObject<Rig>,
  gl: THREE.WebGLRenderer,
  camera: THREE.PerspectiveCamera,
  invalidate: () => void,
) {
  useEffect(() => {
    const el = gl.domElement;
    const r = rig.current;
    const pointers = new Map<number, { x: number; y: number }>();
    let pinchDist = 0;

    const radPerPx = () => THREE.MathUtils.degToRad(r.look.fov) / el.clientHeight;
    const changed = () => {
      clampLook(r);
      invalidate();
    };

    const down = (e: PointerEvent) => {
      if (!lookActive(r)) return;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      el.setPointerCapture(e.pointerId);
      if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        pinchDist = Math.hypot(a.x - b.x, a.y - b.y);
      }
    };
    const move = (e: PointerEvent) => {
      if (!lookActive(r) || !pointers.has(e.pointerId)) return;
      const prev = pointers.get(e.pointerId)!;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 1) {
        const k = radPerPx();
        // Drag the world: moving right turns the view left.
        r.look.wantYaw -= (e.clientX - prev.x) * k;
        r.look.wantPitch += (e.clientY - prev.y) * k;
        changed();
      } else if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinchDist > 0) r.look.wantFov *= pinchDist / d;
        pinchDist = d;
        changed();
      }
    };
    const up = (e: PointerEvent) => {
      pointers.delete(e.pointerId);
      if (pointers.size < 2) pinchDist = 0;
    };
    const wheel = (e: WheelEvent) => {
      if (!lookActive(r)) return;
      e.preventDefault();
      r.look.wantFov *= Math.exp(e.deltaY * 0.0012);
      changed();
    };
    const key = (e: KeyboardEvent) => {
      const step = THREE.MathUtils.degToRad(6);
      if (lookActive(r)) {
        const l = r.look;
        if (e.key === 'ArrowLeft') l.wantYaw -= step;
        else if (e.key === 'ArrowRight') l.wantYaw += step;
        else if (e.key === 'ArrowUp') l.wantPitch += step;
        else if (e.key === 'ArrowDown') l.wantPitch -= step;
        else if (e.key === '+' || e.key === '=') l.wantFov *= 0.85;
        else if (e.key === '-') l.wantFov /= 0.85;
        else return;
        e.preventDefault();
        changed();
      } else if (r.controls?.enabled) {
        // Keyboard orbit for room / me modes
        const c = r.controls;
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
  }, [rig, gl, camera, invalidate]);
}
