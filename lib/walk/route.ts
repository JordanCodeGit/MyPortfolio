import { clamp, mix, soft } from "./math.ts";
import type { Sizes } from "./sizes.ts";

/**
 * The way through the town. The page scrolls the normal way; these functions only say where he should be when it's
 * scrolled to a certain point. Distances in the town are counted in dots, scroll positions in pixels.
 */

export type Pace = "slow" | "medium" | "fast";

/**
 * go: how many screens there are to scroll between two places. walk, run: dots per second (he is 38 dots tall).
 * turn: seconds in which the portrait becomes the small figure.
 */
export const PACES: Record<Pace, { go: number; walk: number; run: number; turn: number }> = {
  slow: { go: 1.4, walk: 78, run: 160, turn: 1.15 },
  medium: { go: 1.12, walk: 108, run: 225, turn: 0.9 },
  fast: { go: 0.85, walk: 150, run: 330, turn: 0.65 },
};

export type Place = {
  /** Between these scroll positions its words rest and he stands still. */
  from: number;
  to: number;
  /** Left edge of the view, and where he stands. */
  cam: number;
  x: number;
  /** The spot on the dotted line in the bar: 1 is About me, 2 to 4 are the projects, 8 is Contact. */
  menu: number;
  /** 0 morning, 1 noon, 2 late afternoon, 3 dusk, 4 night. */
  hour: number;
  /** How many dots he has walked when he gets here. */
  way: number;
};
export type Route = Place[];

/** One entry for every stop, in the order of STOPS. */
const HOURS = [0, 0.35, 0.7, 1, 1.15, 1.5, 1.65, 2, 2.1, 3, 3, 3.5, 4, 4];
const MENU = [0, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5, 5.4, 6, 7, 8];
/** The stops in front of a billboard, and how wide a billboard is. */
const BOARD_STOPS = [4, 6, 8];
const BOARD = 140 + 9;

type Plan = {
  /** For every stop: left edge of the view, and where he stands. */
  stops: number[][];
  /** Left edges of the three billboards. */
  boards: number[][];
  /** How high the words of every stop are, in pixels. */
  heights: number[];
  sizes: Sizes;
  pace: Pace;
  /** Dots he keeps away from the left edge, where words stand in a paper box beside him. */
  room?: number;
};

export function buildRoute({ stops, boards, heights, sizes, pace, room = 0 }: Plan): Route {
  const { tall, cols, rows, dot } = sizes;
  const screen = rows * dot;
  const go = screen * PACES[pace].go * (tall ? 0.87 : 1);
  const rest = Math.round(screen * 0.3);
  const usual = tall ? 350 : 620; // a distance that takes `go` to scroll

  const route: Route = [];
  for (const [i, [view, x]] of stops.entries()) {
    let cam = view;
    const board = BOARD_STOPS.indexOf(i);
    if (board >= 0) cam = Math.max(cam, boards[board][0] + BOARD - cols);
    if (i > 0 && room > 0) cam = Math.min(cam, x - room);

    const place = { cam, x, menu: MENU[i], hour: HOURS[i] };
    const last = route.at(-1);
    if (!last) {
      route.push({ ...place, from: 0, to: Math.round(screen * 0.16), way: 0 });
      continue;
    }
    const distance = Math.max(Math.abs(cam - last.cam), Math.abs(x - last.x));
    const scroll = go * clamp(distance / usual, 0.6, 1.05);
    // The words that stood here have to be out of the way before the next ones arrive.
    const least = i > 1 ? heights[i - 1] + 24 : 0;
    const from = last.to + Math.ceil(Math.max(least, scroll));
    route.push({ ...place, from, to: from + rest, way: last.way + distance });
  }
  return route;
}

/** Where the page stands: at a place (`inside` runs from 0 to 1 while its words rest) or `between` it and the next. */
export function where(route: Route, scroll: number): { index: number; between: number; inside: number } {
  const next = route.findIndex(({ to }) => scroll <= to);
  if (next < 0) return { index: route.length - 1, between: 0, inside: 1 };
  const { from, to } = route[next];
  if (scroll >= from || next === 0) {
    return { index: next, between: 0, inside: clamp((scroll - from) / (to - from), 0, 1) };
  }
  const before = route[next - 1];
  return { index: next - 1, between: (scroll - before.to) / (from - before.to), inside: 0 };
}

/** The other way round, to find the same spot again when the window has changed. */
export function scrollOf(route: Route, index: number, between: number, inside: number): number {
  const { from, to } = route[index];
  return between > 0 ? mix(to, route[index + 1].from, between) : mix(from, to, inside);
}

/** Starts and stops within a few steps, and moves evenly in between. */
function walkEase(p: number): number {
  const r = 0.12;
  const k = 1 / (1 - r);
  if (p < r) return (k * p * p) / (2 * r);
  if (p > 1 - r) return 1 - (k * (1 - p) * (1 - p)) / (2 * r);
  return k * (p - r / 2);
}

/** How far he should have walked, in dots, when the page is scrolled to this point. */
export function aim(route: Route, scroll: number): number {
  const { index, between } = where(route, scroll);
  return between > 0 ? mix(route[index].way, route[index + 1].way, walkEase(between)) : route[index].way;
}

export type Spot = { index: number; between: number; a: Place; b: Place; cam: number; x: number };

/** What is in view and where he stands when he has walked this far. */
export function spot(route: Route, way: number, tall: boolean): Spot {
  let index = 0;
  while (index < route.length - 1 && way >= route[index + 1].way) index++;
  const a = route[index];
  const b = route[index + 1] ?? a;
  const between = b === a ? 0 : (way - a.way) / (b.way - a.way);
  let x = mix(a.x, b.x, between);
  // On a phone he walks a little further into the picture, so there is something to see in front of him.
  if (tall && index > 0) x += 15 * soft(clamp(between / 0.3, 0, 1)) * soft(clamp((1 - between) / 0.3, 0, 1));
  return { index, between, a, b, cam: mix(a.cam, b.cam, between), x };
}

/** The hour of the day at this spot. Dusk comes a bit early, so the next words are easy to read when they appear. */
export function hourAt({ a, b, between }: Spot): number {
  const big = b.hour - a.hour > 0.8;
  return mix(a.hour, b.hour, big ? soft(clamp((between - 0.06) / 0.66, 0, 1)) : between);
}
