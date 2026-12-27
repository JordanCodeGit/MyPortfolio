import { art } from "./world.ts";

/** A picture made of dots. The browser enlarges it without blurring it, see town.css. */
export type Sheet = { canvas: HTMLCanvasElement; ink: CanvasRenderingContext2D };

/** `read`: its colours will be looked at again, so it shouldn't move to the graphics chip. */
export function makeSheet(width: number, height: number, read = false): Sheet {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, width);
  canvas.height = Math.max(1, height);
  const ink = canvas.getContext("2d", { willReadFrequently: read });
  if (!ink) throw new Error("This browser can't draw");
  ink.imageSmoothingEnabled = false;
  return { canvas, ink };
}

/** Tells the styles how many dots big an element is, so it changes with the size of a dot. */
export function sizeInDots(element: HTMLElement, width: number, height: number, x = 0, y = 0) {
  const dots = (n: number) => `calc(var(--dot) * ${n})`;
  Object.assign(element.style, { width: dots(width), height: dots(height), left: dots(x), top: dots(y) });
}

export async function loadPicture(name: string, soon = true): Promise<HTMLImageElement> {
  const picture = new Image();
  picture.fetchPriority = soon ? "auto" : "low";
  picture.src = art(name);
  await picture.decode();
  return picture;
}

/** The order in which dots appear when something fades. Next to each other they look like a mix of two colours. */
export const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
export const threshold = (x: number, y: number) => BAYER[(y & 3) * 4 + (x & 3)];

/** Something that moves, hides or fades without the browser having to lay out the page again. */
export class Layer<T extends HTMLElement = HTMLElement> {
  readonly element: T;
  private place = "";
  private visible = true;
  private opacity = 1;

  constructor(element: T) {
    this.element = element;
  }

  /** x and y in dots. */
  move(x: number, y: number, dot: number) {
    const place = `translate3d(${x * dot}px, ${y * dot}px, 0)`;
    if (place === this.place) return;
    this.place = place;
    this.element.style.transform = place;
  }

  show(on: boolean) {
    if (on === this.visible) return;
    this.visible = on;
    this.element.style.visibility = on ? "visible" : "hidden";
  }

  fade(opacity: number) {
    if (opacity === this.opacity) return;
    this.opacity = opacity;
    this.element.style.opacity = String(opacity);
  }
}

export function makeDiv(className: string, parent: HTMLElement): HTMLDivElement {
  const div = document.createElement("div");
  div.className = className;
  parent.append(div);
  return div;
}
