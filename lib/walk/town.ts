import { loadPicture, makeSheet } from "./canvas.ts";
import type { Hours } from "./hours.ts";
import { idle } from "./idle.ts";
import { grade, HOURS, lightLanterns, type Depth } from "./light.ts";
import type { Scene } from "./scene.ts";
import type { Sight } from "./sights.ts";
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

/** The pictures are cut into parts of this many dots, so colouring one is quick, and only what's seen gets coloured. */
const PART = 256;

/** How long to wait before asking for a missing picture again. */
const LATER = 3000;

type Part = { row: RowName; file: string; from: number; x: number; width: number };
type Job = Part & { first: number; last: number; away: number };

const nameOf = ({ file, from }: Part) => `${file} ${from}`;

/** The street with everything behind it, in pieces that load one after the other. */
export class Town {
  private readonly street: Street;
  private readonly strips = new Map<RowName, Strip>();
  private readonly pictures = new Map<string, Promise<HTMLImageElement>>();
  private readonly hours = new Map<string, Hours>();
  private round = 0;
  /** Everything along the way has been painted. */
  loaded = false;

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
    this.loaded = false;
    const jobs = ROWS.flatMap(({ name, speed }) =>
      this.partsOf(name).flatMap((part): Job[] => {
        const { x, width } = part;
        const seen = sights.filter((s) => s.cam * speed < x + width + 8 && s.cam * speed + cols > x - 8);
        if (!seen.length) return [];
        const times = seen.map(({ hour }) => hour);
        const away = Math.min(...seen.map((s) => Math.abs(s.cam - cam)));
        return [{ ...part, first: Math.floor(Math.min(...times)), last: Math.ceil(Math.max(...times)), away }];
      }),
    );
    const close = jobs.filter(({ away }) => away < 60);
    const rest = jobs.filter(({ away }) => away >= 60).sort((a, b) => a.away - b.away);
    await Promise.all(close.map((job) => this.paint(job)));
    // A missing hill doesn't matter, but without a street there's no town.
    if (!close.some((job) => job.row === "road" && this.hours.has(nameOf(job)))) throw new Error("no street");

    const work = async () => {
      for (let job = rest.shift(); job && round === this.round; job = rest.shift()) {
        await idle();
        await this.paint(job, false);
      }
    };
    void Promise.all([work(), work(), work()]).then(() => (this.loaded = round === this.round));
  }

  private partsOf(row: RowName): Part[] {
    return this.street.layers[row].pieces.flatMap(([file, left, whole]) =>
      Array.from({ length: Math.ceil(whole / PART) }, (_, i) => {
        const from = i * PART;
        return { row, file, from, x: left + from, width: Math.min(PART, whole - from) };
      }),
    );
  }

  /** Every picture is loaded only once, for all of its parts. If it doesn't come, they all wait a bit before the next try. */
  private pictureOf(file: string, soon: boolean) {
    let picture = this.pictures.get(file);
    if (!picture) {
      picture = loadPicture(file, soon);
      this.pictures.set(file, picture);
      picture.catch(() => setTimeout(() => this.pictures.delete(file), LATER));
    }
    return picture;
  }

  /** One part in the light of every hour it's seen in. Without it, the rest of the town stays as it is. */
  private async paint(job: Job, soon = true, again = true) {
    const { file, first, last } = job;
    let hours = this.hours.get(nameOf(job));
    if (!hours) {
      try {
        const picture = await this.pictureOf(file, soon);
        hours = this.hours.get(nameOf(job)) ?? this.hang(job, picture);
      } catch {
        if (again) setTimeout(() => this.paint(job, soon, false), LATER);
        return;
      }
    }
    for (let hour = first; hour <= last; hour++) {
      if (!soon) await idle();
      hours.prepare(hour);
    }
  }

  private hang(part: Part, picture: HTMLImageElement): Hours {
    const { row, from, x, width } = part;
    const { top, height } = this.street.layers[row];
    const { depth } = ROWS.find(({ name }) => name === row)!;
    const { canvas, ink } = makeSheet(width, height, true);
    ink.drawImage(picture, -from, 0);
    const hours = this.strips.get(row)!.add(x, top, width, height, (hour) => {
      const light = HOURS[hour];
      const evening = row === "road" && light.lamp === 1;
      const sheet = grade(canvas, light, depth, 0, evening);
      if (evening) lightLanterns(sheet, canvas, x, top, this.street);
      return sheet.canvas;
    });
    this.hours.set(nameOf(part), hours);
    return hours;
  }

  /** `shift` moves only the mountains, so the big one stands where it looks best. */
  draw(scene: Scene, shift: number) {
    for (const [name, strip] of this.strips) strip.draw(scene, scene.sizes.down, name === "far" ? shift : 0);
  }
}
