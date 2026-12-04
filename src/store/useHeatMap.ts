import { heatMap, type HeatMap } from '../domain/heatmap';
import { useCinemaStore } from './useCinemaStore';

// The 3D seats and the 2D map read the same heat map: compute it once per input change.
let cache: { key: unknown[]; map: HeatMap } | null = null;

/** The active heat map, or null when the seats show their status colours. */
export function useHeatMap(): HeatMap | null {
  const layer = useCinemaStore((s) => s.heat);
  const layout = useCinemaStore((s) => s.layout);
  const cfg = useCinemaStore((s) => s.cfg);
  const heightCm = useCinemaStore((s) => s.myHeightCm);
  const tallCm = useCinemaStore((s) => s.tall.heightCm);
  if (!layer) return null;
  // Only the tall layer depends on the person in front.
  const key = [layer, layout, cfg, heightCm, layer === 'tall' ? tallCm : 0];
  if (!cache || cache.key.some((k, i) => k !== key[i])) {
    cache = { key, map: heatMap(layer, layout, cfg, { heightCm, tallCm }) };
  }
  return cache.map;
}
