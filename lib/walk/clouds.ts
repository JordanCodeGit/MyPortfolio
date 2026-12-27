import { clamp } from "./math.ts";

/**
 * Finds a free piece of sky for everything that floats there. All numbers are dots.
 */

/** Something in the sky. It was drawn at x, y in the view of one stop, and slides slower than the street. */
export type Floating = {
  stop: number;
  x: number;
  y: number;
  /** Half its width, and how far it reaches above and below y. */
  half: number;
  above: number;
  below: number;
  speed: number;
  /** A cloud may reach over the edge of the screen, the moon may not. */
  whole?: boolean;
  /** A string goes down from it, and so many dots to the left. */
  string?: number;
};

type Box = [left: number, top: number, right: number, bottom: number];

/** Where the view starts at a stop, and the boxes in it that hold words. */
export type SkyView = { cam: number; words: Box[] };

export type SkyRoom = { cols: number; top: number; bottom: number };

/** Every `step` from `first` on, but not `end` itself. The numbers closest to `goal` come first. */
const outwards = (first: number, end: number, step: number, goal: number) =>
  Array.from({ length: Math.ceil((end - first) / step) }, (_, i) => first + i * step).sort(
    (a, b) => Math.abs(a - goal) - Math.abs(b - goal),
  );

/**
 * Gives everything the spot closest to where it was drawn that stays clear of the words at every stop, and of
 * whatever got its spot before. Without such a spot it is left out.
 */
export function findFreeSpots(things: Floating[], views: SkyView[], { cols, top, bottom }: SkyRoom) {
  const placed: Floating[] = [];

  /** All spots where this thing would touch something, as boxes. Everything is seen from the stop where it was drawn. */
  const taken = ({ stop, half, above, below, speed, string }: Floating): Box[] => {
    const { cam } = views[stop];
    const words = views.flatMap((view) => {
      const slid = speed * (view.cam - cam);
      const onScreen = (x: number) => clamp(x, -half, cols + half) + slid;
      return view.words.flatMap(([left, upper, right, lower]): Box[] => [
        [onScreen(left - half), upper - below, onScreen(right + half), lower + above],
        ...(string ? [[onScreen(left - half), -Infinity, onScreen(right + string), lower] satisfies Box] : []),
      ]);
    });
    const others = placed.map((other): Box => {
      const x = other.x - other.speed * (cam - views[other.stop].cam);
      const room = (other.half + half) * 0.8;
      return [x - room, other.y - 15, x + room, other.y + 15];
    });
    return [...words, ...others];
  };

  return things.map((thing) => {
    const { half, above, whole } = thing;
    const boxes = taken(thing);
    const columns = outwards(thing.x - 90, thing.x + 96, 6, thing.x).filter((x) => !whole || (x >= half && x <= cols - half));
    let best: { x: number; y: number } | undefined;
    let shortest = Infinity;
    for (const y of outwards(24, bottom, 3, thing.y)) {
      const upOrDown = 1.4 * Math.abs(y - thing.y);
      // The search goes outwards, so everything else is further away.
      if (upOrDown >= shortest) break;
      if (y - above < top) continue;
      const row = boxes.filter(([, upper, , lower]) => y >= upper && y <= lower);
      const x = columns.find((x) => !row.some(([left, , right]) => x >= left && x <= right));
      if (x === undefined || Math.abs(x - thing.x) + upOrDown >= shortest) continue;
      best = { x, y };
      shortest = Math.abs(x - thing.x) + upOrDown;
    }
    if (best) placed.push({ ...thing, ...best });
    return best;
  });
}
