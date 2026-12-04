import { create } from 'zustand';
import { LANGS, loadUrl, type Lang } from './urlState';

export type PanelTab = 'pick' | 'view' | 'exit' | 'sound';
export const PANEL_TABS: PanelTab[] = ['pick', 'view', 'exit', 'sound'];

const LANG_KEY = 'seatsight.lang';

/** A link's language, then the one picked on an earlier visit, then the browser's. */
function initialLang(): { lang: Lang; chosen: boolean } {
  if (typeof window === 'undefined') return { lang: 'en', chosen: false };
  const fromUrl = loadUrl().lang;
  if (fromUrl) return { lang: fromUrl, chosen: true };
  let saved: string | null = null;
  try {
    saved = localStorage.getItem(LANG_KEY);
  } catch {
    // Storage can be off (private mode); the browser's language still works.
  }
  if ((LANGS as readonly string[]).includes(saved ?? '')) return { lang: saved as Lang, chosen: true };
  const preferred = (navigator.languages?.[0] ?? navigator.language ?? '').toLowerCase();
  return { lang: preferred.startsWith('pt') ? 'pt' : 'en', chosen: false };
}

/** Interface-only state: the open panel tab, the side drawer in full-screen mode, the language. */
type UiState = {
  tab: PanelTab;
  setTab: (tab: PanelTab) => void;
  /** Full screen only: the seat panel slides over the scene. */
  drawer: boolean;
  setDrawer: (open: boolean) => void;
  lang: Lang;
  /** True once the language comes from a choice (a link or the switch), not the browser. */
  langChosen: boolean;
  setLang: (lang: Lang) => void;
};

const start = initialLang();

export const useUiStore = create<UiState>((set) => ({
  tab: 'pick',
  setTab: (tab) => set({ tab }),
  drawer: false,
  setDrawer: (drawer) => set({ drawer }),
  lang: start.lang,
  langChosen: start.chosen,
  setLang: (lang) => {
    try {
      localStorage.setItem(LANG_KEY, lang);
    } catch {
      // Not remembered for next time, but the switch still works now.
    }
    set({ lang, langChosen: true });
  },
}));
