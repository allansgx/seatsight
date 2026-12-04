import { useEffect, type RefObject } from 'react';
import * as THREE from 'three';
import { useCinemaStore } from '../../store/useCinemaStore';
import { deviceLook, lookStep, type Look } from '../../domain/orientation';
import { LOOK_PITCH_DOWN, LOOK_PITCH_UP, LOOK_YAW_LIMIT } from './poses';
import { lookActive, type Rig } from './rig';

/**
 * Gyroscope: the phone turns the seated view. Adds how far the phone turned since the last
 * reading, so dragging keeps working on top and the yaw / pitch limits act as soft stops
 * instead of a hard reset.
 */
export function useGyroLook(rig: RefObject<Rig>, invalidate: () => void) {
  const gyro = useCinemaStore((s) => s.gyro);
  const setGyro = useCinemaStore((s) => s.setGyro);
  useEffect(() => {
    if (gyro !== 'on') return;
    const r = rig.current;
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
      if (prev && lookActive(r)) {
        const step = lookStep(prev, next);
        const l = r.look;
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
  }, [rig, gyro, setGyro, invalidate]);
}
