import { Boards } from "./boards.ts";
import { makeDiv } from "./canvas.ts";
import { Floats } from "./floats.ts";
import { Lawn } from "./lawn.ts";
import { css, EVENING, HOURS, split } from "./light.ts";
import { mix } from "./math.ts";
import { placeInText, rememberedPlace, rememberPlace, samePlace } from "./place.ts";
import { aim, buildRoute, hourAt, spot, where, type Pace, type Route } from "./route.ts";
import type { Scene } from "./scene.ts";
import { applySizes, measure, readScreen, type Screen, type Sizes } from "./sizes.ts";
import { Sky, skyColor, type Area } from "./sky.ts";
import { Sprites } from "./sprites.ts";
import { Town, type Sight } from "./town.ts";
import { around, fitWords, spaceWords, type Words } from "./words.ts";
import { world } from "./world.ts";

let started = false;

/**
 * Draws the town around the words of the page. The page works without it, so it stays as it is for people who
 * save data, and whenever something goes wrong here.
 */
export async function startWalk() {
  const { connection } = navigator as Navigator & { connection?: { saveData?: boolean } };
  if (started || connection?.saveData) return;
  started = true;
  const walk = new Walk();
  if (process.env.NEXT_PUBLIC_WALK_TEST) Object.assign(window, { walk });
  await walk.open();
}

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

const makeScene = (name: string) => {
  const scene = makeDiv(`scene ${name}`, document.body);
  scene.setAttribute("aria-hidden", "true");
  return scene;
};

class Walk {
  private readonly root = document.documentElement;
  private readonly behind = makeScene("behind");
  private readonly front = makeScene("front");
  private readonly near = makeScene("near");
  private readonly above = makeScene("above");

  private readonly sprites = new Sprites();
  private readonly sky = new Sky(this.behind, this.above);
  private readonly floats = new Floats(this.behind, this.sprites);
  private readonly lawn = new Lawn(this.near);
  private readonly towns = new Map<string, { town: Town; boards: Boards }>();
  private readonly shared = Promise.all([this.sprites.load(), this.floats.load(), this.lawn.load()]);

  private screen!: Screen;
  private sizes!: Sizes;
  private words: Words[] = [];
  private route: Route = [];
  private scene!: Scene;
  private pace: Pace = "medium";

  private on = false;
  private layouts = 0;
  private waiting = 0;
  private request = 0;
  private readonly closed = new AbortController();

  async open() {
    await Promise.race([document.fonts.ready, wait(1500)]);
    await this.layout();
    history.scrollRestoration = "auto";
    const { signal } = this.closed;
    addEventListener("scroll", this.ask, { passive: true, signal });
    addEventListener("resize", this.resized, { signal });
    addEventListener("pagehide", () => this.on && rememberPlace(this.route, scrollY), { signal });
    // The words can change too: a browser translates them, or someone enlarges only the text.
    const watch = new ResizeObserver(() => {
      if (this.words.some(({ copy, height }) => Math.abs(copy.offsetHeight - height) > 2)) this.layoutSoon();
    });
    for (const { copy } of this.words) watch.observe(copy);
    signal.addEventListener("abort", () => watch.disconnect());
  }

  /** Something went wrong. The page goes on without the town, at the same stop. */
  private close(reason: unknown) {
    if (this.closed.signal.aborted) return;
    console.warn("The page goes on without the town.", reason);
    const { index } = this.on ? where(this.route, scrollY) : { index: 0 };
    this.on = false;
    this.layouts++;
    this.closed.abort();
    clearTimeout(this.waiting);
    for (const scene of [this.behind, this.front, this.near, this.above]) scene.remove();
    delete this.root.dataset.walk;
    this.root.classList.remove("night");
    for (const { section, copy } of this.words) {
      section.classList.remove("card");
      section.removeAttribute("style");
      copy.removeAttribute("style");
    }
    if (index > 0) this.words[index].section.scrollIntoView({ behavior: "instant" });
  }

  /** The address bar of a phone sliding away is no reason to move anything, so only real changes count. */
  private resized = () => {
    const { width, small, dpr } = readScreen();
    if (width !== this.screen.width || Math.abs(small - this.screen.small) > 1 || dpr !== this.screen.dpr) {
      this.layoutSoon();
    }
  };

  private layoutSoon() {
    clearTimeout(this.waiting);
    this.waiting = window.setTimeout(() => this.layout(), 120);
  }

  private townOf(name: "phone" | "wide") {
    let known = this.towns.get(name);
    if (!known) {
      const street = world.streets[name];
      const town = new Town(street, this.behind, this.front, this.near);
      known = { town, boards: new Boards(street, town.road) };
      known.town.show(false);
      this.towns.set(name, known);
    }
    return known;
  }

  /** Works out everything that depends on the size of the screen, and keeps the place someone is reading. */
  private async layout() {
    try {
      await this.arrange(++this.layouts);
    } catch (error) {
      this.close(error);
    }
  }

  private async arrange(round: number) {
    const screen = readScreen();
    const sizes = measure(screen);
    const view = world.views[sizes.layout];
    const name = sizes.layout === "phone" ? "phone" : "wide";
    const { boards: at, skyline } = world.streets[name];
    const plan = { stops: view.stops, boards: at, sizes, pace: this.pace };

    // First the pictures. The page stays as it is until they're there.
    const draft = buildRoute({ ...plan, heights: view.stops.map(() => 0) });
    const reading = () => (this.on ? undefined : (rememberedPlace(draft) ?? placeInText()));
    const { index } = reading() ?? where(this.route, scrollY);
    const { town } = this.townOf(name);
    await Promise.all([town.load(draft[index].cam, sizes.cols, sightsAlong(draft, sizes.tall)), this.shared]);
    if (round !== this.layouts) return;

    // From here on everything changes at once, so nobody sees a half finished page.
    const find = reading()?.find ?? samePlace(this.route, scrollY);
    this.screen = screen;
    this.sizes = sizes;
    applySizes(sizes);
    this.root.dataset.walk = "on";
    this.words = fitWords(sizes, draft.map(({ cam }) => cam), skyline);
    this.route = buildRoute({
      ...plan,
      heights: this.words.map(({ height }) => height),
      over: this.words.map(({ over }) => over),
      cards: this.words.map(({ card }) => card),
      room: sizes.flat ? this.words[1].copy.getBoundingClientRect().right / sizes.dot + 52 : 0,
    });
    spaceWords(this.words, this.route, sizes);
    this.sky.build(sizes, eveningWords(this.words, this.route, sizes));
    this.floats.arrange(view, this.route, this.words, sizes);
    this.lawn.resize(sizes.cols);
    for (const [key, known] of this.towns) known.town.show(key === name);
    scrollTo({ top: find(this.route, sizes.vars.top), behavior: "instant" });
    this.on = true;
    this.draw(performance.now());
  }

  private ask = () => {
    if (!this.request && this.on) this.request = requestAnimationFrame(this.next);
  };

  private next = (now: number) => {
    this.request = 0;
    if (!this.on) return;
    try {
      this.draw(now);
    } catch (error) {
      this.close(error);
    }
  };

  private draw(now: number) {
    const { route, sizes } = this;
    const at = spot(route, aim(route, Math.max(0, scrollY)), sizes.tall);
    const hour = Math.round(hourAt(at) * 48) / 48;
    this.changeLight(hour);
    this.scene = { sizes, cam: at.cam, hour, lift: 0, time: now / 1000 };

    const { town, boards } = this.townOf(sizes.layout === "phone" ? "phone" : "wide");
    this.sky.draw(hour);
    this.floats.draw(this.scene);
    town.draw(this.scene, world.views[sizes.layout].shift);
    boards.draw(at.cam, sizes.cols);
    this.lawn.draw(this.scene);
  }

  /** What isn't a drawing changes with the day too: the colour of the words, and the browser's own bar on phones. */
  private changeLight(hour: number) {
    if (hour === this.scene?.hour) return;
    this.root.classList.toggle("night", hour > EVENING);
    const [index, next] = split(hour);
    const [now, soon] = [index, index + 1].map((h) => skyColor(HOURS[h].sky, 0.03));
    const bar = document.querySelector<HTMLMetaElement>("meta[name=theme-color]");
    if (bar) bar.content = css(now.map((v, i) => mix(v, soon[i], next)));
  }
}

/** Everything that passes by on the way, so each picture is only coloured for the hours it's seen in. */
function sightsAlong(route: Route, tall: boolean): Sight[] {
  const sights: Sight[] = [];
  const end = route.at(-1)!.way;
  for (let way = 0; way <= end + 12; way += 12) {
    const at = spot(route, Math.min(way, end), tall);
    sights.push({ cam: at.cam, hour: hourAt(at) });
  }
  return sights;
}

/** The part of the screen where light words stand in the evening. */
function eveningWords(words: Words[], route: Route, { vars: { top }, dot }: Sizes): Area {
  const [left, up, right, down] = around(words.filter((_, i) => route[i].hour > EVENING).flatMap(({ lines }) => lines));
  return [left - 5, up + top / dot - 5, right + 5, down + top / dot + 5];
}
