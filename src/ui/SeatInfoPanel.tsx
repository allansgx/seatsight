import { useMemo } from 'react';
import { copy } from '../copy/en';
import { viewQuality, type ViewQuality } from '../domain/viewQuality';
import { useCinemaStore } from '../store/useCinemaStore';

function why(q: ViewQuality): string {
  const g = q.geometry;
  const w = copy.quality.why;
  if (q.label === 'tooClose')
    return w.tooClose(g.horizontalFov, g.neckPitch) + (Math.abs(g.offAxis) > 20 ? w.alsoSide(g.offAxis) : '');
  if (q.label === 'offCenter') return w.offCenter(g.offAxis);
  if (q.label === 'great') return w.great(g.horizontalFov);
  if (q.weakest === 'size') return w.good.size(g.horizontalFov);
  if (q.weakest === 'centring') return w.good.centring(g.offAxis);
  return w.good.neck(g.neckPitch);
}

function Gauge({ score }: { score: number }) {
  const r = 31;
  const c = 2 * Math.PI * r;
  return (
    <div className="gauge" role="img" aria-label={`${copy.quality.title}: ${score} ${copy.quality.outOf}`}>
      <svg viewBox="0 0 76 76" aria-hidden="true">
        <circle cx="38" cy="38" r={r} className="gauge__track" />
        <circle
          cx="38"
          cy="38"
          r={r}
          className="gauge__value"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - score / 100)}
          transform="rotate(-90 38 38)"
        />
      </svg>
      <span className="gauge__num" aria-hidden="true">
        {score}
      </span>
    </div>
  );
}

export function SeatInfoPanel() {
  const seat = useCinemaStore((s) => s.layout.seats[s.selected]);
  const cfg = useCinemaStore((s) => s.cfg);
  const q = useMemo(() => viewQuality(seat, cfg), [seat, cfg]);
  const g = q.geometry;
  const warn = q.label === 'tooClose' || q.label === 'offCenter';

  const parts = [
    { key: 'size', value: q.parts.size, help: copy.quality.partsHelp.size(g.horizontalFov) },
    { key: 'centring', value: q.parts.centring, help: copy.quality.partsHelp.centring(g.offAxis) },
    { key: 'neck', value: q.parts.neck, help: copy.quality.partsHelp.neck(g.neckPitch) },
  ] as const;

  return (
    <section className="card info" aria-labelledby="info-title">
      <div className="info__head">
        <div>
          <h2 id="info-title" className="info__id" key={seat.id}>
            {seat.id}
          </h2>
          <span className={`chip${warn ? ' chip--warn' : ''}`}>{copy.quality.labels[q.label]}</span>
        </div>
        <Gauge score={q.score} />
      </div>

      <p className="info__verdict" aria-live="polite">
        {why(q)}
      </p>

      <ul className="bars" aria-label={copy.quality.title}>
        {parts.map((p) => (
          <li key={p.key}>
            <div className="bars__row">
              <span>{copy.quality.parts[p.key]}</span>
              <span className="bars__help">{p.help}</span>
            </div>
            <div className="bars__track" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(p.value * 100)} aria-label={copy.quality.parts[p.key]}>
              <i style={{ transform: `scaleX(${Math.max(0.02, p.value)})` }} />
            </div>
          </li>
        ))}
      </ul>

      <dl className="info__list">
        <div>
          <dt>{copy.info.row}</dt>
          <dd>{seat.row}</dd>
        </div>
        <div>
          <dt>{copy.info.seat}</dt>
          <dd>{seat.number}</dd>
        </div>
        <div>
          <dt>{copy.info.distance}</dt>
          <dd>{copy.info.meters(g.distance)}</dd>
        </div>
        <div>
          <dt>{copy.info.fov}</dt>
          <dd>{copy.info.degrees(g.horizontalFov)}</dd>
        </div>
        <div>
          <dt>{copy.info.aisle}</dt>
          <dd>{seat.aisleSeat ? copy.info.yes : copy.info.no}</dd>
        </div>
      </dl>
    </section>
  );
}
