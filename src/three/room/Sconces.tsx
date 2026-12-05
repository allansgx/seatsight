import { useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { colors } from '../../design/tokens';
import { useCinemaStore } from '../../store/useCinemaStore';
import { mergedBoxes } from '../geometry';
import { intro } from '../Intro';
import { SCONCE, sconceLevel, wallBays, wallSconces } from './wallLayout';

const bodyGeo = mergedBoxes([
  { size: [SCONCE.w, SCONCE.h, SCONCE.depth], pos: [0, 0, SCONCE.depth / 2] },
  // A narrower back plate, so the body reads as a fixture on the wall and not a box.
  { size: [SCONCE.w * 0.6, SCONCE.h * 1.25, 0.02], pos: [0, 0, 0.01], shade: 0.7 },
]);
/** The glowing lips at the top and bottom, where the light leaves the fixture. */
const glowGeo = mergedBoxes([
  { size: [SCONCE.w * 0.82, 0.018, SCONCE.depth * 0.75], pos: [0, SCONCE.h / 2 + 0.009, SCONCE.depth / 2] },
  { size: [SCONCE.w * 0.82, 0.018, SCONCE.depth * 0.75], pos: [0, -SCONCE.h / 2 - 0.009, SCONCE.depth / 2] },
]);
const bodyMat = new THREE.MeshStandardMaterial({ color: colors.room.sconce, vertexColors: true, roughness: 0.6, metalness: 0.25 });

/**
 * Warm sconces on the side walls' fabric: two instanced draw calls. The light they throw is drawn by
 * the fabric's own material (WallFabric), so it falls across the pleats.
 */
export function Sconces() {
  const cfg = useCinemaStore((s) => s.cfg);
  const layout = useCinemaStore((s) => s.layout);
  const body = useRef<THREE.InstancedMesh>(null);
  const glow = useRef<THREE.InstancedMesh>(null);
  const panels = useMemo(() => wallSconces(cfg, wallBays(cfg, layout)), [cfg, layout]);
  const glowMat = useMemo(() => new THREE.MeshBasicMaterial({ color: colors.room.sconceLight, toneMapped: false }), []);

  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const one = new THREE.Vector3(1, 1, 1);
    panels.forEach((p, i) => {
      q.setFromEuler(new THREE.Euler(0, p.rotY, 0));
      m.compose(new THREE.Vector3(p.x, SCONCE.y, p.z), q, one);
      body.current!.setMatrixAt(i, m);
      glow.current!.setMatrixAt(i, m);
    });
    for (const r of [body, glow]) {
      r.current!.instanceMatrix.needsUpdate = true;
      r.current!.computeBoundingSphere();
    }
  }, [panels]);

  // Full with the house lights up; dimmed, not off, once the film is on.
  useFrame(() => {
    glowMat.color.set(colors.room.sconceLight).multiplyScalar(0.6 + 0.4 * sconceLevel(intro.house));
  });

  const n = panels.length;
  return (
    <group key={n}>
      <instancedMesh ref={body} args={[bodyGeo, bodyMat, n]} />
      <instancedMesh ref={glow} args={[glowGeo, glowMat, n]} />
    </group>
  );
}
