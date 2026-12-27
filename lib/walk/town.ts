import { loadPicture } from "./canvas.ts";
import type { Hours } from "./hours.ts";
import { grade, HOURS, lightLanterns, type Depth } from "./light.ts";
import type { Scene } from "./scene.ts";
import { Strip } from "./strip.ts";
import { world, type RowName, type Street } from "./world.ts";

const { speeds } = world;

/** From back to front. `sink` is how much of a jump's drop a row follows. */
const ROWS: { name: RowName; depth: Depth; speed: number; sink: number }[] = [
  { name: "far", depth: "far", speed: speeds.far, sink: 0.36 },
  { name: "mid", depth: "middle", speed: speeds.mid, sink: 0.66 },
  { name: "tree", depth: "trees", speed: speeds.tree, sink: 0.85 },
  { name: "road", depth: "street", speed: speeds.road, sink: 1 },
  { name: "audience", depth: "street", speed: speeds.grass, sink: 1.12 },
];

/** A view on the way: where it starts, and what time it is there. */
export type Sight = { cam: number; hour: number };

type Job = { row: RowName; file: string; first: number; last: number; away: number };

const idle = () =>
  new Promise<void>((done) => {
    if ("requestIdleCallback" in window) requestIdleCallback(() => done(), { timeout: 400 });
    else setTimeout(done, 30);
  });

/** The street with everything behind it, cut into pieces that load one after the other. */
export class Town {
  private readonly street: Street;
  private readonly strips = new Map<RowName, Strip>();
  private readonly hours = new Map<string, Hours>();
  private round = 0;

  /** The rows go into three layers of the page: behind the words, in front of them, and in front of him. */
  constructor(street: Street, behind: HTMLElement, front: HTMLElement, near: HTMLElement) {
    this.street = street;
    for (const { name, speed, sink } of ROWS) {
      const parent = name === "far" ? behind : name === "audience" ? near : front;
      this.strips.set(name, new Strip(parent, speed, sink));
    }
  }

  /** The street itself, for things that stand on it. */
  get road(): HTMLElement {
    return this.strips.get("road")!.element;
  }

  /** Two layouts of the town can exist at the same time, after a phone was turned. Only one is visible. */
  show(on: boolean) {
    for (const { element } of this.strips.values()) element.style.display = on ? "" : "none";
  }

  /**
   * Loads and colours the pictures, the closest ones first. Done as soon as everything that can be seen from `cam`
   * is there; the rest follows in quiet moments. `sights` are the views along the whole way.
   */
  async load(cam: number, cols: number, sights: Sight[]) {
    const round = ++this.round;
    const jobs = ROWS.flatMap(({ name, speed }) =>
      this.street.layers[name].pieces.flatMap(([file, x, width]): Job[] => {
        const seen = sights.filter((s) => s.cam * speed < x + width + 8 && s.cam * speed + cols > x - 8);
        if (!seen.length) return [];
        const times = seen.map(({ hour }) => hour);
        const away = Math.min(...seen.map((s) => Math.abs(s.cam - cam)));
        return [{ row: name, file, first: Math.floor(Math.min(...times)), last: Math.ceil(Math.max(...times)), away }];
      }),
    );
    const close = jobs.filter(({ away }) => away < 60);
    const rest = jobs.filter(({ away }) => away >= 60).sort((a, b) => a.away - b.away);
    await Promise.all(close.map((job) => this.paint(job)));
    // A missing hill doesn't matter, but without a street there's no town.
    if (!close.some(({ row, file }) => row === "road" && this.hours.has(file))) throw new Error("no street");

    const work = async () => {
      for (let job = rest.shift(); job && round === this.round; job = rest.shift()) {
        await idle();
        await this.paint(job, false);
      }
    };
    void Promise.all([work(), work(), work()]);
  }

  /** One picture in the light of every hour it's seen in. Without it, the rest of the town stays as it is. */
  private async paint(job: Job, soon = true, again = true) {
    const { row, file, first, last } = job;
    let hours = this.hours.get(file);
    if (!hours) {
      try {
        const picture = await loadPicture(file, soon);
        hours = this.hours.get(file) ?? this.hang(row, file, picture);
      } catch {
        if (again) setTimeout(() => this.paint(job, soon, false), 3000);
        return;
      }
    }
    for (let hour = first; hour <= last; hour++) {
      if (!soon) await idle();
      hours.prepare(hour);
    }
  }

  private hang(row: RowName, file: string, picture: HTMLImageElement): Hours {
    const { top, height, pieces } = this.street.layers[row];
    const [, x, width] = pieces.find(([name]) => name === file)!;
    const { depth } = ROWS.find(({ name }) => name === row)!;
    const hours = this.strips.get(row)!.add(x, top, width, height, (hour) => {
      const light = HOURS[hour];
      const evening = row === "road" && light.lamp === 1;
      const sheet = grade(picture, light, depth, 0, evening);
      if (evening) lightLanterns(sheet, picture, x, top, this.street);
      return sheet.canvas;
    });
    this.hours.set(file, hours);
    return hours;
  }

  /** `shift` moves only the mountains, so the big one stands where it looks best. */
  draw(scene: Scene, shift: number) {
    for (const [name, strip] of this.strips) strip.draw(scene, scene.sizes.down, name === "far" ? shift : 0);
  }
}
