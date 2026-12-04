/**
 * The placeholder film: one landscape (sky, glow, sun, stars, three ridges of hills) seen at
 * different times of day. Each scene holds, then fades into the next, in a loop. The screen's
 * shader paints the blended palette, and the room is lit with its average colour, so the light
 * in the auditorium follows what is showing. Colours are sRGB, 0..1.
 */
export type RGB = readonly [number, number, number];

export interface FilmPalette {
  /** Sky, bottom to top. */
  horizon: RGB;
  mid: RGB;
  top: RGB;
  /** Soft light behind the hills, and how strong it is. */
  glow: RGB;
  glowStrength: number;
  /** The sun's disc over the hills, 0 = none. */
  sun: number;
  /** Stars, 0 = none. */
  stars: number;
  /** Hill ridges, back to front: body and the haze at their crest (the front ridge has none). */
  far: RGB;
  farHaze: RGB;
  near: RGB;
  nearHaze: RGB;
  front: RGB;
}

const night: FilmPalette = {
  horizon: [0.55, 0.78, 0.96],
  mid: [0.13, 0.33, 0.6],
  top: [0.03, 0.06, 0.16],
  glow: [0.7, 0.86, 1.0],
  glowStrength: 0.55,
  sun: 0,
  stars: 1,
  far: [0.3, 0.4, 0.56],
  farHaze: [0.42, 0.55, 0.72],
  near: [0.13, 0.16, 0.25],
  nearHaze: [0.22, 0.27, 0.38],
  front: [0.045, 0.045, 0.075],
};

const dawn: FilmPalette = {
  horizon: [1.0, 0.82, 0.72],
  mid: [0.86, 0.6, 0.74],
  top: [0.4, 0.36, 0.62],
  glow: [1.0, 0.9, 0.78],
  glowStrength: 0.5,
  sun: 0.55,
  stars: 0,
  far: [0.6, 0.48, 0.64],
  farHaze: [0.76, 0.64, 0.78],
  near: [0.34, 0.25, 0.4],
  nearHaze: [0.47, 0.36, 0.52],
  front: [0.12, 0.07, 0.14],
};

const sunset: FilmPalette = {
  horizon: [1.0, 0.64, 0.3],
  mid: [0.86, 0.32, 0.22],
  top: [0.24, 0.07, 0.13],
  glow: [1.0, 0.74, 0.42],
  glowStrength: 0.7,
  sun: 1,
  stars: 0.12,
  far: [0.56, 0.25, 0.25],
  farHaze: [0.76, 0.38, 0.3],
  near: [0.28, 0.1, 0.13],
  nearHaze: [0.4, 0.16, 0.17],
  front: [0.08, 0.03, 0.05],
};

const dusk: FilmPalette = {
  horizon: [0.95, 0.56, 0.6],
  mid: [0.45, 0.25, 0.55],
  top: [0.08, 0.05, 0.2],
  glow: [0.95, 0.62, 0.76],
  glowStrength: 0.4,
  sun: 0,
  stars: 0.6,
  far: [0.36, 0.22, 0.42],
  farHaze: [0.5, 0.32, 0.55],
  near: [0.16, 0.09, 0.22],
  nearHaze: [0.25, 0.15, 0.3],
  front: [0.05, 0.03, 0.08],
};

/** A day in the hills: night, dawn, sunset, dusk, and round again. */
export const FILM_SCENES: readonly FilmPalette[] = [night, dawn, sunset, dusk];
/** Seconds each scene holds, then seconds it takes to fade into the next. */
export const SCENE_HOLD = 12;
export const SCENE_FADE = 4;
export const FILM_LOOP = FILM_SCENES.length * (SCENE_HOLD + SCENE_FADE);

const mixRGB = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const mixN = (a: number, b: number, t: number) => a + (b - a) * t;

function blend(a: FilmPalette, b: FilmPalette, t: number): FilmPalette {
  const out = {} as Record<keyof FilmPalette, RGB | number>;
  for (const k of Object.keys(a) as (keyof FilmPalette)[]) {
    const va = a[k];
    const vb = b[k];
    out[k] = typeof va === 'number' ? mixN(va, vb as number, t) : mixRGB(va, vb as RGB, t);
  }
  return out as unknown as FilmPalette;
}

/** The film's palette `t` seconds in. */
export function filmAt(t: number): FilmPalette {
  const step = SCENE_HOLD + SCENE_FADE;
  const local = ((t % FILM_LOOP) + FILM_LOOP) % FILM_LOOP;
  const i = Math.floor(local / step);
  const into = local - i * step;
  if (into <= SCENE_HOLD) return FILM_SCENES[i];
  const f = (into - SCENE_HOLD) / SCENE_FADE;
  const eased = f * f * (3 - 2 * f);
  return blend(FILM_SCENES[i], FILM_SCENES[(i + 1) % FILM_SCENES.length], eased);
}

/** `c` with share `w` of white mixed in. */
export const towardsWhite = (c: RGB, w: number): [number, number, number] => [
  c[0] + (1 - c[0]) * w,
  c[1] + (1 - c[1]) * w,
  c[2] + (1 - c[2]) * w,
];

/**
 * The light the picture casts into the room: its average colour (the sky and the glow are most
 * of it; the dark front hills add little light), as a colour at full brightness plus how bright
 * the picture is (0..1, Rec. 709 luma of the average).
 */
export function screenLight(p: FilmPalette): { color: RGB; brightness: number } {
  const avg = [0, 1, 2].map(
    (c) =>
      p.horizon[c] * 0.26 +
      p.mid[c] * 0.22 +
      p.top[c] * 0.1 +
      p.glow[c] * p.glowStrength * 0.25 +
      p.far[c] * 0.12 +
      p.near[c] * 0.08 +
      p.front[c] * 0.08,
  );
  const max = Math.max(...avg, 1e-6);
  const brightness = Math.min(1, 0.2126 * avg[0] + 0.7152 * avg[1] + 0.0722 * avg[2]);
  return { color: [avg[0] / max, avg[1] / max, avg[2] / max], brightness };
}
