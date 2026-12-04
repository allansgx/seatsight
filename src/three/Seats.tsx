import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useThree, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { colors } from '../design/tokens';
import { useCinemaStore } from '../store/useCinemaStore';
import { createSeatGeometry } from './geometry';

const C = {
  free: new THREE.Color(colors.seat.free),
  taken: new THREE.Color(colors.seat.taken3d),
  pwd: new THREE.Color(colors.seat.pwd),
  hover: new THREE.Color(colors.seat.hover),
  selected: new THREE.Color(colors.accent),
};

export function Seats() {
  const seats = useCinemaStore((s) => s.layout.seats);
  const occupied = useCinemaStore((s) => s.occupied);
  const selected = useCinemaStore((s) => s.selected);
  const hovered = useCinemaStore((s) => s.hovered);
  const select = useCinemaStore((s) => s.select);
  const hover = useCinemaStore((s) => s.hover);
  const invalidate = useThree((s) => s.invalidate);
  const ref = useRef<THREE.InstancedMesh>(null);
  const geometry = useMemo(createSeatGeometry, []);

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

  useLayoutEffect(() => {
    const mesh = ref.current!;
    seats.forEach((s) => {
      let c = C.free;
      if (s.index === selected) c = C.selected;
      else if (occupied.has(s.index)) c = C.taken;
      else if (s.index === hovered) c = C.hover;
      else if (s.pwd) c = C.pwd;
      mesh.setColorAt(s.index, c);
    });
    mesh.instanceColor!.needsUpdate = true;
    invalidate();
  }, [seats, occupied, selected, hovered, invalidate]);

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
    if (e.delta > 6) return; // that was a drag, not a click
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
