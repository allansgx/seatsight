import { useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { colors } from '../design/tokens';
import { PERSON, heightScale } from '../domain/body';
import { seatInFront } from '../domain/occlusion';
import { useCinemaStore } from '../store/useCinemaStore';
import { useReducedMotion } from '../hooks/useReducedMotion';

/**
 * The hypothetical tall spectator. Uses exactly the proportions the occlusion maths uses,
 * and grows smoothly when the height slider moves.
 */
export function TallPerson() {
  const enabled = useCinemaStore((s) => s.tall.enabled);
  const heightCm = useCinemaStore((s) => s.tall.heightCm);
  const front = useCinemaStore((s) => seatInFront(s.layout, s.layout.seats[s.selected]));
  const invalidate = useThree((s) => s.invalidate);
  const reduced = useReducedMotion();
  const group = useRef<THREE.Group>(null);
  const scale = useRef(heightScale(heightCm));

  const geos = useMemo(() => {
    const torso = new THREE.CylinderGeometry(PERSON.torsoRTop, PERSON.torsoRBottom, PERSON.torsoH, 18, 1);
    torso.translate(0, PERSON.torsoH / 2, 0);
    const hair = new THREE.SphereGeometry(PERSON.hairR, 28, 12, 0, Math.PI * 2, 0, Math.PI * 0.56);
    hair.rotateX(0.5);
    return { torso, head: new THREE.SphereGeometry(PERSON.headR, 28, 18), hair };
  }, []);

  useFrame(() => {
    if (!group.current) return;
    const target = heightScale(heightCm);
    scale.current = reduced ? target : scale.current + (target - scale.current) * 0.2;
    group.current.scale.setScalar(scale.current);
    if (Math.abs(target - scale.current) > 1e-4) invalidate();
  });

  if (!enabled || !front) return null;

  return (
    <group position={[front.x, front.floorY, front.z]} rotation={[0, front.yaw, 0]}>
      <group ref={group}>
        <mesh geometry={geos.torso} position={[0, PERSON.torsoY0, PERSON.torsoBack]} scale={[1, 1, 0.8]} raycast={() => null}>
          <meshStandardMaterial color="#6d7894" roughness={0.85} />
        </mesh>
        <mesh geometry={geos.head} position={[0, PERSON.headY, PERSON.headBack]} raycast={() => null}>
          <meshStandardMaterial color={colors.audience.skin[1]} roughness={0.6} />
        </mesh>
        <mesh geometry={geos.hair} position={[0, PERSON.headY, PERSON.headBack]} raycast={() => null}>
          {/* Lit a touch by its own glow so the shape reads against the bright screen */}
          <meshStandardMaterial color={colors.audience.hair[2]} emissive={colors.audience.hair[2]} emissiveIntensity={0.12} roughness={0.75} />
        </mesh>
      </group>
    </group>
  );
}
