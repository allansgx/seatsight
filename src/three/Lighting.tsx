import { useLayoutEffect, useRef } from 'react';
import * as THREE from 'three';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';
import { colors } from '../design/tokens';
import { useCinemaStore } from '../store/useCinemaStore';
import { SCREEN_LIGHT_COLOR } from './screenMaterial';

RectAreaLightUniformsLib.init();

/**
 * The screen is the key light (rect area light, falls off naturally with distance so the
 * front rows and stage glow while the back of the room sits in a mauve half-light).
 */
export function Lighting() {
  const cfg = useCinemaStore((s) => s.cfg);
  const rect = useRef<THREE.RectAreaLight>(null);
  const cy = cfg.screen.bottomHeight + cfg.screen.height / 2;

  useLayoutEffect(() => {
    rect.current?.lookAt(0, cy, 20);
  }, [cy]);

  return (
    <>
      <hemisphereLight args={[colors.room.ambientSky, colors.room.ambientGround, 1.7]} />
      {/* Rose back-fill: the room is mostly seen from behind the seats, so their backs must read red, not black */}
      <directionalLight position={[3, 9, 24]} intensity={1.1} color="#ff9ab8" />
      <rectAreaLight
        ref={rect}
        position={[0, cy, 0.3]}
        width={cfg.screen.width}
        height={cfg.screen.height}
        color={SCREEN_LIGHT_COLOR}
        intensity={3.2}
      />
      {/* Soft frontal fill so block faces read clearly */}
      <directionalLight position={[-4, 9, -2]} intensity={0.9} color="#ffd6de" />
      {/* Warm spill on the stage and curtains */}
      <pointLight position={[0, 1.2, 2.2]} intensity={14} distance={14} decay={2} color="#ff9fb0" />
      {/* Projector booth glow at the back */}
      <pointLight position={[0, 6.4, cfg.room.depth - 1]} intensity={6} distance={10} decay={2} color="#c9a3d9" />
    </>
  );
}
