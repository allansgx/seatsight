import { useMemo } from 'react';
import { useCopy } from '../copy';
import { logistics } from '../domain/logistics';
import { useCinemaStore } from '../store/useCinemaStore';

/** Who has to stand up, how far the exit and restrooms are, and the lit way out. */
export function LogisticsCard() {
  const copy = useCopy();
  const layout = useCinemaStore((s) => s.layout);
  const cfg = useCinemaStore((s) => s.cfg);
  const occupied = useCinemaStore((s) => s.occupied);
  const seat = layout.seats[useCinemaStore((s) => s.selected)];
  const showExit = useCinemaStore((s) => s.showExit);
  const setShowExit = useCinemaStore((s) => s.setShowExit);
  const l = useMemo(() => logistics(layout, cfg, seat, occupied), [layout, cfg, seat, occupied]);
  const t = copy.logistics;

  return (
    <section className="card logi" aria-labelledby="logi-title">
      <div className="logi__head">
        <h2 id="logi-title" className="card__title">
          {t.title}
        </h2>
        <span className={`chip${l.aisleSeat ? '' : ' chip--muted'}`}>{l.aisleSeat ? t.aisleSeat : t.midRow}</span>
      </div>

      <dl className="stats" aria-live="polite">
        <div className={l.standUp > 0 ? 'stats__item stats__item--warn' : 'stats__item'}>
          <dt>{l.standUp === 0 ? t.standUpNone : t.standUp}</dt>
          <dd>{l.standUp}</dd>
        </div>
        <div className="stats__item">
          <dt>
            {t.toExit}
            <span className="stats__sub">{t.walk(l.exitSeconds, l.exit.steps)}</span>
          </dt>
          <dd>{t.metres(l.exit.distance)}</dd>
        </div>
        {l.restroom && (
          <div className="stats__item">
            <dt>{t.toRestroom}</dt>
            <dd>{t.metres(l.restroom.distance)}</dd>
          </div>
        )}
      </dl>

      <p className="logi__route">
        {t.route(t.aisleNames[l.aisleKind], t.exitName(l.exit.front, l.exit.left), l.standUp, l.emptyPassed)}
      </p>

      <div className="logi__toggle">
        <div>
          <span className="logi__toggle-label" id="exit-path-label">
            {t.showPath}
          </span>
          <span className="logi__toggle-hint">{t.showPathHint}</span>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={showExit}
          aria-labelledby="exit-path-label"
          className="switch"
          onClick={() => setShowExit(!showExit)}
        >
          <span className="switch__knob" />
        </button>
      </div>
    </section>
  );
}
