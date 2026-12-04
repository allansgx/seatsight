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

/**
 * The name as a wordmark: the dot of its "i" is your seat, in the accent. Readers get the plain
 * name; the drawn one, with a dotless ı, is only for the eye.
 */
function Wordmark({ name }: { name: string }) {
  const k = name.indexOf('i');
  return (
    <h1 className="brand__name">
      <span className="visually-hidden">{name}</span>
      <span aria-hidden="true">
        {k < 0 ? (
          name
        ) : (
          <>
            {name.slice(0, k)}
            <span className="brand__i">ı</span>
            {name.slice(k + 1)}
          </>
        )}
      </span>
    </h1>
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
      {/* Opening credits: the session over the name, centred like a title card. */}
      <div className="header__inner">
        <span className="demo-note" role="note">
          {copy.demoNotice}
        </span>
        <div className="brand">
          <span className="session">{copy.sessionLabel}</span>
          <Wordmark name={copy.brand} />
        </div>
        <div className="header__end">
          <LangSwitch />
        </div>
      </div>
    </header>
  );
}
