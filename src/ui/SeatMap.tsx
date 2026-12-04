import { Fragment, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { useCopy } from '../copy';
import type { Seat } from '../domain/layout';
import { gridMoveForKey, moveInGrid, seatRows } from '../domain/seatGrid';
import { viewQuality } from '../domain/viewQuality';
import { useCinemaStore } from '../store/useCinemaStore';
import { useHeatMap } from '../store/useHeatMap';
import { HEAT_LAYERS, type HeatLayer } from '../domain/heatmap';
import { heatColor } from '../design/tokens';
import { Pills } from './Pills';

type SeatState = 'selected' | 'group' | 'taken' | 'pwd' | 'free';

/**
 * 2D seat map, kept in sync with the 3D scene through the store.
 *
 * Accessibility: an ARIA grid with a roving tabindex. Tab lands on one seat (yours), the arrow keys
 * walk the room, Enter / Space picks. The focused seat lights up in 3D too, and picking a seat in
 * 3D moves the grid's focus point there.
 */
export function SeatMap() {
  const copy = useCopy();
  const layout = useCinemaStore((s) => s.layout);
  const cfg = useCinemaStore((s) => s.cfg);
  const myHeight = useCinemaStore((s) => s.myHeightCm);
  const occupied = useCinemaStore((s) => s.occupied);
  const selected = useCinemaStore((s) => s.selected);
  const hovered = useCinemaStore((s) => s.hovered);
  const select = useCinemaStore((s) => s.select);
  const hover = useCinemaStore((s) => s.hover);
  const group = useCinemaStore((s) => s.group);
  const party = useCinemaStore((s) => s.party);
  const previewSeats = useCinemaStore((s) => s.preview);

  const tallCm = useCinemaStore((s) => s.tall.heightCm);
  const heat = useHeatMap();

  const grid = useMemo(() => seatRows(layout), [layout]);
  const scores = useMemo(() => layout.seats.map((s) => viewQuality(s, cfg, myHeight)), [layout, cfg, myHeight]);

  // Roving focus point: follows your seat until the keyboard takes over.
  const [active, setActive] = useState(selected);
  const gridRef = useRef<HTMLDivElement>(null);
  const cells = useRef(new Map<number, HTMLDivElement>());
  useEffect(() => {
    if (!gridRef.current?.contains(document.activeElement)) setActive(selected);
  }, [selected]);

  const lastTooClose = Math.max(...cfg.tooCloseRows.map((r) => layout.rowLabels.indexOf(r)));
  const total = layout.seats.length;
  const free = total - occupied.size;

  const mine = useMemo(() => new Set(group), [group]);
  const previewed = useMemo(() => new Set(previewSeats), [previewSeats]);
  const stateOf = (s: Seat): SeatState => {
    if (s.index === selected) return 'selected';
    if (mine.has(s.index)) return 'group';
    if (occupied.has(s.index)) return 'taken';
    return s.pwd ? 'pwd' : 'free';
  };
  const stateText = {
    selected: copy.map.stateSelected,
    group: copy.group.stateGroup,
    taken: copy.map.stateTaken,
    pwd: copy.map.statePwd,
    free: copy.map.stateFree,
  };
  const heatDetail = (s: Seat) => (heat ? copy.heat.detail[heat.layer](heat.value[s.index]) : '');
  const labelFor = (s: Seat, st: SeatState) => {
    if (st === 'taken') return copy.map.seatLabel(s.id, stateText[st], '');
    const q = scores[s.index];
    const details = [copy.map.viewDetail(q.score, copy.quality.labels[q.label])];
    // The view score is already announced; the other layers add their own number.
    if (heat && heat.layer !== 'view') details.push(heatDetail(s));
    if (s.aisleSeat) details.push(copy.map.aisle);
    return copy.map.seatLabel(s.id, stateText[st], details.join(', '));
  };

  /** Mirror the keyboard focus in the 3D room (free seats only, like the mouse hover). */
  const preview = (s: Seat) => hover(['free', 'pwd', 'group'].includes(stateOf(s)) ? s.index : null);

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const from = layout.seats[active];
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      select(from.index);
      hover(null);
      return;
    }
    const move = gridMoveForKey(e.key, e.ctrlKey || e.metaKey);
    if (!move) return;
    e.preventDefault();
    const next = moveInGrid(grid, from, move);
    setActive(next);
    cells.current.get(next)?.focus();
  };

  return (
    <section id="seat-map" className={`card seatmap${heat ? ' seatmap--heat' : ''}`} aria-labelledby="seatmap-title">
      <h2 id="seatmap-title" className="visually-hidden">
        {copy.map.gridLabel}
      </h2>
      <p id="seatmap-help" className="visually-hidden">
        {copy.map.help}
      </p>
      <HeatPicker />
      <div className="seatmap__screen" aria-hidden="true">
        <span>{copy.map.screen}</span>
      </div>

      <div
        ref={gridRef}
        className="seatmap__rows"
        role="grid"
        aria-multiselectable={party > 1 || undefined}
        aria-labelledby="seatmap-title"
        aria-describedby="seatmap-help"
        onKeyDown={onKeyDown}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) hover(null);
        }}
      >
        {grid.map((row, ri) => {
          const label = layout.rowLabels[ri];
          const blocks: Seat[][] = [];
          for (const s of row) (blocks[s.block] ??= []).push(s);
          return (
            <Fragment key={label}>
              <div className="seatmap__row" role="row">
                <span className="seatmap__label" role="rowheader" aria-label={copy.map.rowHeader(label)}>
                  {label}
                </span>
                {blocks.map((block, bi) => (
                  <div className="seatmap__block" role="none" key={bi}>
                    {block.map((s) => {
                      const st = stateOf(s);
                      const painted = heat && (st === 'free' || st === 'pwd');
                      const lit = hovered === s.index;
                      const offered = previewed.has(s.index) && st !== 'group' && st !== 'selected';
                      return (
                        <div
                          key={s.id}
                          ref={(el) => {
                            if (el) cells.current.set(s.index, el);
                            else cells.current.delete(s.index);
                          }}
                          role="gridcell"
                          tabIndex={s.index === active ? 0 : -1}
                          className={`seat seat--${st}${lit ? ' is-hover' : ''}${offered ? ' is-offered' : ''}`}
                          aria-label={labelFor(s, st)}
                          aria-selected={st === 'selected' || st === 'group'}
                          aria-disabled={st === 'taken' || undefined}
                          onClick={() => {
                            setActive(s.index);
                            select(s.index);
                          }}
                          onFocus={() => {
                            setActive(s.index);
                            preview(s);
                          }}
                          onMouseEnter={() => st !== 'taken' && st !== 'selected' && hover(s.index)}
                          onMouseLeave={() => hover(null)}
                          title={painted ? `${s.id} · ${heatDetail(s)}` : s.id}
                          style={painted ? { ['--c' as string]: heatColor(heat!.t[s.index]) } : undefined}
                        >
                          {s.pwd && (st === 'free' || st === 'pwd') ? <PwdGlyph /> : null}
                        </div>
                      );
                    })}
                  </div>
                ))}
                <span className="seatmap__label" aria-hidden="true">
                  {label}
                </span>
              </div>
              {ri === lastTooClose && (
                <div className="seatmap__divider" aria-hidden="true">
                  <span>{copy.map.tooClose}</span>
                </div>
              )}
            </Fragment>
          );
        })}
      </div>

      {heat ? (
        <HeatLegend layer={heat.layer} tallCm={tallCm} party={party} />
      ) : (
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
          {party > 1 && (
            <li>
              <i className="seat seat--group" /> {copy.group.legend}
            </li>
          )}
        </ul>
      )}
      <p className="seatmap__count" aria-live="polite">
        {copy.map.freeCount(free, total)}
      </p>
      <p className="seatmap__keys" aria-hidden="true">
        {copy.map.keys}
      </p>
    </section>
  );
}

const PICKER: (HeatLayer | null)[] = [null, ...HEAT_LAYERS];

/** Status colours, or one of the heat layers. Turning a layer on also shows the whole room in 3D. */
function HeatPicker() {
  const copy = useCopy();
  const heat = useCinemaStore((s) => s.heat);
  const setHeat = useCinemaStore((s) => s.setHeat);
  return (
    <div className="heat-picker">
      <span id="heat-picker-label" className="heat-picker__label">
        {copy.heat.groupLabel}
      </span>
      <Pills
        labelledBy="heat-picker-label"
        options={PICKER}
        value={heat}
        label={(layer) => copy.heat.layers[layer ?? 'status']}
        onChange={setHeat}
      />
    </div>
  );
}

function HeatLegend({ layer, tallCm, party }: { layer: HeatLayer; tallCm: number; party: number }) {
  const copy = useCopy();
  const [worst, best] = copy.heat.ends[layer];
  const explain = layer === 'tall' ? copy.heat.explain.tall(tallCm) : copy.heat.explain[layer];
  return (
    <div className="heat-legend">
      <p className="heat-legend__explain" aria-live="polite">
        {explain}
      </p>
      <div className="heat-legend__scale" aria-hidden="true">
        <span>
          {copy.heat.worse} · {worst}
        </span>
        <i className="heat-legend__bar" />
        <span>
          {best} · {copy.heat.better}
        </span>
      </div>
      <ul className="seatmap__legend seatmap__legend--tight">
        <li>
          <i className="seat seat--taken" /> {copy.heat.taken}
        </li>
        <li>
          <i className="seat seat--selected" /> {copy.map.legendYou}
        </li>
        {party > 1 && (
          <li>
            <i className="seat seat--group" /> {copy.group.legend}
          </li>
        )}
      </ul>
    </div>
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
