import { useEffect, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { colors } from '../../design/tokens';
import { useCinemaStore } from '../../store/useCinemaStore';
import { intro } from '../Intro';
import { FABRIC, SCONCE, sconceLevel, wallBays, type WallBay } from './wallLayout';

/** Baked tone of the two faces of a pleat, so the folds read even where the room's light is flat. */
const FOLD_TONES = [1, 0.84];
/** The sconce's light on the fabric at full level (linear emissive). */
const WASH = 0.3;

/**
 * The side walls' pleated fabric as one mesh: vertical folds in a zigzag along the wall, the valleys
 * against it and the peaks `pleat` in front. Flat faces, low-poly. Each vertex also carries where it
 * sits from its bay's sconce (`aWash`: along the wall, the bay's half width, lit or not) and how far
 * its face turns along the wall (`aFold`), for the sconce light.
 */
function pleatedFabric(halfW: number, bays: WallBay[]): THREE.BufferGeometry {
  const pos: number[] = [];
  const nor: number[] = [];
  const col: number[] = [];
  const wash: number[] = [];
  const fold: number[] = [];
  for (const b of bays) {
    const n = Math.max(1, Math.round((b.z1 - b.z0) / FABRIC.pitch)) * 2;
    const mid = (b.z0 + b.z1) / 2;
    const half = (b.z1 - b.z0) / 2;
    const zs = Array.from({ length: n + 1 }, (_, i) => b.z0 + ((b.z1 - b.z0) * i) / n);
    // Peaks (even) stand off the wall, valleys (odd) lie against it, so bays meet at a peak.
    const xs = zs.map((_, i) => b.side * (halfW - FABRIC.gap - (i % 2 ? 0 : FABRIC.pleat)));
    for (let i = 0; i < n; i++) {
      const [xa, xb, za, zb] = [xs[i], xs[i + 1], zs[i], zs[i + 1]];
      // Normal into the room, perpendicular to the face.
      let [nx, nz] = [zb - za, -(xb - xa)];
      const len = Math.hypot(nx, nz);
      [nx, nz] = [nx / len, nz / len];
      if (nx * -b.side < 0) [nx, nz] = [-nx, -nz];
      const tone = FOLD_TONES[i % 2];
      const corner = (x: number, y: number, z: number) => {
        pos.push(x, y, z);
        nor.push(nx, 0, nz);
        col.push(tone, tone, tone);
        wash.push(z - mid, half, b.lit ? 1 : 0);
        fold.push(nz);
      };
      const A = [xa, b.bottom, za] as const;
      const B = [xb, b.bottom, zb] as const;
      const C = [xb, b.top, zb] as const;
      const Dv = [xa, b.top, za] as const;
      // Wind the quad so its front faces the room: A→B→C turns towards (-(zb-za), 0, xb-xa).
      const front = -(zb - za) * nx + (xb - xa) * nz > 0;
      const tris = front ? [A, B, C, A, C, Dv] : [A, C, B, A, Dv, C];
      for (const p of tris) corner(...p);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('aWash', new THREE.Float32BufferAttribute(wash, 3));
  g.setAttribute('aFold', new THREE.Float32BufferAttribute(fold, 1));
  g.computeBoundingSphere();
  return g;
}

/** Largest lean of a pleat face's normal along the wall, to normalise it in the shader. */
const FOLD_LEAN = FABRIC.pleat / Math.hypot(FABRIC.pitch / 2, FABRIC.pleat);

/**
 * The light a sconce throws on its bay, added as emission: a fan opening upwards and a shorter one
 * downwards, with a hot spot at the fixture, kept inside the bay. The pleat faces turned towards the
 * fixture catch it, the others fall into shade, so the fan breaks into vertical stripes of lit fabric.
 */
const washChunk = /* glsl */ `
  uniform vec3 uSconceColor;
  uniform float uSconceLevel;
  varying vec3 vWash;
  varying float vFold;
  varying float vWallY;
  float sconceWash() {
    if (vWash.z < 0.5) return 0.0;
    vec2 p = vec2(vWash.x, vWallY - ${SCONCE.y.toFixed(3)});
    bool up = p.y > 0.0;
    float d = max(abs(p.y) - ${(SCONCE.h / 2).toFixed(3)}, 0.0);
    float spread = min(0.09 + d * (up ? 0.3 : 0.24), vWash.y * 0.85);
    float across = 1.0 - smoothstep(spread * 0.45, spread, abs(p.x));
    float along = exp(-d * (up ? 0.75 : 1.0));
    float fan = across * along * (up ? 0.9 : 0.7);
    float core = exp(-length(p * vec2(1.0, 0.7)) * 5.0) * 0.5;
    // +1 on the face turned towards the fixture, -1 on the face turned away; even right above it.
    float facing = clamp(-clamp(p.x / 0.12, -1.0, 1.0) * vFold / ${FOLD_LEAN.toFixed(3)}, -1.0, 1.0);
    float caught = 0.62 + 0.38 * facing;
    return fan * caught + core;
  }
`;

/** Pleated fabric on both side walls, lit by the sconces: one draw call. */
export function WallFabric() {
  const cfg = useCinemaStore((s) => s.cfg);
  const layout = useCinemaStore((s) => s.layout);
  const geometry = useMemo(() => pleatedFabric(cfg.room.width / 2, wallBays(cfg, layout)), [cfg, layout]);
  useEffect(() => () => geometry.dispose(), [geometry]);

  const { material, uniforms } = useMemo(() => {
    const uniforms = {
      uSconceColor: { value: new THREE.Color(colors.room.sconceLight).multiplyScalar(WASH) },
      uSconceLevel: { value: sconceLevel(1) },
    };
    const material = new THREE.MeshStandardMaterial({ color: colors.room.wallFabric, vertexColors: true, roughness: 0.95, metalness: 0 });
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms);
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          '#include <common>\nattribute vec3 aWash;\nattribute float aFold;\nvarying vec3 vWash;\nvarying float vFold;\nvarying float vWallY;',
        )
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWash = aWash;\nvFold = aFold;\nvWallY = position.y;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\n${washChunk}`)
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += uSconceColor * uSconceLevel * sconceWash();');
    };
    return { material, uniforms };
  }, []);

  useFrame(() => {
    uniforms.uSconceLevel.value = sconceLevel(intro.house);
  });

  return <mesh geometry={geometry} material={material} />;
}
