import { clamp, mix, soft } from "./math.ts";

/** Seconds in which he bends his knees, before he takes off and after he has landed. */
const DUCK = 0.13;
const LAND = 0.15;

type Start = {
  /** Dots he had walked, and where he was on the screen. */
  way: number;
  left: number;
  goal: number;
  /** The street is out of sight when the town has dropped by so many dots. */
  room: number;
  /** He's in the air already and changes his mind. */
  before?: Jump;
};

/**
 * A jump to a place far away. He takes off, the town drops out of sight, the day moves on, and he lands. It takes
 * about a second, however far it is.
 */
export class Jump {
  /** How far he will have walked when he lands. Scrolling a little in between moves it. */
  goal: number;
  /** How many dots he jumps up. */
  readonly high: number;
  /** He's been in the air before, so he doesn't take off from the ground. */
  readonly again: boolean;
  private readonly start: Start;
  private readonly dropped: number;
  private readonly drop: number;
  private readonly seconds: number;
  /** This part of the flight passes before the place begins to change. */
  private readonly wait: number;
  private time: number;

  constructor(start: Start) {
    const { way, goal, room, before } = start;
    const far = clamp((Math.abs(goal - way) - 450) / 800, 0, 1);
    this.start = start;
    this.goal = goal;
    this.again = before !== undefined;
    this.high = mix(54, 100, far);
    this.dropped = before?.lift ?? 0;
    this.drop = mix(18, room, far);
    this.seconds = mix(0.76, 1.04, far);
    this.wait = mix(0.04, 0.3, far);
    this.time = before ? DUCK : 0;
  }

  step(goal: number, dt: number) {
    this.goal = goal;
    this.time += dt;
  }

  /** From 0 to 1 while he's in the air. `later`: the same for someone who jumps so many seconds after him. */
  progress(later = 0): number {
    return clamp((this.time - DUCK - later) / this.seconds, 0, 1);
  }

  get way(): number {
    const { wait } = this;
    return mix(this.start.way, this.goal, soft(clamp((this.progress() - wait) / (1 - 2 * wait), 0, 1)));
  }

  /** How many dots the town has dropped. */
  get lift(): number {
    const p = this.progress();
    const part = (t: number) => soft(clamp(t / 0.36, 0, 1));
    return Math.round(p < 0.5 ? mix(this.dropped, this.drop, part(p)) : this.drop * part(1 - p));
  }

  /** Where he is on the screen, when he'll stand at `to` in the end. */
  left(to: number): number {
    return mix(this.start.left, to, soft(this.progress()));
  }

  /** The place is in view and he's coming down to it. */
  get nearlyThere(): boolean {
    return this.progress() > 0.76;
  }

  get over(): boolean {
    return this.time >= DUCK + this.seconds + LAND;
  }
}
