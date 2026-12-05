import { useCallback, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { colors, heatColor } from '../../design/tokens';
import { useCinemaStore } from '../../store/useCinemaStore';
import { useHeatMap } from '../../store/useHeatMap';
import { createSeatGeometry } from '../geometry';
import { crowdSync } from '../people/crowdSync';

const C = {
  free: new THREE.Color(colors.seat.free),
  taken: new THREE.Color(colors.seat.taken3d),
  pwd: new THREE.Color(colors.seat.pwd),
  hover: new THREE.Color(colors.seat.hover),
  selected: new THREE.Color(colors.accent),
  group: new THREE.Color(colors.accentSoft),
  preview: new THREE.Color(colors.seat.preview),
  white: new THREE.Color('#ffffff'),
};

export function Seats() {
  const seats = useCinemaStore((s) => s.layout.seats);
  const occupied = useCinemaStore((s) => s.occupied);
  const selected = useCinemaStore((s) => s.selected);
  const hovered = useCinemaStore((s) => s.hovered);
  const group = useCinemaStore((s) => s.group);
  const preview = useCinemaStore((s) => s.preview);
  const select = useCinemaStore((s) => s.select);
  const hover = useCinemaStore((s) => s.hover);
  const invalidate = useThree((s) => s.invalidate);
  const ref = useRef<THREE.InstancedMesh>(null);
  const seatPitch = useCinemaStore((s) => s.cfg.seating.seatPitch);
  const geometry = useMemo(() => createSeatGeometry(seatPitch), [seatPitch]);
  const heat = useHeatMap();
  const heatColors = useMemo(() => (heat ? Array.from(heat.t, (t) => new THREE.Color(heatColor(t))) : null), [heat]);

  useLayoutEffect(() => {
    const mesh = ref.current!;
    const o = new THREE.Object3D();
    seats.forEach((s) => {
      o.position.set(s.x, s.floorY, s.z);
      o.rotation.set(0, s.yaw, 0);
      o.updateMatrix();
      mesh.setMatrixAt(s.index, o.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [seats]);

  // Seat colours follow the person actually sitting down (crowdSync), blending free → taken.
  const painted = useRef(-1);
  const paint = useCallback(() => {
    const mesh = ref.current!;
    const shown = crowdSync.shown.length === seats.length ? crowdSync.shown : null;
    const c = new THREE.Color();
    const mine = new Set(group);
    const previewed = new Set(preview);
    seats.forEach((s) => {
      const base = heatColors ? heatColors[s.index] : s.pwd ? C.pwd : C.free;
      if (s.index === selected) c.copy(C.selected);
      else if (mine.has(s.index)) c.copy(C.group);
      else if (previewed.has(s.index)) c.copy(C.preview);
      else if (s.index === hovered && !occupied.has(s.index)) {
        // On the heat map the hover only brightens, so the seat keeps its value colour.
        if (heatColors) c.copy(base).lerp(C.white, 0.35);
        else c.copy(C.hover);
      } else {
        const sat = shown ? shown[s.index] : occupied.has(s.index) ? 1 : 0;
        c.copy(base).lerp(C.taken, Math.min(1, Math.max(0, sat)));
      }
      mesh.setColorAt(s.index, c);
    });
    mesh.instanceColor!.needsUpdate = true;
    painted.current = crowdSync.version;
  }, [seats, occupied, selected, hovered, heatColors, group, preview]);

  useLayoutEffect(() => {
    paint();
    invalidate();
  }, [paint, invalidate]);

  useFrame(() => {
    if (painted.current !== crowdSync.version) paint();
  });

  useEffect(() => () => {
    document.body.style.cursor = '';
  }, []);

  const isFree = (i: number | undefined) => i !== undefined && !occupied.has(i);

  const onMove = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    const i = e.instanceId;
    hover(isFree(i) && i !== selected ? i! : null);
    document.body.style.cursor = isFree(i) && i !== selected ? 'pointer' : '';
  };
  const onOut = () => {
    hover(null);
    document.body.style.cursor = '';
  };
  const onClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    // That was a drag, not a click. A fingertip wobbles more than a mouse, so taps get more slack.
    const touch = (e.nativeEvent as PointerEvent).pointerType === 'touch';
    if (e.delta > (touch ? 14 : 6)) return;
    if (isFree(e.instanceId)) select(e.instanceId!);
  };

  return (
    <instancedMesh
      ref={ref}
      args={[geometry, undefined, seats.length]}
      onPointerMove={onMove}
      onPointerOut={onOut}
      onClick={onClick}
    >
      {/* Instance colour is multiplied by the baked per-face shading. */}
      <meshStandardMaterial vertexColors roughness={0.82} metalness={0} />
    </instancedMesh>
  );
}
