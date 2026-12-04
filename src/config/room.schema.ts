import { z } from 'zod';
import raw from './rooms/room4.json';

const point2 = z.object({ id: z.string(), x: z.number(), z: z.number() });

export const roomSchema = z.object({
  id: z.string(),
  name: z.string(),
  demo: z.boolean(),
  /** Interior box. Screen wall at z = 0, audience towards +z, floor at y = 0 in front of row A. */
  room: z.object({ width: z.number().positive(), depth: z.number().positive(), height: z.number().positive() }),
  screen: z.object({ width: z.number().positive(), height: z.number().positive(), bottomHeight: z.number().nonnegative() }),
  stage: z.object({ depth: z.number().nonnegative(), height: z.number().nonnegative() }),
  seating: z.object({
    distanceToScreen: z.number().positive(),
    rowPitch: z.number().positive(),
    seatPitch: z.number().positive(),
    /** Rise per row (stadium seating). */
    rake: z.number().nonnegative(),
    /** Row bend: z offset = -curvature · x². */
    curvature: z.number().nonnegative(),
    aisles: z.array(z.object({ afterSeat: z.number().int().positive(), width: z.number().positive() })),
  }),
  rows: z
    .array(
      z.object({
        label: z.string().min(1),
        seats: z.number().int().positive(),
        pwd: z.array(z.number().int().positive()).optional(),
      }),
    )
    .min(1),
  tooCloseRows: z.array(z.string()),
  exits: z.array(point2.extend({ label: z.string() })),
  restrooms: z.array(point2),
  speakers: z.array(z.object({ id: z.string(), x: z.number(), y: z.number(), z: z.number() })),
  occupancy: z.object({ seed: z.number().int(), initial: z.number().min(0).max(1) }),
});

export type RoomConfig = z.infer<typeof roomSchema>;

export function parseRoom(input: unknown): RoomConfig {
  return roomSchema.parse(input);
}

export const room4: RoomConfig = parseRoom(raw);
