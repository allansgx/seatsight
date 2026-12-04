import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * Bakes a stylised "illustration" shading into vertex colours: top faces bright,
 * front/back slightly darker, sides darker, bottoms darkest. Multiplied with
 * material / instance colour this gives every block a crisp sense of volume
 * without relying on shadow maps.
 */
export function shadeByNormal(
  geo: THREE.BufferGeometry,
  factor = 1,
  tones = { top: 1, front: 0.86, side: 0.72, bottom: 0.5 },
): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo;
  g.computeVertexNormals();
  const n = g.getAttribute('normal');
  const colors = new Float32Array(n.count * 3);
  for (let i = 0; i < n.count; i++) {
    const nx = Math.abs(n.getX(i));
    const ny = n.getY(i);
    const nz = Math.abs(n.getZ(i));
    let t: number;
    if (ny > 0.6) t = tones.top;
    else if (ny < -0.6) t = tones.bottom;
    else t = nz >= nx ? tones.front : tones.side;
    t *= factor;
    colors[i * 3] = colors[i * 3 + 1] = colors[i * 3 + 2] = t;
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return g;
}

type BoxPart = {
  size: [number, number, number];
  pos: [number, number, number];
  rotX?: number;
  shade?: number;
};

export function mergedBoxes(parts: BoxPart[]): THREE.BufferGeometry {
  const geos = parts.map((p) => {
    const g = new THREE.BoxGeometry(...p.size);
    if (p.rotX) g.rotateX(p.rotX);
    g.translate(...p.pos);
    return shadeByNormal(g, p.shade ?? 1);
  });
  const merged = mergeGeometries(geos, false)!;
  geos.forEach((g) => g.dispose());
  return merged;
}

/** Gap left between the armrests of two neighbouring seats (metres). */
const ARM_GAP = 0.016;
const ARM_W = 0.06;

/**
 * Cinema seat facing -z, origin on the floor at the seat centre.
 * Seat, tall backrest and blocky armrests, like the reference.
 *
 * The armrests stop just short of half the seat pitch. If they reached past it, neighbours' arms
 * would overlap with coplanar tops, and two instances painting the same spot in different colours
 * (free next to taken, or two heat-map colours) flicker as they fight for the depth buffer.
 */
export function createSeatGeometry(seatPitch: number): THREE.BufferGeometry {
  const armX = seatPitch / 2 - ARM_GAP / 2 - ARM_W / 2;
  const inner = armX - ARM_W / 2;
  return mergedBoxes([
    { size: [0.38, 0.3, 0.34], pos: [0, 0.15, 0.04], shade: 0.45 }, // pedestal
    { size: [Math.min(0.5, 2 * inner), 0.15, 0.5], pos: [0, 0.38, -0.02] }, // cushion, between the arms
    { size: [Math.min(0.52, 2 * (armX + ARM_W / 2)), 0.66, 0.14], pos: [0, 0.76, 0.27], rotX: 0.13 }, // backrest
    { size: [ARM_W, 0.3, 0.52], pos: [-armX, 0.47, 0.02], shade: 0.8 }, // arm L
    { size: [ARM_W, 0.3, 0.52], pos: [armX, 0.47, 0.02], shade: 0.8 }, // arm R
  ]);
}

/** Blocky seated figure for "See me", facing -z, origin on the floor at the seat centre. */
export function createAvatarGeometry(): THREE.BufferGeometry {
  return mergedBoxes([
    { size: [0.36, 0.5, 0.22], pos: [0, 0.75, 0.12], rotX: 0.1 }, // torso
    { size: [0.25, 0.27, 0.25], pos: [0, 1.14, 0.14] }, // head: top ~12 cm above the eyes
    { size: [0.15, 0.13, 0.44], pos: [-0.1, 0.52, -0.12] }, // thigh L
    { size: [0.15, 0.13, 0.44], pos: [0.1, 0.52, -0.12] }, // thigh R
    { size: [0.13, 0.45, 0.14], pos: [-0.1, 0.26, -0.33], shade: 0.85 }, // shin L
    { size: [0.13, 0.45, 0.14], pos: [0.1, 0.26, -0.33], shade: 0.85 }, // shin R
    { size: [0.09, 0.09, 0.36], pos: [-0.25, 0.66, -0.02], shade: 0.9 }, // forearm L on armrest
    { size: [0.09, 0.09, 0.36], pos: [0.25, 0.66, -0.02], shade: 0.9 }, // forearm R
    { size: [0.09, 0.3, 0.1], pos: [-0.23, 0.82, 0.12], shade: 0.9 }, // upper arm L
    { size: [0.09, 0.3, 0.1], pos: [0.23, 0.82, 0.12], shade: 0.9 }, // upper arm R
  ]);
}
