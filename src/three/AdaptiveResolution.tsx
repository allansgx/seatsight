import { useEffect, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { render } from '../design/tokens';
import { median, pickDpr, slowerCap } from '../domain/resolution';

/** Frames measured before deciding; about half a second of dragging at 40–60 fps. */
const SAMPLES = 24;
/** Frames ignored after a change: the canvas reallocation itself makes one slow frame. */
const SETTLE = 6;

/**
 * Picks the canvas pixel ratio. The drawing buffer stays under a pixel cap, and when frames
 * are measured too slow while the user drags the camera, the cap drops a step below what was
 * being drawn. The cap is in pixels, not a ratio, so a big canvas (full screen) gets softer while
 * the smaller one in the page keeps full sharpness.
 *
 * Only frames rendered back to back because the pointer moved are timed: with
 * frameloop="demand", idle gaps and the 30 fps film heartbeat say nothing about the GPU.
 */
export function AdaptiveResolution({ maxDpr, onDpr }: { maxDpr: number; onDpr: (dpr: number) => void }) {
  const gl = useThree((s) => s.gl);
  const width = useThree((s) => s.size.width);
  const height = useThree((s) => s.size.height);
  const [deviceDpr, setDeviceDpr] = useState(() => window.devicePixelRatio || 1);
  const [cap, setCap] = useState<number>(render.maxPixels);

  // Browser zoom and moving the window to another display both change devicePixelRatio and fire resize.
  useEffect(() => {
    const onResize = () => setDeviceDpr(window.devicePixelRatio || 1);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    onDpr(pickDpr(width, height, deviceDpr, cap, { maxDpr, minDpr: render.minDpr }));
  }, [width, height, deviceDpr, cap, maxDpr, onDpr]);

  const watch = useRef({
    down: false,
    moved: false,
    chained: false,
    settle: 0,
    samples: [] as number[],
    /** Median and cap before the last step down, to undo a step that didn't help. */
    before: null as null | { ms: number; cap: number },
    done: false,
  });

  // A new canvas size (entering or leaving full screen) starts a fresh comparison.
  useEffect(() => {
    watch.current.before = null;
    watch.current.samples.length = 0;
  }, [width, height]);

  useEffect(() => {
    const el = gl.domElement;
    const w = watch.current;
    const down = () => {
      w.down = true;
    };
    const move = () => {
      if (w.down) w.moved = true;
    };
    const up = () => {
      w.down = false;
    };
    el.addEventListener('pointerdown', down);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    return () => {
      el.removeEventListener('pointerdown', down);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
    };
  }, [gl]);

  useFrame((state, delta) => {
    const w = watch.current;
    if (w.done) return;
    if (!w.moved) {
      w.chained = false;
      return;
    }
    w.moved = false;
    // The first frame of a drag follows an idle wait; its delta is not a frame time.
    if (!w.chained) {
      w.chained = true;
      return;
    }
    if (w.settle > 0) {
      w.settle--;
      return;
    }
    w.samples.push(delta * 1000);
    if (w.samples.length < SAMPLES) return;
    const ms = median(w.samples);
    w.samples.length = 0;
    if (ms <= render.slowFrameMs) {
      w.before = null;
      return;
    }
    // Fewer pixels didn't make frames faster: the bottleneck is elsewhere (CPU), so a softer
    // picture buys nothing. Undo that step and stop adapting.
    if (w.before && ms > w.before.ms * 0.85) {
      setCap(w.before.cap);
      w.done = true;
      return;
    }
    if (state.viewport.dpr <= render.minDpr) return;
    const drawn = state.gl.domElement.width * state.gl.domElement.height;
    w.before = { ms, cap };
    setCap(slowerCap(cap, drawn));
    w.settle = SETTLE;
  });

  return null;
}
