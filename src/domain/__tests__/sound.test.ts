import { describe, expect, it } from 'vitest';
import { room4 } from '../../config/room.schema';
import { buildLayout } from '../layout';
import { PANNER, hearSpeakers, inverseGain, listenerFor, soundBalance } from '../sound';

const layout = buildLayout(room4);
const seat = (id: string) => layout.byId.get(id)!;

describe('inverse distance model', () => {
  it('is 1 up to the reference distance, then falls off', () => {
    expect(inverseGain(1)).toBe(1);
    expect(inverseGain(PANNER.refDistance)).toBe(1);
    expect(inverseGain(PANNER.refDistance * 2)).toBeCloseTo(0.5, 5);
  });
});

describe('hearSpeakers', () => {
  it('places the speakers around the listener', () => {
    const heard = hearSpeakers(listenerFor(seat('E7')), room4.speakers);
    const by = (id: string) => heard.find((h) => h.id === id)!;
    expect(Math.abs(by('C').azimuth)).toBeLessThan(10);
    expect(by('L').azimuth).toBeLessThan(0);
    expect(by('R').azimuth).toBeGreaterThan(0);
    expect(by('SL').azimuth).toBeLessThan(-90); // behind, on the left
    expect(by('SR').azimuth).toBeGreaterThan(90);
    expect(heard.reduce((s, h) => s + h.share, 0)).toBeCloseTo(1, 6);
  });
});

describe('soundBalance', () => {
  it('centre seats are balanced, edge seats lean to their side', () => {
    expect(soundBalance(seat('E7'), room4).balance).toBe('balanced');
    expect(soundBalance(seat('E1'), room4).balance).toBe('left');
    expect(soundBalance(seat('E14'), room4).balance).toBe('right');
    expect(soundBalance(seat('A1'), room4).balance).toBe('left');
  });

  it('is mirror-symmetric', () => {
    expect(soundBalance(seat('F3'), room4).lr).toBeCloseTo(-soundBalance(seat('F12'), room4).lr, 6);
  });

  it('surrounds matter more towards the back', () => {
    const front = soundBalance(seat('A7'), room4);
    const back = soundBalance(seat('H7'), room4);
    expect(back.surround).toBeGreaterThan(front.surround);
    expect(front.envelopment).toBe('front');
    expect(back.envelopment).not.toBe('front');
  });
});
