import { Layer } from "./canvas.ts";
import { split } from "./light.ts";

/**
 * The same picture in the light of every hour. While he walks, one only fades into the next.
 * Each hour is drawn once, when it's needed or a bit earlier.
 */
export class Hours {
  private readonly parent: HTMLElement;
  private readonly make: (hour: number) => HTMLCanvasElement;
  private readonly layers = new Map<number, Layer>();

  constructor(parent: HTMLElement, make: (hour: number) => HTMLCanvasElement) {
    this.parent = parent;
    this.make = make;
  }

  prepare(hour: number): Layer {
    let layer = this.layers.get(hour);
    if (!layer) {
      layer = new Layer(this.make(hour));
      layer.element.style.zIndex = String(hour);
      layer.show(false);
      this.parent.append(layer.element);
      this.layers.set(hour, layer);
    }
    return layer;
  }

  draw(hour: number, visible = true) {
    const [index, next] = split(hour);
    if (visible) {
      this.prepare(index);
      if (next > 0) this.prepare(index + 1);
    }
    for (const [h, layer] of this.layers) {
      const strength = !visible ? 0 : h === index && next < 1 ? 1 : h === index + 1 ? next : 0;
      layer.show(strength > 0);
      if (strength > 0) layer.fade(strength);
    }
  }

  remove() {
    for (const { element } of this.layers.values()) element.remove();
    this.layers.clear();
  }
}
