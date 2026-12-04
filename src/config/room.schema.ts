// zod/mini: same validation, tree-shakable (the classic build cost ~35 KB gzip of the first load).
import { z } from 'zod/mini';
import raw from './rooms/room4.json';

const num = () => z.number();
const positive = () => z.number().check(z.positive());
const nonNegative = () => z.number().check(z.nonnegative());
const posInt = () => z.int().check(z.positive());

const point2 = z.object({ id: z.string(), x: num(), z: num() });

export const roomSchema = z.object({
  id: z.string(),
  name: z.string(),
  demo: z.boolean(),
  /** Interior box. Screen wall at z = 0, audience towards +z, floor at y = 0 in front of row A. */
  room: z.object({ width: positive(), depth: positive(), height: positive() }),
  screen: z.object({ width: positive(), height: positive(), bottomHeight: nonNegative() }),
  stage: z.object({ depth: nonNegative(), height: nonNegative() }),
  seating: z.object({
    distanceToScreen: positive(),
    rowPitch: positive(),
    seatPitch: positive(),
    /** Rise per row (stadium seating). */
    rake: nonNegative(),
    /** Row bend: z offset = -curvature · x². */
    curvature: nonNegative(),
    aisles: z.array(z.object({ afterSeat: posInt(), width: positive() })),
  }),
  rows: z
    .array(
      z.object({
        label: z.string().check(z.minLength(1)),
        seats: posInt(),
        pwd: z.optional(z.array(posInt())),
      }),
    )
    .check(z.minLength(1)),
  tooCloseRows: z.array(z.string()),
  exits: z.array(z.extend(point2, { label: z.string() })),
  restrooms: z.array(point2),
  speakers: z.array(z.object({ id: z.string(), x: num(), y: num(), z: num() })),
  occupancy: z.object({ seed: z.int(), initial: z.number().check(z.gte(0), z.lte(1)) }),
});

export type RoomConfig = z.infer<typeof roomSchema>;

export function parseRoom(input: unknown): RoomConfig {
  return roomSchema.parse(input);
}

export const room4: RoomConfig = parseRoom(raw);
