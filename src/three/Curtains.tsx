import { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { colors } from '../design/tokens';
import { mulberry32 } from '../domain/occupancy';
import { useCinemaStore } from '../store/useCinemaStore';

/** Folds are vertical cylinders side by side, alternating two tones of red/pink. */
export function Curtains() {
  const cfg = useCinemaStore((s) => s.cfg);
  const ref = useRef<THREE.InstancedMesh>(null);

  const folds = useMemo(() => {
    const rand = mulberry32(7);
    const list: { x: number; z: number; h: number; r: number; light: boolean }[] = [];
    const inner = cfg.screen.width / 2 + 0.25;
    const perSide = 9;
    const spacing = 0.2;
    const top = cfg.screen.bottomHeight + cfg.screen.height + 1.1;
    const height = top - cfg.stage.height;
    for (const side of [-1, 1]) {
      for (let i = 0; i < perSide; i++) {
        list.push({
          x: side * (inner + i * spacing),
          z: cfg.stage.depth * 0.22 + (i % 2) * 0.09 + rand() * 0.03,
          h: height - rand() * 0.15,
          r: 0.13 + rand() * 0.025,
          light: i % 2 === 0,
        });
      }
    }
    return list;
  }, [cfg]);

  const geometry = useMemo(() => {
    const g = new THREE.CylinderGeometry(1, 1, 1, 14, 1, false);
    g.translate(0, 0.5, 0); // origin at the base
    return g;
  }, []);

  useLayoutEffect(() => {
    const mesh = ref.current!;
    const m = new THREE.Matrix4();
    const c = new THREE.Color();
    folds.forEach((f, i) => {
      m.makeScale(f.r, f.h, f.r * 0.85).setPosition(f.x, cfg.stage.height, f.z);
      mesh.setMatrixAt(i, m);
      mesh.setColorAt(i, c.set(f.light ? colors.room.curtainLight : colors.room.curtain));
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [folds, cfg]);

  return (
    <instancedMesh ref={ref} args={[geometry, undefined, folds.length]}>
      <meshStandardMaterial roughness={0.7} metalness={0} />
    </instancedMesh>
  );
}
