import { useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { colors } from '../../design/tokens';
import { mulberry32 } from '../../domain/occupancy';
import { useCinemaStore } from '../../store/useCinemaStore';
import { intro } from '../Intro';

/**
 * Folds are vertical cylinders side by side, alternating two tones of red/pink. Closed, each half
 * spreads from the centre line to its outer edge, folds widened so they overlap; the intro opens
 * them into the bunched folds beside the screen.
 */
export function Curtains() {
  const cfg = useCinemaStore((s) => s.cfg);
  const ref = useRef<THREE.InstancedMesh>(null);
  const applied = useRef(-1);

  const folds = useMemo(() => {
    const rand = mulberry32(7);
    const list: { x: number; closedX: number; z: number; h: number; r: number; closedR: number; light: boolean }[] = [];
    const inner = cfg.screen.width / 2 + 0.25;
    const perSide = 9;
    const spacing = 0.2;
    const outer = inner + (perSide - 1) * spacing;
    const closedSpacing = (outer - 0.08) / (perSide - 1);
    const top = cfg.screen.bottomHeight + cfg.screen.height + 1.1;
    const height = top - cfg.stage.height;
    for (const side of [-1, 1]) {
      for (let i = 0; i < perSide; i++) {
        const r = 0.13 + rand() * 0.025;
        list.push({
          x: side * (inner + i * spacing),
          closedX: side * (0.08 + i * closedSpacing),
          z: cfg.stage.depth * 0.22 + (i % 2) * 0.09 + rand() * 0.03,
          h: height - rand() * 0.15,
          r,
          closedR: Math.max(r, closedSpacing * 0.64),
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

  const place = (open: number) => {
    const mesh = ref.current;
    if (!mesh) return;
    const m = new THREE.Matrix4();
    folds.forEach((f, i) => {
      const x = THREE.MathUtils.lerp(f.closedX, f.x, open);
      const r = THREE.MathUtils.lerp(f.closedR, f.r, open);
      m.makeScale(r, f.h, f.r * 0.85).setPosition(x, cfg.stage.height, f.z);
      mesh.setMatrixAt(i, m);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
    applied.current = open;
  };

  useLayoutEffect(() => {
    const mesh = ref.current!;
    const c = new THREE.Color();
    folds.forEach((f, i) => mesh.setColorAt(i, c.set(f.light ? colors.room.curtainLight : colors.room.curtain)));
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    place(intro.curtain);
  }, [folds, cfg]); // place() only reads folds and cfg

  useFrame(() => {
    if (intro.curtain !== applied.current) place(intro.curtain);
  });

  return (
    <instancedMesh ref={ref} args={[geometry, undefined, folds.length]}>
      <meshStandardMaterial roughness={0.7} metalness={0} />
    </instancedMesh>
  );
}
