import { useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { colors } from '../../design/tokens';
import { peekAudio } from '../../audio/engine';
import { listenerFor } from '../../domain/sound';
import { useCinemaStore } from '../../store/useCinemaStore';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { mergedBoxes } from '../geometry';

const RINGS_PER_SPEAKER = 3;
const RING_PERIOD = 1.5;
const RING_MAX = 1.9;

const cabinetGeo = mergedBoxes([
  { size: [0.52, 0.78, 0.34], pos: [0, 0, 0] },
  { size: [0.1, 0.1, 0.8], pos: [0, 0.2, -0.5] }, // wall bracket
]);
const grilleGeo = new THREE.PlaneGeometry(0.44, 0.7);
const cabinetMat = new THREE.MeshStandardMaterial({ color: colors.room.speaker, vertexColors: true, roughness: 0.8 });
const grilleMat = new THREE.MeshStandardMaterial({ color: colors.room.speakerGrille, roughness: 0.95 });
const ringGeo = new THREE.RingGeometry(0.93, 1, 48);
const ringMat = new THREE.MeshBasicMaterial({
  transparent: true,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
  toneMapped: false,
  side: THREE.DoubleSide,
});

/**
 * Surround speaker cabinets on the side walls (the screen channels hide behind the screen),
 * sound rings that pulse with each speaker's real level while audio plays, and the
 * Web Audio listener kept at the selected seat. In "From seat" the listener turns with
 * the camera, so looking around also turns the sound.
 */
export function Speakers() {
  const cfg = useCinemaStore((s) => s.cfg);
  const sound = useCinemaStore((s) => s.sound);
  const reduced = useReducedMotion();
  const rings = useRef<THREE.InstancedMesh>(null);

  const placed = useMemo(
    () =>
      cfg.speakers.map((s) => {
        const surround = Math.abs(s.x) > cfg.screen.width / 2 + 1 || s.z > 2;
        // Screen channels face the audience; surrounds face across the room, angled down a little.
        const dir = surround ? new THREE.Vector3(-Math.sign(s.x), -0.25, 0).normalize() : new THREE.Vector3(0, 0, 1);
        const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir);
        // Rings of screen channels sit just in front of the picture.
        const ringPos = surround ? new THREE.Vector3(s.x, s.y, s.z).addScaledVector(dir, 0.2) : new THREE.Vector3(s.x, s.y, 0.24);
        return { ...s, surround, quat, ringPos };
      }),
    [cfg],
  );

  const tmp = useMemo(() => ({ o: new THREE.Object3D(), c: new THREE.Color(), gold: new THREE.Color(colors.room.soundRing) }), []);
  const eye = useMemo(() => new THREE.Vector3(), []);
  const fwd = useMemo(() => new THREE.Vector3(), []);

  useLayoutEffect(() => {
    if (rings.current) rings.current.count = 0;
  }, [sound]);

  useFrame(({ camera, clock }) => {
    const audio = peekAudio();
    if (sound !== 'on' || !audio) return;
    const st = useCinemaStore.getState();
    const seat = st.layout.seats[st.selected];
    const l = listenerFor(seat, st.myHeightCm);
    if (st.mode === 'seat') {
      camera.getWorldPosition(eye);
      camera.getWorldDirection(fwd);
      audio.setListener({ x: eye.x, y: eye.y, z: eye.z }, { x: fwd.x, y: fwd.y, z: fwd.z });
    } else {
      audio.setListener(l.position, l.forward);
    }

    const mesh = rings.current;
    if (!mesh || reduced) return;
    const levels = audio.levels();
    const t = clock.elapsedTime;
    let n = 0;
    for (const p of placed) {
      const level = levels.get(p.id) ?? 0;
      const active = st.checking === p.id;
      // Never draw over the film from the seat unless that speaker is being checked.
      const presence = active ? 1 : p.surround ? 0.55 : st.mode === 'seat' ? 0 : 0.18;
      if (presence === 0) continue;
      for (let k = 0; k < RINGS_PER_SPEAKER; k++) {
        const phase = (t / RING_PERIOD + k / RINGS_PER_SPEAKER) % 1;
        const r = 0.2 + phase * (RING_MAX - 0.2) * (active ? 1.25 : p.surround ? 0.7 : 1);
        tmp.o.position.copy(p.ringPos);
        tmp.o.quaternion.copy(p.quat);
        tmp.o.scale.setScalar(r);
        tmp.o.updateMatrix();
        mesh.setMatrixAt(n, tmp.o.matrix);
        // Additive blending: darker colour = more transparent.
        const strength = (1 - phase) * Math.min(1, level * (p.surround ? 1.6 : 1.1)) * presence;
        mesh.setColorAt(n, tmp.c.copy(tmp.gold).multiplyScalar(strength));
        n++;
      }
    }
    mesh.count = n;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  });

  return (
    <group>
      {placed
        .filter((p) => p.surround)
        .map((p) => (
          <group key={p.id} position={[p.x, p.y, p.z]} quaternion={p.quat}>
            <mesh geometry={cabinetGeo} material={cabinetMat} />
            <mesh geometry={grilleGeo} material={grilleMat} position={[0, 0, 0.172]} />
          </group>
        ))}
      <instancedMesh
        ref={rings}
        args={[ringGeo, ringMat, placed.length * RINGS_PER_SPEAKER]}
        raycast={() => null}
        frustumCulled={false}
        renderOrder={3}
      />
    </group>
  );
}
