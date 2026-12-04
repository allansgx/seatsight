import { useEffect, useMemo, useState } from 'react';
import { useCopy, type Copy } from '../copy';
import { shareUrl } from '../store/urlState';
import { currentUrlState } from '../store/useUrlSync';
import { barcode } from '../domain/barcode';
import { clearanceVerdict, sightlineClearance } from '../domain/layout';
import { logistics } from '../domain/logistics';
import { viewQuality, type ViewQuality } from '../domain/viewQuality';
import { useCinemaStore } from '../store/useCinemaStore';

function why(copy: Copy, q: ViewQuality): string {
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

function useQuality() {
  const seat = useCinemaStore((s) => s.layout.seats[s.selected]);
  const cfg = useCinemaStore((s) => s.cfg);
  const myHeight = useCinemaStore((s) => s.myHeightCm);
  const q = useMemo(() => viewQuality(seat, cfg, myHeight), [seat, cfg, myHeight]);
  return { seat, q };
}

function Barcode({ text }: { text: string }) {
  const { bars, width } = useMemo(() => barcode(text), [text]);
  return (
    <svg className="ticket__code" viewBox={`0 0 ${width} 10`} preserveAspectRatio="none" aria-hidden="true">
      {bars.map((b) => (
        <rect key={b.x} x={b.x} y={0} width={b.w} height={10} />
      ))}
    </svg>
  );
}

/**
 * Shares the cinema as you see it: the phone's share sheet on a touch screen, the clipboard
 * elsewhere (a desktop share dialog is more in the way than a copied link).
 */
function ShareButton({ seatId, score }: { seatId: string; score: number }) {
  const copy = useCopy();
  const t = copy.ticket;
  const [done, setDone] = useState<'copied' | 'failed' | null>(null);

  useEffect(() => {
    if (!done) return;
    const id = window.setTimeout(() => setDone(null), 2400);
    return () => window.clearTimeout(id);
  }, [done]);

  const share = async () => {
    const url = shareUrl(currentUrlState());
    if (navigator.share && matchMedia('(pointer: coarse)').matches) {
      try {
        await navigator.share({ title: copy.meta.title, text: t.shareText(seatId, score), url });
        return;
      } catch (e) {
        if ((e as Error).name === 'AbortError') return; // closed the sheet
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setDone('copied');
    } catch {
      setDone('failed');
    }
  };

  return (
    <>
      <button type="button" className="ticket__share" aria-label={t.shareLabel(seatId)} onClick={share}>
        <svg viewBox="0 0 16 16" aria-hidden="true">
          {done === 'copied' ? (
            <path d="M3 8.5l3 3 7-7" />
          ) : (
            <path d="M9.5 2.5h4v4M13.5 2.5L7 9M11.5 9.5v3a1 1 0 0 1-1 1h-7a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1h3" />
          )}
        </svg>
        <span aria-hidden="true">{done === 'copied' ? t.copied : done === 'failed' ? t.copyFailed : t.share}</span>
      </button>
      <span className="visually-hidden" role="status">
        {done === 'copied' ? t.copied : done === 'failed' ? t.copyFailed : ''}
      </span>
    </>
  );
}

/**
 * The selected seat as a printed ticket: always on show above the panel tabs. A new seat prints
 * a new ticket (the key remounts it, which replays the print animation).
 */
export function SeatTicket() {
  const copy = useCopy();
  const { seat, q } = useQuality();
  const layout = useCinemaStore((s) => s.layout);
  const cfg = useCinemaStore((s) => s.cfg);
  const occupied = useCinemaStore((s) => s.occupied);
  const aisle = useMemo(() => logistics(layout, cfg, seat, occupied).aisleSeat, [layout, cfg, seat, occupied]);
  const warn = q.label === 'tooClose' || q.label === 'offCenter';
  const verdict = copy.quality.labels[q.label];
  const t = copy.ticket;

  return (
    <section className="ticket" key={seat.id} aria-label={t.label(seat.id, q.score, verdict)}>
      <div className="ticket__main" aria-hidden="true">
        <p className="ticket__kicker">
          {t.admit} · {t.session}
        </p>
        <p className="ticket__seat">{seat.id}</p>
        <p className="ticket__meta">{t.meta(seat.row, seat.number, aisle)}</p>
        <p className={`ticket__verdict${warn ? ' is-warn' : ''}`}>{verdict}</p>
      </div>
      <div className="ticket__stub" aria-hidden="true">
        <span className="ticket__score-label">{t.score}</span>
        <span className="ticket__score">
          {q.score}
          <small>{t.outOf}</small>
        </span>
        <Barcode text={seat.id} />
      </div>
      <ShareButton seatId={seat.id} score={q.score} />
    </section>
  );
}

/** "View" tab: why the seat scores what it does, part by part. */
export function SeatInfoPanel() {
  const copy = useCopy();
  const { seat, q } = useQuality();
  const g = q.geometry;
  const layout = useCinemaStore((s) => s.layout);
  const bottom = useCinemaStore((s) => s.cfg.screen.bottomHeight);
  const clearance = useMemo(() => sightlineClearance(layout, bottom, seat), [layout, bottom, seat]);

  const parts = [
    { key: 'size', value: q.parts.size, help: copy.quality.partsHelp.size(g.horizontalFov) },
    { key: 'centring', value: q.parts.centring, help: copy.quality.partsHelp.centring(g.offAxis) },
    { key: 'neck', value: q.parts.neck, help: copy.quality.partsHelp.neck(g.neckPitch) },
  ] as const;

  return (
    <section className="card info" aria-labelledby="info-title">
      <h2 id="info-title" className="card__title">
        {copy.quality.title}
      </h2>
      <p className="info__verdict" aria-live="polite">
        {why(copy, q)}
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
          <dt>{copy.info.distance}</dt>
          <dd>{copy.info.meters(g.distance)}</dd>
        </div>
        <div>
          <dt>{copy.info.fov}</dt>
          <dd>{copy.info.degrees(g.horizontalFov)}</dd>
        </div>
        <div>
          <dt>
            {copy.info.clearance}
            <span className="info__sub">{copy.info.clearanceHelp[clearanceVerdict(clearance)]}</span>
          </dt>
          <dd>{clearance === null ? copy.info.clearanceFront : copy.info.cm(clearance)}</dd>
        </div>
      </dl>
    </section>
  );
}
