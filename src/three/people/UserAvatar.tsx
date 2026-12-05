import { useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { body, heightScale, PERSON } from '../../domain/body';
import * as THREE from 'three';
import { colors } from '../../design/tokens';
import { useCinemaStore } from '../../store/useCinemaStore';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { createAvatarGeometry, fitBetweenArms } from '../geometry';

/** You: the audience's faceted bust in glowing teal, in the chosen seat, plus a floating ring in the room view. */
export function UserAvatar() {
  const seat = useCinemaStore((s) => s.layout.seats[s.selected]);
  const mode = useCinemaStore((s) => s.mode);
  const heightCm = useCinemaStore((s) => s.myHeightCm);
  const seatPitch = useCinemaStore((s) => s.cfg.seating.seatPitch);
  const invalidate = useThree((s) => s.invalidate);
  const reduced = useReducedMotion();
  const geometry = useMemo(createAvatarGeometry, []);
  const ring = useRef<THREE.Mesh>(null);
  const figure = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    // Grow / shrink smoothly with the height slider.
    const target = heightScale(heightCm);
    if (figure.current) {
      const s = figure.current.scale.y;
      const next = reduced ? target : s + (target - s) * 0.2;
      figure.current.scale.set(next * fitBetweenArms(next, seatPitch), next, next);
      // Scale about the cushion so you stay seated (short legs dangle, as they do), and from the
      // backrest so a bigger body grows forward, not through it.
      figure.current.position.y = body.seatHeight * (1 - next);
      figure.current.position.z = PERSON.backZ * (1 - next);
      if (Math.abs(target - next) > 1e-4) invalidate();
    }
    if (!ring.current) return;
    const t = reduced ? 0 : clock.getElapsedTime();
    ring.current.position.y = 1.85 * target + Math.sin(t * 2.2) * 0.06;
    ring.current.rotation.z = t * 0.8;
  });

  return (
    <group position={[seat.x, seat.floorY, seat.z]} rotation={[0, seat.yaw, 0]}>
      {/* Hidden in first person so the camera isn't inside our own head */}
      <mesh ref={figure} geometry={geometry} visible={mode !== 'seat'} raycast={() => null}>
        <meshStandardMaterial
          vertexColors
          color={colors.accent}
          emissive={colors.accent}
          emissiveIntensity={0.32}
          roughness={0.6}
          flatShading
        />
      </mesh>
      <mesh ref={ring} rotation={[Math.PI / 2, 0, 0]} visible={mode === 'room'} raycast={() => null}>
        <torusGeometry args={[0.2, 0.035, 12, 40]} />
        <meshBasicMaterial color={colors.accent} toneMapped={false} />
      </mesh>
    </group>
  );
}
