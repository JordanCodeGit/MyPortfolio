import { mix } from "./math.ts";

/** A picture as plain numbers: red, green, blue and alpha of every dot. The browser's ImageData fits too. */
export type Dots = { width: number; height: number; data: Uint8ClampedArray };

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
    const cells = this.average(width, height);
    const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < width && y < height && cells.alpha[y * width + x] > 0;
    const data = new Uint8ClampedArray((width + 2) * (height + 2) * 4);
    for (let y = -1; y <= height; y++) {
      for (let x = -1; x <= width; x++) {
        const edge = () => inside(x - 1, y) || inside(x + 1, y) || inside(x, y - 1) || inside(x, y + 1);
        const color = inside(x, y) ? this.nearest(cells.sum, (y * width + x) * 3) : edge() ? OUTLINE : undefined;
        if (!color) continue;
        const at = ((y + 1) * (width + 2) + x + 1) * 4;
        for (let i = 0; i < 3; i++) data[at + i] = mix(color[i], 255, white);
        data[at + 3] = 255;
      }
    }
    return { width: width + 2, height: height + 2, data };
  }

  /** The mean colour of everything that falls into one dot of the smaller picture. */
  private average(width: number, height: number) {
    const { data, width: across } = this.big;
    // Without the line around the big one, because the small one gets its own.
    const [w, h] = [this.big.width - 2, this.big.height - 2];
    const sum = new Float32Array(width * height * 3);
    const alpha = new Uint8Array(width * height);
    for (let y = 0; y < height; y++) {
      const up = Math.floor((y * h) / height);
      const down = Math.max(up + 1, Math.floor(((y + 1) * h) / height));
      for (let x = 0; x < width; x++) {
        const left = Math.floor((x * w) / width);
        const right = Math.max(left + 1, Math.floor(((x + 1) * w) / width));
        const to = (y * width + x) * 3;
        let count = 0;
        for (let v = up; v < down; v++) {
          for (let u = left; u < right; u++) {
            const from = ((v + 1) * across + u + 1) * 4;
            if (!data[from + 3]) continue;
            for (let i = 0; i < 3; i++) sum[to + i] += data[from + i];
            count++;
          }
        }
        if (count < (right - left) * (down - up) * COVERED) continue;
        for (let i = 0; i < 3; i++) sum[to + i] /= count;
        alpha[y * width + x] = 1;
      }
    }
    return { sum, alpha };
  }

  private nearest(sum: Float32Array, at: number): Rgb {
    const [r, g, b] = [sum[at], sum[at + 1], sum[at + 2]];
    const key = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
    if (this.closest[key] < 0) {
      let least = Infinity;
      this.colors.forEach(([red, green, blue], i) => {
        const away = 0.7 * (red - r) ** 2 + (green - g) ** 2 + 0.6 * (blue - b) ** 2;
        if (away >= least) return;
        least = away;
        this.closest[key] = i;
      });
    }
    return this.colors[this.closest[key]];
  }
}
