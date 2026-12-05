import { useEffect, useMemo } from 'react';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { useCopy } from '../../copy';
import { colors, fontFaces, fonts } from '../../design/tokens';
import { floorYAt } from '../../domain/layout';
import { useCinemaStore } from '../../store/useCinemaStore';
import { mergedBoxes } from '../geometry';
import { DOOR } from './wallLayout';

/** Lit sign in the mono face (ticket print), redrawn once the webfont has loaded. */
function createSignTexture(text: string, onReady: () => void): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const draw = () => {
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = colors.room.signPlate;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if ('letterSpacing' in ctx) (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = '6px';
    // Shrink long signs ("EXIT · WC") to fit the plate.
    let size = 96;
    ctx.font = `500 ${size}px ${fonts.mono}`;
    const room = canvas.width - 56;
    const w = ctx.measureText(text).width;
    if (w > room) {
      size = Math.floor((size * room) / w);
      ctx.font = `500 ${size}px ${fonts.mono}`;
    }
    ctx.shadowColor = colors.room.signText;
    ctx.shadowBlur = 22;
    ctx.fillStyle = colors.room.signText;
    ctx.fillText(text, canvas.width / 2, canvas.height / 2 + 4);
    tex.needsUpdate = true;
    onReady();
  };
  draw();
  document.fonts?.load(`500 96px ${fontFaces.mono}`).then(draw).catch(() => undefined);
  return tex;
}

const { w: DOOR_W, h: DOOR_H } = DOOR;

const frameGeo = mergedBoxes([
  { size: [DOOR_W + 0.2, 0.12, 0.1], pos: [0, DOOR_H + 0.06, 0.05] },
  { size: [0.1, DOOR_H, 0.1], pos: [-(DOOR_W / 2 + 0.05), DOOR_H / 2, 0.05] },
  { size: [0.1, DOOR_H, 0.1], pos: [DOOR_W / 2 + 0.05, DOOR_H / 2, 0.05] },
]);
const leavesGeo = mergedBoxes([
  { size: [DOOR_W / 2 - 0.02, DOOR_H, 0.05], pos: [-DOOR_W / 4, DOOR_H / 2, 0.035] },
  { size: [DOOR_W / 2 - 0.02, DOOR_H, 0.05], pos: [DOOR_W / 4, DOOR_H / 2, 0.035], shade: 0.92 },
]);
const barsGeo = mergedBoxes([{ size: [DOOR_W - 0.3, 0.05, 0.05], pos: [0, 1.0, 0.09] }]);

const frameMat = new THREE.MeshStandardMaterial({ color: colors.room.doorFrame, vertexColors: true, roughness: 0.9 });
const leafMat = new THREE.MeshStandardMaterial({ color: colors.room.door, vertexColors: true, roughness: 0.85 });
const barMat = new THREE.MeshStandardMaterial({ color: colors.room.doorBar, vertexColors: true, roughness: 0.5, metalness: 0.3 });

/** Door orientation: local +z points into the room. */
function wallPlacement(x: number, z: number, halfW: number, depth: number) {
  if (Math.abs(x) >= halfW - 0.05) return { x: Math.sign(x) * halfW, z, rotY: -Math.sign(x) * (Math.PI / 2) };
  if (z <= 0.05) return { x, z: 0, rotY: 0 };
  return { x, z: depth, rotY: Math.PI };
}

/** Exit doors with lit signs; a restroom at the same door adds "WC" to the sign. */
export function Exits() {
  const copy = useCopy();
  const cfg = useCinemaStore((s) => s.cfg);
  const layout = useCinemaStore((s) => s.layout);
  const invalidate = useThree((s) => s.invalidate);

  const doors = useMemo(() => {
    const halfW = cfg.room.width / 2;
    const near = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z) < 1;
    const list: { id: string; x: number; z: number; rotY: number; y: number; label: string }[] = cfg.exits.map((e) => ({
      id: e.id,
      ...wallPlacement(e.x, e.z, halfW, cfg.room.depth),
      y: floorYAt(layout, e.z),
      label: cfg.restrooms.some((r) => near(r, e)) ? copy.signs.exitWc : copy.signs.exit,
    }));
    for (const r of cfg.restrooms) {
      if (cfg.exits.some((e) => near(r, e))) continue;
      list.push({ id: r.id, ...wallPlacement(r.x, r.z, halfW, cfg.room.depth), y: floorYAt(layout, r.z), label: copy.signs.wc });
    }
    return list;
  }, [cfg, layout, copy]);

  const signs = useMemo(() => {
    const map = new Map<string, THREE.MeshBasicMaterial>();
    for (const d of doors) {
      if (map.has(d.label)) continue;
      map.set(d.label, new THREE.MeshBasicMaterial({ map: createSignTexture(d.label, invalidate), toneMapped: false }));
    }
    return map;
  }, [doors, invalidate]);

  useEffect(
    () => () => {
      signs.forEach((m) => {
        m.map?.dispose();
        m.dispose();
      });
    },
    [signs],
  );

  return (
    <group>
      {doors.map((d) => (
        <group key={d.id} position={[d.x, d.y, d.z]} rotation={[0, d.rotY, 0]}>
          <mesh geometry={frameGeo} material={frameMat} />
          <mesh geometry={leavesGeo} material={leafMat} />
          <mesh geometry={barsGeo} material={barMat} />
          <mesh position={[0, DOOR_H + DOOR.signY, 0.03]} material={signs.get(d.label)}>
            <planeGeometry args={[1.4, DOOR.signH]} />
          </mesh>
        </group>
      ))}
    </group>
  );
}
