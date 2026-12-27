import { Layer, makeSheet, sizeInDots } from "./canvas.ts";
import { clamp, mix, soft } from "./math.ts";
import type { Scene } from "./scene.ts";
import type { Sprites } from "./sprites.ts";
import { heightAt, type Walker } from "./walker.ts";
import type { Companion, Street, View } from "./world.ts";

/** Feet stand on this row of the drawing. */
const FOOT = 265;
/** Room for the biggest one: Owy with open wings. */
const WIDTH = 44;
const HEIGHT = 40;

type Face = 1 | -1;

/** One person or animal. A small picture that is only drawn again for a new pose; in between it just moves. */
class Figure {
  private readonly layer: Layer<HTMLCanvasElement>;
  private readonly ink: CanvasRenderingContext2D;
  private readonly sprites: Sprites;
  private drawn = "";

  constructor(parent: HTMLElement, sprites: Sprites) {
    const { canvas, ink } = makeSheet(WIDTH, HEIGHT, true);
    sizeInDots(canvas, WIDTH, HEIGHT);
    parent.append(canvas);
    this.layer = new Layer(canvas);
    this.ink = ink;
    this.sprites = sprites;
    this.hide();
  }

  /** `white`: how much of it is still just a white shape, while the portrait turns into him. */
  pose(name: string, hour: number, face: Face, white: number) {
    this.layer.show(true);
    const day = Math.round(hour * 6) / 6;
    const key = `${name} ${day} ${face} ${white}`;
    if (key === this.drawn) return;
    this.drawn = key;
    const { ink } = this;
    const [width, height] = this.sprites.size(name);
    ink.setTransform(1, 0, 0, 1, 0, 0);
    ink.clearRect(0, 0, WIDTH, HEIGHT);
    if (face < 0) ink.setTransform(-1, 0, 0, 1, width, 0);
    this.sprites.draw(ink, name, day, 0, HEIGHT - height);
    if (white === 0) return;
    ink.globalCompositeOperation = "source-atop";
    ink.fillStyle = `rgba(255, 255, 255, ${white})`;
    ink.fillRect(0, 0, WIDTH, HEIGHT);
    ink.globalCompositeOperation = "source-over";
  }

  /** `foot`: the row of the screen its feet are on. */
  move(x: number, foot: number, dot: number) {
    this.layer.move(x, Math.round(foot) - HEIGHT + 1, dot);
  }

  hide() {
    this.layer.show(false);
  }
}

/** When someone has stood still for a while, the companion sits or lies down behind him. */
const RESTS: Record<Companion, { pose: string; behind: number; foot: number }> = {
  owy: { pose: "owy0", behind: 30, foot: 0 },
  fluffy: { pose: "fluffyr", behind: 40, foot: 1 },
  panda: { pose: "pandar", behind: 38, foot: 1 },
};
/** At the end Jordan sits down on the bench. Owy and Panda sit next to him, Fluffy lies in front of it. */
const SEAT = 261;
const BESIDE: Record<Companion, { ahead: number; foot: number }> = {
  owy: { ahead: 30, foot: 249 },
  fluffy: { ahead: 30, foot: 268 },
  panda: { ahead: 24, foot: 249 },
};
const FOLLOWS = 36;
/** The legs while he walks: left, together, right, together. */
const WALK = ["j1", "j0", "j2", "j0"];

export type Homes = View["homes"];

/** Everybody closes their eyes in their own rhythm. Jordan sometimes twice. */
function blinks(time: number, who: number): boolean {
  const every = 3.1 + who * 0.83;
  const since = time % (every * 2);
  return since % every < 0.14 || (who === 1 && since > 0.3 && since < 0.44);
}

export class Figures {
  who: Companion = "panda";
  /** Where the companion is in the town, for its bubble and for a jump. */
  pet = { x: 0, foot: FOOT };

  private readonly waiting: Record<Companion, Figure>;
  private readonly owl: Figure;
  private readonly companion: Figure;
  private readonly jordan: Figure;
  private street!: Street;
  private homes!: Homes;
  /** The companion falls behind a bit when he starts, and catches up when he stops. */
  private lag = 0;
  private lastX = NaN;
  /** 0: standing, 1: both have found their place at the bench. */
  private seated = 0;

  constructor(parent: HTMLElement, sprites: Sprites) {
    const figure = () => new Figure(parent, sprites);
    this.waiting = { owy: figure(), fluffy: figure(), panda: figure() };
    this.owl = figure();
    this.companion = figure();
    this.jordan = figure();
  }

  /** `homes`: where the three animals wait on the first screen. */
  arrange(street: Street, homes: Homes) {
    this.street = street;
    this.homes = homes;
    this.lastX = NaN;
    this.lag = 0;
  }

  /** `still`: nobody moves, for people who don't want movement. */
  draw(scene: Scene, him: Walker, dt: number, now: number, still: boolean) {
    const { x, index, between } = him.at;
    const dx = x - this.lastX || 0;
    this.lastX = x;
    this.lag = still ? 0 : clamp(this.lag - dx * 0.5, -16, 16) * Math.exp(-dt * 7);
    if (Math.abs(this.lag) < 0.4) this.lag = 0;

    const atEnd = him.at.b === him.at.a && him.shrunk === 1;
    const sits = atEnd && (still || him.quiet(now) > 350);
    this.seated = still ? (sits ? 1 : 0) : clamp(this.seated + (sits ? dt * 2 : -dt * 3.5), 0, 1);

    this.drawWaiting(scene, still);
    this.drawJordan(scene, him, now, still);
    this.drawCompanion(scene, him, now, still, index > 0 && between === 0);
  }

  /** Someone is still on the way to their place. */
  get busy(): boolean {
    return this.lag !== 0 || (this.seated > 0 && this.seated < 1);
  }

  private put(scene: Scene, figure: Figure, name: string, x: number, foot: number, face: Face = 1, white = 0) {
    const { sizes, cam, hour, lift } = scene;
    const left = Math.round(x - cam);
    if (left <= -WIDTH || left >= sizes.cols) return figure.hide();
    figure.pose(name, hour, face, white);
    figure.move(left, foot + sizes.down + lift, sizes.dot);
  }

  /** The animals he didn't take along stay at the start. If Owy is one of them, there's another one at the school. */
  private drawWaiting(scene: Scene, still: boolean) {
    const { time } = scene;
    const eyes = (who: number) => (!still && blinks(time, who) ? "b" : "0");
    (Object.keys(this.waiting) as Companion[]).forEach((name, i) => {
      if (name === this.who) this.waiting[name].hide();
      else this.put(scene, this.waiting[name], name + eyes(i + 2), ...this.homes[name]);
    });
    if (this.who === "owy") return this.owl.hide();
    const [x, foot] = this.street.owl;
    const hops = !still && time % 6.3 < 0.16;
    this.put(scene, this.owl, hops ? "owy1" : `owy${eyes(4)}`, x, hops ? foot - 2 : foot);
  }

  private drawJordan(scene: Scene, him: Walker, now: number, still: boolean) {
    const { shrunk, steps, face, running, at } = him;
    if (shrunk < 0.9) return this.jordan.hide();
    const foot = FOOT - heightAt(this.street.ground, at.x + 11);
    if (!still && him.walking(now)) {
      const step = Math.floor(steps);
      const pose = running ? `r${step % 2}` : WALK[step % 4];
      return this.put(scene, this.jordan, pose, at.x, step % 2 === 0 ? foot - 1 : foot, face);
    }
    const shut = !still && blinks(scene.time, 1);
    if (this.seated > 0.25) return this.put(scene, this.jordan, shut ? "sitb" : "sit", at.x, SEAT);
    const white = shrunk === 1 ? 0 : Math.ceil((1 - clamp((shrunk - 0.93) / 0.07, 0, 1)) * 4) / 4;
    // Only the stage is higher than the street, and up there he holds a microphone.
    const [open, closed] = foot < FOOT ? ["mic", "micb"] : ["j0", "jb"];
    this.put(scene, this.jordan, shut ? closed : open, at.x, foot, 1, white);
  }

  private drawCompanion(scene: Scene, him: Walker, now: number, still: boolean, atPlace: boolean) {
    const { who, companion, seated } = this;
    const { at, shrunk, way, steps, face } = him;
    const eyes = !still && blinks(scene.time, 0) ? "b" : "";

    // It gets up while the portrait shrinks, and then it follows him.
    const up = still ? shrunk : soft(clamp((shrunk + clamp(way / 60, 0, 1) - 0.5) / 0.8, 0, 1));
    const [homeX, homeFoot] = this.homes[who];
    const behind = at.x - FOLLOWS + this.lag;
    let x = mix(homeX, behind, up);
    let foot = mix(homeFoot, FOOT + 1, up) - heightAt(this.street.ground, x + 16);

    if (seated > 0) {
      const { ahead, foot: seat } = BESIDE[who];
      x = mix(x, at.x + ahead, soft(seated));
      foot = mix(foot, seat, seated) - 13 * 4 * seated * (1 - seated);
      this.pet = { x, foot };
      const flying = who === "owy" ? `owy${2 + (Math.floor(now / 110) % 2)}` : `${who}2`;
      const { pose } = RESTS[who];
      return this.put(scene, companion, seated < 1 ? flying : restPose(pose, eyes), who === "owy" && seated < 1 ? x - 10 : x, foot);
    }

    this.pet = { x, foot };
    const walking = him.walking(now);
    const hurries = up > 0 && up < 1;
    if (!still && (walking || hurries || Math.abs(this.lag) > 1.2)) {
      const step = Math.floor(hurries && !walking ? now / 90 : steps + 0.5) % 2;
      return this.put(scene, companion, who + step, x, foot - step, walking && way > 1 ? face : 1);
    }
    if (atPlace && (still || him.quiet(now) > 1100)) {
      const rest = RESTS[who];
      return this.put(scene, companion, restPose(rest.pose, eyes), at.x - rest.behind, foot - 1 + rest.foot);
    }
    this.put(scene, companion, who + (eyes || "0"), x, foot);
  }
}

/** The names of the pictures with closed eyes: owy0 becomes owyb, pandar becomes pandarb. */
const restPose = (pose: string, eyes: string) => (eyes ? pose.replace("0", "") + eyes : pose);
