import { describe, expect, it } from 'vitest';
import { room4 } from '../../config/room.schema';
import { buildLayout } from '../layout';
import { PERSON, personBlockers } from '../body';

const layout = buildLayout(room4);
const seat = layout.byId.get('E7')!;
const behind = (p: { z: number }) => p.z - seat.z; // seat yaw is ~0 in the middle of a row

describe('personBlockers', () => {
  it('keeps the back of the head at the backrest, whatever the height', () => {
    const backOfHead = (cm: number) => {
      const head = personBlockers(seat, cm)[0];
      if (head.kind !== 'sphere') throw new Error('head first');
      return behind(head.c) + head.r;
    };
    const average = backOfHead(PERSON.refHeightCm);
    for (const cm of [140, 160, 190, 210]) expect(Math.abs(backOfHead(cm) - average)).toBeLessThan(0.015);
  });

  it('grows a bigger body forward, away from the backrest', () => {
    const headZ = (cm: number) => {
      const head = personBlockers(seat, cm)[0];
      if (head.kind !== 'sphere') throw new Error('head first');
      return behind(head.c);
    };
    expect(headZ(210)).toBeLessThan(headZ(175));
    expect(headZ(140)).toBeGreaterThan(headZ(175));
  });
});
