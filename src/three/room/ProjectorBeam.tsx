import { useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useCinemaStore } from '../../store/useCinemaStore';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { filmAt, screenLight, towardsWhite } from '../../domain/film';
import { filmTime } from './screenMaterial';

const vertex = /* glsl */ `
  varying float vAlong;
  varying vec3 vNormalV;
  varying vec3 vViewDir;
  void main() {
    vAlong = uv.y; // 0 at the screen end, 1 at the projector
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vNormalV = normalize(normalMatrix * normal);
    vViewDir = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
  }
`;

const fragment = /* glsl */ `
  uniform vec3 uColor;
  uniform float uStrength;
  varying float vAlong;
  varying vec3 vNormalV;
  varying vec3 vViewDir;
  void main() {
    // Denser where we look through more of the volume, soft at the silhouette.
    float facing = abs(dot(normalize(vNormalV), normalize(vViewDir)));
    float body = pow(facing, 1.6);
    // Fades out near the projector lens and right at the screen.
    float along = smoothstep(1.0, 0.75, vAlong) * smoothstep(0.0, 0.08, vAlong) + 0.15 * smoothstep(0.12, 0.0, vAlong);
    gl_FragColor = vec4(uColor * body * along * uStrength, 1.0);
  }
`;

/** Translucent cone of light from the projection window to the screen, in the film's colour. */
export function ProjectorBeam() {
  const cfg = useCinemaStore((s) => s.cfg);
  const reduced = useReducedMotion();

  const { geometry, material, position, quaternion } = useMemo(() => {
    const from = new THREE.Vector3(0, 6.9, cfg.room.depth - 0.05);
    const to = new THREE.Vector3(0.4, cfg.screen.bottomHeight + cfg.screen.height * 0.55, 0.2);
    const length = from.distanceTo(to);
    // Apex at +y (projector), base at -y (screen).
    const g = new THREE.ConeGeometry(2.3, length, 48, 1, true);
    const mid = from.clone().add(to).multiplyScalar(0.5);
    const dir = from.clone().sub(to).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    const m = new THREE.ShaderMaterial({
      uniforms: { uColor: { value: new THREE.Color('#d9c8ff') }, uStrength: { value: 0.1 } },
      vertexShader: vertex,
      fragmentShader: fragment,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    return { geometry: g, material: m, position: mid, quaternion: q };
  }, [cfg]);

  useFrame(({ clock }) => {
    const { color } = screenLight(filmAt(filmTime(clock.getElapsedTime(), reduced)));
    // Mostly white, like the lamp, with a tint of the picture it carries.
    (material.uniforms.uColor.value as THREE.Color).setRGB(...towardsWhite(color, 0.55), THREE.SRGBColorSpace);
  });

  return <mesh geometry={geometry} material={material} position={position} quaternion={quaternion} renderOrder={10} />;
}
