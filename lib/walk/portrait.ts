import { Layer, loadPicture, makeSheet, sizeInDots } from "./canvas.ts";
import { Shrinker, threshold, type Dots } from "./dots.ts";
import type { Frame } from "./frame.ts";
import { idle } from "./idle.ts";
import { clamp, mix, soft } from "./math.ts";
import type { Sizes } from "./sizes.ts";
import type { Line } from "./words.ts";

/** He gets smaller in this many steps. From GONE on, the small figure stands there instead. */
const STEPS = 48;
const GONE = 0.9;
/** The small figure in dots, and the row its feet are on. */
const SMALL = 34;
const FEET = 266;
/** How long the photo shows at the beginning, and how long it takes to turn into dots, in seconds. */
const HELLO = 1.1;
const TURNING = 0.42;
/** In between, the dots disappear in this many levels. */
const LEVELS = 8;

/** His outline in percent of the picture, so that only he can be pointed at and not the sky next to him. */
// prettier-ignore
const OUTLINE = [
  [45.4, 7.2], [43.6, 8], [38.1, 13], [37.1, 18], [38.3, 23], [43.8, 27], [44, 30], [37.5, 33], [25.5, 37],
  [21.7, 42], [19.1, 50], [17.9, 58], [17.4, 66], [23, 72], [28.6, 78], [27.4, 84], [28.2, 90], [30, 100],
  [76.6, 100], [77.3, 90], [76.6, 84], [76.8, 78], [84.2, 72], [90.2, 66], [93.4, 58], [83, 50], [80.6, 42],
  [77.7, 37], [65.3, 33], [61.9, 30], [63.7, 27], [65.4, 23], [65.7, 18], [65.6, 13], [63, 8], [61.9, 7.2],
];

/** Why the photo shows through the dots. */
type Reasons = { pointed: boolean; focused: boolean; tapped: boolean };

/**
 * Jordan on the first screen, drawn in dots, with his photo behind them. When the visitor scrolls, he shrinks into
 * the small figure that walks through the town.
 */
export class Portrait {
  private readonly photo = document.querySelector<HTMLImageElement>("#start .photo")!;
  private readonly button = document.querySelector<HTMLButtonElement>("#start .face")!;
  private readonly big: Layer<HTMLCanvasElement>;
  private readonly bigInk: CanvasRenderingContext2D;
  private readonly small: Layer<HTMLCanvasElement>;
  private readonly smallInk: CanvasRenderingContext2D;
  private readonly changed: () => void;

  private frame!: Frame;
  private sizes!: Sizes;
  /** The middle of the small figure, in pixels. */
  private figure = 0;

  private picture?: ImageData;
  private shrinker?: Shrinker;
  private steps: (Dots | undefined)[] = [];
  private rows = 0;

  private readonly reasons: Reasons = { pointed: false, focused: false, tapped: false };
  private hello = 0;
  /** 0: only dots, 1: only the photo. */
  private real = 0;
  private drawn = "";
  busy = false;

  /** `changed` is called when there's something new to draw. */
  constructor(parent: HTMLElement, changed: () => void, signal: AbortSignal) {
    const [big, small] = [makeSheet(1, 1, true), makeSheet(1, 1, true)];
    parent.append(big.canvas, small.canvas);
    this.big = new Layer(big.canvas);
    this.bigInk = big.ink;
    this.small = new Layer(small.canvas);
    this.smallInk = small.ink;
    this.changed = changed;
    this.listen(signal);
  }

  /** `figure`: the middle of the place where he'll stand as a small figure. */
  arrange(frame: Frame, sizes: Sizes, figure: number) {
    Object.assign(this, { frame, sizes, figure });
    this.steps = [];
    this.drawn = "";
    const { left, top, width, height } = frame;

    // The photo has its place in the page and is only pushed to where the dots are, so nothing on the page shifts.
    const { photo, button } = this;
    photo.style.transform = "none";
    const box = photo.getBoundingClientRect();
    photo.style.transform = `translate(${left - box.left}px, ${top - box.top}px) scale(${width / box.width}, ${height / box.height})`;

    // It ends before the edge of the screen, so its focus ring can be seen all around.
    const [right, bottom] = [document.documentElement.clientWidth - 8, sizes.rows * sizes.dot - 8];
    Object.assign(button.style, {
      left: `${left}px`,
      top: `${top}px`,
      width: `${Math.min(width, right - left)}px`,
      height: `${Math.min(height, bottom - top)}px`,
    });
    const outline = OUTLINE.map(([x, y]) => `${((x * width) / 100).toFixed(1)}px ${((y * height) / 100).toFixed(1)}px`);
    button.style.setProperty("--outline", `polygon(${outline.join()})`);

    const { canvas } = this.smallInk;
    canvas.width = Math.ceil(width / sizes.dot) + 5;
    canvas.height = Math.ceil(height / sizes.dot) + 5;
    sizeInDots(canvas, canvas.width, canvas.height);
    if (this.rows !== frame.rows) void this.load(frame.rows);
    else this.hang();
  }

  /** Until the drawing is there, the photo stands in for it. */
  private async load(rows: number) {
    this.rows = rows;
    this.picture = undefined;
    try {
      const face = await loadPicture(`face-${rows}`);
      if (this.rows !== rows) return;
      const { ink } = makeSheet(face.width, face.height, true);
      ink.drawImage(face, 0, 0);
      this.picture = ink.getImageData(0, 0, face.width, face.height);
      this.shrinker = new Shrinker(this.picture);
      this.hang();
    } catch {
      this.rows = 0;
    }
    this.changed();
  }

  private hang() {
    if (!this.picture) return;
    const { canvas } = this.bigInk;
    const { width, height } = this.picture;
    const { dot, left, top } = this.frame;
    canvas.width = width;
    canvas.height = height;
    canvas.style.width = `${width * dot}px`;
    canvas.style.height = `${height * dot}px`;
    // The drawing has one more dot on every side, for the dark line.
    this.big.move(left / dot - 1, top / dot - 1, dot);
    void this.prepare();
  }

  /** Makes all steps before they're needed. A few tiny ones come first: they teach the browser to do the big ones fast. */
  private async prepare() {
    const { steps } = this;
    const tiny = 4;
    for (let i = 0; i < STEPS; i++) {
      await idle();
      if (steps !== this.steps) return;
      this.step(i < tiny ? STEPS - i : i - tiny + 1);
    }
  }

  private step(n: number): Dots | undefined {
    if (!this.shrinker) return undefined;
    if (!this.steps[n]) {
      const { width, height } = this.frame;
      const done = (GONE * n) / STEPS;
      const rows = Math.round(mix(height / this.sizes.dot, SMALL, soft(done)));
      const white = Math.ceil(clamp((done - 0.7) / 0.14, 0, 1) * 4) / 4;
      this.steps[n] = this.shrinker.to(Math.max(5, Math.round((rows * width) / height)), rows, white);
    }
    return this.steps[n];
  }

  /** The visitor has just arrived: for a moment he's real. */
  greet(now: number) {
    this.hello = now + HELLO * 1000;
    this.real = 1;
  }

  /** `shrunk` 0: he's big, 1: the small figure walks. `away`: the page has been scrolled. `still`: without movement. */
  draw(shrunk: number, away: boolean, dt: number, now: number, still: boolean) {
    if (away) {
      this.hello = 0;
      if (this.reasons.pointed || this.reasons.tapped) this.look({ pointed: false, tapped: false });
    }
    const loaded = this.photo.complete && this.photo.naturalWidth > 0;
    const wanted = loaded && (this.shown || now < this.hello || !this.picture) ? 1 : 0;
    this.real = still || !this.picture ? wanted : clamp(this.real + (wanted ? dt : -dt) / TURNING, 0, 1);
    this.busy = this.real !== wanted || now < this.hello;

    const n = Math.round((shrunk / GONE) * STEPS);
    const level = Math.round(this.real * LEVELS);
    const here = shrunk < GONE;
    this.big.show(here && n === 0 && level < LEVELS && this.picture !== undefined);
    this.small.show(here && n > 0 && this.picture !== undefined);
    this.photo.style.opacity = here && n === 0 && level > 0 && loaded ? "1" : "0";
    this.button.style.pointerEvents = away ? "none" : "auto";
    if (!here || !this.picture) return;
    if (n === 0) this.drawBig(level);
    else this.drawSmall(n);
  }

  /** Where his face is as long as he's big, in dots of the screen. */
  face(shrunk: number): Line[] {
    if (shrunk > 0.3) return [];
    const { left, top, width, height } = this.frame;
    const { dot } = this.sizes;
    return [[(left + 0.34 * width) / dot, (top + 0.05 * height) / dot, (left + 0.68 * width) / dot, (top + 0.32 * height) / dot]];
  }

  /** The higher the level, the more dots are missing, and the photo behind them shows. */
  private drawBig(level: number) {
    if (this.drawn === `big ${level}`) return;
    this.drawn = `big ${level}`;
    const { width, height, data } = this.picture!;
    const dots = new ImageData(new Uint8ClampedArray(data), width, height);
    if (level > 0) {
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          if (threshold(x, y) < level / LEVELS) dots.data[(y * width + x) * 4 + 3] = 0;
        }
      }
    }
    this.bigInk.putImageData(dots, 0, 0);
  }

  private drawSmall(n: number) {
    const { canvas } = this.smallInk;
    const { dot, down } = this.sizes;
    const { left, top, width, height } = this.frame;
    if (this.drawn !== `small ${n}`) {
      this.drawn = `small ${n}`;
      const him = this.step(n);
      this.smallInk.clearRect(0, 0, canvas.width, canvas.height);
      if (him) {
        const dots = new ImageData(new Uint8ClampedArray(him.data), him.width, him.height);
        this.smallInk.putImageData(dots, (canvas.width - him.width) >> 1, canvas.height - him.height);
      }
    }
    const way = soft((GONE * n) / STEPS);
    const middle = mix(left + width / 2, this.figure, way) / dot;
    const bottom = mix((top + height) / dot, FEET + down, way);
    this.small.move(Math.round(middle) - (canvas.width >> 1), Math.round(bottom) - canvas.height, dot);
  }

  private get shown(): boolean {
    const { pointed, focused, tapped } = this.reasons;
    return pointed || focused || tapped;
  }

  private look(change: Partial<Reasons>) {
    Object.assign(this.reasons, change);
    this.hello = 0;
    this.button.setAttribute("aria-pressed", String(this.shown));
    this.changed();
  }

  /** The photo shows while someone points at him, and a tap or a key switches it. */
  private listen(signal: AbortSignal) {
    const { button } = this;
    let mouse = false;
    const on = <K extends keyof HTMLElementEventMap>(name: K, act: (event: HTMLElementEventMap[K]) => void) =>
      button.addEventListener(name, act, { signal });
    on("pointerenter", ({ pointerType }) => pointerType === "mouse" && this.look({ pointed: true }));
    on("pointerleave", () => this.look({ pointed: false }));
    on("pointerdown", ({ pointerType }) => (mouse = pointerType === "mouse"));
    on("focus", () => button.matches(":focus-visible") && this.look({ focused: true }));
    on("blur", () => this.look({ focused: false, tapped: false }));
    on("click", ({ detail }) => {
      const withMouse = mouse && detail > 0;
      mouse = false;
      if (!withMouse) this.look({ tapped: !this.shown, focused: false });
    });
  }
}
