import { useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { colors } from '../../design/tokens';
import { walkFloorYAt } from '../../domain/layout';
import { logistics, samplePath } from '../../domain/logistics';
import { useCinemaStore } from '../../store/useCinemaStore';
import { useReducedMotion } from '../../hooks/useReducedMotion';

const SPACING = 0.32;
/** Speed (m/s) and spacing (m) of the light pulses running towards the door. */
const PULSE_SPEED = 2.6;
const PULSE_GAP = 3.2;

const dotGeo = new THREE.CylinderGeometry(0.065, 0.065, 0.014, 12);
const dotMat = new THREE.MeshBasicMaterial({ toneMapped: false });

/** Soft round light pool drawn once on a small canvas. */
function glowTexture(): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,0.9)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.35)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}
const glowGeo = new THREE.PlaneGeometry(0.62, 0.62).rotateX(-Math.PI / 2);
let glowMat: THREE.MeshBasicMaterial | null = null;
const getGlowMat = () =>
  (glowMat ??= new THREE.MeshBasicMaterial({
    map: glowTexture(),
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  }));
const ringGeo = new THREE.RingGeometry(0.42, 0.5, 40).rotateX(-Math.PI / 2);
const ringMat = new THREE.MeshBasicMaterial({ color: colors.accent, toneMapped: false, transparent: true, opacity: 0.9 });

/**
 * Floor lights from the selected seat to the nearest exit, in the accent colour (it is *your* way out).
 * Pulses run towards the door on the screen's 30 fps heartbeat; static with reduced motion.
 */
export function ExitPath() {
  const show = useCinemaStore((s) => s.showExit);
  const layout = useCinemaStore((s) => s.layout);
  const cfg = useCinemaStore((s) => s.cfg);
  const seat = useCinemaStore((s) => s.layout.seats[s.selected]);
  const occupied = useCinemaStore((s) => s.occupied);
  const invalidate = useThree((s) => s.invalidate);
  const reduced = useReducedMotion();
  const dots = useRef<THREE.InstancedMesh>(null);
  const glows = useRef<THREE.InstancedMesh>(null);
  const ring = useRef<THREE.Mesh>(null);

  const path = useMemo(() => {
    const route = logistics(layout, cfg, seat, occupied).exit;
    // Follows the aisle steps, not just the tiers.
    const samples = samplePath(route.points, SPACING).map((p) => ({ ...p, y: walkFloorYAt(layout, p.x, p.z) + 0.01 }));
    const end = route.points[route.points.length - 1];
    return { samples, end: { ...end, y: walkFloorYAt(layout, end.x, end.z) + 0.012 }, length: route.distance };
  }, [layout, cfg, seat, occupied]);

  const color = useMemo(() => new THREE.Color(), []);
  const accent = useMemo(() => new THREE.Color(colors.accent), []);

  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    for (const mesh of [dots.current, glows.current]) {
      if (!mesh) continue;
      path.samples.forEach((p, i) => {
        mesh.setMatrixAt(i, m.makeTranslation(p.x, p.y + (mesh === glows.current ? 0.004 : 0), p.z));
        mesh.setColorAt(i, accent);
      });
      mesh.count = path.samples.length;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
    invalidate();
  }, [path, show, accent, invalidate]);

  useFrame(({ clock }) => {
    const mesh = dots.current;
    const glow = glows.current;
    if (!mesh || !glow) return;
    const t = clock.elapsedTime;
    path.samples.forEach((p, i) => {
      let b = 0.85;
      if (!reduced) {
        // fract() of the distance behind the pulse head: bright head, fading tail, dim gap.
        const k = (((t * PULSE_SPEED - p.d) / PULSE_GAP) % 1 + 1) % 1;
        b = 0.5 + 0.7 * Math.exp(-k * 6);
      }
      mesh.setColorAt(i, color.copy(accent).multiplyScalar(Math.min(1, b)));
      glow.setColorAt(i, color.copy(accent).multiplyScalar(0.55 * b));
    });
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    if (glow.instanceColor) glow.instanceColor.needsUpdate = true;
    if (ring.current) {
      const s = reduced ? 1 : 1 + 0.12 * Math.sin(t * 3);
      ring.current.scale.set(s, 1, s);
    }
  });

  if (!show) return null;
  const max = Math.max(1, Math.ceil(path.length / SPACING) + 4);

  return (
    <group>
      <instancedMesh key={`d${max}`} ref={dots} args={[dotGeo, dotMat, max]} raycast={() => null} frustumCulled={false} />
      <instancedMesh
        key={`g${max}`}
        ref={glows}
        args={[glowGeo, getGlowMat(), max]}
        raycast={() => null}
        frustumCulled={false}
        renderOrder={2}
      />
      <mesh ref={ring} geometry={ringGeo} material={ringMat} position={[path.end.x, path.end.y, path.end.z]} raycast={() => null} />
    </group>
  );
}
