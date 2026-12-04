import { describe, expect, it } from 'vitest';
import { room4 } from '../../config/room.schema';
import { buildLayout, eyePosition, type Seat } from '../layout';
import { viewQuality } from '../viewQuality';
import { personBlockers } from '../body';
import { screenOcclusion, seatInFront, withoutRake } from '../occlusion';

const layout = buildLayout(room4);
const seat = (id: string) => layout.byId.get(id)!;

describe('viewQuality', () => {
  it('stays within 0..100', () => {
    for (const s of layout.seats) {
      const q = viewQuality(s, room4);
      expect(q.score).toBeGreaterThanOrEqual(0);
      expect(q.score).toBeLessThanOrEqual(100);
    }
  });

  it('rates a central middle seat as great', () => {
    const q = viewQuality(seat('F8'), room4);
    expect(q.label).toBe('great');
    expect(q.score).toBeGreaterThanOrEqual(85);
  });

  it('flags the front row as too close, with the neck or size as the cause', () => {
    const q = viewQuality(seat('A7'), room4);
    expect(q.label).toBe('tooClose');
    expect(['neck', 'size']).toContain(q.weakest);
    expect(q.score).toBeLessThan(viewQuality(seat('F7'), room4).score);
  });

  it('flags far side seats as off-centre', () => {
    const q = viewQuality(seat('E1'), room4);
    expect(q.label).toBe('offCenter');
    expect(q.weakest).toBe('centring');
  });

  it('prefers the centre of a row', () => {
    expect(viewQuality(seat('G7'), room4).score).toBeGreaterThan(viewQuality(seat('G1'), room4).score);
  });
});

describe('seatInFront', () => {
  it('finds the seat directly ahead', () => {
    expect(seatInFront(layout, seat('F3'))?.id).toBe('E3');
    expect(seatInFront(layout, seat('A3'))).toBeNull();
  });
});

describe('screenOcclusion', () => {
  const occl = (s: Seat, front: Seat, cm: number) =>
    screenOcclusion(eyePosition(s), personBlockers(front, cm), room4.screen);

  it('is zero with nobody in front', () => {
    expect(screenOcclusion(eyePosition(seat('F8')), [], room4.screen).blocked).toBe(0);
  });

  it('grows with the height of the person in front', () => {
    const s = seat('F8');
    const f = seatInFront(layout, s)!;
    const short = occl(s, f, 160).blocked;
    const tall = occl(s, f, 200).blocked;
    const veryTall = occl(s, f, 215).blocked;
    expect(tall).toBeGreaterThan(short);
    expect(veryTall).toBeGreaterThan(tall);
    expect(tall).toBeLessThan(0.5);
  });

  it('hits the bottom of the screen (subtitles) first', () => {
    const s = seat('F8');
    const o = occl(s, seatInFront(layout, s)!, 200);
    expect(o.subtitleBlocked).toBeGreaterThan(o.blocked);
  });

  it('a shorter viewer loses more of the screen', () => {
    const s = seat('F8');
    const f = seatInFront(layout, s)!;
    const blocked = (me: number) => screenOcclusion(eyePosition(s, me), personBlockers(f, 195), room4.screen).blocked;
    expect(blocked(150)).toBeGreaterThan(blocked(175));
    expect(blocked(175)).toBeGreaterThanOrEqual(blocked(200));
  });

  it('is worse without stadium rake', () => {
    const s = seat('F8');
    const f = seatInFront(layout, s)!;
    const flatFront = withoutRake(f, s);
    expect(occl(s, flatFront, 185).blocked).toBeGreaterThan(occl(s, f, 185).blocked);
  });
});
