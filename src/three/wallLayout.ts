import type { RoomConfig } from '../config/room.schema';
import { colors } from '../design/tokens';

/** Pleated fabric panels on the side walls (metres): `folds` vertical pleats, `pleat` deep. */
export const PANEL = { width: 1.75, height: 5.4, y: 4.7, firstZ: 2.6, step: 2.05, inset: 0.32, turn: 0.32, folds: 12, pleat: 0.06 };

/** Wall sconces (metres). One hangs on each panel, at the same height all along the room. */
export const SCONCE = { y: 5.0, w: 0.2, h: 0.4, depth: 0.1 };

/** Sconce brightness with the house lights up, and once the film is on (a real cinema dims them, not off). */
const SCONCE_LEVEL = { house: 1, film: 0.55 };

/** house: the intro's house lights, 1 = up, 0 = down. */
export const sconceLevel = (house: number) => SCONCE_LEVEL.film + (SCONCE_LEVEL.house - SCONCE_LEVEL.film) * house;

export type WallPanel = { x: number; z: number; rotY: number; color: string; side: number };

/**
 * The side walls' sawtooth of panels, each turned slightly towards the back wall. A door on a side
 * wall replaces the panel that would hang over it. The sconces hang on these panels.
 */
export function wallPanels(cfg: RoomConfig): WallPanel[] {
  const halfW = cfg.room.width / 2;
  const list: WallPanel[] = [];
  const doors = [...cfg.exits, ...cfg.restrooms].filter((d) => Math.abs(d.x) >= halfW - 0.05);
  for (const side of [-1, 1]) {
    let k = 0;
    for (let z = PANEL.firstZ; z < cfg.room.depth - 0.8; z += PANEL.step, k++) {
      if (doors.some((d) => Math.sign(d.x) === side && Math.abs(d.z - z) < 1.7)) continue;
      list.push({
        x: side * (halfW - PANEL.inset),
        z,
        // Face into the room, turned slightly towards the back wall.
        rotY: -side * (Math.PI / 2) + side * PANEL.turn,
        color: colors.room.wallPanels[k % colors.room.wallPanels.length],
        side,
      });
    }
  }
  return list;
}
