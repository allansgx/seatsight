import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { useCopy } from '../copy';
import { colors } from '../design/tokens';
import { useCinemaStore } from '../store/useCinemaStore';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { createLeaderDigit, createScreenMaterial, createTitleText } from './screenMaterial';
import { intro } from './Intro';

export function Screen() {
  const copy = useCopy();
  const cfg = useCinemaStore((s) => s.cfg);
  const seatId = useCinemaStore((s) => s.layout.seats[s.selected].id);
  const invalidate = useThree((s) => s.invalidate);
  const reduced = useReducedMotion();
  const { width: w, height: h, bottomHeight } = cfg.screen;
  const digitShown = useRef(0);

  const { material, title, digit } = useMemo(() => {
    const title = createTitleText(() => invalidate());
    const digit = createLeaderDigit(() => invalidate());
    return { material: createScreenMaterial(w / h, title.texture, digit.texture), title, digit };
  }, [w, h, invalidate]);

  useEffect(
    () => () => {
      title.dispose();
      digit.dispose();
      material.dispose();
    },
    [material, title, digit],
  );

  // The film's title names the seat you're looking from.
  useEffect(() => title.setText(copy.screenTitle(seatId)), [title, seatId, copy]);

  useFrame(({ clock }) => {
    const u = material.uniforms;
    // With reduced motion the film freezes on a nice frame.
    u.uTime.value = reduced ? 12 : clock.getElapsedTime();
    u.uLeader.value = intro.leader;
    if (intro.leader > 0) {
      const n = Math.max(1, 3 - Math.floor(intro.leaderT)); // 3, 2, 1
      if (n !== digitShown.current) {
        digitShown.current = n;
        digit.setText(String(n));
      }
      u.uSweep.value = intro.leaderT >= 3 ? 1 : intro.leaderT % 1;
    }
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
