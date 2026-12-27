import { makeDiv, makeSheet, sizeInDots } from "./canvas.ts";
import { threshold } from "./dots.ts";
import { Hours } from "./hours.ts";
import { css, HOURS, split } from "./light.ts";
import { clamp, mix } from "./math.ts";
import type { Sizes } from "./sizes.ts";
import type { Color, Hour } from "./world.ts";

/** Left, top, right and bottom of a part of the screen, in dots. */
export type Area = [left: number, top: number, right: number, bottom: number];

/** The colour of the sky at a height: 0 is the top of the screen, 1 the bottom. */
export function skyColor(sky: Hour["sky"], height: number): Color {
  let i = 0;
  while (i < sky.length - 2 && height > sky[i + 1][0]) i++;
  const [from, upper] = sky[i];
  const [to, lower] = sky[i + 1];
  const t = clamp((height - from) / (to - from), 0, 1);
  return [0, 1, 2].map((c) => mix(upper[c], lower[c], t)) as Color;
}

/** The same sky as a CSS background, for the page without the town. */
export function skyGradient(hour: number): string {
  const [index, next] = split(hour);
  const [before, after] = [HOURS[index].sky, HOURS[index + 1].sky];
  const heights = [...new Set([...before, ...after].map(([height]) => height))].sort((a, b) => a - b);
  const colors = heights.map((height) => {
    const later = skyColor(after, height);
    return `${css(skyColor(before, height).map((v, c) => mix(v, later[c], next)))} ${height * 100}%`;
  });
  return `linear-gradient(${colors.join(", ")})`;
}

/** Always the same row of numbers, so the stars stay where they are from one hour to the next. */
function sameNumbers(seed: number) {
  let n = seed;
  return () => (n = (n * 16807) % 2147483647) / 2147483647;
}

/** The sky, and a copy of its upper edge that hides the words when they scroll away under the bar. */
export class Sky {
  private readonly whole: HTMLDivElement;
  private readonly edge: HTMLDivElement;
  private skies?: Hours;
  private edges?: Hours;

  constructor(behind: HTMLElement, above: HTMLElement) {
    this.whole = makeDiv("sky", behind);
    this.edge = makeDiv("sky", above);
  }

  /** `quiet` is where words stand in the evening. Stars keep away from there. */
  build(sizes: Sizes, quiet: Area) {
    this.skies?.remove();
    this.edges?.remove();
    const pictures = new Map<number, HTMLCanvasElement>();
    const picture = (hour: number) => {
      const made = pictures.get(hour) ?? paintSky(HOURS[hour], sizes, quiet);
      pictures.set(hour, made);
      return made;
    };
    this.skies = new Hours(this.whole, picture);
    this.edges = new Hours(this.edge, (hour) => cutEdge(picture(hour), sizes));
  }

  draw(hour: number) {
    this.skies?.draw(hour);
    this.edges?.draw(hour);
  }
}

function paintSky({ sky, stars }: Hour, { cols, rows, rowsAll }: Sizes, quiet: Area): HTMLCanvasElement {
  // Four dots repeat all the way across, because the pattern between two colours does too.
  const column = makeSheet(4, rowsAll, true);
  const image = column.ink.createImageData(4, rowsAll);
  for (let y = 0; y < rowsAll; y++) {
    const color = skyColor(sky, Math.min(1, y / (rows - 1)));
    for (let x = 0; x < 4; x++) {
      for (let c = 0; c < 3; c++) image.data[(y * 4 + x) * 4 + c] = Math.floor(color[c] / 7 + threshold(x, y)) * 7;
      image.data[(y * 4 + x) * 4 + 3] = 255;
    }
  }
  column.ink.putImageData(image, 0, 0);

  const { canvas, ink } = makeSheet(cols, rowsAll);
  ink.fillStyle = ink.createPattern(column.canvas, "repeat")!;
  ink.fillRect(0, 0, cols, rowsAll);
  if (stars > 0) paintStars(ink, stars, cols, rows, quiet);
  sizeInDots(canvas, cols, rowsAll);
  return canvas;
}

function paintStars(ink: CanvasRenderingContext2D, light: number, cols: number, rows: number, quiet: Area) {
  const number = sameNumbers(31);
  const [left, top, right, bottom] = quiet;
  for (let i = Math.round((cols * rows) / 900); i > 0; i--) {
    const x = Math.floor(number() * cols);
    const y = Math.floor(number() ** 1.5 * rows * 0.6);
    const big = number() < 0.1;
    ink.fillStyle = number() < 0.5 ? "#ffffff" : "#cfe0ff";
    if (x > left && x < right && y > top && y < bottom) continue;
    ink.globalAlpha = light * (big ? 1 : 0.6);
    ink.fillRect(x, y, 1, 1);
    if (!big) continue;
    ink.globalAlpha = light * 0.35;
    for (const [u, v] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) ink.fillRect(x + u, y + v, 1, 1);
  }
  ink.globalAlpha = 1;
}

/** The lower edge loses more and more of its dots. Whole dots, so two hours can fade into each other without a line. */
function cutEdge(sky: HTMLCanvasElement, { cols, strip, dot }: Sizes): HTMLCanvasElement {
  const { canvas, ink } = makeSheet(cols, strip);
  ink.drawImage(sky, 0, 0);
  const rows = Math.round(14 / dot);
  for (let row = 0; row < rows; row++) {
    const y = strip - rows + row;
    for (let x = 0; x < cols; x++) {
      if (threshold(x, y) < (row + 1) / (rows + 1)) ink.clearRect(x, y, 1, 1);
    }
  }
  sizeInDots(canvas, cols, strip);
  return canvas;
}
