import { clamp, mix } from "./math.ts";
import { aim, PACES, spot, type Pace, type Route, type Spot } from "./route.ts";
import type { Sizes } from "./sizes.ts";

/** Jordan follows the page on foot: a short scroll is a few steps, a long one is a run. */
export class Walker {
  /** Dots he has walked, and how many a second he makes right now. Negative: back. */
  way = 0;
  speed = 0;
  /** 1: to the right, -1: to the left. */
  face: 1 | -1 = 1;
  /** 0: the big portrait, 1: the small figure. */
  shrunk = 0;
  /** What is in view and where he stands. */
  at: Spot;
  /** Counts his steps, for the legs. */
  steps = 0;

  private moved = -Infinity;
  private readonly route: Route;
  private readonly pace: (typeof PACES)[Pace];
  private readonly tall: boolean;
  /** So many pixels of scrolling wake him up. */
  private readonly wake: number;

  constructor(route: Route, pace: Pace, { tall, rows, dot }: Sizes) {
    this.route = route;
    this.pace = PACES[pace];
    this.tall = tall;
    this.wake = Math.min(48, rows * dot * 0.06);
    this.at = spot(route, 0, tall);
  }

  /** He stands where the page is, without having walked there. */
  put(scroll: number) {
    this.speed = 0;
    this.face = 1;
    this.moved = -Infinity;
    this.shrunk = scroll > this.wake ? 1 : 0;
    this.way = this.goal(scroll);
    this.at = spot(this.route, this.way, this.tall);
  }

  /** `dt` seconds later. `now` is the time in milliseconds. */
  step(scroll: number, dt: number, now: number) {
    this.shrunk = clamp(this.shrunk + (this.awake(scroll) ? dt : -dt) / this.pace.turn, 0, 1);
    this.go(this.goal(scroll), dt);

    const before = this.at.x;
    this.at = spot(this.route, this.way, this.tall);
    const dx = this.at.x - before;
    if (Math.abs(dx) > 0.01) {
      this.face = dx > 0 ? 1 : -1;
      this.steps += Math.abs(dx) / (this.running ? 15 : 10);
      this.moved = now;
    } else if (this.quiet(now) > 420) {
      this.face = 1;
    }
  }

  private go(goal: number, dt: number) {
    const { walk, run } = this.pace;
    const left = goal - this.way;
    const far = Math.abs(left);
    const most = far < 230 ? mix(walk, run, clamp((far - 70) / 160, 0, 1)) : run * mix(1, 1.9, clamp((far - 650) / 650, 0, 1));
    const wanted = Math.sign(left) * Math.min(most, far * 6 + 8);
    const change = walk * 8 * dt;
    this.speed += clamp(wanted - this.speed, -change, change);
    const stride = this.speed * dt;
    const reached = Math.sign(stride) === Math.sign(left) && Math.abs(stride) >= far;
    if (far < 0.5 || reached) {
      this.way = goal;
      this.speed = 0;
    } else {
      this.way += stride;
    }
  }

  /** The visitor has set off, so the portrait makes room for the small figure. */
  awake(scroll: number): boolean {
    return scroll > this.wake || this.way > 0.5;
  }

  /** How far he should have walked. As long as the portrait is there, he doesn't set off. */
  private goal(scroll: number): number {
    return this.shrunk < 1 ? 0 : aim(this.route, scroll);
  }

  get running(): boolean {
    return Math.abs(this.speed) > mix(this.pace.walk, this.pace.run, 0.5);
  }

  /** How long he has been standing still, in milliseconds. */
  quiet(now: number): number {
    return now - this.moved;
  }

  walking(now: number): boolean {
    return this.shrunk === 1 && this.quiet(now) < 90;
  }

  /** Nothing left to do: he is where the page is. */
  arrived(scroll: number): boolean {
    return this.shrunk === (this.awake(scroll) ? 1 : 0) && this.way === this.goal(scroll);
  }
}

/** How much higher the ground is at this spot of the street: only the stage has steps. */
export function heightAt(ground: number[][], x: number): number {
  return ground.findLast(([from]) => from <= x)?.[1] ?? 0;
}
