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

/** Where the view starts at a stop, and the boxes in it that hold words: left, top, right, bottom. */
export type SkyView = { cam: number; words: [number, number, number, number][] };

export type SkyRoom = { cols: number; top: number; bottom: number };

/**
 * Gives everything the spot closest to where it was drawn that stays clear of the words at every stop, and of
 * whatever got its spot before. Without such a spot it is left out.
 */
export function findFreeSpots(things: Floating[], views: SkyView[], { cols, top, bottom }: SkyRoom) {
  const placed: (Floating & { x: number; y: number })[] = [];

  const free = (thing: Floating, x: number, y: number) => {
    const { half, above, below, speed, stop, whole, string } = thing;
    if (y - above < top) return false;
    if (whole && (x < half || x > cols - half)) return false;
    const touches = placed.some((other) => {
      // Both are looked at in the view of this stop.
      const otherX = other.x - other.speed * (views[stop].cam - views[other.stop].cam);
      return Math.abs(otherX - x) <= (other.half + half) * 0.8 && Math.abs(other.y - y) <= 15;
    });
    if (touches) return false;
    return views.every(({ cam, words }) => {
      const here = x - speed * (cam - views[stop].cam);
      if (here < -half || here > cols + half) return true;
      return words.every(([left, upper, right, lower]) => {
        if (string && lower > y && right > here - string && left < here + half) return false;
        return here + half < left || here - half > right || y + below < upper || y - above > lower;
      });
    });
  };

  return things.map((thing) => {
    let best: { x: number; y: number } | undefined;
    let shortest = Infinity;
    for (let y = 24; y < bottom; y += 3) {
      for (let x = thing.x - 90; x <= thing.x + 90; x += 6) {
        const distance = Math.abs(x - thing.x) + 1.4 * Math.abs(y - thing.y);
        if (distance < shortest && free(thing, x, y)) {
          best = { x, y };
          shortest = distance;
        }
      }
    }
    if (best) placed.push({ ...thing, ...best });
    return best;
  });
}
