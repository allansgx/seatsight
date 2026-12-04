import { create } from 'zustand';
import { room4, type RoomConfig } from '../config/room.schema';
import { buildLayout, type RoomLayout } from '../domain/layout';
import { arrivalRanks, occupiedSet } from '../domain/occupancy';
import { body } from '../design/tokens';
import type { HeatLayer } from '../domain/heatmap';
import { MAX_PARTY, groupAnchor, groupAround, suggestGroups } from '../domain/groups';
import { resolveShared } from '../domain/share';
import { seatMaps } from './seatMaps';
import { loadUrl } from './urlState';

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
  /** How many of you are coming (1 = just you). */
  party: number;
  /** Your group's seats, left to right; always includes `selected` (the seat "you" are in). */
  group: number[];
  /** Seat where the group didn't fit, to explain why nothing happened; null otherwise. */
  groupMiss: number | null;
  /** Seats of a suggestion being hovered or focused, highlighted in the map and the room. */
  preview: number[] | null;

  /** Pick a seat. With a group, seats everyone around it (or moves "you" within the group). */
  select: (index: number) => void;
  setParty: (size: number) => void;
  pickGroup: (seats: number[]) => void;
  setPreview: (seats: number[] | null) => void;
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

/** State change that seats you (and your group) in `group`, with you in `you`. */
function seated(s: CinemaState, group: number[], you: number): Partial<CinemaState> {
  return { group, selected: you, occupied: occupiedSet(s.ranks, s.occupancy, group), groupMiss: null, preview: null };
}

const layout = buildLayout(room4);
const ranks = arrivalRanks(layout.seats, room4.occupancy.seed);
/** The seat a link without `seat` stands for. Fixed, so it doesn't move with the occupancy. */
export const defaultSeat = initialSeat(layout, ranks, room4.occupancy.initial);

// A shared link opens the cinema as it was shared (see urlState.ts).
const url = loadUrl();
const level = Math.min(100, Math.max(0, url.crowd)) / 100;
const shared = resolveShared(layout, url.seat ?? layout.seats[defaultSeat].id, url.group) ?? {
  selected: defaultSeat,
  group: [defaultSeat],
};
const selected = shared.selected;
const clampHeight = (cm: number) => Math.round(Math.min(body.maxHeightCm, Math.max(body.minHeightCm, cm)));

export const useCinemaStore = create<CinemaState>((set, get) => ({
  cfg: room4,
  layout,
  ranks,
  occupancy: level,
  occupied: occupiedSet(ranks, level, shared.group),
  selected,
  hovered: null,
  mode: url.view,
  recenterTick: 0,
  tall: { enabled: false, heightCm: 195 },
  showExit: false,
  myHeightCm: clampHeight(url.height),
  sound: 'off',
  checking: null,
  gyro: 'off',
  heat: null,
  party: shared.group.length,
  group: shared.group,
  groupMiss: null,
  preview: null,

  setGyro: (gyro) => set({ gyro }),
  // The colours are read across the whole room, so turning a layer on leaves the first-person view.
  setHeat: (heat) => set((s) => (heat && s.mode === 'seat' ? { heat, mode: 'room' } : { heat })),
  setSound: (sound) => set(sound === 'off' ? { sound, checking: null } : { sound }),
  setChecking: (checking) => set({ checking }),
  setMyHeight: (cm) => set({ myHeightCm: clampHeight(cm) }),

  // The route is easiest to follow from above, so turning it on leaves the first-person view.
  setShowExit: (on) => set((s) => (on && s.mode === 'seat' ? { showExit: on, mode: 'room' } : { showExit: on })),

  setTall: (patch) =>
    set((s) => {
      const tall = { ...s.tall, ...patch };
      // Turning it on jumps to the first-person view, where the effect is visible.
      return patch.enabled ? { tall, mode: 'seat' } : { tall };
    }),
  select: (index) => {
    const s = get();
    if (index === s.selected || s.occupied.has(index)) return;
    if (s.party === 1) return set(seated(s, [index], index));
    // Another seat of your group: just move "you" there.
    if (s.group.includes(index)) return set({ selected: index, groupMiss: null });
    // Seat the whole group around the seat you picked, if there is room.
    const plan = groupAround(s.layout, s.occupied, s.party, seatMaps(s), index);
    set(plan ? seated(s, plan.seats, index) : { groupMiss: index });
  },
  setParty: (size) => {
    const s = get();
    const party = Math.round(Math.min(MAX_PARTY, Math.max(1, size)));
    if (party === s.party) return;
    if (party === 1) return set({ party, ...seated(s, [s.selected], s.selected) });
    // Keep your seat if the group fits around it, otherwise move to the best block in the room.
    const maps = seatMaps(s);
    const plan =
      groupAround(s.layout, s.occupied, party, maps, s.selected) ?? suggestGroups(s.layout, s.occupied, party, maps, 1)[0];
    if (!plan) return set({ party, ...seated(s, [s.selected], s.selected) });
    const you = plan.seats.includes(s.selected) ? s.selected : groupAnchor(plan.seats);
    set({ party, ...seated(s, plan.seats, you) });
  },
  pickGroup: (seats) => set((s) => seated(s, seats, seats.includes(s.selected) ? s.selected : groupAnchor(seats))),
  setPreview: (preview) => set({ preview }),
  hover: (index) => {
    if (get().hovered !== index) set({ hovered: index });
  },
  setMode: (mode) => set({ mode }),
  setOccupancy: (lvl) => {
    const { ranks: r, group } = get();
    // Your seats stay yours while the room fills up.
    set({ occupancy: lvl, occupied: occupiedSet(r, lvl, group) });
  },
  recenter: () => set((s) => ({ recenterTick: s.recenterTick + 1 })),
}));

export const selectSelectedSeat = (s: CinemaState) => s.layout.seats[s.selected];
