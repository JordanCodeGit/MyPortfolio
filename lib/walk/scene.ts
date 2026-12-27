import type { Sizes } from "./sizes.ts";

/** What there is to see at this moment. Every part of the town draws itself from this. */
export type Scene = {
  sizes: Sizes;
  /** Left edge of the view, in dots. */
  cam: number;
  /** 0 morning to 4 night. */
  hour: number;
  /** How many dots the town has dropped during a jump. */
  lift: number;
  /** Seconds, for everything that sways by itself. */
  time: number;
};
