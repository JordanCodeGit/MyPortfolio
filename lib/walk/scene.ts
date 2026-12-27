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
  /** Seconds, for blinking eyes. */
  time: number;
  breeze: Breeze;
};

/** The wind moves leaves, grass, clouds, birds and the kite. */
export type Breeze = {
  on: boolean;
  /** For how many seconds it has been blowing. */
  time: number;
  /** This picture shows a new moment of it. In between, things only slide along with the town. */
  next: boolean;
};
