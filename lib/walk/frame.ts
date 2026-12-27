import { clamp } from "./math.ts";
import type { Screen, Sizes } from "./sizes.ts";

/** Where the big portrait stands on the first screen. All numbers are CSS pixels, except `rows`. */
export type Frame = {
  /** How many dots he is high. */
  rows: number;
  /** One dot of the portrait, always whole screen pixels. */
  dot: number;
  left: number;
  top: number;
  width: number;
  height: number;
};

export type Room = Pick<Screen, "width" | "small" | "dpr"> & {
  sizes: Sizes;
  /** The lines and buttons of the first screen: left, top, right, bottom. */
  lines: number[][];
  /** On a phone his head may reach up to here: the last line above the buttons. */
  reach: number;
  /** Where the last of the three animals ends, and where he will stand as a small figure. */
  animals: number;
  figure: number;
};

/** Width by height of his photo. */
const SHAPE = 843 / 1264;
/** The same drawing on every screen if possible. The others are for screens where it doesn't fit. */
const BEST = 300;
/** Smaller than this he can't be recognised. */
const LEAST = 190;
/** The left side of his outline: from this part of his height to that one, it begins at this part of his width. */
const OUTLINE = [
  { from: 0.06, to: 0.32, x: 0.377 }, // hair and face
  { from: 0.32, to: 0.4, x: 0.24 }, // shoulder
  { from: 0.4, to: 0.55, x: 0.06 }, // arm
];

/** Further down, his elbow is the part of him that reaches the furthest to the left. */
export const ELBOW = 0.17;

/** `heights`: the sizes in which he was drawn. */
export function portraitFrame(room: Room, heights: number[]): Frame {
  const { small, dpr, sizes, reach, lines, animals } = room;
  const { tall, big } = sizes;
  // Cut off by the grass, so he stands behind it.
  const bottom = small + (tall ? 38 : small * 0.07);
  const most = tall ? clamp(small + 44 - reach, 230, big ? 600 : 440) : small * 0.895;

  const frames: Frame[] = [];
  for (const rows of heights) {
    for (let n = 1; (n * rows) / dpr <= most * 1.03; n++) {
      const dot = n / dpr;
      const height = rows * dot;
      const width = Math.round(rows * SHAPE) * dot;
      const whole = (v: number) => Math.round(v * dpr) / dpr;
      const left = whole(middle(room, width) - width / 2);
      frames.push({ rows, dot, left, top: whole(bottom - height), width, height });
    }
  }

  const covers = ({ left, top, width, height }: Frame) =>
    (!tall && animals > left + ELBOW * width) ||
    lines.some(([, up, right, down]) =>
      OUTLINE.some(
        ({ from, to, x }) => down + 5 > top + from * height && up - 5 < top + to * height && right + 9 > left + x * width,
      ),
    );
  /** As big as possible, but rather a bit smaller than in another drawing. */
  const worth = ({ rows, height }: Frame) => height / most - 0.8 * Math.abs(Math.log(rows / BEST));

  const seen = frames.filter(({ height }) => height >= LEAST).sort((a, b) => a.height - b.height);
  const free = seen.filter((frame) => !covers(frame));
  return free.sort((a, b) => worth(b) - worth(a))[0] ?? seen[0];
}

/** On a phone he stands at the right edge, on a laptop between the animals and the right side. */
function middle({ width: screen, small, sizes, animals, figure }: Room, width: number): number {
  if (sizes.tall) return screen + 16 - width / 2;
  const between = (animals + 20 + screen - sizes.vars.side) / 2 - width * 0.04;
  const wanted = Math.min(between, figure + small * 0.235);
  return Math.min(Math.max(wanted, animals + 12 + width * 0.33), screen - 20 - width * 0.37);
}
