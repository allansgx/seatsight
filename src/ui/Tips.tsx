import { useEffect, useRef, useState } from 'react';
import { useCopy } from '../copy';

/** "?" button in the scene: the how-to tips, in a small popover instead of a card of their own. */
export function TipsButton() {
  const copy = useCopy();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('pointerdown', away);
    window.addEventListener('keydown', esc);
    return () => {
      window.removeEventListener('pointerdown', away);
      window.removeEventListener('keydown', esc);
    };
  }, [open]);

  const label = open ? copy.help.close : copy.help.open;
  return (
    <div className="help" ref={root}>
      <button
        type="button"
        className={`icon-btn${open ? ' is-on' : ''}`}
        aria-label={label}
        title={label}
        aria-expanded={open}
        aria-controls="scene-tips"
        onClick={() => setOpen(!open)}
      >
        <svg viewBox="0 0 20 20" aria-hidden="true">
          <path
            d="M7.6 7.4a2.5 2.5 0 1 1 3.6 2.3c-.8.4-1.2 1-1.2 1.8v.4"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
          />
          <circle cx="10" cy="14.6" r="1.05" fill="currentColor" />
        </svg>
      </button>
      {open && (
        <section id="scene-tips" className="help__pop" aria-label={copy.help.title}>
          <h2 className="help__title">{copy.help.title}</h2>
          <ul>
            {copy.tips.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
