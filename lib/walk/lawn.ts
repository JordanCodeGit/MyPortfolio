import { Layer, loadPicture, makeDiv, makeSheet, sizeInDots, type Sheet } from "./canvas.ts";
import { Hours } from "./hours.ts";
import { grade, HOURS, split } from "./light.ts";
import type { Breeze, Scene } from "./scene.ts";
import { leanAt } from "./wind.ts";
import { world } from "./world.ts";

/** The drawings repeat after this many dots. */
const TILE = 1024;
/** The tips of the grass begin at this row of the town, the thick grass below them at this one. */
const TIPS = 270;
const BODY = 291;
const TIP_ROWS = 22;
/** The tips lean in groups of this many dots. */
const TUFT = 9;
/** Drawn on both sides of the screen, so the tips can slide a bit before they're drawn again. */
const MARGIN = 64;

/** The tall grass at the lower edge of the screen. It passes a bit faster than the street, because it's closer. */
export class Lawn {
  private readonly slide: Layer;
  private readonly tips: Layer<HTMLCanvasElement>;
  private readonly ink: CanvasRenderingContext2D;
  private readonly body: Hours;
  private tipsOf: (Sheet | undefined)[] = [];
  private grass?: HTMLImageElement;
  private meadow?: HTMLImageElement;
  private drawnAt = NaN;
  private drawnHour = NaN;

  constructor(parent: HTMLElement) {
    this.slide = new Layer(makeDiv("slide", parent));
    this.body = new Hours(this.slide.element, (hour) => this.thickGrass(hour));
    const { canvas, ink } = makeSheet(1, TIP_ROWS);
    this.tips = new Layer(canvas);
    this.ink = ink;
    parent.append(canvas);
  }

  async load() {
    try {
      [this.grass, this.meadow] = await Promise.all([loadPicture("grass"), loadPicture("meadow")]);
    } catch {
      // The street looks finished without the grass too.
    }
  }

  private thickGrass(hour: number): HTMLCanvasElement {
    const rows = this.meadow!.height + 8;
    const { canvas, ink } = makeSheet(TILE * 2, rows);
    for (const x of [0, TILE]) {
      ink.drawImage(this.meadow!, x, 8);
      ink.drawImage(this.grass!, 0, BODY - TIPS, TILE, 9, x, 0, TILE, 9);
    }
    const lit = grade(canvas, HOURS[hour], "street").canvas;
    sizeInDots(lit, lit.width, rows, 0, BODY);
    return lit;
  }

  private tipsAt(hour: number): HTMLCanvasElement {
    const known = this.tipsOf[hour];
    if (known) return known.canvas;
    // A bit of the beginning again at the end, so a tuft never has to be put together from two parts.
    const { canvas, ink } = makeSheet(TILE + 2 * TUFT, TIP_ROWS);
    for (const x of [0, TILE]) ink.drawImage(this.grass!, x, 0);
    const lit = grade(canvas, HOURS[hour], "street");
    this.tipsOf[hour] = lit;
    return lit.canvas;
  }

  resize(cols: number) {
    this.tips.element.width = cols + 2 * MARGIN;
    sizeInDots(this.tips.element, cols + 2 * MARGIN, TIP_ROWS);
    this.drawnAt = NaN;
  }

  draw({ sizes: { cols, dot, down }, cam, hour, lift, breeze }: Scene) {
    if (!this.grass || !this.meadow) return;
    const left = Math.round(cam * world.speeds.grass);
    const drop = down + Math.round(lift * 1.12);
    this.slide.move(-(left % TILE), drop, dot);
    this.body.draw(hour);
    const fresh = Math.abs(left - this.drawnAt) <= MARGIN - 4 && Math.abs(hour - this.drawnHour) <= 0.12;
    if (breeze.next || !fresh) this.drawTips(left, cols, hour, breeze);
    this.tips.move(this.drawnAt - left - MARGIN, drop + TIPS, dot);
  }

  private drawTips(left: number, cols: number, hour: number, { on, time }: Breeze) {
    const { ink } = this;
    const [index, next] = split(hour);
    ink.clearRect(0, 0, ink.canvas.width, TIP_ROWS);
    const paint = (picture: HTMLCanvasElement, strength: number) => {
      ink.globalAlpha = strength;
      for (let x = Math.floor((left - MARGIN) / TUFT) * TUFT; x < left + cols + MARGIN; x += TUFT) {
        const from = (((x - (on ? leanAt(x, time) : 0)) % TILE) + TILE) % TILE;
        ink.drawImage(picture, from, 0, TUFT, TIP_ROWS, x - left + MARGIN, 0, TUFT, TIP_ROWS);
      }
    };
    if (next < 1) paint(this.tipsAt(index), 1);
    if (next > 0) paint(this.tipsAt(index + 1), next);
    ink.globalAlpha = 1;
    this.drawnAt = left;
    this.drawnHour = hour;
  }
}
