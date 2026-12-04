import { useLayoutEffect, useMemo, useRef } from 'react';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { colors } from '../design/tokens';
import { personLook } from '../domain/occupancy';
import { PERSON } from '../domain/body';
import { seatInFront } from '../domain/occlusion';
import { useCinemaStore } from '../store/useCinemaStore';

const pick = <T,>(list: readonly T[], r: number) => list[Math.floor(r * list.length) % list.length];

/**
 * Seated audience: rounded torso, sphere head and a hair cap, one InstancedMesh each.
 * Only occupied seats get a person; the count is updated instead of re-creating meshes.
 */
export function Audience() {
  const seats = useCinemaStore((s) => s.layout.seats);
  const occupied = useCinemaStore((s) => s.occupied);
  const seed = useCinemaStore((s) => s.cfg.occupancy.seed);
  // The tall "what if" spectator replaces whoever sits in front of us.
  const replaced = useCinemaStore((s) =>
    s.tall.enabled ? (seatInFront(s.layout, s.layout.seats[s.selected])?.index ?? -1) : -1,
  );
  const invalidate = useThree((s) => s.invalidate);

  const torsoRef = useRef<THREE.InstancedMesh>(null);
  const headRef = useRef<THREE.InstancedMesh>(null);
  const hairRef = useRef<THREE.InstancedMesh>(null);

  const geos = useMemo(() => {
    const torso = new THREE.CylinderGeometry(PERSON.torsoRTop, PERSON.torsoRBottom, PERSON.torsoH, 16, 1);
    torso.translate(0, PERSON.torsoH / 2, 0);
    const head = new THREE.SphereGeometry(PERSON.headR, 28, 18);
    // Hair: upper part of a slightly larger sphere, tilted back.
    const hair = new THREE.SphereGeometry(PERSON.hairR, 28, 12, 0, Math.PI * 2, 0, Math.PI * 0.56);
    hair.rotateX(0.5); // tilt the cap backwards: covers the back of the head, leaves the face
    return { torso, head, hair };
  }, []);

  useLayoutEffect(() => {
    const torsoM = torsoRef.current!;
    const headM = headRef.current!;
    const hairM = hairRef.current!;
    const seat = new THREE.Object3D();
    const part = new THREE.Object3D();
    const m = new THREE.Matrix4();
    const c = new THREE.Color();
    let n = 0;
    let hairN = 0;

    for (const s of seats) {
      if (!occupied.has(s.index) || s.index === replaced) continue;
      const look = personLook(s.index, seed);
      seat.position.set(s.x, s.floorY, s.z);
      seat.rotation.set(0, s.yaw, 0);
      seat.scale.setScalar(look.height);
      seat.updateMatrix();

      part.position.set(0, PERSON.torsoY0, PERSON.torsoBack);
      part.rotation.set(0.08, 0, 0);
      part.scale.set(1, 1, 0.8);
      part.updateMatrix();
      torsoM.setMatrixAt(n, m.multiplyMatrices(seat.matrix, part.matrix));
      torsoM.setColorAt(n, c.set(pick(colors.audience.shirt, look.shirt)));

      part.position.set(0, PERSON.headY, PERSON.headBack);
      part.rotation.set(0, 0, look.lean);
      part.scale.setScalar(1);
      part.updateMatrix();
      const headMatrix = m.multiplyMatrices(seat.matrix, part.matrix).clone();
      headM.setMatrixAt(n, headMatrix);
      headM.setColorAt(n, c.set(pick(colors.audience.skin, look.skin)));

      if (!look.bald) {
        hairM.setMatrixAt(hairN, headMatrix);
        hairM.setColorAt(hairN, c.set(pick(colors.audience.hair, look.hair)));
        hairN++;
      }
      n++;
    }

    torsoM.count = n;
    headM.count = n;
    hairM.count = hairN;
    for (const mesh of [torsoM, headM, hairM]) {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.computeBoundingSphere();
    }
    invalidate();
  }, [seats, occupied, seed, replaced, invalidate]);

  const max = seats.length;
  // People are not clickable: rays pass through to the seats behind them.
  const noRaycast = () => null;

  return (
    <group>
      <instancedMesh ref={torsoRef} args={[geos.torso, undefined, max]} raycast={noRaycast}>
        <meshStandardMaterial roughness={0.85} />
      </instancedMesh>
      <instancedMesh ref={headRef} args={[geos.head, undefined, max]} raycast={noRaycast}>
        <meshStandardMaterial roughness={0.6} />
      </instancedMesh>
      <instancedMesh ref={hairRef} args={[geos.hair, undefined, max]} raycast={noRaycast}>
        <meshStandardMaterial roughness={0.75} />
      </instancedMesh>
    </group>
  );
}
