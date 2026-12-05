import type { RoomConfig } from '../config/room.schema';
import { colors } from '../design/tokens';

/** Angled acoustic panels on the side walls (metres). */
export const PANEL = { width: 1.75, height: 5.4, y: 4.7, firstZ: 2.6, step: 2.05, inset: 0.32, turn: 0.32 };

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
