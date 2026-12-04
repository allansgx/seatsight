import { useCopy } from '../copy';
import { useCinemaStore } from '../store/useCinemaStore';

/** Occupancy slider: fills or empties the room (people arrive in a wave in the 3D scene). */
export function CrowdCard() {
  const copy = useCopy();
  const occupancy = useCinemaStore((s) => s.occupancy);
  const taken = useCinemaStore((s) => s.occupied.size);
  const total = useCinemaStore((s) => s.layout.seats.length);
  const setOccupancy = useCinemaStore((s) => s.setOccupancy);
  const pct = Math.round(occupancy * 100);

  return (
    <section className="card crowd" aria-labelledby="crowd-title">
      <h2 id="crowd-title" className="card__title">
        {copy.crowd.title}
      </h2>
      <label className="range">
        <span className="range__row">
          <span>{copy.crowd.label}</span>
          <output>{pct}%</output>
        </span>
        <input
          type="range"
          min={0}
          max={100}
          step={1}
          value={pct}
          aria-valuetext={`${pct}% · ${copy.crowd.taken(taken, total)}`}
          onChange={(e) => setOccupancy(Number(e.target.value) / 100)}
          style={{ ['--fill' as string]: `${pct}%` }}
        />
      </label>
      <div className="crowd__ticks" aria-hidden="true">
        {copy.crowd.ticks.map((tick) => (
          <span key={tick}>{tick}</span>
        ))}
      </div>
      <p className="crowd__meta">
        <strong>{copy.crowd.taken(taken, total)}</strong> · {copy.crowd.hint}
      </p>
    </section>
  );
}
