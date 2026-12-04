import { describe, expect, it } from 'vitest';
import { FILM_LOOP, FILM_SCENES, SCENE_FADE, SCENE_HOLD, filmAt, screenLight } from '../film';

const step = SCENE_HOLD + SCENE_FADE;
const [night, dawn, sunset] = FILM_SCENES;

describe('filmAt', () => {
  it('holds each scene, then fades into the next', () => {
    expect(filmAt(0)).toEqual(night);
    expect(filmAt(SCENE_HOLD)).toEqual(night);
    expect(filmAt(step)).toEqual(dawn);
    const half = filmAt(SCENE_HOLD + SCENE_FADE / 2);
    expect(half.horizon[0]).toBeCloseTo((night.horizon[0] + dawn.horizon[0]) / 2, 6);
  });

  it('loops without a jump', () => {
    const end = filmAt(FILM_LOOP - 1e-6);
    expect(end.horizon[2]).toBeCloseTo(night.horizon[2], 4);
    expect(filmAt(FILM_LOOP + 3)).toEqual(filmAt(3));
  });

  it('changes smoothly through a fade', () => {
    let prev = filmAt(SCENE_HOLD);
    for (let t = SCENE_HOLD; t <= step; t += 0.05) {
      const p = filmAt(t);
      expect(Math.abs(p.mid[1] - prev.mid[1])).toBeLessThan(0.01);
      prev = p;
    }
  });
});

describe('screenLight', () => {
  it('lights the room blue at night and warm at sunset', () => {
    const n = screenLight(night).color;
    const s = screenLight(sunset).color;
    expect(n[2]).toBeGreaterThan(n[0]);
    expect(s[0]).toBeGreaterThan(s[2]);
  });

  it('is a colour at full brightness and a brightness in 0..1', () => {
    for (const scene of FILM_SCENES) {
      const { color, brightness } = screenLight(scene);
      expect(Math.max(...color)).toBeCloseTo(1, 6);
      expect(brightness).toBeGreaterThan(0.2);
      expect(brightness).toBeLessThanOrEqual(1);
    }
  });
});
