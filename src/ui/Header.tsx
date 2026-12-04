import { useCopy } from '../copy';
import { useUiStore } from '../store/useUiStore';
import { LANGS } from '../store/urlState';

/** EN · PT: each button names its language in that language, so either reader finds theirs. */
function LangSwitch() {
  const copy = useCopy();
  const lang = useUiStore((s) => s.lang);
  const setLang = useUiStore((s) => s.setLang);
  return (
    <div className="lang" role="group" aria-label={copy.lang.label}>
      {LANGS.map((l) => (
        <button
          key={l}
          type="button"
          lang={l === 'pt' ? 'pt-BR' : 'en'}
          className="lang__btn"
          aria-pressed={lang === l}
          aria-label={copy.lang.names[l]}
          title={copy.lang.names[l]}
          onClick={() => setLang(l)}
        >
          {l}
        </button>
      ))}
    </div>
  );
}

export function Header() {
  const copy = useCopy();
  return (
    <header className="header">
      <a
        href="#seat-map"
        className="skip-link"
        onClick={(e) => {
          // Open the Pick tab, then land on the grid's current seat, not just the section around it.
          e.preventDefault();
          useUiStore.getState().setTab('pick');
          requestAnimationFrame(() =>
            document.querySelector<HTMLElement>('#seat-map [role="gridcell"][tabindex="0"]')?.focus(),
          );
        }}
      >
        {copy.skipToMap}
      </a>
      <div className="header__inner">
        <div className="brand">
          <span className="brand__mark" aria-hidden="true" />
          <div>
            <h1 className="brand__name">{copy.brand}</h1>
            <p className="brand__tagline">{copy.tagline}</p>
          </div>
        </div>
        <div className="header__meta">
          <span className="session">{copy.sessionLabel}</span>
          <span className="demo-badge" role="note">
            {copy.demoNotice}
          </span>
          <LangSwitch />
        </div>
      </div>
      {/* Film strip: the brand's signature divider */}
      <div className="filmstrip" aria-hidden="true" />
    </header>
  );
}
