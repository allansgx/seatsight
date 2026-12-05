import { useCallback, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { colors } from '../../design/tokens';
import { PERSON } from '../../domain/body';
import { personLook } from '../../domain/occupancy';
import { seatInFront } from '../../domain/occlusion';
import { useCinemaStore } from '../../store/useCinemaStore';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { crowdSync } from './crowdSync';
import { createPersonParts, HEAD_POSE, TORSO_POSE } from '../geometry';

const pick = <T,>(list: readonly T[], r: number) => list[Math.floor(r * list.length) % list.length];

/** Seconds for one person to sit down (or get up), and the longest wave across the room. */
const POP_SEC = 0.42;
const MAX_WAVE_SEC = 1.1;
const DROP = 0.45;

const easeOutBack = (x: number) => {
  const c1 = 1.6;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
};
const smooth = (x: number) => x * x * (3 - 2 * x);

/**
 * Seated audience: the faceted bust (torso, head, hair cap from geometry.ts), one InstancedMesh each.
 * When the occupancy changes, people drop into (or rise out of) their seats in a wave,
 * in arrival order, so the room visibly fills and empties.
 */
export function Audience() {
  const seats = useCinemaStore((s) => s.layout.seats);
  const occupied = useCinemaStore((s) => s.occupied);
  const ranks = useCinemaStore((s) => s.ranks);
  const seed = useCinemaStore((s) => s.cfg.occupancy.seed);
  // The tall "what if" spectator replaces whoever sits in front of us.
  const replaced = useCinemaStore((s) =>
    s.tall.enabled ? (seatInFront(s.layout, s.layout.seats[s.selected])?.index ?? -1) : -1,
  );
  const invalidate = useThree((s) => s.invalidate);
  const reduced = useReducedMotion();

  const torsoRef = useRef<THREE.InstancedMesh>(null);
  const headRef = useRef<THREE.InstancedMesh>(null);
  const hairRef = useRef<THREE.InstancedMesh>(null);

  const geos = useMemo(createPersonParts, []);

  const looks = useMemo(() => seats.map((s) => personLook(s.index, seed)), [seats, seed]);

  // Per seat: shown amount 0..1, where it is heading, and how long until it starts moving.
  const anim = useMemo(
    () => ({
      v: new Float32Array(seats.length),
      target: new Float32Array(seats.length),
      delay: new Float32Array(seats.length),
      active: false,
      started: false,
      /** Occupied seat whose person is hidden behind the tall stand-in (-1 if none). */
      pinned: -1,
    }),
    [seats],
  );

  const write = useCallback(() => {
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
      const v = anim.v[s.index];
      if (v <= 0.001) continue;
      const look = looks[s.index];
      const grow = anim.target[s.index] === 1 ? easeOutBack(v) : smooth(v);
      const k = look.height * Math.max(0.001, grow);
      // Scaled from the backrest (fromBackrest), so a bigger body grows forward, not through it.
      const dz = PERSON.backZ * (1 - k);
      seat.position.set(s.x + Math.sin(s.yaw) * dz, s.floorY + (1 - v) * DROP, s.z + Math.cos(s.yaw) * dz);
      seat.rotation.set(0, s.yaw, 0);
      seat.scale.setScalar(k);
      seat.updateMatrix();

      part.position.set(...TORSO_POSE.pos);
      part.rotation.set(TORSO_POSE.rotX, 0, 0);
      part.scale.set(...TORSO_POSE.scale);
      part.updateMatrix();
      torsoM.setMatrixAt(n, m.multiplyMatrices(seat.matrix, part.matrix));
      torsoM.setColorAt(n, c.set(pick(colors.audience.shirt, look.shirt)));

      part.position.set(...HEAD_POSE.pos);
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

    // The seat under the tall stand-in is still taken, even though its regular is hidden.
    if (crowdSync.shown.length !== seats.length) crowdSync.shown = new Float32Array(seats.length);
    crowdSync.shown.set(anim.v);
    if (anim.pinned >= 0) crowdSync.shown[anim.pinned] = 1;
    crowdSync.version++;
    for (const mesh of [torsoM, headM, hairM]) {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.computeBoundingSphere();
    }
  }, [seats, looks, anim]);

  useLayoutEffect(() => {
    const arriving: number[] = [];
    const leaving: number[] = [];
    anim.pinned = replaced >= 0 && occupied.has(replaced) ? replaced : -1;
    for (const s of seats) {
      const i = s.index;
      const t = occupied.has(i) && i !== replaced ? 1 : 0;
      if (t !== anim.target[i]) {
        anim.target[i] = t;
        (t ? arriving : leaving).push(i);
      }
      // Swap the person in front for the tall spectator at once, without a wave.
      if (i === replaced) anim.v[i] = 0;
    }

    if (!anim.started || reduced) {
      anim.v.set(anim.target);
      anim.started = true;
    } else {
      // Early arrivals sit down first; when emptying, the last to arrive leave first.
      arriving.sort((a, b) => ranks[a] - ranks[b]);
      leaving.sort((a, b) => ranks[b] - ranks[a]);
      for (const list of [arriving, leaving]) {
        const step = Math.min(0.05, MAX_WAVE_SEC / Math.max(1, list.length));
        list.forEach((i, k) => (anim.delay[i] = k * step));
      }
      anim.active = arriving.length + leaving.length > 0;
    }
    write();
    invalidate();
  }, [seats, occupied, replaced, ranks, reduced, anim, write, invalidate]);

  useFrame((_, delta) => {
    if (!anim.active) return;
    const dt = Math.min(delta, 0.1);
    let moving = false;
    for (let i = 0; i < anim.v.length; i++) {
      const target = anim.target[i];
      if (anim.v[i] === target) continue;
      moving = true;
      if (anim.delay[i] > 0) {
        anim.delay[i] -= dt;
        continue;
      }
      const step = dt / POP_SEC;
      anim.v[i] = target > anim.v[i] ? Math.min(target, anim.v[i] + step) : Math.max(target, anim.v[i] - step);
    }
    write();
    // One more frame after the last step, so the seat colours (read in Seats) catch up.
    if (!moving) anim.active = false;
    invalidate();
  });

  const max = seats.length;
  // People are not clickable: rays pass through to the seats behind them.
  const noRaycast = () => null;

  return (
    <group>
      <instancedMesh ref={torsoRef} args={[geos.torso, undefined, max]} raycast={noRaycast}>
        <meshStandardMaterial roughness={0.85} flatShading />
      </instancedMesh>
      <instancedMesh ref={headRef} args={[geos.head, undefined, max]} raycast={noRaycast}>
        <meshStandardMaterial roughness={0.6} flatShading />
      </instancedMesh>
      <instancedMesh ref={hairRef} args={[geos.hair, undefined, max]} raycast={noRaycast}>
        <meshStandardMaterial roughness={0.75} flatShading />
      </instancedMesh>
    </group>
  );
}
