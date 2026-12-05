import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { useCopy } from '../../copy';
import { colors } from '../../design/tokens';
import { useCinemaStore } from '../../store/useCinemaStore';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import * as THREE from 'three';
import { filmAt } from '../../domain/film';
import { createLeaderDigit, createScreenMaterial, createTitleText, filmTime, setFilmPalette } from './screenMaterial';
import { intro } from '../Intro';

/** The seat's title on the film: seconds to fade in, to stay up (from the start), to fade out. */
const TITLE = { fadeIn: 0.8, hold: 4, fadeOut: 1.2 };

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

  // For a moment after you pick a seat (and after the opening countdown), the film's title names
  // it, then the picture is left to the landscape. Frozen by reduced motion, the picture stays clean.
  const titleFrom = useRef<number | null>(null);
  useEffect(() => {
    title.setText(copy.screenTitle(seatId));
    titleFrom.current = null; // starts on the next frame once the countdown is over
  }, [title, seatId, copy]);

  useFrame(({ clock }) => {
    const u = material.uniforms;
    const now = clock.getElapsedTime();
    const t = filmTime(now, reduced);
    u.uTime.value = t;
    setFilmPalette(material, filmAt(t));
    if (titleFrom.current === null && intro.leader === 0) titleFrom.current = now;
    const since = titleFrom.current === null ? -1 : now - titleFrom.current;
    u.uTitleAlpha.value =
      reduced || since < 0 ? 0 : Math.min(1, since / TITLE.fadeIn) * (1 - THREE.MathUtils.clamp((since - TITLE.hold) / TITLE.fadeOut, 0, 1));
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
