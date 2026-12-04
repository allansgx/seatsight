import { create } from 'zustand';
import { room4, type RoomConfig } from '../config/room.schema';
import { buildLayout, type RoomLayout } from '../domain/layout';
import { arrivalRanks, occupiedSet } from '../domain/occupancy';
import { body } from '../design/tokens';
import type { HeatLayer } from '../domain/heatmap';

export type CameraMode = 'seat' | 'me' | 'room';
/** off · on · the user refused permission · no sensor data arrived. */
export type GyroState = 'off' | 'on' | 'denied' | 'unavailable';

interface CinemaState {
  cfg: RoomConfig;
  layout: RoomLayout;
  ranks: Float32Array;
  occupancy: number;
  occupied: Set<number>;
  selected: number;
  hovered: number | null;
  mode: CameraMode;
  /** Bumps when the user asks to re-centre the current view. */
  recenterTick: number;
  /** "What if someone tall sits in front of me?" */
  tall: { enabled: boolean; heightCm: number };
  /** The viewer's own height: sets eye height, avatar size and everything measured from the eyes. */
  myHeightCm: number;
  /** Light the way from the selected seat to the nearest exit. */
  showExit: boolean;
  /** Spatial sound: off until the user asks for it (browsers need a click anyway). */
  sound: 'off' | 'on';
  /** Speaker currently playing in the speaker check, or null. */
  checking: string | null;
  /** Look around in "From seat" by moving the phone. */
  gyro: GyroState;
  /** Colour the seats by a measure instead of by status; null = status colours. */
  heat: HeatLayer | null;

  select: (index: number) => void;
  setHeat: (heat: HeatLayer | null) => void;
  setGyro: (gyro: GyroState) => void;
  setSound: (sound: 'off' | 'on') => void;
  setMyHeight: (cm: number) => void;
  setChecking: (id: string | null) => void;
  setShowExit: (on: boolean) => void;
  setTall: (patch: Partial<CinemaState['tall']>) => void;
  hover: (index: number | null) => void;
  setMode: (mode: CameraMode) => void;
  setOccupancy: (level: number) => void;
  recenter: () => void;
}

function initialSeat(layout: RoomLayout, ranks: Float32Array, level: number): number {
  // A free seat in row F, as close to the centre as possible: a good first impression.
  const candidates = layout.seats.filter((s) => s.row === 'F' && ranks[s.index] >= level);
  const pool = candidates.length ? candidates : layout.seats.filter((s) => ranks[s.index] >= level);
  pool.sort((a, b) => Math.abs(a.x) - Math.abs(b.x));
  return (pool[0] ?? layout.seats[0]).index;
}

const layout = buildLayout(room4);
const ranks = arrivalRanks(layout.seats, room4.occupancy.seed);
const level = room4.occupancy.initial;
const selected = initialSeat(layout, ranks, level);

export const useCinemaStore = create<CinemaState>((set, get) => ({
  cfg: room4,
  layout,
  ranks,
  occupancy: level,
  occupied: occupiedSet(ranks, level, selected),
  selected,
  hovered: null,
  mode: 'seat',
  recenterTick: 0,
  tall: { enabled: false, heightCm: 195 },
  showExit: false,
  myHeightCm: body.refHeightCm,
  sound: 'off',
  checking: null,
  gyro: 'off',
  heat: null,

  setGyro: (gyro) => set({ gyro }),
  // The colours are read across the whole room, so turning a layer on leaves the first-person view.
  setHeat: (heat) => set((s) => (heat && s.mode === 'seat' ? { heat, mode: 'room' } : { heat })),
  setSound: (sound) => set(sound === 'off' ? { sound, checking: null } : { sound }),
  setChecking: (checking) => set({ checking }),
  setMyHeight: (cm) => set({ myHeightCm: Math.round(Math.min(body.maxHeightCm, Math.max(body.minHeightCm, cm))) }),

  // The route is easiest to follow from above, so turning it on leaves the first-person view.
  setShowExit: (on) => set((s) => (on && s.mode === 'seat' ? { showExit: on, mode: 'room' } : { showExit: on })),

  setTall: (patch) =>
    set((s) => {
      const tall = { ...s.tall, ...patch };
      // Turning it on jumps to the first-person view, where the effect is visible.
      return patch.enabled ? { tall, mode: 'seat' } : { tall };
    }),
  select: (index) => {
    const { occupied, selected: current, ranks: r, occupancy } = get();
    if (index === current || occupied.has(index)) return;
    set({ selected: index, occupied: occupiedSet(r, occupancy, index) });
  },
  hover: (index) => {
    if (get().hovered !== index) set({ hovered: index });
  },
  setMode: (mode) => set({ mode }),
  setOccupancy: (lvl) => {
    const { ranks: r, selected: sel } = get();
    set({ occupancy: lvl, occupied: occupiedSet(r, lvl, sel) });
  },
  recenter: () => set((s) => ({ recenterTick: s.recenterTick + 1 })),
}));

export const selectSelectedSeat = (s: CinemaState) => s.layout.seats[s.selected];
