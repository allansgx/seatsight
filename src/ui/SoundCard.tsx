import { useEffect, useMemo } from 'react';
import { useCopy } from '../copy';
import { audioSupported, getAudio, peekAudio } from '../audio/engine';
import { soundBalance } from '../domain/sound';
import { useCinemaStore } from '../store/useCinemaStore';

/** Top-down plan of the room: speakers, seats and lines whose weight is how loud each speaker reaches you. */
function SpeakerPlan() {
  const t = useCopy().sound;
  const cfg = useCinemaStore((s) => s.cfg);
  const layout = useCinemaStore((s) => s.layout);
  const seat = layout.seats[useCinemaStore((s) => s.selected)];
  const checking = useCinemaStore((s) => s.checking);
  const b = useMemo(() => soundBalance(seat, cfg), [seat, cfg]);
  const W = cfg.room.width;
  const D = cfg.room.depth;
  const sw = cfg.screen.width;

  return (
    <svg
      className="plan"
      viewBox={`${-W / 2 - 0.3} -1 ${W + 0.6} ${D + 1.3}`}
      role="img"
      aria-label={t.planLabel(seat.id)}
    >
      <rect x={-W / 2} y={0} width={W} height={D} rx={0.5} className="plan__room" />
      <line x1={-sw / 2} x2={sw / 2} y1={-0.35} y2={-0.35} className="plan__screen" />
      {layout.seats.map((s) => (
        <circle key={s.index} cx={s.x} cy={s.z} r={0.2} className="plan__seat" />
      ))}
      {cfg.speakers.map((sp) => {
        const share = b.speakers.find((h) => h.id === sp.id)?.share ?? 0;
        return (
          <line
            key={`l${sp.id}`}
            x1={sp.x}
            y1={sp.z}
            x2={seat.x}
            y2={seat.z}
            className={`plan__ray${checking === sp.id ? ' is-active' : ''}`}
            style={{ strokeWidth: 0.05 + share * 0.5, opacity: 0.2 + share * 2.2 }}
          />
        );
      })}
      {cfg.speakers.map((sp) => (
        <g key={sp.id} className={`plan__speaker${checking === sp.id ? ' is-active' : ''}`}>
          <rect x={sp.x - 0.55} y={sp.z - 0.4} width={1.1} height={0.8} rx={0.15} />
          <text x={sp.x} y={sp.z + (sp.z < 2 ? 1.75 : 0.25)} textAnchor={sp.z < 2 ? 'middle' : sp.x < 0 ? 'start' : 'end'} dx={sp.z < 2 ? 0 : sp.x < 0 ? 0.9 : -0.9}>
            {sp.id}
          </text>
        </g>
      ))}
      <circle cx={seat.x} cy={seat.z} r={0.75} className="plan__you-halo" />
      <circle cx={seat.x} cy={seat.z} r={0.38} className="plan__you" />
    </svg>
  );
}

export function SoundCard() {
  const t = useCopy().sound;
  const nameOf = (id: string) => t.speakerNames[id] ?? id;
  const cfg = useCinemaStore((s) => s.cfg);
  const seat = useCinemaStore((s) => s.layout.seats[s.selected]);
  const sound = useCinemaStore((s) => s.sound);
  const checking = useCinemaStore((s) => s.checking);
  const setSound = useCinemaStore((s) => s.setSound);
  const setChecking = useCinemaStore((s) => s.setChecking);
  const myHeight = useCinemaStore((s) => s.myHeightCm);
  const b = useMemo(() => soundBalance(seat, cfg, myHeight), [seat, cfg, myHeight]);
  const supported = audioSupported();
  const on = sound === 'on';

  useEffect(() => {
    const onVis = () => peekAudio()?.setHidden(document.hidden);
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  const start = async () => {
    try {
      // Created and resumed inside the click, as autoplay rules require.
      await getAudio(cfg).start();
      setSound('on');
      return true;
    } catch {
      setSound('off');
      return false;
    }
  };

  const toggle = () => {
    if (on) {
      peekAudio()?.stop();
      setSound('off');
    } else void start();
  };

  const check = async () => {
    if (checking) {
      peekAudio()?.cancelCheck();
      setChecking(null);
      return;
    }
    if (!on && !(await start())) return;
    setChecking('…');
    getAudio(cfg).speakerCheck((id) => setChecking(id));
  };

  // Keep the dot clear of the L / R letters at the ends.
  const marker = 50 + Math.max(-0.84, Math.min(0.84, b.lr / 0.45)) * 50;

  return (
    <section className="card sound" aria-labelledby="sound-title">
      <div className="sound__head">
        <h2 id="sound-title" className="card__title">
          {t.title}
        </h2>
      </div>

      <SpeakerPlan />

      <div className="balance">
        <div className="balance__row">
          <span>{t.balanceLabel}</span>
        </div>
        <div className="balance__track" role="meter" aria-label={t.balanceLabel} aria-valuemin={-100} aria-valuemax={100} aria-valuenow={Math.round(b.lr * 100)}>
          <span className="balance__end">{t.balanceL}</span>
          <i className="balance__mid" />
          <b className="balance__dot" style={{ left: `${marker}%` }} />
          <span className="balance__end">{t.balanceR}</span>
        </div>
      </div>

      <p className="sound__text">
        {t.balance[b.balance]} {t.envelopment[b.envelopment]}
      </p>

      {supported ? (
        <>
          <div className="sound__actions">
            <button type="button" className={`btn${on ? ' btn--on' : ' btn--primary'}`} aria-pressed={on} onClick={toggle}>
              <svg viewBox="0 0 16 16" aria-hidden="true">
                {on ? <rect x="3" y="3" width="10" height="10" rx="1.5" /> : <path d="M4 2.5v11l9.5-5.5z" />}
              </svg>
              {on ? t.stop : t.listen}
            </button>
            <button type="button" className="btn btn--ghost" aria-pressed={!!checking} onClick={check}>
              {checking ? t.checkStop : t.check}
            </button>
          </div>
          <p className="sound__hint" aria-live="polite">
            {checking && checking !== '…' ? (
              t.nowPlaying(nameOf(checking))
            ) : on ? (
              t.headTracking
            ) : (
              <span className="sound__phones">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M4 15v-3a8 8 0 0 1 16 0v3" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                  <rect x="3" y="14" width="5" height="7" rx="2" fill="currentColor" />
                  <rect x="16" y="14" width="5" height="7" rx="2" fill="currentColor" />
                </svg>
                {t.headphones}
              </span>
            )}
          </p>
        </>
      ) : (
        <p className="sound__hint">{t.unsupported}</p>
      )}
    </section>
  );
}
