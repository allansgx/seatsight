import { copy } from '../copy/en';
import { useUiStore } from '../store/useUiStore';

export function Header() {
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
        </div>
      </div>
      {/* Film strip: the brand's signature divider */}
      <div className="filmstrip" aria-hidden="true" />
    </header>
  );
}
