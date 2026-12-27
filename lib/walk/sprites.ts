import { loadPicture, type Sheet } from "./canvas.ts";
import { grade, HOURS, split } from "./light.ts";
import { world } from "./world.ts";

/** Lanterns and lamps keep this much of the evening away from people and animals. */
const WARMTH = 0.6;

/** People, animals and a few small things, all in one picture. */
export class Sprites {
  private picture?: HTMLImageElement;
  private readonly lit: (Sheet | undefined)[] = [];

  async load() {
    try {
      this.picture = await loadPicture("people");
    } catch {
      // Then the town is empty, but it's there.
    }
  }

  get ready(): boolean {
    return this.picture !== undefined;
  }

  size(name: string): [width: number, height: number] {
    const [, , width, height] = world.sprites[name];
    return [width, height];
  }

  /** Draws a figure in the light of this hour, with its upper left corner at x, y. */
  draw(ink: CanvasRenderingContext2D, name: string, hour: number, x: number, y: number) {
    if (!this.picture) return;
    const [left, top, width, height] = world.sprites[name];
    const [index, next] = split(hour);
    const paint = (h: number, strength: number) => {
      this.lit[h] ??= grade(this.picture!, HOURS[h], "street", WARMTH, true);
      ink.globalAlpha = strength;
      ink.drawImage(this.lit[h].canvas, left, top, width, height, x, y, width, height);
      ink.globalAlpha = 1;
    };
    if (next < 1) paint(index, 1);
    if (next > 0) paint(index + 1, next);
  }

  /** The same without any light on it, for the moon and other things far up in the sky. */
  drawPlain(ink: CanvasRenderingContext2D, name: string, x: number, y: number) {
    if (!this.picture) return;
    const [left, top, width, height] = world.sprites[name];
    ink.drawImage(this.picture, left, top, width, height, x, y, width, height);
  }
}
