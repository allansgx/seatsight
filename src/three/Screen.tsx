import { useEffect, useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { copy } from '../copy/en';
import { colors } from '../design/tokens';
import { useCinemaStore } from '../store/useCinemaStore';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { createScreenMaterial, createTitleTexture } from './screenMaterial';

export function Screen() {
  const cfg = useCinemaStore((s) => s.cfg);
  const invalidate = useThree((s) => s.invalidate);
  const reduced = useReducedMotion();
  const { width: w, height: h, bottomHeight } = cfg.screen;

  const material = useMemo(() => {
    const title = createTitleTexture(copy.screenTitle, () => invalidate());
    return createScreenMaterial(w / h, title);
  }, [w, h, invalidate]);

  useEffect(() => () => {
    material.uniforms.uTitle.value.dispose();
    material.dispose();
  }, [material]);

  useFrame(({ clock }) => {
    // With reduced motion the film freezes on a nice frame.
    material.uniforms.uTime.value = reduced ? 12 : clock.getElapsedTime();
  });

  const cy = bottomHeight + h / 2;
  const border = 0.28;

  return (
    <group position={[0, cy, 0]}>
      {/* Dark masking frame */}
      <mesh position={[0, 0, 0.1]}>
        <boxGeometry args={[w + border * 2, h + border * 2, 0.16]} />
        <meshStandardMaterial color={colors.room.screenFrame} roughness={0.8} />
      </mesh>
      {/* The picture */}
      <mesh position={[0, 0, 0.185]} material={material}>
        <planeGeometry args={[w, h]} />
      </mesh>
    </group>
  );
}
