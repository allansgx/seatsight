import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { PERSON } from '../domain/body';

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

/** The backrest leans back by BACK_TILT, about a pivot at the back of the seat cushion. */
const BACK_TILT = 0.13;
const BACK_PIVOT = new THREE.Vector3(0, 0.42, 0.25);
const X_AXIS = new THREE.Vector3(1, 0, 0);

/** A box of the backrest, given upright and then leant back with it. */
function backPart(size: [number, number, number], pos: [number, number, number], shade: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(...size);
  g.rotateX(BACK_TILT);
  const p = new THREE.Vector3(...pos).sub(BACK_PIVOT).applyAxisAngle(X_AXIS, BACK_TILT).add(BACK_PIVOT);
  g.translate(p.x, p.y, p.z);
  return shadeByNormal(g, shade);
}

/**
 * Cinema seat facing -z, origin on the floor at the seat centre. An upholstered seat, like the
 * reference: a darker shell carries two padded cushions, the lower back and the headrest, with a
 * seam of shell showing between them; padded arms, and a cup holder in the right arm (one for each
 * pair of arms, between two seats). Instance colour tints it all; the baked tones keep the parts apart.
 *
 * The armrests stop just short of half the seat pitch. If they reached past it, neighbours' arms
 * would overlap with coplanar tops, and two instances painting the same spot in different colours
 * (free next to taken, or two heat-map colours) flicker as they fight for the depth buffer.
 *
 * The headrest stays clear of a seated head (PERSON: head at 1.13 m, its back 0.245 m behind the
 * seat centre), and nothing here enters the occlusion maths, which uses people only.
 */
export function createSeatGeometry(seatPitch: number): THREE.BufferGeometry {
  const armX = seatPitch / 2 - ARM_GAP / 2 - ARM_W / 2;
  const inner = armX - ARM_W / 2;
  const backW = Math.min(0.52, 2 * (armX + ARM_W / 2));
  const SHELL = 0.62;
  const box = (size: [number, number, number], pos: [number, number, number], shade = 1) => {
    const g = new THREE.BoxGeometry(...size);
    g.translate(...pos);
    return shadeByNormal(g, shade);
  };
  const cupHolder = new THREE.CylinderGeometry(0.022, 0.022, 0.012, 10);
  cupHolder.translate(armX, 0.651, -0.17);
  const parts = [
    box([0.38, 0.3, 0.34], [0, 0.15, 0.04], 0.45), // pedestal
    box([Math.min(0.5, 2 * inner), 0.16, 0.5], [0, 0.385, -0.02]), // seat cushion, between the arms
    backPart([backW, 0.74, 0.07], [0, 0.79, 0.32], SHELL), // shell
    backPart([backW - 0.1, 0.04, 0.07], [0, 1.18, 0.32], SHELL), // the shell's top, stepped in to round it
    backPart([Math.min(0.44, backW - 0.06), 0.38, 0.08], [0, 0.65, 0.25], 0.95), // lower back cushion
    backPart([Math.min(0.4, backW - 0.1), 0.25, 0.09], [0, 1.0, 0.245], 1), // headrest
    box([ARM_W, 0.3, 0.52], [-armX, 0.47, 0.02], 0.8), // arm L
    box([ARM_W, 0.3, 0.52], [armX, 0.47, 0.02], 0.8), // arm R
    box([ARM_W, 0.025, 0.46], [-armX, 0.6325, 0.0]), // arm pads
    box([ARM_W, 0.025, 0.46], [armX, 0.6325, 0.0]),
    shadeByNormal(cupHolder, 0.18),
  ];
  const merged = mergeGeometries(parts, false)!;
  parts.forEach((g) => g.dispose());
  return merged;
}

/* ---------- People: a faceted bust, the same for the audience, the tall person, you and your group ----------
   Drawn with flatShading, so the facets catch the room's light. The proportions stay inside the
   sphere (head and hair) and cylinder (torso) that the occlusion maths uses (PERSON, domain/body). */

/** Head shape: an icosahedron a little narrow and tall, lowered so the hair's top stays at PERSON.hairR. */
const HEAD_SCALE = new THREE.Vector3(0.94, 1.08, 1);
const HEAD_DROP = PERSON.hairR * (HEAD_SCALE.y - 1);
/** The hair covers the faces of a cap tilted back: the back of the head, never the face. */
const HAIR_TILT = 0.5;

/** Torso as a lathe, base to neck (radius, height in metres): sloping shoulders, 7 facets. */
const TORSO_PROFILE: [number, number][] = [
  [PERSON.torsoRBottom, 0],
  [0.205, 0.3],
  [0.19, 0.42],
  [PERSON.torsoRTop, 0.5],
  [0.08, 0.55],
  [0.055, 0.58],
  [0, 0.58],
];

function facetedHead(r: number): THREE.BufferGeometry {
  const g = new THREE.IcosahedronGeometry(r, 1);
  g.scale(HEAD_SCALE.x, HEAD_SCALE.y, HEAD_SCALE.z);
  g.translate(0, -HEAD_DROP, 0);
  return g;
}

/**
 * The hair: the head's own icosahedron, a little larger, keeping only the faces of the cap.
 * Same facets as the head, so the two never cut through each other.
 */
function facetedHair(): THREE.BufferGeometry {
  const ico = facetedHead(PERSON.hairR);
  const pos = ico.getAttribute('position');
  const up = new THREE.Vector3(0, Math.cos(HAIR_TILT), Math.sin(HAIR_TILT));
  const a = new THREE.Vector3();
  const keep: number[] = [];
  for (let t = 0; t < pos.count; t += 3) {
    const c = new THREE.Vector3();
    for (let k = 0; k < 3; k++) c.add(a.fromBufferAttribute(pos, t + k));
    // Face centre, measured from the head's centre (undo the drop).
    c.divideScalar(3).y += HEAD_DROP;
    if (c.dot(up) > -0.12 * PERSON.hairR) {
      for (let k = 0; k < 3; k++) keep.push(pos.getX(t + k), pos.getY(t + k), pos.getZ(t + k));
    }
  }
  ico.dispose();
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(keep, 3));
  g.computeVertexNormals();
  return g;
}

/**
 * One seated person in parts, for instancing. The torso's origin is its base (place it at
 * PERSON.torsoY0); the head and hair are centred on the head (place them at PERSON.headY).
 */
export function createPersonParts() {
  const torso = new THREE.LatheGeometry(
    TORSO_PROFILE.map(([r, y]) => new THREE.Vector2(r, y)),
    7,
  );
  return { torso, head: facetedHead(PERSON.headR), hair: facetedHair() };
}

/** The torso's widest radius (TORSO_PROFILE), for a 175 cm adult. */
const TORSO_MAX_R = Math.max(...TORSO_PROFILE.map(([r]) => r));

/**
 * Sideways squeeze (≤ 1) that keeps a body scaled by `s` between the seat's arms: a very tall
 * person would otherwise be wider than the seat. Narrower stays inside the occlusion cylinder.
 */
export function fitBetweenArms(s: number, seatPitch: number): number {
  const inner = seatPitch / 2 - ARM_GAP / 2 - ARM_W;
  return Math.min(1, (inner - 0.008) / (TORSO_MAX_R * s));
}

/** How a part sits on the seat: the torso leans back a touch and is flatter front to back. */
export const TORSO_POSE = { pos: [0, PERSON.torsoY0, PERSON.torsoBack], rotX: 0.08, scale: [1, 1, 0.8] } as const;
export const HEAD_POSE = { pos: [0, PERSON.headY, PERSON.headBack] } as const;

/**
 * The same person as one mesh, for "See me" and your group: facing -z, origin on the floor at the
 * seat centre. The hair is a shade darker (vertex colour), so the head still reads in one colour.
 */
export function createAvatarGeometry(): THREE.BufferGeometry {
  const parts = createPersonParts();
  const place = (g: THREE.BufferGeometry, tone: number, torso = false) => {
    const flat = new THREE.BufferGeometry();
    const src = g.index ? g.toNonIndexed() : g;
    flat.setAttribute('position', src.getAttribute('position').clone());
    if (torso) {
      flat.scale(...TORSO_POSE.scale);
      flat.rotateX(TORSO_POSE.rotX);
      flat.translate(...TORSO_POSE.pos);
    } else {
      flat.translate(...HEAD_POSE.pos);
    }
    const n = flat.getAttribute('position').count;
    flat.setAttribute('color', new THREE.Float32BufferAttribute(new Array(n * 3).fill(tone), 3));
    return flat;
  };
  const merged = mergeGeometries([place(parts.torso, 1, true), place(parts.head, 1), place(parts.hair, 0.72)], false)!;
  merged.computeVertexNormals();
  Object.values(parts).forEach((g) => g.dispose());
  return merged;
}
