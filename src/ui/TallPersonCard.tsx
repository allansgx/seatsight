import { useEffect, useMemo, useRef } from 'react';
import { useCopy } from '../copy';
import { PERSON, personBlockers } from '../domain/body';
import { personLook } from '../domain/occupancy';
import { body } from '../design/tokens';
import { eyePosition } from '../domain/layout';
import { screenOcclusion, seatInFront, withoutRake, type Occlusion } from '../domain/occlusion';
import { useCinemaStore } from '../store/useCinemaStore';

const MIN = 155;
const MAX = 215;
const pct = (v: number) => v * 100;

/** Small drawing of the screen with the silhouette that covers it, straight from the occlusion mask. */
function ScreenPreview({ occ }: { occ: Occlusion }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = canvas.clientWidth * dpr;
    const h = canvas.clientHeight * dpr;
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d')!;
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#0b1634');
    sky.addColorStop(0.62, '#3e78b3');
    sky.addColorStop(1, '#141826');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);
    // Upscale the mask with smoothing for a soft, readable silhouette.
    const tmp = document.createElement('canvas');
    tmp.width = occ.nx;
    tmp.height = occ.ny;
    const tctx = tmp.getContext('2d')!;
    const img = tctx.createImageData(occ.nx, occ.ny);
    for (let j = 0; j < occ.ny; j++) {
      for (let i = 0; i < occ.nx; i++) {
        const k = ((occ.ny - 1 - j) * occ.nx + i) * 4; // row 0 of the mask is the bottom
        const on = occ.mask[j * occ.nx + i];
        img.data[k] = 0x2a;
        img.data[k + 1] = 0x0b;
        img.data[k + 2] = 0x14;
        img.data[k + 3] = on ? 245 : 0;
      }
    }
    tctx.putImageData(img, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(tmp, 0, 0, w, h);
    // Subtitle band guide
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.setLineDash([4 * dpr, 4 * dpr]);
    ctx.lineWidth = dpr;
    ctx.beginPath();
    ctx.moveTo(0, h * 0.8);
    ctx.lineTo(w, h * 0.8);
    ctx.stroke();
  }, [occ]);
  return <canvas ref={ref} className="tall__preview" aria-hidden="true" />;
}

export function TallPersonCard() {
  const copy = useCopy();
  const tall = useCinemaStore((s) => s.tall);
  const setTall = useCinemaStore((s) => s.setTall);
  const myHeight = useCinemaStore((s) => s.myHeightCm);
  const setMyHeight = useCinemaStore((s) => s.setMyHeight);
  const occupied = useCinemaStore((s) => s.occupied);
  const seed = useCinemaStore((s) => s.cfg.occupancy.seed);
  const layout = useCinemaStore((s) => s.layout);
  const cfg = useCinemaStore((s) => s.cfg);
  const seat = layout.seats[useCinemaStore((s) => s.selected)];
  const front = useMemo(() => seatInFront(layout, seat), [layout, seat]);
  const eye = useMemo(() => eyePosition(seat, myHeight), [seat, myHeight]);

  const result = useMemo(() => {
    if (!front) return null;
    return {
      tall: screenOcclusion(eye, personBlockers(front, tall.heightCm), cfg.screen, { nx: 96, ny: 41 }),
      average: screenOcclusion(eye, personBlockers(front, PERSON.refHeightCm), cfg.screen),
      flat: screenOcclusion(eye, personBlockers(withoutRake(front, seat), tall.heightCm), cfg.screen),
    };
  }, [front, seat, eye, tall.heightCm, cfg.screen]);

  // Whoever the crowd simulation has seated in front of you right now, at their actual size.
  const now = useMemo(() => {
    if (!front || !occupied.has(front.index)) return null;
    const cm = Math.round(PERSON.refHeightCm * personLook(front.index, seed).height);
    return { cm, occ: screenOcclusion(eye, personBlockers(front, cm), cfg.screen) };
  }, [front, occupied, seed, eye, cfg.screen]);

  const fill = ((tall.heightCm - MIN) / (MAX - MIN)) * 100;
  const myFill = ((myHeight - body.minHeightCm) / (body.maxHeightCm - body.minHeightCm)) * 100;

  return (
    <section className="card tall" aria-labelledby="tall-card-title">
      <h2 id="tall-card-title" className="card__title">
        {copy.tall.cardTitle}
      </h2>

      <label className="range">
        <span className="range__row">
          <span>{copy.tall.you}</span>
          <output>{copy.tall.cm(myHeight)}</output>
        </span>
        <input
          type="range"
          min={body.minHeightCm}
          max={body.maxHeightCm}
          step={1}
          value={myHeight}
          onChange={(e) => setMyHeight(Number(e.target.value))}
          style={{ ['--fill' as string]: `${myFill}%` }}
        />
      </label>
      <p className="tall__note tall__note--tight" aria-live="polite">
        {copy.tall.eyes(eye.y - seat.floorY)}{' '}
        {!tall.enabled &&
          front &&
          (now ? copy.tall.nowFront(now.cm, copy.tall.pct(pct(now.occ.blocked))) : copy.tall.frontEmpty)}
      </p>

      <div className="tall__head tall__head--split">
        <h3 id="tall-title" className="tall__subtitle">
          {copy.tall.title}
        </h3>
        <button
          type="button"
          role="switch"
          aria-checked={tall.enabled}
          aria-label={copy.tall.toggle}
          className="switch"
          onClick={() => setTall({ enabled: !tall.enabled })}
        >
          <span className="switch__knob" />
        </button>
      </div>

      {tall.enabled &&
        (!result ? (
          <p className="tall__note">{copy.tall.noFront}</p>
        ) : (
          <>
            <label className="range range--tight">
              <span className="range__row">
                <span>{copy.tall.height}</span>
                <output>{copy.tall.cm(tall.heightCm)}</output>
              </span>
              <input
                type="range"
                min={MIN}
                max={MAX}
                step={1}
                value={tall.heightCm}
                onChange={(e) => setTall({ heightCm: Number(e.target.value) })}
                style={{ ['--fill' as string]: `${fill}%` }}
              />
            </label>

            <div className="tall__result" aria-live="polite">
              <ScreenPreview occ={result.tall} />
              <div>
                <strong className="tall__pct">{copy.tall.pct(pct(result.tall.blocked))}</strong>
                <span className="tall__pct-label">{copy.tall.blocks}</span>
              </div>
            </div>

            {result.tall.blocked === 0 ? (
              <p className="tall__note">{copy.tall.nothing}</p>
            ) : (
              <ul className="tall__facts">
                <li>{copy.tall.subtitles(Math.round(pct(result.tall.subtitleBlocked)))}</li>
              </ul>
            )}
            <ul className="tall__facts tall__facts--muted">
              <li>{copy.tall.average(Math.round(pct(result.average.blocked)))}</li>
              <li>{copy.tall.flat(Math.round(pct(result.flat.blocked)))}</li>
            </ul>
          </>
        ))}
    </section>
  );
}
