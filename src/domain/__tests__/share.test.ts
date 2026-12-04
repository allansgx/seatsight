import { describe, expect, it } from 'vitest';
import { room4 } from '../../config/room.schema';
import { MAX_PARTY } from '../groups';
import { buildLayout } from '../layout';
import { resolveShared } from '../share';

const layout = buildLayout(room4);
const idx = (id: string) => layout.byId.get(id)!.index;

describe('resolveShared', () => {
  it('opens the seat a link names, case aside', () => {
    expect(resolveShared(layout, 'E6', [])).toEqual({ selected: idx('E6'), group: [idx('E6')] });
    expect(resolveShared(layout, 'e6', [])?.selected).toBe(idx('E6'));
  });

  it('ignores a seat that does not exist', () => {
    expect(resolveShared(layout, null, [])).toBeNull();
    expect(resolveShared(layout, 'Z99', [])).toBeNull();
    expect(resolveShared(layout, '', [])).toBeNull();
  });

  it('seats the group side by side, left to right, whatever the order in the link', () => {
    expect(resolveShared(layout, 'E6', ['E7', 'E5', 'E6'])).toEqual({
      selected: idx('E6'),
      group: [idx('E5'), idx('E6'), idx('E7')],
    });
  });

  it('drops a group that makes no sense, keeping your seat', () => {
    const alone = { selected: idx('E6'), group: [idx('E6')] };
    expect(resolveShared(layout, 'E6', ['E4', 'E6'])).toEqual(alone); // a gap
    expect(resolveShared(layout, 'E6', ['D6', 'E6'])).toEqual(alone); // two rows
    expect(resolveShared(layout, 'E6', ['E2', 'E3'])).toEqual(alone); // without you
    expect(resolveShared(layout, 'E6', ['E6', 'E6'])).toEqual(alone); // the same seat twice
    expect(resolveShared(layout, 'E6', ['E6', 'Q1'])).toEqual(alone); // unknown seat
    const tooMany = Array.from({ length: MAX_PARTY + 1 }, (_, i) => `E${i + 3}`);
    expect(resolveShared(layout, 'E6', tooMany)).toEqual(alone);
  });
});
