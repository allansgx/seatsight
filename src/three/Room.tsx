import { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { colors } from '../design/tokens';
import { useCinemaStore } from '../store/useCinemaStore';
import { mergedBoxes } from './geometry';

const cache = new Map<string, THREE.Material>();
const shaded = (color: string) => {
  const key = `s${color}`;
  if (!cache.has(key)) cache.set(key, new THREE.MeshStandardMaterial({ color, vertexColors: true, roughness: 0.92, metalness: 0 }));
  return cache.get(key)!;
};
const flat = (color: string) => {
  const key = `f${color}`;
  if (!cache.has(key)) cache.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.95, metalness: 0 }));
  return cache.get(key)!;
};

/** Ceiling beams and downlights (metres). */
const CEILING = { firstBeam: 1.6, beamStep: 2.3, beamWidth: 0.42, beamDrop: 0.32, lightStep: 3.1, lightRadius: 0.045 };

/** Small dim lamps set into the ceiling: one instanced draw call. */
function Downlights({ points }: { points: [number, number, number][] }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    const down = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0));
    const one = new THREE.Vector3(1, 1, 1);
    points.forEach((p, i) => ref.current!.setMatrixAt(i, m.compose(new THREE.Vector3(...p), down, one)));
    ref.current!.instanceMatrix.needsUpdate = true;
  }, [points]);
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, points.length]} key={points.length}>
      <circleGeometry args={[CEILING.lightRadius, 12]} />
      <meshBasicMaterial color={colors.room.downlight} toneMapped={false} />
    </instancedMesh>
  );
}

/** Floor, stadium tiers, walls with angled panels, ceiling with beams and downlights, stage and aisle lights. */
export function Room() {
  const cfg = useCinemaStore((s) => s.cfg);
  const layout = useCinemaStore((s) => s.layout);
  const { width: W, depth: D, height: H } = cfg.room;
  const halfW = W / 2;

  const tiers = useMemo(() => {
    const parts = [
      // flat front floor from the screen wall to row A (slightly below 0 so tiers sit on top)
      { size: [W, 0.2, layout.seatingFrontZ] as [number, number, number], pos: [0, -0.1, layout.seatingFrontZ / 2] as [number, number, number] },
    ];
    layout.tiers.forEach((t, i) => {
      const last = i === layout.tiers.length - 1;
      const zBack = last ? D : t.zBack;
      const h = t.floorY + 0.2;
      parts.push({
        size: [W, h, zBack - t.zFront],
        pos: [0, t.floorY - h / 2, (t.zFront + zBack) / 2],
      });
    });
    return mergedBoxes(parts.map((p) => ({ ...p, shade: 1 })));
  }, [W, D, layout]);

  // Aisle stairs: each tier's rise is split into steps no taller than a comfortable stair, as in
  // a real stadium room. The extra treads sit in the aisles, in the back part of the lower tier.
  const aisleSteps = useMemo(() => {
    const n = layout.stepsPerRow;
    const parts: { size: [number, number, number]; pos: [number, number, number] }[] = [];
    if (n <= 1) return null;
    layout.tiers.forEach((t, i) => {
      const next = layout.tiers[i + 1];
      if (!next) return;
      const tread = (t.zBack - t.zFront) / n;
      const rise = (next.floorY - t.floorY) / n;
      for (let j = 1; j < n; j++) {
        const z0 = t.zFront + j * tread;
        const h = j * rise + 0.2; // down into the tier, like the tier blocks
        layout.aisleSpans.forEach(([x0, x1]) =>
          parts.push({ size: [x1 - x0, h, t.zBack - z0], pos: [(x0 + x1) / 2, t.floorY + j * rise - h / 2, (z0 + t.zBack) / 2] }),
        );
      }
    });
    return mergedBoxes(parts);
  }, [layout]);

  // Small warm LED strips on the nosing of every step, in the centre aisle and both side aisles.
  const aisleLights = useMemo(() => {
    const last = layout.aisleXs.length - 1;
    const n = layout.stepsPerRow;
    const list: { pos: [number, number, number]; w: number }[] = [];
    layout.tiers.forEach((t, i) => {
      const w = (k: number) => (k === 0 || k === last ? 0.8 : 0.55);
      if (t.floorY > 0) layout.aisleXs.forEach((x, k) => list.push({ pos: [x, t.floorY - 0.03, t.zFront - 0.007], w: w(k) }));
      const next = layout.tiers[i + 1];
      if (!next) return;
      const tread = (t.zBack - t.zFront) / n;
      for (let j = 1; j < n; j++) {
        const y = t.floorY + ((next.floorY - t.floorY) * j) / n;
        layout.aisleXs.forEach((x, k) => list.push({ pos: [x, y - 0.03, t.zFront + j * tread - 0.007], w: w(k) }));
      }
    });
    return list;
  }, [layout]);

  // Angled acoustic panels give the side walls rhythm (sawtooth, as in the reference).
  const panels = useMemo(() => {
    const list: { x: number; z: number; rotY: number; color: string; side: number }[] = [];
    const step = 2.05;
    // Doors on a side wall replace the panel that would hang over them.
    const doors = [...cfg.exits, ...cfg.restrooms].filter((d) => Math.abs(d.x) >= halfW - 0.05);
    for (const side of [-1, 1]) {
      let k = 0;
      for (let z = 2.6; z < D - 0.8; z += step, k++) {
        if (doors.some((d) => Math.sign(d.x) === side && Math.abs(d.z - z) < 1.7)) continue;
        list.push({
          x: side * (halfW - 0.32),
          z,
          // Face into the room, turned slightly towards the back wall.
          rotY: -side * (Math.PI / 2) + side * 0.32,
          color: colors.room.wallPanels[k % colors.room.wallPanels.length],
          side,
        });
      }
    }
    return list;
  }, [D, halfW, cfg.exits, cfg.restrooms]);

  // Ceiling: beams across the room catch the screen's light, so the ceiling reads as one (a flat
  // dark plane looked like an open sky), with a row of small dim downlights between each pair.
  const { beams, downlights } = useMemo(() => {
    const parts: { size: [number, number, number]; pos: [number, number, number] }[] = [];
    const lights: [number, number, number][] = [];
    const zs: number[] = [];
    for (let z = CEILING.firstBeam; z < D - 0.6; z += CEILING.beamStep) zs.push(z);
    zs.forEach((z, i) => {
      parts.push({ size: [W, CEILING.beamDrop, CEILING.beamWidth], pos: [0, H - CEILING.beamDrop / 2, z] });
      const next = zs[i + 1] ?? D;
      const mid = (z + next) / 2;
      if (next - z < 1) return;
      for (let x = -halfW + CEILING.lightStep / 2; x < halfW; x += CEILING.lightStep) lights.push([x, H - 0.01, mid]);
    });
    return { beams: mergedBoxes(parts), downlights: lights };
  }, [W, D, H, halfW]);

  const stageTop = cfg.stage.height;
  const stage = useMemo(
    () => mergedBoxes([{ size: [W, stageTop, cfg.stage.depth], pos: [0, stageTop / 2, cfg.stage.depth / 2] }]),
    [W, stageTop, cfg.stage.depth],
  );

  return (
    <group>
      {/* Floor and stadium tiers */}
      <mesh geometry={tiers} material={shaded(colors.room.tier)} />
      {aisleSteps && <mesh geometry={aisleSteps} material={shaded(colors.room.tier)} />}

      {/* Stage: low dark step under the screen */}
      <mesh geometry={stage} material={shaded(colors.room.stageTop)} />

      {/* Walls (single-sided, so the room can be seen into from any orbit angle) */}
      <mesh position={[0, H / 2, 0]} material={flat(colors.room.frontWall)}>
        <planeGeometry args={[W, H]} />
      </mesh>
      <mesh position={[-halfW, H / 2, D / 2]} rotation={[0, Math.PI / 2, 0]} material={flat(colors.room.wall)}>
        <planeGeometry args={[D, H]} />
      </mesh>
      <mesh position={[halfW, H / 2, D / 2]} rotation={[0, -Math.PI / 2, 0]} material={flat(colors.room.wall)}>
        <planeGeometry args={[D, H]} />
      </mesh>
      <mesh position={[0, H / 2, D]} rotation={[0, Math.PI, 0]} material={flat(colors.room.wall)}>
        <planeGeometry args={[W, H]} />
      </mesh>
      <mesh position={[0, H, D / 2]} rotation={[Math.PI / 2, 0, 0]} material={flat(colors.room.ceiling)}>
        <planeGeometry args={[W, D]} />
      </mesh>
      <mesh geometry={beams} material={shaded(colors.room.ceilingBeam)} />
      <Downlights points={downlights} />

      {/* Angled wall panels */}
      {panels.map((p, i) => (
        <mesh key={i} position={[p.x, 4.7, p.z]} rotation={[0, p.rotY, 0]} material={flat(p.color)}>
          <planeGeometry args={[1.75, 5.4]} />
        </mesh>
      ))}

      {/* Projection window on the back wall */}
      <mesh position={[0, 6.9, D - 0.02]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[1.25, 0.8]} />
        <meshBasicMaterial color={colors.room.screenFrame} />
      </mesh>
      <mesh position={[0, 6.9, D - 0.03]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[0.9, 0.5]} />
        <meshBasicMaterial color={colors.room.projector} toneMapped={false} />
      </mesh>

      {/* Step lights */}
      {aisleLights.map((l, i) => (
        <mesh key={i} position={l.pos}>
          <boxGeometry args={[l.w, 0.03, 0.012]} />
          <meshBasicMaterial color={colors.room.aisleLight} toneMapped={false} />
        </mesh>
      ))}
    </group>
  );
}
