import { useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { colors } from '../design/tokens';
import { useCinemaStore } from '../store/useCinemaStore';
import { intro } from './Intro';
import { PANEL, SCONCE, sconceLevel, wallPanels } from './wallLayout';

/** Baked tone of the two faces of a pleat, so the folds read even where the room's light is flat. */
const FOLD_TONES = [1, 0.84];
/** The sconce's light on the fabric at full level (linear emissive). */
const WASH = 0.3;

/**
 * A panel of pleated fabric: vertical folds in a zigzag, the peaks on the panel's plane and the
 * valleys `pleat` behind it, so a fixture can sit on the front. Flat faces, low-poly.
 */
function pleatedPanel(): THREE.BufferGeometry {
  const { width: w, height: h, folds, pleat } = PANEL;
  const n = folds * 2;
  const xs = Array.from({ length: n + 1 }, (_, i) => -w / 2 + (i * w) / n);
  const zs = xs.map((_, i) => (i % 2 ? -pleat : 0));
  const pos: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  const col: number[] = [];
  for (let i = 0; i < n; i++) {
    const [x0, x1, z0, z1] = [xs[i], xs[i + 1], zs[i], zs[i + 1]];
    const len = Math.hypot(x1 - x0, z1 - z0);
    const nx = -(z1 - z0) / len;
    const nz = (x1 - x0) / len;
    const tone = FOLD_TONES[i % 2];
    const corner = (x: number, y: number, z: number) => {
      pos.push(x, y, z);
      nor.push(nx, 0, nz);
      uv.push((x + w / 2) / w, (y + h / 2) / h);
      col.push(tone, tone, tone);
    };
    corner(x0, -h / 2, z0);
    corner(x1, -h / 2, z1);
    corner(x1, h / 2, z1);
    corner(x0, -h / 2, z0);
    corner(x1, h / 2, z1);
    corner(x0, h / 2, z0);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}

/** Largest sideways lean of a pleat face's normal, to normalise it in the shader. */
const FOLD_LEAN = (() => {
  const half = PANEL.width / (PANEL.folds * 2);
  return PANEL.pleat / Math.hypot(half, PANEL.pleat);
})();

/**
 * The light a sconce throws on its panel, added as emission: a fan opening upwards and a shorter
 * one downwards, with a hot spot at the fixture. The pleat faces turned towards the fixture catch
 * it, the others fall into shade, so the fan breaks into the vertical stripes of lit fabric.
 */
const washChunk = /* glsl */ `
  uniform vec3 uSconceColor;
  uniform float uSconceLevel;
  varying vec2 vPanelUv;
  varying float vFoldX;
  float sconceWash() {
    vec2 p = (vPanelUv - 0.5) * vec2(${PANEL.width.toFixed(3)}, ${PANEL.height.toFixed(3)}) - vec2(0.0, ${(SCONCE.y - PANEL.y).toFixed(3)});
    bool up = p.y > 0.0;
    float d = max(abs(p.y) - ${(SCONCE.h / 2).toFixed(3)}, 0.0);
    float spread = 0.09 + d * (up ? 0.3 : 0.24);
    float across = 1.0 - smoothstep(spread * 0.45, spread, abs(p.x));
    float along = exp(-d * (up ? 0.75 : 1.0));
    float fan = across * along * (up ? 0.9 : 0.7);
    float core = exp(-length(p * vec2(1.0, 0.7)) * 5.0) * 0.5;
    // +1 on the face turned towards the fixture, -1 on the face turned away; even right above it.
    float facing = -clamp(p.x / 0.12, -1.0, 1.0) * vFoldX / ${FOLD_LEAN.toFixed(3)};
    float caught = 0.62 + 0.38 * facing;
    float edge = smoothstep(0.0, 0.03, vPanelUv.x) * smoothstep(1.0, 0.97, vPanelUv.x) * smoothstep(0.0, 0.04, vPanelUv.y) * smoothstep(1.0, 0.96, vPanelUv.y);
    return (fan * caught + core) * edge;
  }
`;

/** Pleated fabric panels on the side walls, lit by their sconces: one instanced draw call. */
export function WallPanels() {
  const cfg = useCinemaStore((s) => s.cfg);
  const ref = useRef<THREE.InstancedMesh>(null);
  const panels = useMemo(() => wallPanels(cfg), [cfg]);

  const { geometry, material, uniforms } = useMemo(() => {
    const uniforms = {
      uSconceColor: { value: new THREE.Color(colors.room.sconceLight).multiplyScalar(WASH) },
      uSconceLevel: { value: sconceLevel(1) },
    };
    const material = new THREE.MeshStandardMaterial({ color: '#ffffff', vertexColors: true, roughness: 0.95, metalness: 0 });
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec2 vPanelUv;\nvarying float vFoldX;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPanelUv = uv;\nvFoldX = normal.x;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\n${washChunk}`)
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += uSconceColor * uSconceLevel * sconceWash();');
    };
    return { geometry: pleatedPanel(), material, uniforms };
  }, []);

  useLayoutEffect(() => {
    const mesh = ref.current!;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const one = new THREE.Vector3(1, 1, 1);
    const c = new THREE.Color();
    panels.forEach((p, i) => {
      q.setFromEuler(new THREE.Euler(0, p.rotY, 0));
      mesh.setMatrixAt(i, m.compose(new THREE.Vector3(p.x, PANEL.y, p.z), q, one));
      mesh.setColorAt(i, c.set(p.color));
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [panels]);

  useFrame(() => {
    uniforms.uSconceLevel.value = sconceLevel(intro.house);
  });

  return <instancedMesh ref={ref} args={[geometry, material, panels.length]} key={panels.length} />;
}
