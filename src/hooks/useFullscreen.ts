import { useCallback, useEffect, useState } from 'react';

/**
 * Full-screen scene. The scene fills the window through CSS, so this also works where the
 * Fullscreen API doesn't (iPhone Safari). Where the API exists, the page also goes full screen
 * to hide the browser's own bars. Esc or leaving browser full screen closes it.
 */
export function useFullscreen() {
  const [full, setFull] = useState(false);

  const enter = useCallback(() => {
    setFull(true);
    document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }).catch(() => {});
  }, []);

  const exit = useCallback(() => {
    setFull(false);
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

  return { full, toggle: full ? exit : enter };
}
