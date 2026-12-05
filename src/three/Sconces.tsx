import { useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { colors } from '../design/tokens';
import { useCinemaStore } from '../store/useCinemaStore';
import { mergedBoxes } from './geometry';
import { intro } from './Intro';
import { PANEL, wallPanels } from './wallPanels';

/** Wall sconces (metres). One hangs on each side-wall panel, at the same height all along the room. */
const SCONCE = { y: 5.0, w: 0.2, h: 0.4, depth: 0.1 };
/** Their brightness with the house lights up, and once the film is on (a real cinema dims them, not off). */
const LEVEL = { house: 1, film: 0.55 };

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

const vertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    mat4 m = modelMatrix;
    #ifdef USE_INSTANCING
      m = m * instanceMatrix;
    #endif
    gl_Position = projectionMatrix * viewMatrix * m * vec4(position, 1.0);
  }
`;

/**
 * The light a sconce throws on its panel: a fan opening upwards and a shorter one downwards, with
 * a hot spot at the fixture. Drawn on the panel (additive), not lit: it costs one draw call.
 */
const fragment = /* glsl */ `
  uniform vec3 uColor;
  uniform float uLevel;
  uniform vec2 uSize;
  uniform float uFixtureY;
  varying vec2 vUv;
  void main() {
    vec2 p = (vUv - 0.5) * uSize - vec2(0.0, uFixtureY);
    bool up = p.y > 0.0;
    float d = max(abs(p.y) - ${(SCONCE.h / 2).toFixed(3)}, 0.0);
    float spread = 0.09 + d * (up ? 0.3 : 0.24);
    float across = 1.0 - smoothstep(spread * 0.45, spread, abs(p.x));
    float along = exp(-d * (up ? 0.75 : 1.0));
    float fan = across * along * (up ? 0.9 : 0.7);
    float core = exp(-length(p * vec2(1.0, 0.7)) * 5.0) * 0.5;
    // Soft at the panel's edges, so the wash never shows the panel's outline as a hard line.
    float edge = smoothstep(0.0, 0.05, vUv.x) * smoothstep(1.0, 0.95, vUv.x) * smoothstep(0.0, 0.04, vUv.y) * smoothstep(1.0, 0.96, vUv.y);
    gl_FragColor = vec4(uColor * (fan + core) * edge * uLevel, 1.0);
  }
`;

/** Warm sconces on the side walls, with the fan of light they throw up and down the panel. */
export function Sconces() {
  const cfg = useCinemaStore((s) => s.cfg);
  const body = useRef<THREE.InstancedMesh>(null);
  const glow = useRef<THREE.InstancedMesh>(null);
  const wash = useRef<THREE.InstancedMesh>(null);
  const panels = useMemo(() => wallPanels(cfg), [cfg]);

  const { glowMat, washMat } = useMemo(() => {
    const light = new THREE.Color(colors.room.sconceLight);
    return {
      glowMat: new THREE.MeshBasicMaterial({ color: light.clone(), toneMapped: false }),
      washMat: new THREE.ShaderMaterial({
        uniforms: {
          uColor: { value: light.clone().multiplyScalar(0.55) },
          uLevel: { value: LEVEL.house },
          uSize: { value: new THREE.Vector2(PANEL.width, PANEL.height) },
          uFixtureY: { value: SCONCE.y - PANEL.y },
        },
        vertexShader: vertex,
        fragmentShader: fragment,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      }),
    };
  }, []);

  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const one = new THREE.Vector3(1, 1, 1);
    const normal = new THREE.Vector3();
    panels.forEach((p, i) => {
      q.setFromEuler(new THREE.Euler(0, p.rotY, 0));
      normal.set(0, 0, 1).applyQuaternion(q);
      const on = new THREE.Vector3(p.x, SCONCE.y, p.z);
      body.current!.setMatrixAt(i, m.compose(on, q, one));
      glow.current!.setMatrixAt(i, m.compose(on, q, one));
      // The wash lies on the panel, a hair in front of it.
      wash.current!.setMatrixAt(i, m.compose(new THREE.Vector3(p.x, PANEL.y, p.z).addScaledVector(normal, 0.006), q, one));
    });
    for (const r of [body, glow, wash]) {
      r.current!.instanceMatrix.needsUpdate = true;
      r.current!.computeBoundingSphere();
    }
  }, [panels]);

  // Full with the house lights up; dimmed, not off, once the film is on.
  useFrame(() => {
    const level = THREE.MathUtils.lerp(LEVEL.film, LEVEL.house, intro.house);
    washMat.uniforms.uLevel.value = level;
    glowMat.color.set(colors.room.sconceLight).multiplyScalar(0.6 + 0.4 * level);
  });

  const n = panels.length;
  return (
    <group key={n}>
      <instancedMesh ref={body} args={[bodyGeo, bodyMat, n]} />
      <instancedMesh ref={glow} args={[glowGeo, glowMat, n]} />
      <instancedMesh ref={wash} args={[undefined, washMat, n]} renderOrder={5}>
        <planeGeometry args={[PANEL.width, PANEL.height]} />
      </instancedMesh>
    </group>
  );
}
