/**
 * Render resolution. The GPU cost grows with the number of pixels drawn, so the pixel ratio is
 * picked to keep the drawing buffer under a pixel cap. A big canvas (full screen, a 4K or Retina
 * display) renders a little softer instead of dropping frames; a small one keeps full sharpness.
 */

export interface ResolutionLimits {
  /** Highest pixel ratio worth paying for. */
  maxDpr: number;
  /** Below this the picture gets too soft; never go lower. */
  minDpr: number;
}

/** Pixel ratios snap to this step, so resizing the window doesn't reallocate the canvas each pixel. */
const STEP = 0.05;

/**
 * Pixel ratio for a canvas of cssWidth × cssHeight CSS pixels, so that the drawing buffer
 * (cssWidth × cssHeight × dpr²) stays within maxPixels.
 */
export function pickDpr(
  cssWidth: number,
  cssHeight: number,
  deviceDpr: number,
  maxPixels: number,
  { maxDpr, minDpr }: ResolutionLimits,
): number {
  const area = Math.max(1, cssWidth * cssHeight);
  const fit = Math.sqrt(maxPixels / area);
  const want = Math.min(deviceDpr, maxDpr, fit);
  const snapped = Math.floor(want / STEP + 1e-6) * STEP;
  return +Math.max(Math.min(minDpr, deviceDpr), snapped).toFixed(2);
}

/** Share of the pixels kept after frames were measured too slow. */
export const SLOW_STEP = 0.7;

/**
 * New pixel cap after frames were too slow while drawing `drawnPixels`: a step below what was
 * actually drawn (not below the old cap, which a small canvas may never have reached).
 */
export function slowerCap(cap: number, drawnPixels: number): number {
  return Math.min(cap, drawnPixels) * SLOW_STEP;
}

/** Median of frame times in ms; robust against the odd hitch. */
export function median(values: readonly number[]): number {
  if (values.length === 0) return 0;
  const s = [...values].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}
