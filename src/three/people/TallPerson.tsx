import { useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { colors } from '../../design/tokens';
import { heightScale, PERSON } from '../../domain/body';
import { createPersonParts, fitBetweenArms, HEAD_POSE, TORSO_POSE } from '../geometry';
import { seatInFront } from '../../domain/occlusion';
import { useCinemaStore } from '../../store/useCinemaStore';
import { useReducedMotion } from '../../hooks/useReducedMotion';

/**
 * The hypothetical tall spectator. Uses exactly the proportions the occlusion maths uses,
 * and grows smoothly when the height slider moves.
 */
export function TallPerson() {
  const enabled = useCinemaStore((s) => s.tall.enabled);
  const heightCm = useCinemaStore((s) => s.tall.heightCm);
  const front = useCinemaStore((s) => seatInFront(s.layout, s.layout.seats[s.selected]));
  const seatPitch = useCinemaStore((s) => s.cfg.seating.seatPitch);
  const invalidate = useThree((s) => s.invalidate);
  const reduced = useReducedMotion();
  const group = useRef<THREE.Group>(null);
  const scale = useRef(heightScale(heightCm));

  const geos = useMemo(createPersonParts, []);

  useFrame(() => {
    if (!group.current) return;
    const target = heightScale(heightCm);
    scale.current = reduced ? target : scale.current + (target - scale.current) * 0.2;
    const s = scale.current;
    // Grows forward from the backrest (fromBackrest), and stays between the seat's arms.
    group.current.scale.set(s * fitBetweenArms(s, seatPitch), s, s);
    group.current.position.z = PERSON.backZ * (1 - s);
    if (Math.abs(target - scale.current) > 1e-4) invalidate();
  });

  if (!enabled || !front) return null;

  return (
    <group position={[front.x, front.floorY, front.z]} rotation={[0, front.yaw, 0]}>
      <group ref={group}>
        <mesh
          geometry={geos.torso}
          position={TORSO_POSE.pos}
          rotation-x={TORSO_POSE.rotX}
          scale={TORSO_POSE.scale}
          raycast={() => null}
        >
          <meshStandardMaterial color="#6d7894" roughness={0.85} flatShading />
        </mesh>
        <mesh geometry={geos.head} position={HEAD_POSE.pos} raycast={() => null}>
          <meshStandardMaterial color={colors.audience.skin[1]} roughness={0.6} flatShading />
        </mesh>
        <mesh geometry={geos.hair} position={HEAD_POSE.pos} raycast={() => null}>
          {/* Lit a touch by its own glow so the shape reads against the bright screen */}
          <meshStandardMaterial
            color={colors.audience.hair[2]}
            emissive={colors.audience.hair[2]}
            emissiveIntensity={0.12}
            roughness={0.75}
            flatShading
          />
        </mesh>
      </group>
    </group>
  );
}
