import * as THREE from 'three';
import { fonts } from '../design/tokens';

/**
 * Title texture drawn once with the display font. Only alpha matters for the text;
 * a soft dark shadow is baked in the same canvas for legibility over the sky.
 */
export function createTitleTexture(text: string, onReady: () => void): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 256;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.anisotropy = 8;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;

  const draw = () => {
    const ctx = canvas.getContext('2d')!;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.font = `176px ${fonts.display}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if ('letterSpacing' in ctx) (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = '4px';
    ctx.shadowColor = 'rgba(4, 10, 30, 0.55)';
    ctx.shadowBlur = 24;
    ctx.shadowOffsetY = 6;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(text, canvas.width / 2, canvas.height / 2 + 8);
    tex.needsUpdate = true;
    onReady();
  };

  draw();
  // Redraw once the webfont is actually available so the screen never shows the fallback face.
  document.fonts?.load(`176px "Bebas Neue"`).then(draw).catch(() => undefined);
  return tex;
}

const vertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

// "Now showing" placeholder film: night sky gradient, twinkling stars, a soft bright glow,
// three layers of mountain silhouettes in slow parallax and the room title.
const fragment = /* glsl */ `
  uniform float uTime;
  uniform float uAspect;
  uniform sampler2D uTitle;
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

  void main() {
    vec2 uv = vUv;
    float x = uv.x * uAspect;
    float y = uv.y;

    // Sky
    vec3 horizon = vec3(0.55, 0.78, 0.96);
    vec3 mid = vec3(0.13, 0.33, 0.6);
    vec3 top = vec3(0.03, 0.06, 0.16);
    vec3 col = mix(horizon, mid, smoothstep(0.22, 0.58, y));
    col = mix(col, top, smoothstep(0.58, 1.0, y));

    // Glow behind the hills
    vec2 gp = (uv - vec2(0.55, 0.36)) * vec2(uAspect, 1.0);
    float glow = exp(-dot(gp, gp) * 3.2);
    col += vec3(0.7, 0.86, 1.0) * glow * 0.55;

    // Stars
    vec2 sp = vec2(x, y) * 46.0;
    vec2 cell = floor(sp);
    float r = hash(cell);
    if (r > 0.9) {
      vec2 off = vec2(hash(cell + 3.1), hash(cell + 9.7)) - 0.5;
      float d = length(fract(sp) - 0.5 - off * 0.6);
      float tw = 0.55 + 0.45 * sin(uTime * (1.2 + r * 3.0) + r * 60.0);
      float size = 0.05 + 0.05 * hash(cell + 1.7);
      col += vec3(1.0) * smoothstep(size, size * 0.2, d) * tw * smoothstep(0.42, 0.75, y);
    }

    // Mountains, back to front, slow parallax
    float t = uTime;
    float m1 = 0.44 + 0.08 * ridge(x * 0.55 + t * 0.012, 1.3);
    float m2 = 0.33 + 0.09 * ridge(x * 0.7 + t * 0.022, 4.1);
    float m3 = 0.19 + 0.08 * ridge(x * 0.9 + t * 0.036, 7.7);
    // Each layer gets a touch of haze at its crest for depth.
    col = mix(col, mix(vec3(0.3, 0.4, 0.56), vec3(0.42, 0.55, 0.72), smoothstep(m1 - 0.08, m1, y)), below(y, m1));
    col = mix(col, mix(vec3(0.13, 0.16, 0.25), vec3(0.22, 0.27, 0.38), smoothstep(m2 - 0.07, m2, y)), below(y, m2));
    col = mix(col, vec3(0.045, 0.045, 0.075), below(y, m3));

    // Title band
    float bandBottom = 0.6;
    float bandHeight = uAspect / 8.0; // canvas is 8:1, full screen width
    vec2 tuv = vec2(uv.x, (y - bandBottom) / bandHeight);
    if (tuv.y > 0.0 && tuv.y < 1.0) {
      vec4 title = texture2D(uTitle, tuv);
      col = mix(col, title.rgb, title.a);
    }

    // Gentle vignette
    vec2 v = uv - 0.5;
    col *= 1.0 - dot(v, v) * 0.45;

    gl_FragColor = vec4(pow(col, vec3(2.2)), 1.0); // authored in sRGB -> linear
    #include <colorspace_fragment>
  }
`;

export function createScreenMaterial(aspect: number, title: THREE.Texture): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uAspect: { value: aspect },
      uTitle: { value: title },
    },
    vertexShader: vertex,
    fragmentShader: fragment,
    toneMapped: false,
  });
}

/** Average colour of the picture, used for the light the screen casts into the room. */
export const SCREEN_LIGHT_COLOR = '#9ab8e6';
