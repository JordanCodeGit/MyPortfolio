import { Layer, makeDiv, sizeInDots } from "./canvas.ts";
import { Hours } from "./hours.ts";
import type { Scene } from "./scene.ts";

type Piece = { x: number; y: number; width: number; hours: Hours };

/** A row of pictures that slides past at its own speed: the mountains slowly, the street fast. */
export class Strip {
  readonly element: HTMLDivElement;
  private readonly layer: Layer;
  private readonly speed: number;
  /** How much of a jump's drop it follows. Things far away drop less. */
  private readonly sink: number;
  private pieces: Piece[] = [];

  constructor(parent: HTMLElement, speed: number, sink: number) {
    this.element = makeDiv("slide", parent);
    this.layer = new Layer(this.element);
    this.speed = speed;
    this.sink = sink;
  }

  add(x: number, y: number, width: number, height: number, make: (hour: number) => HTMLCanvasElement): Hours {
    const hours = new Hours(this.element, (hour) => {
      const canvas = make(hour);
      sizeInDots(canvas, width, height, x, y);
      return canvas;
    });
    this.pieces.push({ x, y, width, hours });
    return hours;
  }

  /** `down`: how many dots below the top of the screen it starts. `drift`: how far the wind has moved it. */
  draw({ sizes: { cols, rowsAll, dot }, cam, hour, lift }: Scene, down: number, drift = 0) {
    const left = Math.round(cam * this.speed) - drift;
    const top = down + Math.round(lift * this.sink);
    this.layer.move(-left, top, dot);
    // During a jump the whole town rushes by below the screen. Nobody sees it, so nothing has to be coloured for it.
    for (const { x, y, width, hours } of this.pieces) {
      hours.draw(hour, x < left + cols + 1 && x + width > left - 1 && top + y < rowsAll);
    }
  }

  clear() {
    for (const { hours } of this.pieces) hours.remove();
    this.pieces = [];
  }
}
