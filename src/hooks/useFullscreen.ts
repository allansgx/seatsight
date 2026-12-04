import { useCallback, useEffect, useState } from 'react';

/** Screen orientation lock is missing from the DOM typings and from iOS. */
type Orientation = { lock?: (o: 'landscape') => Promise<void>; unlock?: () => void };
const orientation = () => (screen as Screen & { orientation?: Orientation }).orientation;

/** Running from the home screen, with no browser bars. */
export const isInstalledApp = () =>
  window.matchMedia('(display-mode: standalone)').matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true;

/**
 * Full-screen scene. The scene fills the window through CSS, so this also works where the
 * Fullscreen API doesn't (iPhone Safari). Where the API exists, the page also goes full screen
 * to hide the browser's own bars. Esc or leaving browser full screen closes it.
 * On a desktop, F11 opens and closes it too: the cinema goes full screen, not the whole page.
 */
export function useFullscreen() {
  const [full, setFull] = useState(false);

  const enter = useCallback(() => {
    setFull(true);
    document.documentElement
      .requestFullscreen?.({ navigationUI: 'hide' })
      // On phones, turn the view sideways like a video player. Only Android allows it, and only in
      // browser full screen; elsewhere this rejects and the user rotates the phone themselves.
      .then(() => {
        if (window.matchMedia('(pointer: coarse)').matches) return orientation()?.lock?.('landscape');
      })
      .catch(() => {});
  }, []);

  const exit = useCallback(() => {
    setFull(false);
    orientation()?.unlock?.();
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  }, []);

  useEffect(() => {
    if (!full) return;
    const root = document.documentElement;
    root.classList.add('has-full-scene'); // no page scroll behind the scene
    const onChange = () => {
      if (!document.fullscreenElement) setFull(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') exit();
    };
    document.addEventListener('fullscreenchange', onChange);
    window.addEventListener('keydown', onKey);
    return () => {
      root.classList.remove('has-full-scene');
      document.removeEventListener('fullscreenchange', onChange);
      window.removeEventListener('keydown', onKey);
    };
  }, [full, exit]);

  // F11 would put the whole page in browser full screen; take it over for the scene instead.
  // The key press counts as the user gesture the Fullscreen API asks for.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'F11' || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      e.preventDefault();
      if (e.repeat) return;
      if (full) exit();
      else enter();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [full, enter, exit]);

  return { full, toggle: full ? exit : enter };
}
