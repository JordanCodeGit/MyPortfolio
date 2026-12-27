import { makeSheet, type Sheet } from "./canvas.ts";
import { shine } from "./lanterns.ts";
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

/** Switches the lanterns on in one piece of the street. `left` and `top` say where the piece lies in the town. */
export function lightLanterns(evening: Sheet, day: Picture, left: number, top: number, street: Street) {
  const { width, height } = evening.canvas;
  const sun = makeSheet(width, height, true);
  sun.ink.drawImage(day, 0, 0);
  const image = evening.ink.getImageData(0, 0, width, height);
  shine(image, sun.ink.getImageData(0, 0, width, height), left, top, street);
  evening.ink.putImageData(image, 0, 0);
  evening.ink.fillStyle = "#fff3c4";
  for (const [x, y, w, h] of street.bulbs) evening.ink.fillRect(x - left, y - top, w, h);
}
