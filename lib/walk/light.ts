import { makeSheet, threshold, type Sheet } from "./canvas.ts";
import { clamp, mix } from "./math.ts";
import { world, type Color, type Hour, type Street } from "./world.ts";

const { morning, noon, golden, dusk, night } = world.hours;

/** In walking order. Hour 2.5 is halfway between the golden hour and dusk. */
export const HOURS: Hour[] = [morning, noon, golden, dusk, night];

/** From here on the words are light and the sky is dark. */
export const EVENING = 2.3;

/** The hour before this moment, and how much of the next one is already there. */
export function split(hour: number): [index: number, next: number] {
  const index = clamp(Math.floor(hour), 0, HOURS.length - 2);
  return [index, hour - index];
}

export const css = (color: number[]) => `rgb(${color.map((v) => Math.round(clamp(v, 0, 255))).join(" ")})`;

type Picture = HTMLImageElement | HTMLCanvasElement;
/** How far away a row is. The street is close enough to have no haze over it. */
export type Depth = "far" | "middle" | "trees" | "street";
const HAZE: Record<Depth, number> = { far: 0, middle: 1, trees: 2, street: -1 };

/** Lantern light. People keep some of it, so they stay warm against the blue street. */
const LANTERN: Color = [1, 0.9, 0.74];

/**
 * A picture in the light of an hour. `warmth` is how much of the evening the lanterns take away again.
 */
export function grade(picture: Picture, hour: Hour, depth: Depth, warmth = 0, read = false): Sheet {
  const sheet = makeSheet(picture.width, picture.height, read);
  const { canvas, ink } = sheet;
  const warm = hour.lamp === 1 ? warmth : 0;
  const tint = hour.tint.map((v, i) => mix(v, LANTERN[i], warm));

  const wash = (mode: GlobalCompositeOperation, color: number[], strength = 1) => {
    ink.globalCompositeOperation = mode;
    ink.globalAlpha = strength;
    ink.fillStyle = css(color);
    ink.fillRect(0, 0, canvas.width, canvas.height);
    ink.globalAlpha = 1;
  };

  ink.drawImage(picture, 0, 0);
  if (depth !== "street") {
    // The tint comes after the haze, so the haze is brightened by as much first.
    wash("source-atop", hour.haze.map((v, i) => v / tint[i]), hour.amount[HAZE[depth]]);
  }
  if (tint.some((v) => v < 0.995)) {
    wash("multiply", tint.map((v) => v * 255));
    ink.globalCompositeOperation = "destination-in";
    ink.drawImage(picture, 0, 0);
  }
  ink.globalCompositeOperation = "source-over";
  return sheet;
}

const ORANGE: Color = [255, 170, 96];
const YELLOW: Color = [255, 214, 140];

/**
 * Switches the lanterns on in one piece of the street: pools of light in steps of dots, and a glow in the air.
 * `left` and `top` say where the piece lies in the town.
 */
export function lightLanterns(evening: Sheet, day: Picture, left: number, top: number, street: Street) {
  const { width, height } = evening.canvas;
  const lit = new Float32Array(width * height);
  const air = new Float32Array(width * height);
  const yellow = new Uint8Array(width * height);

  /** Goes through the dots around a lamp. `near` is 1 at the lamp and 0 at the edge of its light. */
  const around = (x: number, y: number, radius: number, squash: number, use: (i: number, near: number) => void) => {
    const down = radius / squash;
    for (let v = Math.max(0, Math.floor(y - down - top)); v < Math.min(height, y + down - top); v++) {
      for (let u = Math.max(0, Math.floor(x - radius - left)); u < Math.min(width, x + radius - left); u++) {
        const near = 1 - Math.hypot(u + left - x, (v + top - y) * squash) / radius;
        if (near > 0) use(v * width + u, near);
      }
    }
  };
  for (const [x, y, radius, strength] of street.lights) {
    around(x, y, radius, 1.12, (i, near) => {
      lit[i] = Math.max(lit[i], strength * near ** 0.85);
    });
  }
  for (const [x, y, radius, strength, kind] of street.glow) {
    around(x, y, radius, 1, (i, near) => {
      const light = strength * near ** 1.3;
      if (light > air[i]) {
        air[i] = light;
        yellow[i] = kind;
      }
    });
  }

  const sun = makeSheet(width, height, true);
  sun.ink.drawImage(day, 0, 0);
  const bright = sun.ink.getImageData(0, 0, width, height).data;
  const image = evening.ink.getImageData(0, 0, width, height);
  const { data } = image;
  const warm = [1.04, 0.86 * 1.04, 0.62 * 1.04];
  for (let i = 0, v = 0; v < height; v++) {
    for (let u = 0; u < width; u++, i++) {
      const at = i * 4;
      const dither = threshold(u + left, v + top);
      if (data[at + 3] > 0) {
        const light = Math.min(1, Math.floor(lit[i] * 6 + dither) / 6);
        if (light > 0) {
          for (let c = 0; c < 3; c++) data[at + c] = mix(data[at + c], Math.min(255, bright[at + c] * warm[c]), light);
        }
      } else if (air[i] > 0) {
        const color = yellow[i] ? YELLOW : ORANGE;
        for (let c = 0; c < 3; c++) data[at + c] = color[c];
        data[at + 3] = (Math.floor(air[i] * 14 + dither) / 14) * 255;
      }
    }
  }
  evening.ink.putImageData(image, 0, 0);
  evening.ink.fillStyle = "#fff3c4";
  for (const [x, y, w, h] of street.bulbs) evening.ink.fillRect(x - left, y - top, w, h);
}
