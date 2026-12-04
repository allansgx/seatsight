import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { colors } from '../design/tokens';
import { useCinemaStore } from '../store/useCinemaStore';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { createAvatarGeometry } from './geometry';

/** Blocky teal figure sitting in the chosen seat, plus a floating ring marker in the room view. */
export function UserAvatar() {
  const seat = useCinemaStore((s) => s.layout.seats[s.selected]);
  const mode = useCinemaStore((s) => s.mode);
  const reduced = useReducedMotion();
  const geometry = useMemo(createAvatarGeometry, []);
  const ring = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    if (!ring.current) return;
    const t = reduced ? 0 : clock.getElapsedTime();
    ring.current.position.y = 1.85 + Math.sin(t * 2.2) * 0.06;
    ring.current.rotation.z = t * 0.8;
  });

  return (
    <group position={[seat.x, seat.floorY, seat.z]} rotation={[0, seat.yaw, 0]}>
      {/* Hidden in first person so the camera isn't inside our own head */}
      <mesh geometry={geometry} visible={mode !== 'seat'} raycast={() => null}>
        <meshStandardMaterial
          vertexColors
          color={colors.accent}
          emissive={colors.accent}
          emissiveIntensity={0.32}
          roughness={0.6}
        />
      </mesh>
      <mesh ref={ring} rotation={[Math.PI / 2, 0, 0]} visible={mode === 'room'} raycast={() => null}>
        <torusGeometry args={[0.2, 0.035, 12, 40]} />
        <meshBasicMaterial color={colors.accent} toneMapped={false} />
      </mesh>
    </group>
  );
}
