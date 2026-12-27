import { clamp, mix } from "./math.ts";
import type { Line } from "./words.ts";

/**
 * What the wind carries through the town, and the fireflies at night. Everything is in dots of the screen and in
 * seconds. air.ts draws it.
 */

/** The part of the screen that leaves fly through. */
export type Field = { cols: number; top: number; bottom: number };

export type Leaf = {
  x: number;
  y: number;
  /** 0: gone, 1: all there. Close to words it disappears, so nothing ever flies in front of them. */
  shown: number;
};
/** A thin line that a gust draws into the air. */
export type Gust = { dots: [x: number, y: number][] };
export type Firefly = { x: number; y: number; light: number };

/** Leaves are at most this wide and high. */
export const LEAF = 4;
const LEAVES = 13;
/** How fast the line of a gust is, and how far it gets. */
const RUSH = 170;
const REACH = 170;

/** Now and then the wind gets stronger, from 0 to 1. */
export const gust = (t: number) => Math.max(0, Math.sin(t * 0.83 + 1.7 * Math.sin(t * 0.31))) ** 5;

/** How many dots the grass at x leans over. */
export function leanAt(x: number, t: number): number {
  const strength = gust(t);
  return Math.round(Math.sin(x * 0.052 - t * 3.4) * (0.55 + 1.3 * strength) + 0.9 * strength);
}

/** The space between a small square and the closest box. */
function distance(x: number, y: number, size: number, boxes: Line[]): number {
  const gaps = boxes.map(([left, top, right, bottom]) =>
    Math.max(left - (x + size), x - right, top - (y + size), y - bottom),
  );
  return Math.min(Infinity, ...gaps);
}

/** In four steps from far away (1) to touching (0). */
const fade = (space: number) => Math.floor(clamp((space - 1) / 8, 0, 1) * 4) / 4;

/** The same numbers for every visitor, but nobody sees an order in them. */
function dice(seed: number) {
  let last = seed;
  return () => (last = (last * 16807) % 2147483647) / 2147483647;
}

export class Wind {
  leaves: Leaf[] = [];
  gusts: Gust[] = [];
  private readonly roll = dice(7);
  /** Where a leaf would be if it didn't sway, how fast it is and when it sways. */
  private readonly flights = Array.from({ length: LEAVES }, () => ({
    x: this.roll(),
    y: this.roll(),
    speed: 15 + 13 * this.roll(),
    sway: this.roll() * 6,
  }));
  private lines: { x: number; y: number; length: number; bend: number; way: number }[] = [];
  private started = false;

  /** `dt` seconds later. Meanwhile the town has moved `slid` dots to the left. Nothing flies over `boxes`. */
  blow(dt: number, t: number, slid: number, field: Field, boxes: Line[]) {
    const { cols, top, bottom } = field;
    const strength = gust(t);
    if (!this.started) {
      this.started = true;
      for (const flight of this.flights) {
        flight.x = mix(-15, cols + 15, flight.x);
        flight.y = mix(top, bottom, flight.y);
      }
    }

    this.leaves = this.flights.map((flight, i) => {
      flight.x += flight.speed * (1 + 2.4 * strength) * dt - slid;
      flight.y += (3.2 - 7 * strength) * dt;
      // Out on one side, back in on the other, at a new height.
      const around = cols + 22;
      if (flight.x > cols + 8 || flight.x < -14) {
        flight.x = ((((flight.x + 14) % around) + around) % around) - 14;
        flight.y = mix(top, bottom, this.roll());
      }
      if (flight.y > bottom) flight.y = top + this.roll() * 20;
      if (flight.y < top - 12) flight.y = bottom - this.roll() * 40;
      const x = Math.round(flight.x);
      const y = Math.round(flight.y + 7 * Math.sin(t * 1.4 + flight.sway + i));
      const edge = Math.min(y - (top - 20), bottom + 8 - (y + LEAF));
      return { x, y, shown: Math.min(fade(distance(x, y, LEAF, boxes)), fade(edge)) };
    });

    if (strength > 0.55 && this.lines.length < 3 && this.roll() < dt * 3) {
      this.lines.push({
        x: mix(-40, cols - 80, this.roll()),
        y: mix(top - 22, Math.min(top + 98, bottom), this.roll()),
        length: 26 + 22 * this.roll(),
        bend: this.roll() * 6,
        way: 0,
      });
    }
    for (const line of this.lines) {
      line.x -= slid;
      line.way += RUSH * dt;
    }
    this.lines = this.lines.filter(({ way, length }) => way < REACH + length);
    this.gusts = this.lines.map(({ x, y, length, bend, way }) => {
      // It grows at the beginning, and at the end it runs out.
      const from = Math.round(Math.max(0, way - length));
      const to = Math.round(Math.min(way, REACH));
      return {
        dots: Array.from({ length: to - from }, (_, i): [number, number] => [
          Math.round(x) + from + i,
          Math.round(y + 2.4 * Math.sin((from + i) * 0.07 + bend)),
        ]).filter(([a, b]) => distance(a, b, 1, boxes) > 2),
      };
    });
  }
}

/** One of them lives on every piece of street that is this long. */
const HOME = 25;

/** They wander around their homes near the trees and glow for a while. `cam` is the left edge of the view. */
export function fireflies(t: number, cam: number, cols: number, down: number, boxes: Line[]): Firefly[] {
  const first = Math.floor((cam - 12) / HOME);
  const last = Math.ceil((cam + cols + 12) / HOME);
  return Array.from({ length: last - first }, (_, i) => {
    const roll = dice((first + i) * 7919 + 13);
    roll();
    const [where, high, when, pace] = [roll(), roll(), roll() * 6.28, roll()];
    const x = Math.round((first + i + where) * HOME - cam + 8 * Math.sin(t * 0.43 + when) + 3 * Math.sin(t * 1.1 + when * 2));
    const y = Math.round(down + 208 + 46 * high + 6 * Math.sin(t * (0.5 + 0.3 * pace) + when));
    const glow = Math.sin(t * (0.9 + 0.7 * pace) + when * 3);
    const light = Math.ceil(clamp(glow * 1.4, 0, 1) * 3) / 3;
    return { x, y, light: distance(x - 1, y - 1, 3, boxes) > 1 ? light : 0 };
  }).filter(({ x }) => x > -4 && x < cols + 4);
}
