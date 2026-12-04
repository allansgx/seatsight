import type { RoomConfig } from '../config/room.schema';
import type { SeatMaps } from '../domain/groups';
import { HEAT_LAYERS, heatMap, type HeatLayer, type HeatMap } from '../domain/heatmap';
import type { RoomLayout } from '../domain/layout';

export interface SeatMapInputs {
  layout: RoomLayout;
  cfg: RoomConfig;
  myHeightCm: number;
  tall: { heightCm: number };
}

// The 3D seats, the 2D map and the group suggestions all read the same per-seat values:
// compute each layer once per input change.
const cache = new Map<HeatLayer, { key: unknown[]; map: HeatMap }>();

export function seatMap(layer: HeatLayer, s: SeatMapInputs): HeatMap {
  // Only the tall layer depends on the person in front.
  const key = [s.layout, s.cfg, s.myHeightCm, layer === 'tall' ? s.tall.heightCm : 0];
  const hit = cache.get(layer);
  if (hit && hit.key.every((k, i) => k === key[i])) return hit.map;
  const map = heatMap(layer, s.layout, s.cfg, { heightCm: s.myHeightCm, tallCm: s.tall.heightCm });
  cache.set(layer, { key, map });
  return map;
}

export function seatMaps(s: SeatMapInputs): SeatMaps {
  return Object.fromEntries(HEAT_LAYERS.map((l) => [l, seatMap(l, s)])) as SeatMaps;
}
