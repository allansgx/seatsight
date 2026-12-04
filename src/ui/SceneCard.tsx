import { Component, Suspense, lazy, type ReactNode } from 'react';
import { copy } from '../copy/en';
import { useCinemaStore, type CameraMode } from '../store/useCinemaStore';
import { useMediaQuery } from '../hooks/useReducedMotion';

const CinemaCanvas = lazy(() => import('../three/CinemaCanvas').then((m) => ({ default: m.CinemaCanvas })));

class WebGLBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? <div className="scene__fallback">{copy.webglError}</div> : this.props.children;
  }
}

const MODES: CameraMode[] = ['seat', 'me', 'room'];

export function SceneCard() {
  const mode = useCinemaStore((s) => s.mode);
  const setMode = useCinemaStore((s) => s.setMode);
  const seatId = useCinemaStore((s) => s.layout.seats[s.selected].id);
  const touch = useMediaQuery('(pointer: coarse)');

  const title = mode === 'seat' ? copy.overlay.seat(seatId) : mode === 'me' ? copy.overlay.me(seatId) : copy.overlay.room;
  const hint =
    mode === 'seat' ? (touch ? copy.overlay.seatHintTouch : copy.overlay.seatHint) : mode === 'me' ? copy.overlay.meHint : copy.overlay.roomHint;

  return (
    <section className="scene card" data-scene tabIndex={0} aria-label={`${title}. ${hint}`}>
      <WebGLBoundary>
        <Suspense fallback={<div className="scene__fallback">{copy.loading}</div>}>
          <CinemaCanvas />
        </Suspense>
      </WebGLBoundary>

      <div className="scene__overlay" aria-live="polite">
        <h2 className="scene__title" key={title}>
          {title}
        </h2>
        <p className="scene__hint">{hint}</p>
      </div>

      <div className="mode-switch" role="radiogroup" aria-label={copy.modeGroupLabel}>
        {MODES.map((m) => (
          <button
            key={m}
            type="button"
            role="radio"
            aria-checked={mode === m}
            className={`mode-switch__btn${mode === m ? ' is-active' : ''}`}
            onClick={() => setMode(m)}
          >
            {copy.modes[m]}
          </button>
        ))}
        <span className="mode-switch__thumb" style={{ ['--i' as string]: MODES.indexOf(mode) }} aria-hidden="true" />
      </div>
    </section>
  );
}
