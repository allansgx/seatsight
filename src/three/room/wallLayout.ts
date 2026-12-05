import type { RoomConfig } from '../../config/room.schema';
import { floorYAt, type RoomLayout } from '../../domain/layout';

/**
 * Pleated fabric along the side walls (metres): folds `pitch` apart, peak to peak, `pleat` deep.
 * The wall is split into bays about `bay` wide, each with a sconce in its middle.
 */
export const FABRIC = { pitch: 0.22, pleat: 0.06, gap: 0.01, bay: 2.1, minLitBay: 0.9, end: 0.05 };

/** Exit doors (metres): the leaves, and the lit sign above them. */
export const DOOR = { w: 1.5, h: 2.25, signY: 0.5, signH: 0.44 };
/** Half the stretch of wall a door takes, frame included; the fabric there starts above its sign. */
const DOOR_CLEAR = 1.05;
const ABOVE_DOOR = DOOR.h + DOOR.signY + DOOR.signH / 2 + 0.15;

/** Wall sconces (metres). They all hang at the same height. */
export const SCONCE = { y: 5.0, w: 0.2, h: 0.4, depth: 0.1 };

/** Sconce brightness with the house lights up, and once the film is on (a real cinema dims them, not off). */
const SCONCE_LEVEL = { house: 1, film: 0.55 };

/** house: the intro's house lights, 1 = up, 0 = down. */
export const sconceLevel = (house: number) => SCONCE_LEVEL.film + (SCONCE_LEVEL.house - SCONCE_LEVEL.film) * house;

/** One bay of fabric on a side wall (side -1 left, +1 right), from z0 to z1, bottom to top. */
export type WallBay = { side: number; z0: number; z1: number; bottom: number; top: number; lit: boolean };

/**
 * The side walls' fabric, wall to wall. A door keeps its stretch of wall and the fabric hangs above
 * its sign; the rest is split into even bays with a sconce each. A surround speaker on the wall marks
 * a bay edge, so it never hangs in front of a sconce.
 */
export function wallBays(cfg: RoomConfig, layout: RoomLayout): WallBay[] {
  const halfW = cfg.room.width / 2;
  const { depth: D, height: H } = cfg.room;
  const onSide = (x: number, side: number, reach: number) => Math.sign(x) === side && Math.abs(x) >= halfW - reach;
  const doors = [...cfg.exits, ...cfg.restrooms];
  const bays: WallBay[] = [];
  const fabric = (side: number, z0: number, z1: number, lit: boolean, bottom?: number) =>
    bays.push({ side, z0, z1, top: H, lit, bottom: bottom ?? Math.min(floorYAt(layout, z0), floorYAt(layout, z1)) - 0.05 });

  for (const side of [-1, 1]) {
    const start = FABRIC.end;
    const end = D - FABRIC.end;
    // Door stretches, merged where they touch (a restroom at an exit is the same door).
    const holes: [number, number][] = [];
    for (const d of doors.filter((d) => onSide(d.x, side, 0.05)).sort((a, b) => a.z - b.z)) {
      const [a, b] = [Math.max(start, d.z - DOOR_CLEAR), Math.min(end, d.z + DOOR_CLEAR)];
      const last = holes[holes.length - 1];
      if (last && a <= last[1]) last[1] = Math.max(last[1], b);
      else holes.push([a, b]);
    }
    const cuts = cfg.speakers.filter((s) => onSide(s.x, side, 1.5)).map((s) => s.z);

    const fill = (a: number, b: number) => {
      const marks = [a, ...cuts.filter((z) => z > a + 0.3 && z < b - 0.3).sort((p, q) => p - q), b];
      for (let i = 0; i < marks.length - 1; i++) {
        const [p, q] = [marks[i], marks[i + 1]];
        if (q - p < FABRIC.minLitBay) {
          fabric(side, p, q, false);
          continue;
        }
        const n = Math.max(1, Math.round((q - p) / FABRIC.bay));
        for (let k = 0; k < n; k++) fabric(side, p + ((q - p) * k) / n, p + ((q - p) * (k + 1)) / n, true);
      }
    };

    let from = start;
    for (const [a, b] of holes) {
      if (a - from > 0.02) fill(from, a);
      const doorZ = (a + b) / 2;
      fabric(side, a, b, false, floorYAt(layout, doorZ) + ABOVE_DOOR);
      from = b;
    }
    if (end - from > 0.02) fill(from, end);
  }
  return bays;
}

/** A sconce in the middle of each lit bay, on the face of the fabric. */
export function wallSconces(cfg: RoomConfig, bays: WallBay[]) {
  const halfW = cfg.room.width / 2;
  return bays
    .filter((b) => b.lit)
    .map((b) => ({
      x: b.side * (halfW - FABRIC.gap - FABRIC.pleat),
      z: (b.z0 + b.z1) / 2,
      rotY: -b.side * (Math.PI / 2),
    }));
}
