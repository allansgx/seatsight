import { create } from 'zustand';

export type PanelTab = 'pick' | 'view' | 'exit' | 'sound';
export const PANEL_TABS: PanelTab[] = ['pick', 'view', 'exit', 'sound'];

/** Interface-only state: which panel tab is open, and the side drawer in full-screen mode. */
type UiState = {
  tab: PanelTab;
  setTab: (tab: PanelTab) => void;
  /** Full screen only: the seat panel slides over the scene. */
  drawer: boolean;
  setDrawer: (open: boolean) => void;
};

export const useUiStore = create<UiState>((set) => ({
  tab: 'pick',
  setTab: (tab) => set({ tab }),
  drawer: false,
  setDrawer: (drawer) => set({ drawer }),
}));
