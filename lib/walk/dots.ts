import { mix } from "./math.ts";

/** A picture as plain numbers: red, green, blue and alpha of every dot. The browser's ImageData fits too. */
export type Dots = { width: number; height: number; data: Uint8ClampedArray };

/** The order in which dots appear when something fades. Next to each other they look like a mix of two colours. */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
export const threshold = (x: number, y: number) => BAYER[(y & 3) * 4 + (x & 3)];

type Rgb = [red: number, green: number, blue: number];

/** The dark line around the portrait, one dot wide in every size. */
const OUTLINE: Rgb = [12, 12, 18];
/** A dot is part of him if this much of it is covered. */
const COVERED = 0.42;

/** Makes smaller versions of a portrait that look drawn too: the same colours, nothing blurred, the same dark line. */
export class Shrinker {
  readonly colors: Rgb[];
  private readonly big: Dots;
  /** The closest colour of the portrait for every mixed one, in steps of 8. */
  private readonly closest = new Int16Array(32 ** 3).fill(-1);

  constructor(big: Dots) {
    this.big = big;
    const { data } = big;
    const known = new Map<number, Rgb>();
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3]) known.set((data[i] << 16) | (data[i + 1] << 8) | data[i + 2], [data[i], data[i + 1], data[i + 2]]);
    }
    this.colors = [...known.values()];
  }

  /** The result is one dot wider on every side, for the line. `white`: how far he has turned into a white shape. */
  to(width: number, height: number, white = 0): Dots {
    const across = width + 2;
    const inside = new Uint8Array(across * (height + 2));
    const data = new Uint8ClampedArray(inside.length * 4);
    const paint = (dot: number, color: Rgb) => {
      for (let i = 0; i < 3; i++) data[dot * 4 + i] = mix(color[i], 255, white);
      data[dot * 4 + 3] = 255;
    };

    // Without the line around the big one, because the small one gets its own.
    const columns = cuts(this.big.width - 2, width);
    const rows = cuts(this.big.height - 2, height);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const color = this.colorOf(columns[x], columns[x + 1], rows[y], rows[y + 1]);
        if (!color) continue;
        const dot = (y + 1) * across + x + 1;
        inside[dot] = 1;
        paint(dot, color);
      }
    }
    for (let dot = 0; dot < inside.length; dot++) {
      if (inside[dot]) continue;
      if (inside[dot - 1] || inside[dot + 1] || inside[dot - across] || inside[dot + across]) paint(dot, OUTLINE);
    }
    return { width: across, height: height + 2, data };
  }

  /** The mean colour of everything that falls into one dot of the smaller picture, if enough of it is him. */
  private colorOf(left: number, right: number, up: number, down: number): Rgb | undefined {
    const { width, data } = this.big;
    let [red, green, blue, count] = [0, 0, 0, 0];
    for (let y = up; y < Math.max(down, up + 1); y++) {
      for (let x = left; x < Math.max(right, left + 1); x++) {
        const at = ((y + 1) * width + x + 1) * 4;
        if (!data[at + 3]) continue;
        red += data[at];
        green += data[at + 1];
        blue += data[at + 2];
        count++;
      }
    }
    if (count < Math.max(right - left, 1) * Math.max(down - up, 1) * COVERED) return undefined;
    return this.nearest(red / count, green / count, blue / count);
  }

  private nearest(red: number, green: number, blue: number): Rgb {
    const key = ((red >> 3) << 10) | ((green >> 3) << 5) | (blue >> 3);
    if (this.closest[key] < 0) {
      let least = Infinity;
      for (let i = 0; i < this.colors.length; i++) {
        const [r, g, b] = this.colors[i];
        const away = 0.7 * (r - red) ** 2 + (g - green) ** 2 + 0.6 * (b - blue) ** 2;
        if (away >= least) continue;
        least = away;
        this.closest[key] = i;
      }
    }
    return this.colors[this.closest[key]];
  }
}

/** Where to cut `length` dots into a number of parts that are as equal as possible. */
const cuts = (length: number, parts: number) => Array.from({ length: parts + 1 }, (_, i) => Math.floor((i * length) / parts));
