import { useMemo } from 'react';
import { useCopy, type Copy } from '../copy';
import { MAX_PARTY, rateGroup, suggestGroups, type GroupPlan } from '../domain/groups';
import type { RoomLayout } from '../domain/layout';
import { seatMaps } from '../store/seatMaps';
import { useCinemaStore } from '../store/useCinemaStore';
import { Pills } from './Pills';

const SIZES = Array.from({ length: MAX_PARTY }, (_, i) => i + 1);

const seatRange = (copy: Copy, layout: RoomLayout, seats: number[]) =>
  copy.group.range(layout.seats[seats[0]].id, layout.seats[seats[seats.length - 1]].id);

/** One line of facts about a block of seats: view, people standing up, subtitle risk. */
const facts = (copy: Copy, p: GroupPlan) =>
  [copy.group.standUp(p.standUp), copy.group.subtitles(p.subtitles)].join(' · ');
const sameSeats = (a: number[], b: number[]) => a.length === b.length && a.every((v, i) => v === b[i]);

/**
 * "How many of you?": seats a whole party side by side. Suggests the best blocks in the room and
 * lets you switch which of your group's seats you're looking from.
 */
export function GroupCard() {
  const copy = useCopy();
  const layout = useCinemaStore((s) => s.layout);
  const cfg = useCinemaStore((s) => s.cfg);
  const myHeightCm = useCinemaStore((s) => s.myHeightCm);
  const tall = useCinemaStore((s) => s.tall);
  const occupied = useCinemaStore((s) => s.occupied);
  const party = useCinemaStore((s) => s.party);
  const group = useCinemaStore((s) => s.group);
  const selected = useCinemaStore((s) => s.selected);
  const groupMiss = useCinemaStore((s) => s.groupMiss);
  const setParty = useCinemaStore((s) => s.setParty);
  const pickGroup = useCinemaStore((s) => s.pickGroup);
  const setPreview = useCinemaStore((s) => s.setPreview);
  const select = useCinemaStore((s) => s.select);

  const { plans, current } = useMemo(() => {
    if (party === 1) return { plans: [], current: null };
    const maps = seatMaps({ layout, cfg, myHeightCm, tall });
    return {
      plans: suggestGroups(layout, occupied, party, maps),
      current: group.length === party ? rateGroup(layout, group, maps, occupied) : null,
    };
  }, [layout, cfg, myHeightCm, tall, occupied, party, group]);

  const currentListed = current && plans.some((p) => sameSeats(p.seats, current.seats));

  return (
    <section className="card group" aria-labelledby="group-title">
      <h2 id="group-title" className="card__title">
        {copy.group.title}
      </h2>
      <span id="group-size-label" className="visually-hidden">
        {copy.group.sizeLabel}
      </span>
      <Pills labelledBy="group-size-label" options={SIZES} value={party} label={copy.group.size} onChange={setParty} />

      {party > 1 && (
        <>
          {groupMiss !== null && (
            <p className="group__note group__note--warn" role="status">
              {copy.group.miss(layout.seats[groupMiss].id, party)}
            </p>
          )}

          {current && (
            <div className="group__you">
              <div className="group__you-head">
                <span className="group__you-label">{copy.group.yours}</span>
                <strong>{seatRange(copy, layout, current.seats)}</strong>
                <span className="group__score">{copy.group.view(current.view)}</span>
              </div>
              <p className="group__facts">{facts(copy, current)}</p>
              <div className="group__seats" role="group" aria-label={copy.group.youHint}>
                <span className="group__you-label">{copy.group.you}</span>
                {group.map((i) => (
                  <button
                    key={i}
                    type="button"
                    aria-pressed={i === selected}
                    className={`seat-chip${i === selected ? ' is-active' : ''}`}
                    onClick={() => select(i)}
                  >
                    {layout.seats[i].id}
                  </button>
                ))}
              </div>
            </div>
          )}

          {plans.length === 0 ? (
            <p className="group__note">{copy.group.none(party)}</p>
          ) : (
            <>
              <h3 className="group__subtitle">{copy.group.bestFor(party)}</h3>
              <ol className="offers" onMouseLeave={() => setPreview(null)}>
                {plans.map((p, k) => {
                  const mine = sameSeats(p.seats, group);
                  const range = seatRange(copy, layout, p.seats);
                  const details = `${copy.group.view(p.view)}, ${copy.group.worst(p.worstView)}, ${facts(copy, p)}`;
                  return (
                    <li key={p.seats.join()}>
                      <button
                        type="button"
                        className={`offer${mine ? ' is-mine' : ''}`}
                        aria-label={copy.group.planLabel(k + 1, range, details, mine)}
                        aria-current={mine || undefined}
                        onClick={() => pickGroup(p.seats)}
                        onMouseEnter={() => setPreview(p.seats)}
                        onFocus={() => setPreview(p.seats)}
                        onBlur={() => setPreview(null)}
                      >
                        <span className="offer__rank" aria-hidden="true">
                          {k + 1}
                        </span>
                        <span className="offer__body" aria-hidden="true">
                          <span className="offer__head">
                            <strong>{range}</strong>
                            {mine ? (
                              <span className="chip">{copy.group.yours}</span>
                            ) : (
                              <span className="group__score">{copy.group.view(p.view)}</span>
                            )}
                          </span>
                          <span className="group__facts">{facts(copy, p)}</span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ol>
              {!currentListed && <p className="group__hint">{copy.group.hint}</p>}
            </>
          )}
        </>
      )}
    </section>
  );
}
