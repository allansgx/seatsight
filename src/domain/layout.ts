import type { RoomConfig } from '../config/room.schema';
import { body } from '../design/tokens';

export type Vec3 = { x: number; y: number; z: number };

export interface Seat {
  /** Index into the flat seat list, also the InstancedMesh instance id. */
  index: number;
  id: string; // "F3"
  row: string; // "F"
  rowIndex: number; // 0 = row A
  number: number; // 1-based, left to right when facing the screen
  /** Seat centre on the floor. */
  x: number;
  z: number;
  floorY: number;
  /** Rotation around Y so the seat faces the screen centre line (curved rows). */
  yaw: number;
  pwd: boolean;
  aisleSeat: boolean;
  /** Seat block between aisles, 0-based from the left. */
  block: number;
}

export interface Tier {
  rowIndex: number;
  floorY: number;
  zFront: number;
  zBack: number;
}

export interface RoomLayout {
  seats: Seat[];
  byId: Map<string, Seat>;
  tiers: Tier[];
  /** Front of the seating area: flat floor from the screen wall to here. */
  seatingFrontZ: number;
  /** Back edge of the last row of seats (the top tier itself runs on to the back wall). */
  seatingBackZ: number;
  seatingHalfWidth: number;
  /** x of every walkable aisle, left to right: side aisle, aisles between blocks, side aisle. */
  aisleXs: number[];
  /** Interior depth: the last tier runs to the back wall. */
  depth: number;
  rowLabels: string[];
  screenCenter: Vec3;
}

/**
 * Turns the JSON config into concrete positions. Pure function: no Three.js, fully testable.
 * Coordinate system: screen wall on z = 0 facing +z, x to the right when facing the screen, y up.
 */
export function buildLayout(cfg: RoomConfig): RoomLayout {
  const { seating } = cfg;
  const seats: Seat[] = [];
  const tiers: Tier[] = [];
  let maxHalfWidth = 0;

  cfg.rows.forEach((row, rowIndex) => {
    const rowZ = seating.distanceToScreen + rowIndex * seating.rowPitch;
    const floorY = rowIndex * seating.rake;
    tiers.push({
      rowIndex,
      floorY,
      zFront: rowZ - seating.rowPitch / 2,
      zBack: rowZ + seating.rowPitch / 2,
    });

    // Raw x of each seat along the row, then centre the row on x = 0.
    const xs: number[] = [];
    const blocks: number[] = [];
    let cursor = 0;
    let block = 0;
    for (let n = 1; n <= row.seats; n++) {
      xs.push(cursor);
      blocks.push(block);
      cursor += seating.seatPitch;
      const aisle = seating.aisles.find((a) => a.afterSeat === n);
      if (aisle && n < row.seats) {
        cursor += aisle.width;
        block++;
      }
    }
    const span = xs[xs.length - 1];
    const pwd = new Set(row.pwd ?? []);

    xs.forEach((rawX, i) => {
      const n = i + 1;
      const x = rawX - span / 2;
      maxHalfWidth = Math.max(maxHalfWidth, Math.abs(x) + seating.seatPitch / 2);
      const nextToAisle = seating.aisles.some((a) => a.afterSeat === n || a.afterSeat + 1 === n);
      seats.push({
        index: seats.length,
        id: `${row.label}${n}`,
        row: row.label,
        rowIndex,
        number: n,
        x,
        z: rowZ - seating.curvature * x * x,
        floorY,
        // Tangent of the parabola z = -c·x² is -2cx; turn the seat towards the centre line.
        yaw: Math.atan(2 * seating.curvature * x),
        pwd: pwd.has(n),
        aisleSeat: n === 1 || n === row.seats || nextToAisle,
        block: blocks[i],
      });
    });
  });

  // Aisles between blocks: midway between the neighbouring seats of the first row.
  const firstRow = seats.filter((s) => s.rowIndex === 0);
  const inner: number[] = [];
  for (let i = 1; i < firstRow.length; i++) {
    if (firstRow[i].block !== firstRow[i - 1].block) inner.push((firstRow[i].x + firstRow[i - 1].x) / 2);
  }
  const side = maxHalfWidth + SIDE_AISLE_OFFSET;

  return {
    seats,
    byId: new Map(seats.map((s) => [s.id, s])),
    tiers,
    seatingFrontZ: tiers[0].zFront,
    seatingBackZ: tiers[tiers.length - 1].zBack,
    seatingHalfWidth: maxHalfWidth,
    aisleXs: [-side, ...inner, side],
    depth: cfg.room.depth,
    rowLabels: cfg.rows.map((r) => r.label),
    screenCenter: { x: 0, y: cfg.screen.bottomHeight + cfg.screen.height / 2, z: 0 },
  };
}

/** Side aisles run this far outside the last seat of each row (metres). */
const SIDE_AISLE_OFFSET = 1.4;

/** Floor height at depth z: flat in front of the seating, then stepped tiers up to the back wall. */
export function floorYAt(layout: RoomLayout, z: number): number {
  let y = 0;
  for (const t of layout.tiers) {
    if (z >= t.zFront) y = t.floorY;
    else break;
  }
  return y;
}

/**
 * Eye height above the seat's floor when sitting. The seat cushion height is fixed; only the
 * part of the body above it scales with the person's height.
 */
export function seatedEyeHeight(heightCm: number = body.refHeightCm): number {
  return body.seatHeight + (body.seatedEyeHeight - body.seatHeight) * (heightCm / body.refHeightCm);
}

/** Eye position of someone sitting in the seat (default: an average 175 cm adult). */
export function eyePosition(seat: Seat, heightCm: number = body.refHeightCm): Vec3 {
  // The head sits slightly behind the seat centre, against the backrest.
  const back = 0.1;
  return {
    x: seat.x + Math.sin(seat.yaw) * back,
    y: seat.floorY + seatedEyeHeight(heightCm),
    z: seat.z + Math.cos(seat.yaw) * back,
  };
}
