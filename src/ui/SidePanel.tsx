import { useRef, type KeyboardEvent } from 'react';
import { useCopy } from '../copy';
import { PANEL_TABS, useUiStore, type PanelTab } from '../store/useUiStore';
import { SeatMap } from './SeatMap';
import { SeatInfoPanel, SeatTicket } from './SeatInfoPanel';
import { TallPersonCard } from './TallPersonCard';
import { LogisticsCard } from './LogisticsCard';
import { CrowdCard } from './CrowdCard';
import { GroupCard } from './GroupCard';
import { SoundCard } from './SoundCard';

const tabId = (t: PanelTab) => `panel-tab-${t}`;
const panelId = (t: PanelTab) => `panel-${t}`;

function TabContent({ tab }: { tab: PanelTab }) {
  switch (tab) {
    case 'pick':
      return (
        <>
          <SeatMap />
          <GroupCard />
          <CrowdCard />
        </>
      );
    case 'view':
      return (
        <>
          <SeatInfoPanel />
          <TallPersonCard />
        </>
      );
    case 'exit':
      return <LogisticsCard />;
    case 'sound':
      return <SoundCard />;
  }
}

/**
 * The seat panel: the ticket stays on top, the details sit behind four tabs so nothing needs a
 * long scroll. In full screen it becomes a drawer over the scene.
 */
export function SidePanel() {
  const copy = useCopy();
  const tab = useUiStore((s) => s.tab);
  const setTab = useUiStore((s) => s.setTab);
  const drawer = useUiStore((s) => s.drawer);
  const setDrawer = useUiStore((s) => s.setDrawer);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);

  // Arrow keys move between tabs (WAI-ARIA tabs pattern, automatic activation).
  const onKey = (e: KeyboardEvent) => {
    const i = PANEL_TABS.indexOf(tab);
    const next =
      e.key === 'ArrowRight' ? (i + 1) % PANEL_TABS.length
      : e.key === 'ArrowLeft' ? (i - 1 + PANEL_TABS.length) % PANEL_TABS.length
      : e.key === 'Home' ? 0
      : e.key === 'End' ? PANEL_TABS.length - 1
      : -1;
    if (next < 0) return;
    e.preventDefault();
    setTab(PANEL_TABS[next]);
    tabs.current[next]?.focus();
  };

  return (
    <aside className={`side${drawer ? ' side--drawer' : ''}`} aria-label={copy.panel.label}>
      {drawer && (
        <button type="button" className="icon-btn side__close" aria-label={copy.panel.close} title={copy.panel.close} onClick={() => setDrawer(false)}>
          <svg viewBox="0 0 20 20" aria-hidden="true">
            <path d="M5 5l10 10M15 5L5 15" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
        </button>
      )}
      <SeatTicket />

      <div className="tabs" role="tablist" aria-label={copy.panel.tabsLabel} onKeyDown={onKey}>
        {PANEL_TABS.map((t, i) => (
          <button
            key={t}
            ref={(el) => {
              tabs.current[i] = el;
            }}
            type="button"
            role="tab"
            id={tabId(t)}
            aria-selected={tab === t}
            aria-controls={panelId(t)}
            tabIndex={tab === t ? 0 : -1}
            className={`tabs__btn${tab === t ? ' is-active' : ''}`}
            onClick={() => setTab(t)}
          >
            {copy.panel.tabs[t]}
          </button>
        ))}
        <span className="tabs__thumb" style={{ ['--i' as string]: PANEL_TABS.indexOf(tab) }} aria-hidden="true" />
      </div>

      <div className="tabpanel" role="tabpanel" id={panelId(tab)} aria-labelledby={tabId(tab)} key={tab}>
        <TabContent tab={tab} />
      </div>
    </aside>
  );
}
