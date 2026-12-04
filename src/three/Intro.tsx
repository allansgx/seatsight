import { useEffect } from 'react';
import { useThree } from '@react-three/fiber';
import gsap from 'gsap';
import { useReducedMotion } from '../hooks/useReducedMotion';

/**
 * Opening sequence, played once per page load: the house lights dim, the curtain opens and a
 * film-leader countdown runs on the screen before the film fades in. The 3D parts read these
 * values every frame; the timeline only moves the numbers.
 */
export const intro = {
  /** House lights: 1 = on (room lit warm), 0 = down. */
  house: 1,
  /** Curtain: 0 = closed across the screen, 1 = open. */
  curtain: 0,
  /** Countdown seconds elapsed, 0..3 (shows 3, 2, 1). */
  leaderT: 0,
  /** Leader over the film: 1 = leader only, 0 = film only. */
  leader: 1,
};

let started = false;

/** The page-level half of the effect: the CSS house lights fade with the room's. */
export const dimPage = () => document.documentElement.classList.add('lights-down');

function finish() {
  Object.assign(intro, { house: 0, curtain: 1, leaderT: 3, leader: 0 });
}

export function Intro() {
  const invalidate = useThree((s) => s.invalidate);
  const reduced = useReducedMotion();

  useEffect(() => {
    if (started) return; // once per load (and StrictMode mounts effects twice)
    started = true;
    dimPage();
    if (reduced) {
      finish();
      invalidate();
      return;
    }
    const tl = gsap.timeline({ onUpdate: () => invalidate(), onComplete: () => invalidate() });
    tl.to(intro, { house: 0, duration: 1.8, ease: 'power1.inOut' }, 0.5)
      .to(intro, { curtain: 1, duration: 2.4, ease: 'power2.inOut' }, 1.0)
      .to(intro, { leaderT: 3, duration: 3, ease: 'none' }, 1.5)
      .to(intro, { leader: 0, duration: 0.7, ease: 'power1.out' }, 4.5);
    // No cleanup kill: StrictMode's dev remount would freeze the intro half-way.
  }, [invalidate, reduced]);

  return null;
}
