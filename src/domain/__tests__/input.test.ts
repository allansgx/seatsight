import { describe, expect, it } from 'vitest';
import { room4 } from '../../config/room.schema';
import { buildLayout } from '../layout';
import { gridMoveForKey, moveInGrid, seatRows } from '../seatGrid';
import { deviceLook, lookStep, wrapAngle } from '../orientation';

const layout = buildLayout(room4);
const rows = seatRows(layout);
const go = (id: string, move: Parameters<typeof moveInGrid>[2]) => layout.seats[moveInGrid(rows, layout.byId.get(id)!, move)].id;

describe('seat grid keyboard', () => {
  it('orders rows front to back and seats left to right', () => {
    expect(rows).toHaveLength(8);
    expect(rows[0][0].id).toBe('A1');
    expect(rows[7][13].id).toBe('H14');
  });

  it('moves along a row, across the aisle, and stops at the ends', () => {
    expect(go('F7', 'right')).toBe('F8');
    expect(go('F8', 'left')).toBe('F7');
    expect(go('F1', 'left')).toBe('F1');
    expect(go('F14', 'right')).toBe('F14');
  });

  it('moves between rows keeping the column', () => {
    expect(go('F8', 'up')).toBe('E8');
    expect(go('F8', 'down')).toBe('G8');
    expect(go('A3', 'up')).toBe('A3');
    expect(go('H3', 'down')).toBe('H3');
  });

  it('jumps with Home / End / Page keys', () => {
    expect(go('F8', 'rowStart')).toBe('F1');
    expect(go('F8', 'rowEnd')).toBe('F14');
    expect(go('F8', 'first')).toBe('A1');
    expect(go('F8', 'last')).toBe('H14');
    expect(go('F8', 'frontRow')).toBe('A8');
    expect(go('C2', 'backRow')).toBe('H2');
  });

  it('maps keys to moves', () => {
    expect(gridMoveForKey('ArrowUp', false)).toBe('up');
    expect(gridMoveForKey('Home', true)).toBe('first');
    expect(gridMoveForKey('End', false)).toBe('rowEnd');
    expect(gridMoveForKey('Enter', false)).toBeNull();
  });
});

describe('device orientation', () => {
  const deg = (r: number) => (r * 180) / Math.PI;

  it('looks at the horizon when the phone is held upright', () => {
    const l = deviceLook(0, 90, 0);
    expect(deg(l.pitch)).toBeCloseTo(0, 6);
    expect(deg(l.yaw)).toBeCloseTo(0, 6);
    expect(l.reliable).toBe(true);
  });

  it('turns left when the phone turns left (alpha grows)', () => {
    const step = lookStep(deviceLook(0, 90, 0), deviceLook(30, 90, 0));
    expect(deg(step.yaw)).toBeCloseTo(-30, 6);
    expect(deg(step.pitch)).toBeCloseTo(0, 6);
  });

  it('looks down when the top of the phone tilts away', () => {
    const step = lookStep(deviceLook(0, 90, 0), deviceLook(0, 60, 0));
    expect(deg(step.pitch)).toBeCloseTo(-30, 6);
  });

  it('works the same in landscape', () => {
    const base = deviceLook(0, 0, -90);
    expect(deg(base.pitch)).toBeCloseTo(0, 6);
    expect(deg(lookStep(base, deviceLook(30, 0, -90)).yaw)).toBeCloseTo(-30, 6);
  });

  it('flags a flat phone as unreliable and wraps across north', () => {
    expect(deviceLook(0, 0, 0).reliable).toBe(false);
    expect(deg(wrapAngle((350 * Math.PI) / 180))).toBeCloseTo(-10, 6);
    const step = lookStep(deviceLook(-175, 90, 0), deviceLook(175, 90, 0));
    expect(deg(step.yaw)).toBeCloseTo(10, 6);
  });
});
