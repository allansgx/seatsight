import * as THREE from 'three';
import { fontFaces, fonts } from '../../design/tokens';
import { filmAt, type FilmPalette } from '../../domain/film';

type CanvasText = { texture: THREE.CanvasTexture; setText: (text: string) => void; dispose: () => void };

/**
 * Text drawn into a canvas texture; only alpha matters (the shader picks the colour). Redraws
 * when the text changes and once the webfont has loaded, so the screen never keeps the fallback face.
 */
function canvasText(
  width: number,
  height: number,
  font: (px: number) => string,
  maxPx: number,
  face: string,
  onReady: () => void,
  shadow = false,
): CanvasText {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.NoColorSpace;
  texture.anisotropy = 8;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  let text = '';

  const draw = () => {
    const ctx = canvas.getContext('2d')!;
    ctx.clearRect(0, 0, width, height);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    // Fit the line to the canvas width.
    let px = maxPx;
    ctx.font = font(px);
    const w = ctx.measureText(text).width;
    const room = width * 0.92;
    if (w > room) {
      px = Math.floor((px * room) / w);
      ctx.font = font(px);
    }
    if (shadow) {
      ctx.shadowColor = 'rgba(4, 10, 30, 0.55)';
      ctx.shadowBlur = 24;
      ctx.shadowOffsetY = 6;
    }
    ctx.fillStyle = '#ffffff';
    ctx.fillText(text, width / 2, height / 2 + px * 0.04);
    texture.needsUpdate = true;
    onReady();
  };

  document.fonts?.load(`${maxPx}px ${face}`).then(draw).catch(() => undefined);
  return {
    texture,
    setText: (t) => {
      if (t === text) return;
      text = t;
      draw();
    },
    // three.js re-uploads a disposed texture if it's used again (StrictMode remounts), so this
    // only frees the GPU copy.
    dispose: () => texture.dispose(),
  };
}

/** The film's title line (8:1), in the display face. */
export const createTitleText = (onReady: () => void) =>
  canvasText(2048, 256, (px) => `600 ${px}px ${fonts.display}`, 150, `600 150px ${fontFaces.display}`, onReady, true);

/** The countdown digit for the film leader. */
export const createLeaderDigit = (onReady: () => void) =>
  canvasText(256, 256, (px) => `500 ${px}px ${fonts.mono}`, 200, `500 200px ${fontFaces.mono}`, onReady);

const vertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

// "Now showing" placeholder film: a sky gradient, twinkling stars, a soft glow and a sun, three
// layers of mountain silhouettes in slow parallax, and for a moment a title that names your seat.
// Its colours are the time of day (domain/film), set every frame. Before it, a film-leader
// countdown: sepia frame, rings, crosshair, a sweeping hand and a digit.
const fragment = /* glsl */ `
  uniform float uTime;
  uniform float uAspect;
  uniform sampler2D uTitle;
  uniform float uTitleAlpha;
  uniform sampler2D uDigit;
  uniform float uLeader;
  uniform float uSweep;
  uniform vec3 uHorizon, uMid, uTop, uGlow, uFar, uFarHaze, uNear, uNearHaze, uFront;
  uniform float uGlowStrength, uSun, uStars;
  varying vec2 vUv;

  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

  float ridge(float x, float seed) {
    return sin(x * 2.1 + seed) * 0.5
         + sin(x * 4.7 + seed * 1.7) * 0.25
         + sin(x * 11.3 + seed * 2.9) * 0.07;
  }

  // Anti-aliased "below the silhouette" mask.
  float below(float y, float h) {
    float w = fwidth(y) * 1.2;
    return 1.0 - smoothstep(h - w, h + w, y);
  }

  // Anti-aliased thin line at distance d.
  float line(float d, float width) {
    float w = fwidth(d);
    return 1.0 - smoothstep(width - w, width + w, abs(d));
  }

  vec3 film(vec2 uv) {
    float x = uv.x * uAspect;
    float y = uv.y;

    // Sky
    vec3 col = mix(uHorizon, uMid, smoothstep(0.22, 0.58, y));
    col = mix(col, uTop, smoothstep(0.58, 1.0, y));

    // Glow behind the hills
    vec2 gp = (uv - vec2(0.55, 0.36)) * vec2(uAspect, 1.0);
    float glow = exp(-dot(gp, gp) * 3.2);
    col += uGlow * glow * uGlowStrength;

    // Sun, low over the far ridge (the hills drawn next cover its lower half)
    float sd = length((uv - vec2(0.55, 0.43)) * vec2(uAspect, 1.0));
    float sw = fwidth(sd);
    col = mix(col, mix(uGlow, vec3(1.0, 0.97, 0.88), 0.6), uSun * (1.0 - smoothstep(0.085 - sw, 0.085 + sw, sd)));
    col += uGlow * uSun * exp(-sd * sd * 60.0) * 0.35;

    // Stars
    vec2 sp = vec2(x, y) * 46.0;
    vec2 cell = floor(sp);
    float r = hash(cell);
    if (r > 0.9) {
      vec2 off = vec2(hash(cell + 3.1), hash(cell + 9.7)) - 0.5;
      float d = length(fract(sp) - 0.5 - off * 0.6);
      float tw = 0.55 + 0.45 * sin(uTime * (1.2 + r * 3.0) + r * 60.0);
      float size = 0.05 + 0.05 * hash(cell + 1.7);
      col += vec3(1.0) * smoothstep(size, size * 0.2, d) * tw * smoothstep(0.42, 0.75, y) * uStars;
    }

    // Mountains, back to front, slow parallax
    float t = uTime;
    float m1 = 0.44 + 0.08 * ridge(x * 0.55 + t * 0.012, 1.3);
    float m2 = 0.33 + 0.09 * ridge(x * 0.7 + t * 0.022, 4.1);
    float m3 = 0.19 + 0.08 * ridge(x * 0.9 + t * 0.036, 7.7);
    // Each layer gets a touch of haze at its crest for depth.
    col = mix(col, mix(uFar, uFarHaze, smoothstep(m1 - 0.08, m1, y)), below(y, m1));
    col = mix(col, mix(uNear, uNearHaze, smoothstep(m2 - 0.07, m2, y)), below(y, m2));
    col = mix(col, uFront, below(y, m3));

    // Title band
    float bandBottom = 0.6;
    float bandHeight = uAspect / 8.0; // canvas is 8:1, full screen width
    vec2 tuv = vec2(uv.x, (y - bandBottom) / bandHeight);
    if (uTitleAlpha > 0.0 && tuv.y > 0.0 && tuv.y < 1.0) {
      vec4 title = texture2D(uTitle, tuv);
      col = mix(col, title.rgb, title.a * uTitleAlpha);
    }
    return col;
  }

  vec3 leader(vec2 uv) {
    vec2 p = (uv - 0.5) * vec2(uAspect, 1.0); // centred, height = 1
    float d = length(p);
    // Sepia stock with a little flicker and grain
    float flick = 0.94 + 0.06 * hash(vec2(floor(uTime * 12.0), 3.7));
    vec3 paper = vec3(0.74, 0.66, 0.56) * flick;
    vec3 ink = vec3(0.13, 0.09, 0.08);
    vec3 col = paper * (0.82 + 0.18 * hash(uv * 400.0 + floor(uTime * 24.0)));
    // Sweep: the hand turns clockwise from 12 o'clock, the swept part a shade darker.
    float a = atan(p.x, p.y);                       // 0 at 12 o'clock, clockwise positive
    float turned = fract(a / 6.28318530718 + 1.0);
    if (d < 0.42 && turned < uSweep) col *= 0.78;
    float hand = line(dot(p, vec2(cos(uSweep * 6.2831853), -sin(uSweep * 6.2831853))), 0.004) * step(0.0, dot(p, vec2(sin(uSweep * 6.2831853), cos(uSweep * 6.2831853))));
    // Rings and crosshair
    float marks = max(line(d - 0.42, 0.006), line(d - 0.36, 0.004));
    marks = max(marks, line(p.x, 0.003) * step(d, 0.48));
    marks = max(marks, line(p.y, 0.003));
    marks = max(marks, hand * step(d, 0.42));
    col = mix(col, ink, marks * 0.85);
    // Digit
    vec2 duv = p / 0.56 + 0.5;
    if (duv.x > 0.0 && duv.x < 1.0 && duv.y > 0.0 && duv.y < 1.0) {
      col = mix(col, ink, texture2D(uDigit, duv).a);
    }
    return col;
  }

  void main() {
    vec2 uv = vUv;
    vec3 col = film(uv);
    if (uLeader > 0.0) col = mix(col, leader(uv), uLeader);

    // Gentle vignette
    vec2 v = uv - 0.5;
    col *= 1.0 - dot(v, v) * 0.45;

    gl_FragColor = vec4(pow(col, vec3(2.2)), 1.0); // authored in sRGB -> linear
    #include <colorspace_fragment>
  }
`;

const PALETTE_COLORS = ['horizon', 'mid', 'top', 'glow', 'far', 'farHaze', 'near', 'nearHaze', 'front'] as const;
const PALETTE_NUMBERS = ['glowStrength', 'sun', 'stars'] as const;
const uniformName = (k: string) => `u${k[0].toUpperCase()}${k.slice(1)}`;

export function createScreenMaterial(aspect: number, title: THREE.Texture, digit: THREE.Texture): THREE.ShaderMaterial {
  const uniforms: Record<string, THREE.IUniform> = {
    uTime: { value: 0 },
    uAspect: { value: aspect },
    uTitle: { value: title },
    uTitleAlpha: { value: 0 },
    uDigit: { value: digit },
    uLeader: { value: 1 },
    uSweep: { value: 0 },
  };
  for (const k of PALETTE_COLORS) uniforms[uniformName(k)] = { value: new THREE.Vector3() };
  for (const k of PALETTE_NUMBERS) uniforms[uniformName(k)] = { value: 0 };
  const material = new THREE.ShaderMaterial({ uniforms, vertexShader: vertex, fragmentShader: fragment, toneMapped: false });
  setFilmPalette(material, filmAt(0));
  return material;
}

/** Seconds into the film. With reduced motion it freezes on a still night frame. */
export const filmTime = (elapsed: number, reduced: boolean) => (reduced ? 6 : elapsed);

/** Paints the film in `palette` (the shader works in sRGB, as the palette is authored). */
export function setFilmPalette(material: THREE.ShaderMaterial, palette: FilmPalette) {
  const u = material.uniforms;
  for (const k of PALETTE_COLORS) (u[uniformName(k)].value as THREE.Vector3).fromArray(palette[k]);
  for (const k of PALETTE_NUMBERS) u[uniformName(k)].value = palette[k];
}
