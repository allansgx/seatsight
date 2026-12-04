import { describe, expect, it } from 'vitest';
import { body } from '../../design/tokens';
import { DEFAULT_CROWD, parseUrl, serializeUrl } from '../urlState';

describe('urlState', () => {
  it('keeps a fresh visit clean', () => {
    expect(serializeUrl({ seat: null, group: [], crowd: DEFAULT_CROWD, height: body.refHeightCm, view: 'seat', lang: null })).toBe('');
  });

  it('round-trips a shared cinema', () => {
    const state = { seat: 'E6', group: ['E5', 'E6', 'E7'], crowd: 60, height: 182, view: 'room' as const, lang: 'pt' as const };
    const query = serializeUrl(state);
    expect(query).toBe('?seat=E6&group=E5,E6,E7&crowd=60&height=182&view=room&lang=pt');
    expect(parseUrl(query)).toEqual(state);
  });

  it('falls back to the defaults for broken values', () => {
    const s = parseUrl('?crowd=lots&height=&view=balcony&lang=fr');
    expect(s).toEqual({ seat: null, group: [], crowd: DEFAULT_CROWD, height: body.refHeightCm, view: 'seat', lang: null });
  });
});
