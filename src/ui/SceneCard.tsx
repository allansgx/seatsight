import { Component, Suspense, lazy, useEffect, useState, type ReactNode } from 'react';
import { currentCopy, useCopy } from '../copy';
import { useCinemaStore, type CameraMode } from '../store/useCinemaStore';
import { useMediaQuery } from '../hooks/useReducedMotion';
import { motionSupported, requestMotion } from '../input/motion';
import { isInstalledApp, useFullscreen } from '../hooks/useFullscreen';
import { useUiStore } from '../store/useUiStore';
import { TipsButton } from './Tips';

const CinemaCanvas = lazy(() => import('../three/CinemaCanvas').then((m) => ({ default: m.CinemaCanvas })));

class WebGLBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? <div className="scene__fallback">{currentCopy().webglError}</div> : this.props.children;
  }
}

const MODES: CameraMode[] = ['seat', 'me', 'room'];

/** Phone-only switch: look around the seated view by moving the device. */
function MotionButton() {
  const copy = useCopy();
  const gyro = useCinemaStore((s) => s.gyro);
  const setGyro = useCinemaStore((s) => s.setGyro);
  const recenter = useCinemaStore((s) => s.recenter);
  const on = gyro === 'on';
  const toggle = async () => {
    if (on) {
      setGyro('off');
      recenter(); // face the screen again
      return;
    }
    // The permission prompt must come straight from this click (iOS).
    setGyro((await requestMotion()) ? 'on' : 'denied');
  };
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={copy.motion.label}
      className={`motion-btn${on ? ' is-on' : ''}`}
      onClick={toggle}
    >
      <svg viewBox="0 0 20 20" aria-hidden="true" className="motion-btn__icon">
        <rect x="6.5" y="3" width="7" height="14" rx="1.6" fill="none" stroke="currentColor" strokeWidth="1.6" />
        <path d="M3.2 7.5a8 8 0 0 0 0 5M16.8 7.5a8 8 0 0 1 0 5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
      {copy.motion.button}
    </button>
  );
}

/** Full screen only: slides the seat panel in over the scene. */
function DrawerButton() {
  const copy = useCopy();
  const open = useUiStore((s) => s.drawer);
  const setDrawer = useUiStore((s) => s.setDrawer);
  const label = open ? copy.panel.close : copy.panel.open;
  return (
    <button
      type="button"
      className={`icon-btn${open ? ' is-on' : ''}`}
      aria-label={label}
      title={label}
      aria-pressed={open}
      onClick={() => setDrawer(!open)}
    >
      <svg viewBox="0 0 20 20" aria-hidden="true">
        <rect x="3" y="4" width="14" height="12" rx="2" fill="none" stroke="currentColor" strokeWidth="1.6" />
        <path d="M12 4v12M14.2 7.5h.6M14.2 10h.6" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    </button>
  );
}

function FullscreenButton({ full, keys, onClick }: { full: boolean; keys: boolean; onClick: () => void }) {
  const copy = useCopy();
  const label = full ? copy.fullscreen.exit : copy.fullscreen.enter;
  // With a keyboard, the tooltip also names the F11 shortcut.
  const title = !full && keys ? copy.fullscreen.enterKey : label;
  return (
    <button
      type="button"
      className="icon-btn"
      aria-label={label}
      title={title}
      aria-keyshortcuts={keys ? (full ? 'Escape F11' : 'F11') : undefined}
      onClick={onClick}
    >
      <svg viewBox="0 0 20 20" aria-hidden="true">
        <path
          d={
            full
              ? 'M7.5 3v4.5H3M12.5 3v4.5H17M7.5 17v-4.5H3M12.5 17v-4.5H17'
              : 'M3 7.5V3h4.5M17 7.5V3h-4.5M3 12.5V17h4.5M17 12.5V17h-4.5'
          }
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </button>
  );
}

export function SceneCard() {
  const copy = useCopy();
  const mode = useCinemaStore((s) => s.mode);
  const setMode = useCinemaStore((s) => s.setMode);
  const seatId = useCinemaStore((s) => s.layout.seats[s.selected].id);
  const gyro = useCinemaStore((s) => s.gyro);
  const touch = useMediaQuery('(pointer: coarse)');
  const showMotion = touch && mode === 'seat' && motionSupported();

  const title = mode === 'seat' ? copy.overlay.seat(seatId) : mode === 'me' ? copy.overlay.me(seatId) : copy.overlay.room;
  let hint: string =
    mode === 'seat' ? (touch ? copy.overlay.seatHintTouch : copy.overlay.seatHint) : mode === 'me' ? copy.overlay.meHint : copy.overlay.roomHint;
  if (showMotion && gyro !== 'off') hint = gyro === 'on' ? copy.motion.hint : copy.motion[gyro];
  // A click in the room that couldn't seat the group gets its answer where the click happened.
  const missId = useCinemaStore((s) => (s.groupMiss === null ? null : s.layout.seats[s.groupMiss].id));
  const party = useCinemaStore((s) => s.party);
  if (missId) hint = copy.group.miss(missId, party);
  const warn = missId !== null || gyro === 'denied' || gyro === 'unavailable';
  const { full, toggle } = useFullscreen();
  const setDrawer = useUiStore((s) => s.setDrawer);
  useEffect(() => {
    if (!full) setDrawer(false); // the drawer only exists in full screen
  }, [full, setDrawer]);
  const portrait = useMediaQuery('(orientation: portrait)');
  // On a phone, a few seconds of advice after entering full screen. The rotate line drops out
  // once the phone is sideways (Android turns the view by itself). The browser-bars lines only
  // show when browser full screen didn't take (iPhone Safari) and the app isn't installed.
  const [tip, setTip] = useState<null | { bars: boolean }>(null);
  useEffect(() => {
    setTip(null);
    if (!full || !touch) return;
    const show = window.setTimeout(() => setTip({ bars: !document.fullscreenElement && !isInstalledApp() }), 900);
    const hide = window.setTimeout(() => setTip(null), 11000);
    return () => {
      window.clearTimeout(show);
      window.clearTimeout(hide);
    };
  }, [full, touch]);
  const tips = tip
    ? [portrait && copy.fullscreen.rotate, ...(tip.bars ? [copy.fullscreen.hideBars, copy.fullscreen.install] : [])].filter(Boolean)
    : [];

  return (
    <section className={`scene card${full ? ' is-full' : ''}`} data-scene tabIndex={0} aria-label={`${title}. ${hint}`}>
      <WebGLBoundary>
        <Suspense fallback={<div className="scene__fallback">{copy.loading}</div>}>
          <CinemaCanvas />
        </Suspense>
      </WebGLBoundary>

      {/* Keep the title clear of the buttons on the right: 48px per round button, ~102px for Motion. */}
      <div
        className="scene__overlay"
        style={{ ['--tools' as string]: `${(full ? 3 : 2) * 48 + (showMotion ? 102 : 0)}px` }}
        aria-live="polite"
      >
        <h2 className="scene__title" key={title}>
          {title}
        </h2>
        <p className={`scene__hint${warn ? ' scene__hint--warn' : ''}`}>{hint}</p>
      </div>

      {tips.length > 0 && (
        <p className="scene__tip" role="status">
          {tips.map((t) => (
            <span key={t as string}>{t}</span>
          ))}
        </p>
      )}

      <div className="scene__tools">
        {showMotion && <MotionButton />}
        <TipsButton />
        {full && <DrawerButton />}
        <FullscreenButton full={full} keys={!touch} onClick={toggle} />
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
