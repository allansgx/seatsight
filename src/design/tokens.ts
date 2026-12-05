/**
 * Single source of truth for the visual language.
 * UI reads these through CSS variables (see applyCssVariables); the 3D scene imports them directly.
 */
export const colors = {
  page: { from: '#14080b', to: '#2a0d14' },
  surface: '#1d0c12',
  surfaceHi: '#28111a',
  border: 'rgba(255, 228, 232, 0.09)',
  text: '#f6e9e6',
  textMuted: '#c9adb1', // ≥ 4.5:1 on surface
  textFaint: '#9b7f85',
  marquee: '#e9c98a', // marquee bulbs

  seat: {
    free: '#b0233a',
    taken: '#3d2a33', // plum grey (UI)
    taken3d: '#5b3344', // same idea, lifted so it still reads as a seat in the dark room
    pwd: '#c9607a',
    hover: '#d8475f',
    preview: '#f6b3bf', // a suggested block for your group, lit up from the group card
  },
  /**
   * Seat heat map: one wine hue, worst (dark, recedes) → best (light, pops). Every step stays
   * ≥ 2:1 on the card surface, and lightness rises monotonically so it reads without hue.
   */
  heat: ['#7e2a45', '#a2304b', '#c84a5e', '#e8828f', '#fbd0d0'],
  accent: '#3ee0c0', // the ONLY accent colour
  accentSoft: '#6fbfb0', // the same teal, muted: the rest of your group
  accentInk: '#06201a', // text on accent

  room: {
    ambientSky: '#a07a9c', // mauve ambient
    ambientGround: '#2a0a14',
    fog: '#1c0710',
    wall: '#5a1d31',
    wallFabric: '#6d2840', // the pleated fabric along the side walls
    frontWall: '#3a1220',
    ceiling: '#240a13',
    ceilingBeam: '#4a1a2a', // catches the screen's light so the ceiling reads
    downlight: '#e6c29a', // small warm lamps in the ceiling
    sconce: '#3a2226', // dark bronze body of the wall sconces
    sconceLight: '#ffc890', // their warm light, a little brighter than the marquee gold
    floor: '#4a1424',
    tier: '#56182b',
    tierRiser: '#30101b',
    aisleLight: '#ffe7d6',
    stage: '#2a0f18',
    stageTop: '#3a1621',
    curtain: '#c4304b',
    curtainLight: '#e0566f',
    screenFrame: '#0e0609',
    projector: '#f3e6d8',
    doorFrame: '#1f0a11',
    door: '#3b1422',
    doorBar: '#9a7d80',
    signPlate: '#14070b',
    signText: '#f4d79c', // warm marquee gold, brighter so it glows
    speaker: '#2a1019',
    speakerGrille: '#40202c',
    soundRing: '#e9c98a', // marquee gold: sound is part of the room, not "you"
  },

  audience: {
    skin: ['#f1c9a5', '#e0b08a', '#c68b62', '#9c6644', '#6e4630', '#4f3122'],
    hair: ['#1c1210', '#33201a', '#5a3824', '#8a5a33', '#b58a55', '#6b2a2a', '#c9c2bb'],
    shirt: ['#6f5a76', '#8b9290', '#a98d7c', '#74877b', '#8e6b80', '#7d6a5c', '#5c6378'],
  },
} as const;

/**
 * Display: Fredoka, a rounded sans in semibold, for titles. Mono: numbers, codes and signs, like
 * the print on a ticket. Body: DM Sans.
 */
export const fonts = {
  display: `'Fredoka', 'Nunito', system-ui, -apple-system, 'Segoe UI', sans-serif`,
  mono: `'IBM Plex Mono', ui-monospace, 'SFMono-Regular', Menlo, Consolas, monospace`,
  body: `'DM Sans', system-ui, -apple-system, 'Segoe UI', sans-serif`,
} as const;

/** Family names as the Font Loading API wants them, to redraw canvas text once a face arrives. */
export const fontFaces = { display: '"Fredoka"', mono: '"IBM Plex Mono"' } as const;

export const radii = { card: 18, pill: 999, chip: 10, seat: 6 } as const;
export const space = { xs: 4, sm: 8, md: 16, lg: 24, xl: 40 } as const;

export const motion = {
  fastMs: 160,
  baseMs: 280,
  cameraSec: 1.2,
} as const;

export const render = {
  maxDpr: { desktop: 2, mobile: 1.5 },
  /** The resolution never drops below this pixel ratio, however slow the device. */
  minDpr: 0.6,
  /** Drawing-buffer cap in device pixels (≈ 1440p); bigger canvases render slightly softer. */
  maxPixels: 3.2e6,
  /** While dragging, a median frame slower than this (≈ 40 fps) lowers the resolution a step. */
  slowFrameMs: 25,
  exposure: 1.0,
  screenFps: 30,
} as const;

/** Body-scale dimensions shared by geometry, avatar and view maths (metres). */
export const body = {
  /** Reference adult; seated eye height below is for this height. */
  refHeightCm: 175,
  /** Range offered for "your height". */
  minHeightCm: 140,
  maxHeightCm: 210,
  seatedEyeHeight: 1.15,
  seatedHeadHeight: 1.22,
  seatHeight: 0.45,
} as const;

/** Colour on the heat ramp for t in 0..1 (0 = worst), interpolated between the stops in sRGB. */
export function heatColor(t: number): string {
  const stops = colors.heat;
  const x = Math.min(1, Math.max(0, t)) * (stops.length - 1);
  const i = Math.min(stops.length - 2, Math.floor(x));
  const f = x - i;
  const a = parseInt(stops[i].slice(1), 16);
  const b = parseInt(stops[i + 1].slice(1), 16);
  let out = 0;
  for (const shift of [16, 8, 0]) {
    const ca = (a >> shift) & 255;
    const cb = (b >> shift) & 255;
    out |= Math.round(ca + (cb - ca) * f) << shift;
  }
  return `#${out.toString(16).padStart(6, '0')}`;
}

export function applyCssVariables(root: HTMLElement = document.documentElement): void {
  const vars: Record<string, string> = {
    '--page-from': colors.page.from,
    '--page-to': colors.page.to,
    '--surface': colors.surface,
    '--surface-hi': colors.surfaceHi,
    '--border': colors.border,
    '--text': colors.text,
    '--text-muted': colors.textMuted,
    '--text-faint': colors.textFaint,
    '--marquee': colors.marquee,
    '--seat-free': colors.seat.free,
    '--seat-taken': colors.seat.taken,
    '--seat-pwd': colors.seat.pwd,
    '--seat-hover': colors.seat.hover,
    '--seat-preview': colors.seat.preview,
    '--heat-ramp': `linear-gradient(90deg, ${colors.heat.join(', ')})`,
    '--accent': colors.accent,
    '--accent-soft': colors.accentSoft,
    '--accent-ink': colors.accentInk,
    '--font-display': fonts.display,
    '--font-mono': fonts.mono,
    '--font-body': fonts.body,
    '--r-card': `${radii.card}px`,
    '--r-chip': `${radii.chip}px`,
    '--r-seat': `${radii.seat}px`,
    '--t-fast': `${motion.fastMs}ms`,
    '--t-base': `${motion.baseMs}ms`,
  };
  for (const [k, v] of Object.entries(vars)) root.style.setProperty(k, v);
}
