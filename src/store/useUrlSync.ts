import { useEffect } from 'react';
import { throttle, useQueryStates } from 'nuqs';
import { defaultSeat, useCinemaStore } from './useCinemaStore';
import { useUiStore } from './useUiStore';
import { loadUrl, urlParsers, type UrlState } from './urlState';

/** The part of the app a link carries, read from the stores. */
export function currentUrlState(): UrlState {
  const s = useCinemaStore.getState();
  const ui = useUiStore.getState();
  const id = (i: number) => s.layout.seats[i].id;
  return {
    seat: s.selected === defaultSeat ? null : id(s.selected),
    group: s.group.length > 1 ? s.group.map(id) : [],
    crowd: Math.round(s.occupancy * 100),
    height: s.myHeightCm,
    view: s.mode,
    lang: ui.langChosen ? ui.lang : null,
  };
}

const same = (a: UrlState, b: UrlState) =>
  a.seat === b.seat &&
  a.group.join() === b.group.join() &&
  a.crowd === b.crowd &&
  a.height === b.height &&
  a.view === b.view &&
  a.lang === b.lang;

/**
 * Keeps the address bar in step with the app, so copying it shares the cinema as you see it.
 * The stores stay the source of truth (the 3D scene reads them every frame); the address is
 * read once at start-up (see useCinemaStore) and then only written, replacing the history
 * entry and at most a few times a second while a slider is dragged.
 */
export function useUrlSync() {
  const [, setUrl] = useQueryStates(urlParsers, {
    history: 'replace',
    clearOnDefault: true,
    limitUrlUpdates: throttle(250),
  });

  useEffect(() => {
    // Starting from the address itself also tidies a link that named a seat that doesn't exist.
    let last = loadUrl();
    const write = () => {
      const next = currentUrlState();
      if (same(next, last)) return;
      last = next;
      void setUrl(next);
    };
    write();
    const offCinema = useCinemaStore.subscribe(write);
    const offUi = useUiStore.subscribe(write);
    return () => {
      offCinema();
      offUi();
    };
  }, [setUrl]);
}
