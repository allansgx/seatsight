import type { HeatMap } from '../domain/heatmap';
import { seatMap } from './seatMaps';
import { useCinemaStore } from './useCinemaStore';

/** The active heat map, or null when the seats show their status colours. */
export function useHeatMap(): HeatMap | null {
  const layer = useCinemaStore((s) => s.heat);
  const layout = useCinemaStore((s) => s.layout);
  const cfg = useCinemaStore((s) => s.cfg);
  const myHeightCm = useCinemaStore((s) => s.myHeightCm);
  const tall = useCinemaStore((s) => s.tall);
  return layer ? seatMap(layer, { layout, cfg, myHeightCm, tall }) : null;
}
