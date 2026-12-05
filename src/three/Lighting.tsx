import { useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { intro } from './Intro';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';
import { colors } from '../design/tokens';
import { useCinemaStore } from '../store/useCinemaStore';
import { filmAt, screenLight, towardsWhite } from '../domain/film';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { filmTime } from './room/screenMaterial';

RectAreaLightUniformsLib.init();

const HOUSE_LIGHTS = 1.5;
/** The screen's light at the film's usual brightness; brighter scenes light the room a little more. */
const SCREEN_LIGHT = 3.2;
const STAGE_SPILL = '#ff9fb0';
/**
 * The fills under the screen's light, kept low as in a cinema with the film on: the screen and the
 * step lights stand out, and the room around them sits in a dim wine half-light, still readable.
 */
const FILL = { ambient: 0.8, back: 0.6, front: 0.45, stage: 11, booth: 4 };
/**
 * The screen is the key light (rect area light, falls off naturally with distance so the
 * front rows and stage glow while the back of the room sits in a mauve half-light).
 */
export function Lighting() {
  const cfg = useCinemaStore((s) => s.cfg);
  const rect = useRef<THREE.RectAreaLight>(null);
  const house = useRef<THREE.AmbientLight>(null);
  const hemi = useRef<THREE.HemisphereLight>(null);
  const stage = useRef<THREE.PointLight>(null);
  const reduced = useReducedMotion();
  const film = useMemo(() => new THREE.Color(), []);
  const dim = useMemo(() => new THREE.Color(), []);
  const base = useMemo(() => {
    const sky = new THREE.Color(colors.room.ambientSky);
    return { sky, skyLevel: Math.max(sky.r, sky.g, sky.b), stage: new THREE.Color(STAGE_SPILL) };
  }, []);
  const cy = cfg.screen.bottomHeight + cfg.screen.height / 2;

  useLayoutEffect(() => {
    rect.current?.lookAt(0, cy, 20);
  }, [cy]);

  // House lights: a warm wash over the whole room at load, dimmed by the intro.
  // The screen lights the room in the colour of what is showing: warm at sunset, blue at night.
  // The rest of the room takes some of that colour too (the mauve stays underneath), since from
  // the back you mostly see faces the screen doesn't reach.
  useFrame(({ clock }) => {
    if (house.current) house.current.intensity = intro.house * HOUSE_LIGHTS;
    const { color, brightness } = screenLight(filmAt(filmTime(clock.getElapsedTime(), reduced)));
    film.setRGB(color[0], color[1], color[2], THREE.SRGBColorSpace);
    if (rect.current) {
      // A little white keeps the faces readable in any scene.
      rect.current.color.setRGB(...towardsWhite(color, 0.15), THREE.SRGBColorSpace);
      rect.current.intensity = SCREEN_LIGHT * THREE.MathUtils.clamp(brightness / 0.45, 0.8, 1.25);
    }
    // At the mauve's own brightness, so the room changes colour but not exposure.
    hemi.current?.color.copy(base.sky).lerp(dim.copy(film).multiplyScalar(base.skyLevel), 0.4);
    stage.current?.color.copy(base.stage).lerp(film, 0.5);
  });

  return (
    <>
      <ambientLight ref={house} color="#ffd2b0" intensity={intro.house * HOUSE_LIGHTS} />
      <hemisphereLight ref={hemi} args={[colors.room.ambientSky, colors.room.ambientGround, FILL.ambient]} />
      {/* Rose back-fill: the room is mostly seen from behind the seats, so their backs must read red, not black */}
      <directionalLight position={[3, 9, 24]} intensity={FILL.back} color="#ff9ab8" />
      <rectAreaLight
        ref={rect}
        position={[0, cy, 0.3]}
        width={cfg.screen.width}
        height={cfg.screen.height}
        intensity={SCREEN_LIGHT}
      />
      {/* Soft frontal fill so block faces read clearly */}
      <directionalLight position={[-4, 9, -2]} intensity={FILL.front} color="#ffd6de" />
      {/* Warm spill on the stage and curtains */}
      <pointLight ref={stage} position={[0, 1.2, 2.2]} intensity={FILL.stage} distance={14} decay={2} color={STAGE_SPILL} />
      {/* Projector booth glow at the back */}
      <pointLight position={[0, 6.4, cfg.room.depth - 1]} intensity={FILL.booth} distance={10} decay={2} color="#c9a3d9" />
    </>
  );
}
