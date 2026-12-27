import { Layer, makeSheet, sizeInDots } from "./canvas.ts";
import { EVENING } from "./light.ts";
import { clamp } from "./math.ts";
import type { Scene } from "./scene.ts";
import { fireflies, LEAF, Wind, type Field } from "./wind.ts";
import type { Line } from "./words.ts";

/** Leaves turn in the wind. "a" is the light side, "b" the dark one. */
const SHAPES = [
  [["..ab", ".aab", "aab.", "bb.."], [".aa.", "aaab", ".bb."], ["ba..", "baa.", ".baa", "..bb"], [".a.", "aab", "aab", ".b."]],
  [["ab.", "abb", ".b."], [".ab", "abb", "a.."], ["aab", ".b."], [".a", "ab", "b."]],
];
const DAY = [["#8fc65a", "#4f9a45"], ["#f0b63f", "#c07f2a"], ["#e06a3c", "#a5442a"], ["#c9da62", "#74a944"]];
const NIGHT = [["#597854", "#315d36"], ["#956d31", "#774c21"], ["#8b402f", "#662921"], ["#7d834c", "#486635"]];
const HALO = "rgba(208, 236, 116, 0.35)";
const GLOW = "#f7ffc2";

/** Drawn around the screen too, so the picture can slide a bit before the next one. */
const MARGIN = 64;
/** The leaves pass by almost as fast as the street. */
const SPEED = 0.9;
/** The field of the leaves in the drawing: from above the hills almost down to the lower edge. */
const TOP = 92;
/** The picture itself starts higher up, for the lines of a gust. */
const EDGE = 60;

/** Leaves, gusts and fireflies in front of the town. About twelve new pictures a second, like in an old game. */
export class Air {
  private readonly layer: Layer<HTMLCanvasElement>;
  private readonly ink: CanvasRenderingContext2D;
  private readonly wind = new Wind();
  private field: Field = { cols: 0, top: 0, bottom: 0 };
  private cam = 0;
  private time = 0;

  constructor(parent: HTMLElement) {
    const { canvas, ink } = makeSheet(1, 1);
    parent.append(canvas);
    this.layer = new Layer(canvas);
    this.ink = ink;
  }

  resize({ cols, down, rows, rowsAll }: Scene["sizes"]) {
    const { canvas } = this.ink;
    canvas.width = cols + 2 * MARGIN;
    canvas.height = Math.ceil(rowsAll) - down - EDGE;
    sizeInDots(canvas, canvas.width, canvas.height);
    this.field = { cols, top: down + TOP, bottom: Math.floor(rows) - 26 };
  }

  /** `boxes`: words, pictures and his face, where nothing may fly. */
  draw(scene: Scene, boxes: () => Line[]) {
    const { cam, lift, breeze, sizes } = scene;
    this.layer.show(breeze.on);
    if (!breeze.on) return;
    if (breeze.next) {
      const dt = clamp(breeze.time - this.time, 0, 0.1);
      const free = boxes();
      this.wind.blow(dt, breeze.time, (cam - this.cam) * SPEED, this.field, free);
      this.cam = cam;
      this.time = breeze.time;
      this.paint(scene, free);
    }
    const slid = Math.round((cam - this.cam) * SPEED);
    this.layer.move(-MARGIN - slid, sizes.down + EDGE + lift, sizes.dot);
  }

  private paint({ sizes: { cols, down }, cam, hour, breeze }: Scene, boxes: Line[]) {
    const { ink, wind } = this;
    ink.setTransform(1, 0, 0, 1, 0, 0);
    ink.clearRect(0, 0, ink.canvas.width, ink.canvas.height);
    ink.setTransform(1, 0, 0, 1, MARGIN, -down - EDGE);

    ink.fillStyle = "rgba(255, 255, 255, 0.62)";
    for (const { dots } of wind.gusts) for (const [x, y] of dots) ink.fillRect(x, y, 1, 1);

    const colors = hour > EVENING ? NIGHT : DAY;
    wind.leaves.forEach(({ x, y, shown }, i) => {
      if (shown === 0 || x < -LEAF || x > cols) return;
      ink.globalAlpha = shown;
      const shape = SHAPES[i % 2][Math.floor(breeze.time * 3.2 + i * 1.7) % 4];
      shape.forEach((row, j) =>
        [...row].forEach((side, k) => {
          if (side === ".") return;
          ink.fillStyle = colors[i % 4][side === "a" ? 0 : 1];
          ink.fillRect(x + k, y + j, 1, 1);
        }),
      );
    });

    const dark = clamp((hour - 3.6) / 0.4, 0, 1);
    if (dark > 0) {
      for (const { x, y, light } of fireflies(breeze.time, cam, cols, down, boxes)) {
        ink.globalAlpha = light * dark;
        ink.fillStyle = HALO;
        ink.fillRect(x - 1, y, 3, 1);
        ink.fillRect(x, y - 1, 1, 3);
        ink.fillStyle = GLOW;
        ink.fillRect(x, y, 1, 1);
      }
    }
    ink.globalAlpha = 1;
  }
}
