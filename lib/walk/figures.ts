import { Layer, makeSheet, sizeInDots } from "./canvas.ts";
import type { Jump } from "./jump.ts";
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
/** A new companion comes running, and the one before leaves. Dots per second. */
const HURRY = 150;
/** The one that was picked hops for joy: so many milliseconds, so many dots high. */
const HOP = { time: 520, high: 5 };
/** In a jump the companion takes off so many seconds after him. */
const LATER = 0.08;
/** The legs while he walks: left, together, right, together. */
const WALK = ["j1", "j0", "j2", "j0"];

export type Homes = View["homes"];

/** Everybody closes their eyes in their own rhythm. Jordan sometimes twice. */
function blinks(time: number, who: number): boolean {
  const every = 3.1 + who * 0.83;
  const since = time % (every * 2);
  return since % every < 0.14 || (who === 1 && since > 0.3 && since < 0.44);
}

/** A jump, and where both were when it began: his feet, and how far away from him the companion was. */
type Flight = { jump: Jump; foot: number; petAway: number; petFoot: number };

export class Figures {
  who: Companion = "panda";
  /** Where the companion is in the town, for its bubble and for a jump. */
  pet = { x: 0, foot: FOOT };
  /** The one before, on its way out of the picture. */
  former?: { who: Companion; x: number; foot: number };
  /** So many dots the new one still has to run. */
  private off = 0;
  private picked = -Infinity;
  /** The companion waits at the sign as long as the portrait is there. */
  private atHome = true;
  /** The row his feet are on. */
  private foot = FOOT;
  private flight?: Flight;

  private readonly waiting: Record<Companion, Figure>;
  private readonly owl: Figure;
  private readonly companion: Figure;
  private readonly jordan: Figure;
  private readonly leaving: Figure;
  private hopping = false;
  /** Where he lands and where the companion lands. */
  private readonly dust: Figure[];
  private dusty = false;
  private street!: Street;
  private homes!: Homes;
  /** The companion falls behind a bit when he starts, and catches up when he stops. */
  private lag = 0;
  private lastX = NaN;
  /** 0: standing, 1: they have found their place at the bench. */
  private seated = 0;
  private petSeated = 0;

  constructor(parent: HTMLElement, sprites: Sprites) {
    const figure = () => new Figure(parent, sprites);
    this.waiting = { owy: figure(), fluffy: figure(), panda: figure() };
    this.owl = figure();
    this.leaving = figure();
    this.companion = figure();
    this.jordan = figure();
    this.dust = [figure(), figure()];
  }

  /** `homes`: where the three animals wait on the first screen. */
  arrange(street: Street, homes: Homes) {
    this.street = street;
    this.homes = homes;
    this.lastX = NaN;
    this.lag = 0;
  }

  /** Someone picked a companion. `cam`: left edge of what's in view. */
  pick(who: Companion, cam: number, now: number) {
    if (who !== this.who && !this.atHome) {
      this.former = { who: this.who, ...this.pet };
      this.off = Math.min(0, cam - WIDTH - this.pet.x);
      this.petSeated = 0;
    }
    this.who = who;
    this.picked = now;
  }

  /** `still`: nobody moves, for people who don't want movement. */
  draw(scene: Scene, him: Walker, dt: number, now: number, still: boolean) {
    const { x, index, between } = him.at;
    const dx = x - this.lastX || 0;
    this.lastX = x;
    this.lag = still || him.jump ? 0 : clamp(this.lag - dx * 0.5, -16, 16) * Math.exp(-dt * 7);
    if (Math.abs(this.lag) < 0.4) this.lag = 0;

    const atEnd = him.at.b === him.at.a && him.shrunk === 1;
    const sits = atEnd && (still || him.quiet(now) > 350);
    const sit = (seated: number, may: boolean) => (still ? +may : clamp(seated + (may ? dt * 2 : -dt * 3.5), 0, 1));
    this.seated = sit(this.seated, sits);
    this.off = still || him.jump ? 0 : Math.min(0, this.off + HURRY * dt);
    this.petSeated = sit(this.petSeated, sits && this.off === 0);
    this.hopping = !still && now - this.picked < HOP.time;

    this.drawWaiting(scene, still);
    this.drawFormer(scene, dt, now, still || him.jump !== undefined);
    this.drawDust(scene, him, still ? Infinity : now - him.landed);
    if (him.jump) return this.drawFlight(scene, him, him.jump, now);
    this.drawJordan(scene, him, now, still);
    this.drawCompanion(scene, him, now, still, index > 0 && between === 0);
  }

  /** Someone is still on the way to their place. */
  get busy(): boolean {
    const between = (seated: number) => seated > 0 && seated < 1;
    const comes = this.off < 0 || this.former !== undefined || this.hopping;
    return comes || this.dusty || this.lag !== 0 || between(this.seated) || between(this.petSeated);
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

  /** The companion from before walks off to the left. */
  private drawFormer(scene: Scene, dt: number, now: number, gone: boolean) {
    const { former, leaving } = this;
    if (!former || gone || former.x < scene.cam - WIDTH) {
      this.former = undefined;
      return leaving.hide();
    }
    former.x -= HURRY * dt;
    const ground = FOOT + 1 - heightAt(this.street.ground, former.x + 16);
    former.foot += clamp(ground - former.foot, -160 * dt, 160 * dt);
    const step = Math.floor(now / 90) % 2;
    this.put(scene, leaving, former.who + step, former.x, former.foot - step, -1);
  }

  /** Only the stage is higher than the street. */
  private groundAt(x: number): number {
    return FOOT - heightAt(this.street.ground, x + 11);
  }

  /** Two small clouds where their feet came down, `since` milliseconds ago. */
  private drawDust(scene: Scene, { at }: Walker, since: number) {
    this.dusty = since < 400;
    this.dust.forEach((cloud, i) => {
      const step = Math.floor((since - i * 90) / 85);
      if (step < 0 || step > 2) return cloud.hide();
      this.put(scene, cloud, `dust${step}`, at.x - (i === 0 ? 8 : 40), this.groundAt(at.x) + 1);
    });
  }

  /** Both of them in the air. The town drops, but they don't. */
  private drawFlight(scene: Scene, him: Walker, jump: Jump, now: number) {
    const { who, pet } = this;
    const { at, end, face } = him;
    if (this.flight?.jump !== jump) {
      this.flight = { jump, foot: this.foot, petAway: pet.x - at.x, petFoot: pet.foot };
    }
    const { foot, petAway, petFoot } = this.flight;
    const air = { ...scene, lift: 0 };
    const rise = (p: number) => 4 * jump.high * p * (1 - p);

    const p = jump.progress();
    this.foot = mix(foot, this.groundAt(end.x), p) - rise(p);
    const pose = p === 1 || (p === 0 && !jump.again) ? "duck" : p < 0.5 ? "up" : "down";
    // With his arms up he's wider.
    this.put(air, this.jordan, pose, at.x - (pose === "duck" ? 0 : face > 0 ? 3 : 6), this.foot, face);

    const q = jump.progress(jump.again ? 0 : LATER);
    const place = this.beside(1, jump.goal, end.x);
    this.pet = { x: at.x + mix(petAway, place.x - end.x, soft(q)), foot: mix(petFoot, place.foot, q) - 0.86 * rise(q) };
    const flies = q < 1 && (q > 0 || jump.again);
    const wings = flies && who === "owy";
    const picture = wings ? 2 + (Math.floor(now / 110) % 2) : flies ? 2 : 0;
    this.put(air, this.companion, `${who}${picture}`, wings ? this.pet.x - 10 : this.pet.x, this.pet.foot, face);
  }

  private drawJordan(scene: Scene, him: Walker, now: number, still: boolean) {
    const { shrunk, steps, face, running, at } = him;
    const foot = this.groundAt(at.x);
    this.foot = foot;
    if (shrunk < 0.9) return this.jordan.hide();
    if (!still && him.walking(now)) {
      const step = Math.floor(steps);
      const pose = running ? `r${step % 2}` : WALK[step % 4];
      return this.put(scene, this.jordan, pose, at.x, step % 2 === 0 ? foot - 1 : foot, face);
    }
    const shut = !still && blinks(scene.time, 1);
    if (this.seated > 0.25) return this.put(scene, this.jordan, shut ? "sitb" : "sit", at.x, SEAT);
    const white = shrunk === 1 ? 0 : Math.ceil((1 - clamp((shrunk - 0.93) / 0.07, 0, 1)) * 4) / 4;
    // On the stage he holds a microphone.
    const [open, closed] = foot < FOOT ? ["mic", "micb"] : ["j0", "jb"];
    this.put(scene, this.jordan, shut ? closed : open, at.x, foot, 1, white);
  }

  /** Where the companion belongs: at the sign as long as the portrait is there, then right behind him. */
  private beside(up: number, way: number, x: number) {
    const [homeX, homeFoot] = this.homes[this.who];
    const near = soft(clamp((up + clamp(way / 60, 0, 1) - 0.5) / 0.8, 0, 1));
    const own = mix(homeX, x - FOLLOWS, near);
    return { x: own, foot: mix(homeFoot, FOOT + 1, near) - heightAt(this.street.ground, own + 16), near };
  }

  private drawCompanion(scene: Scene, him: Walker, now: number, still: boolean, atPlace: boolean) {
    const { who, companion, petSeated: seated, off } = this;
    const { at, shrunk, way, steps, face } = him;
    const eyes = !still && blinks(scene.time, 0) ? "b" : "";

    // It gets up while the portrait shrinks, and then it follows him.
    const place = this.beside(shrunk, way, at.x + this.lag + off);
    let { x, foot } = place;
    this.atHome = place.near === 0;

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
    const hurries = off < 0 || (place.near > 0 && place.near < 1);
    if (!still && (walking || hurries || Math.abs(this.lag) > 1.2)) {
      const step = Math.floor(hurries && !walking ? now / 90 : steps + 0.5) % 2;
      return this.put(scene, companion, who + step, x, foot - step, walking && way > 1 && off === 0 ? face : 1);
    }
    if (this.hopping) {
      const p = (now - this.picked) / HOP.time;
      return this.put(scene, companion, `${who}0`, x, foot - Math.round(HOP.high * 4 * p * (1 - p)));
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
