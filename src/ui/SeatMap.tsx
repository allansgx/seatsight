import { Fragment, useMemo } from 'react';
import { copy } from '../copy/en';
import type { Seat } from '../domain/layout';
import { useCinemaStore } from '../store/useCinemaStore';

/** 2D seat map, kept in sync with the 3D scene through the store. */
export function SeatMap() {
  const layout = useCinemaStore((s) => s.layout);
  const tooClose = useCinemaStore((s) => s.cfg.tooCloseRows);
  const occupied = useCinemaStore((s) => s.occupied);
  const selected = useCinemaStore((s) => s.selected);
  const hovered = useCinemaStore((s) => s.hovered);
  const select = useCinemaStore((s) => s.select);
  const hover = useCinemaStore((s) => s.hover);

  const rows = useMemo(() => {
    const map = new Map<string, Seat[][]>();
    for (const s of layout.seats) {
      if (!map.has(s.row)) map.set(s.row, []);
      const blocks = map.get(s.row)!;
      (blocks[s.block] ??= []).push(s);
    }
    return layout.rowLabels.map((label) => ({ label, blocks: map.get(label)! }));
  }, [layout]);

  const lastTooClose = Math.max(...tooClose.map((r) => layout.rowLabels.indexOf(r)));
  const total = layout.seats.length;
  const free = total - occupied.size;

  const stateOf = (s: Seat) => {
    if (s.index === selected) return 'selected';
    if (occupied.has(s.index)) return 'taken';
    return s.pwd ? 'pwd' : 'free';
  };
  const stateText = { selected: copy.map.stateSelected, taken: copy.map.stateTaken, pwd: copy.map.statePwd, free: copy.map.stateFree };

  return (
    <section className="card seatmap" aria-labelledby="seatmap-title">
      <h2 id="seatmap-title" className="visually-hidden">
        {copy.map.gridLabel}
      </h2>
      <div className="seatmap__screen" aria-hidden="true">
        <span>{copy.map.screen}</span>
      </div>

      <div className="seatmap__rows">
        {rows.map((row, ri) => (
          <Fragment key={row.label}>
            <div className="seatmap__row">
              <span className="seatmap__label" aria-hidden="true">
                {row.label}
              </span>
              {row.blocks.map((block, bi) => (
                <div className="seatmap__block" key={bi}>
                  {block.map((s) => {
                    const st = stateOf(s);
                    return (
                      <button
                        key={s.id}
                        type="button"
                        className={`seat seat--${st}${hovered === s.index ? ' is-hover' : ''}`}
                        aria-label={copy.map.seatLabel(s.id, stateText[st])}
                        aria-pressed={st === 'selected'}
                        disabled={st === 'taken'}
                        onClick={() => select(s.index)}
                        onMouseEnter={() => st !== 'taken' && st !== 'selected' && hover(s.index)}
                        onMouseLeave={() => hover(null)}
                        title={s.id}
                      >
                        {s.pwd && st !== 'selected' && st !== 'taken' ? <PwdGlyph /> : null}
                      </button>
                    );
                  })}
                </div>
              ))}
              <span className="seatmap__label" aria-hidden="true">
                {row.label}
              </span>
            </div>
            {ri === lastTooClose && (
              <div className="seatmap__divider" aria-hidden="true">
                <span>{copy.map.tooClose}</span>
              </div>
            )}
          </Fragment>
        ))}
      </div>

      <ul className="seatmap__legend">
        <li>
          <i className="seat seat--free" /> {copy.map.legendFree}
        </li>
        <li>
          <i className="seat seat--taken" /> {copy.map.legendTaken}
        </li>
        <li>
          <i className="seat seat--pwd">
            <PwdGlyph />
          </i>{' '}
          {copy.map.legendPwd}
        </li>
        <li>
          <i className="seat seat--selected" /> {copy.map.legendYou}
        </li>
      </ul>
      <p className="seatmap__count" aria-live="polite">
        {copy.map.freeCount(free, total)}
      </p>
    </section>
  );
}

function PwdGlyph() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" className="seat__glyph">
      <circle cx="8" cy="3" r="1.6" fill="currentColor" />
      <path d="M7 5.5v4h4l1.5 3" stroke="currentColor" strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M6 7.6a3.4 3.4 0 1 0 4.6 4.1" stroke="currentColor" strokeWidth="1.4" fill="none" strokeLinecap="round" />
    </svg>
  );
}
