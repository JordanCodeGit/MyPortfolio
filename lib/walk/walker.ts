import { Jump } from "./jump.ts";
import { clamp, mix } from "./math.ts";
import { aim, PACES, spot, type Pace, type Route, type Spot } from "./route.ts";
import type { Sizes } from "./sizes.ts";

/** So many dots behind the page he doesn't run anymore. He jumps. */
const FAR = 900;
/** After a link or the back button he already jumps when it's this far. */
export const CLOSE = 150;
/** If the page moves this much on while he's in the air, he turns to the new place. */
const ELSEWHERE = 300;
/** Nothing on the street is higher than this row of the drawing. */
const HIGHEST = 116;

/** Jordan follows the page on foot: a short scroll is a few steps, a long one is a run, a very long one a jump. */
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
  /** The jump he's in. */
  jump?: Jump;
  /** Where he'll stand after it. */
  end: Spot;
  /** When his feet touched the ground after the last one. */
  landed = -Infinity;

  private moved = -Infinity;
  /** Where the page was last, and when it stopped moving. */
  private scroll = 0;
  private scrolled = -Infinity;
  /** Until then he may jump although it isn't very far, and the portrait changes faster. */
  private hurried = -Infinity;
  private quick = -Infinity;
  private readonly route: Route;
  private readonly pace: (typeof PACES)[Pace];
  private readonly tall: boolean;
  /** So many pixels of scrolling wake him up. */
  private readonly wake: number;
  /** When the town drops by so many dots, the street is out of sight. */
  private readonly room: number;

  constructor(route: Route, pace: Pace, { tall, rows, rowsAll, down, dot }: Sizes) {
    this.route = route;
    this.pace = PACES[pace];
    this.tall = tall;
    this.wake = Math.min(48, rows * dot * 0.06);
    this.room = Math.ceil(rowsAll) - down - HIGHEST;
    this.at = this.end = spot(route, 0, tall);
  }

  /** He stands where the page is, without having walked there. */
  put(scroll: number) {
    this.speed = 0;
    this.face = 1;
    this.jump = undefined;
    this.moved = this.landed = this.scrolled = -Infinity;
    this.scroll = scroll;
    this.shrunk = scroll > this.wake ? 1 : 0;
    this.way = this.goal(scroll);
    this.at = spot(this.route, this.way, this.tall);
  }

  /** Somebody pressed a link or the back button and wants to be somewhere else now. */
  hurry(now: number) {
    this.hurried = this.quick = now + 1500;
  }

  /** `dt` seconds later. `now` is the time in milliseconds. */
  step(scroll: number, dt: number, now: number) {
    if (Math.abs(scroll - this.scroll) > 0.3) this.scrolled = now;
    this.scroll = scroll;
    if (!this.jump) {
      const faster = now < this.quick ? 2.2 : 1;
      this.shrunk = clamp(this.shrunk + ((this.awake(scroll) ? dt : -dt) * faster) / this.pace.turn, 0, 1);
      if (this.shrunk === 1 && this.tooFar(scroll, now)) this.take(this.goal(scroll));
    }
    if (this.jump) this.fly(this.goal(scroll), dt, now);
    else this.walk(this.goal(scroll), dt, now);
  }

  private walk(goal: number, dt: number, now: number) {
    this.go(goal, dt);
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

  /** Too far to walk or run. As long as the page is still moving, he waits with that. */
  private tooFar(scroll: number, now: number): boolean {
    const far = Math.abs(this.goal(scroll) - this.way);
    return now < this.hurried ? far > CLOSE : far > FAR && now - this.scrolled > 140;
  }

  private take(goal: number) {
    const { way, at, room, jump } = this;
    this.jump = new Jump({ way, left: at.x - at.cam, goal, room, before: jump });
    this.face = goal < way ? -1 : 1;
    this.speed = 0;
    this.hurried = -Infinity;
  }

  private fly(goal: number, dt: number, now: number) {
    if (Math.abs(goal - this.jump!.goal) > ELSEWHERE) this.take(goal);
    const jump = this.jump!;
    const inAir = jump.progress() < 1;
    jump.step(goal, dt);
    if (inAir && jump.progress() === 1) this.landed = now;
    this.way = jump.way;
    this.end = spot(this.route, goal, this.tall);
    const at = spot(this.route, this.way, this.tall);
    this.at = { ...at, x: at.cam + jump.left(this.end.x - this.end.cam) };
    if (!jump.over) return;
    this.jump = undefined;
    this.quick = now + 700;
  }

  /** A link was pressed, and he's about to jump or not back on the ground yet. */
  leaping(scroll: number, now: number): boolean {
    return this.jump ? !this.jump.nearlyThere : now < this.hurried && Math.abs(aim(this.route, scroll) - this.way) > CLOSE;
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
    return this.jump ? 0 : now - Math.max(this.moved, this.landed);
  }

  walking(now: number): boolean {
    return this.shrunk === 1 && !this.jump && now - this.moved < 90;
  }

  /** Nothing left to do: he is where the page is. */
  arrived(scroll: number): boolean {
    return !this.jump && this.shrunk === (this.awake(scroll) ? 1 : 0) && this.way === this.goal(scroll);
  }
}

/** How much higher the ground is at this spot of the street: only the stage has steps. */
export function heightAt(ground: number[][], x: number): number {
  return ground.findLast(([from]) => from <= x)?.[1] ?? 0;
}
