import {
  createLoader,
  createSerializer,
  parseAsArrayOf,
  parseAsInteger,
  parseAsString,
  parseAsStringLiteral,
} from 'nuqs';
import { room4 } from '../config/room.schema';
import { body } from '../design/tokens';

/** The camera views a link can open in (same values as CameraMode). */
export const VIEWS = ['seat', 'me', 'room'] as const;
export const LANGS = ['en', 'pt'] as const;
export type Lang = (typeof LANGS)[number];

export const DEFAULT_CROWD = Math.round(room4.occupancy.initial * 100);

/**
 * What the address bar remembers, so a link opens the cinema exactly as it was shared:
 * `?seat=E6&group=E5,E6,E7&crowd=60&height=182&view=room&lang=pt`. Values equal to the
 * default are left out, so a fresh visit keeps a clean address.
 */
export const urlParsers = {
  /** Left out for the app's own first seat. */
  seat: parseAsString,
  group: parseAsArrayOf(parseAsString).withDefault([]),
  /** Occupancy in percent. */
  crowd: parseAsInteger.withDefault(DEFAULT_CROWD),
  /** Your height in cm. */
  height: parseAsInteger.withDefault(body.refHeightCm),
  view: parseAsStringLiteral(VIEWS).withDefault('seat'),
  /** Only there once someone picks a language; otherwise the browser's language decides. */
  lang: parseAsStringLiteral(LANGS),
};

export type UrlState = ReturnType<typeof loadUrl>;

/** Reads the state from a query string (missing or broken values give the defaults). */
export const parseUrl = createLoader(urlParsers);
/** Writes the state as a query string, leaving out the defaults. */
export const serializeUrl = createSerializer(urlParsers, { clearOnDefault: true });

/** The state in the current address (defaults outside a browser, e.g. in tests). */
export function loadUrl() {
  return parseUrl(typeof window === 'undefined' ? '' : window.location.search);
}

/** A full link to the current page with this state. */
export function shareUrl(state: Partial<UrlState>): string {
  return serializeUrl(window.location.origin + window.location.pathname, state);
}
