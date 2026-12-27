import { Air } from "./air.ts";
import { Bar } from "./bar.ts";
import { Boards } from "./boards.ts";
import { makeDiv } from "./canvas.ts";
import type { Choices } from "./choices.ts";
import { changeDaylight } from "./daylight.ts";
import { Figures, type Homes } from "./figures.ts";
import { Floats } from "./floats.ts";
import { portraitFrame } from "./frame.ts";
import { homesOn } from "./homes.ts";
import type { Jump } from "./jump.ts";
import { Lawn } from "./lawn.ts";
import { EVENING } from "./light.ts";
import { goTo, linkedStop } from "./links.ts";
import { clamp } from "./math.ts";
import { drawMist, mistOver, type Mist } from "./mist.ts";
import { Panel, saysOf } from "./panel.ts";
import { Pick } from "./pick.ts";
import { openPictures } from "./pictures.ts";
import { placeInText, rememberedPlace, rememberPlace, samePlace } from "./place.ts";
import { Portrait } from "./portrait.ts";
import { Pulse } from "./pulse.ts";
import { buildRoute, hourAt, readable, ROUNDED, where, wordsTop, type Route } from "./route.ts";
import type { Breeze, Scene } from "./scene.ts";
import { sightsAlong } from "./sights.ts";
import { applySizes, measure, readScreen, type Screen, type Sizes } from "./sizes.ts";
import { Sky, type Area } from "./sky.ts";
import { Sprites } from "./sprites.ts";
import { Talk } from "./talk.ts";
import { Town } from "./town.ts";
import { CLOSE, Walker } from "./walker.ts";
import { around, fitWords, freeSky, linesInView, spaceWords, type Line, type Words } from "./words.ts";
import { world, type Street, type View } from "./world.ts";

/** Milliseconds between two pictures while only the wind moves, or only eyes blink. */
const WINDY = 78;
const CALM = 140;

let started = false;

/**
 * Draws the town around the words of the page. The page works without it, so it stays as it is for people who
 * save data (class `plain`), and whenever something goes wrong here.
 */
export async function startWalk() {
  if (started || document.documentElement.classList.contains("plain")) return;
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

type Version = { street: Street; town: Town; boards: Boards };

class Walk {
  private readonly root = document.documentElement;
  private readonly closed = new AbortController();
  private readonly behind = makeScene("behind");
  private readonly front = makeScene("front");
  private readonly houses = makeDiv("group", this.front);
  private readonly people = makeDiv("group", this.front);
  private readonly near = makeScene("near");
  private readonly above = makeScene("above");
  private readonly over = makeScene("over");

  private readonly sprites = new Sprites();
  private readonly sky = new Sky(this.behind, this.above);
  private readonly floats = new Floats(this.behind, this.sprites);
  private readonly portrait = new Portrait(this.near, () => this.ask(), this.closed.signal);
  private readonly lawn = new Lawn(this.near);
  private readonly air = new Air(this.near);
  private readonly figures = new Figures(this.people, this.sprites);
  private readonly bar = new Bar();
  private readonly pick = new Pick();
  private readonly talk = new Talk(this.over, () => this.ask());
  private readonly panel = new Panel((choice) => this.changed(choice), this.closed.signal);
  /** One for upright screens and one for wide ones, and which of them is showing. */
  private readonly towns = new Map<string, Version>();
  private here!: Version;
  private readonly shared = Promise.all([this.sprites.load(), this.floats.load(), this.lawn.load()]);

  private screen!: Screen;
  private sizes!: Sizes;
  private words: Words[] = [];
  private route: Route = [];
  private walker!: Walker;
  private scene!: Scene;
  private readonly calm = matchMedia("(prefers-reduced-motion: reduce)");
  private readonly pulse = new Pulse();
  private breeze: Breeze = { on: false, time: 0, next: false };
  private blown = 0;

  private on = false;
  private layouts = 0;
  private waiting = 0;
  private request = 0;
  private pause = 0;
  private last = 0;
  private busy = false;
  /** A link was pressed and the words are fading. Then the page goes there. */
  private leaving = 0;
  private jump?: Jump;

  async open() {
    this.figures.who = this.panel.choices.companion;
    await Promise.race([document.fonts.ready, wait(1500)]);
    await this.layout();
    history.scrollRestoration = "auto";
    if (scrollY < 20 && !location.hash && !this.still) this.portrait.greet(performance.now());
    const { signal } = this.closed;
    openPictures(signal);
    addEventListener("scroll", this.ask, { passive: true, signal });
    addEventListener("resize", this.resized, { signal });
    this.calm.addEventListener("change", this.ask, { signal });
    document.addEventListener("visibilitychange", this.ask, { signal });
    document.addEventListener("click", this.follow, { signal });
    document.addEventListener("focusin", this.focused, { signal });
    addEventListener("popstate", this.hurry, { signal });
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
    clearTimeout(this.pause);
    this.root.classList.remove("leap");
    for (const scene of [this.behind, this.front, this.near, this.above, this.over]) scene.remove();
    delete this.root.dataset.walk;
    this.root.classList.add("plain");
    this.root.classList.remove("night");
    for (const { section, copy } of this.words) {
      section.classList.remove("card");
      section.removeAttribute("style");
      copy.removeAttribute("style");
    }
    if (index > 0) this.words[index].section.scrollIntoView({ behavior: "instant" });
  }

  /** Someone chose something in the panel or on the first screen. */
  private changed(choice: keyof Choices) {
    if (!this.on) return;
    const { companion } = this.panel.choices;
    if (choice === "pace") void this.layout();
    if (choice === "companion") {
      this.figures.pick(companion, this.scene.cam, performance.now());
      this.talk.say(saysOf(companion));
      this.panel.sound.cry(companion);
    }
    this.ask();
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
      const town = new Town(street, this.behind, this.houses, this.near);
      known = { street, town, boards: new Boards(street, town.road) };
      known.town.show(false);
      this.towns.set(name, known);
    }
    return known;
  }

  /**
   * Someone doesn't want movement, or the device is too slow for it. Then the picture changes from place to place and
   * nobody walks.
   */
  private get still(): boolean {
    return (this.calm.matches && !this.panel.choices.walking) || this.pulse.tired > 1;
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
    const { pace } = this.panel.choices;
    const plan = { stops: view.stops, boards: at, sizes, pace };

    // First the pictures. The page stays as it is until they're there.
    const draft = buildRoute({ ...plan, heights: view.stops.map(() => 0) });
    const reading = () => (this.on ? undefined : (rememberedPlace(draft) ?? placeInText()));
    const { index } = reading() ?? where(this.route, scrollY);
    const here = this.townOf(name);
    await Promise.all([here.town.load(draft[index].cam, sizes.cols, sightsAlong(draft, sizes.tall)), this.shared]);
    if (round !== this.layouts) return;

    // From here on everything changes at once, so nobody sees a half finished page.
    const find = reading()?.find ?? samePlace(this.route, scrollY);
    this.screen = screen;
    this.sizes = sizes;
    this.here = here;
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
    this.air.resize(sizes);
    const buttons = [...document.querySelectorAll("#start .button")].map((e) => e.getBoundingClientRect().right);
    const homes = homesOn(view, sizes, Math.max(...buttons));
    this.figures.arrange(world.streets[name], homes);
    this.placePortrait(view, homes);
    this.bar.arrange();
    this.talk.arrange(this.words, this.route, world.streets[name], (cam) => here.boards.inView({ sizes, cam, lift: 0 }), sizes);
    for (const known of this.towns.values()) known.town.show(known === here);
    scrollTo({ top: find(this.route, sizes.vars.top), behavior: "instant" });
    this.walker = new Walker(this.route, pace, sizes);
    this.walker.put(scrollY);
    this.on = true;
    this.busy = false;
    this.next(performance.now());
  }

  private placePortrait({ stops: [[cam, x]] }: View, homes: Homes) {
    const { screen, sizes } = this;
    const { dot, vars } = sizes;
    const [{ copy, lines: inDots }] = this.words;
    const lines = inDots.map(([left, up, right, down]): Line => [left * dot, up * dot + vars.top0, right * dot, down * dot + vars.top0]);
    const figure = (x - cam + 10) * dot;
    const frame = portraitFrame(
      {
        ...screen,
        sizes,
        lines,
        reach: vars.top0 + copy.querySelector<HTMLElement>(".tight")!.offsetTop,
        animals: (homes.panda[0] - cam + 31) * dot,
        figure,
      },
      Object.keys(world.faces).map(Number),
    );
    this.portrait.arrange(frame, sizes, figure);
    // His elbow is a bit further to the right than the picture begins.
    this.pick.arrange({ homes, cam, sizes, lines, end: frame.left + 0.17 * frame.width });
  }

  /**
   * A link to another place. The words fade, the browser goes there, and he jumps after it. If it's close by, the
   * page just scrolls and he walks.
   */
  private follow = (event: MouseEvent) => {
    const stop = this.on && !this.still ? linkedStop(event) : null;
    if (!stop) return;
    const { from, way } = this.route[this.words.findIndex(({ section }) => section === stop)];
    const close = Math.abs(way - this.walker.way) <= CLOSE && Math.abs(from - scrollY) < innerHeight;
    if (close && !this.walker.jump && !this.leaving) return;
    event.preventDefault();
    clearTimeout(this.leaving);
    this.root.classList.add("leap");
    this.leaving = window.setTimeout(() => {
      this.leaving = 0;
      goTo(stop);
      if (this.on) this.hurry();
    }, 120);
  };

  /** Someone uses the keyboard. The words around the link have to be in place, or a house stands in front of them. */
  private focused = ({ target }: FocusEvent) => {
    const link = target as HTMLElement;
    const index = this.words.findIndex(({ section }) => section.contains(link));
    if (!this.on || index < 0 || !link.matches(":focus-visible")) return;
    // One moment later, because the browser scrolls to it too.
    requestAnimationFrame(() => {
      const { copy, height } = this.words[index];
      const { top, bottom } = link.getBoundingClientRect();
      const above = copy.getBoundingClientRect().top;
      // The portrait and the animals at the start are only there at the very top.
      const [least, most] = copy.contains(link) ? readable(this.route[index], height, top - above, bottom - above) : [0, 0];
      const to = clamp(scrollY, least, most);
      if (Math.abs(to - scrollY) > 1) scrollTo({ top: to });
    });
  };

  private hurry = () => {
    this.walker.hurry(performance.now());
    this.ask();
  };

  private ask = () => {
    if (!this.request && this.on) this.request = requestAnimationFrame(this.next);
  };

  /** Draws one picture. The next one follows at once while somebody moves, otherwise only for blinking eyes. */
  private next = (now: number) => {
    this.request = 0;
    clearTimeout(this.pause);
    if (!this.on) return;
    try {
      this.move(now);
      this.draw();
    } catch (error) {
      return this.close(error);
    }
    if (this.busy) this.ask();
    else if (!this.still && !document.hidden) this.pause = window.setTimeout(this.ask, this.breeze.on ? WINDY : CALM);
  };

  private move(now: number) {
    this.pulse.recover(now);
    const { walker, route, still } = this;
    const scroll = Math.max(0, scrollY);
    const since = now - this.last;
    const dt = this.busy ? clamp(since / 1000, 0, 0.1) : 1 / 60;
    if (this.busy && this.here.town.loaded) this.pulse.beat(since, now);
    this.last = now;
    this.blow(now);
    if (still) {
      const { index, between } = where(route, scroll);
      const place = route[between > 0.5 ? index + 1 : index];
      if (walker.way !== place.way) this.blend();
      walker.put(place.from);
    } else {
      walker.step(scroll, dt, now);
    }
    if (walker.jump !== this.jump) this.hasten(walker.jump);
    const away = this.leaving > 0 || walker.leaping(scroll, now);
    if (!away) this.root.classList.remove("leap");
    this.scene = this.look(now);
    this.figures.draw(this.scene, walker, dt, now, still);
    this.portrait.draw(walker.shrunk, walker.awake(scroll), dt, now, still);
    const walking = !still && (this.figures.busy || walker.quiet(now) < 200 || !walker.arrived(scroll));
    this.busy = walking || this.portrait.busy;
  }

  private blow(now: number) {
    const { on: was, time } = this.breeze;
    const on = this.panel.choices.wind && !this.still && this.pulse.tired === 0;
    const next = on !== was || (on && now - this.blown >= WINDY);
    const passed = on && was && next ? clamp((now - this.blown) / 1000, 0, 0.1) : 0;
    if (next) this.blown = now;
    this.breeze = { on, time: time + passed, next };
  }

  /** Nothing flies in front of words, pictures or his face. */
  private quietPlaces = (): Line[] => {
    const { words, route, sizes, scene, walker } = this;
    const lines = linesInView(words, route, Math.max(0, scrollY), sizes);
    return [...lines, ...this.here.boards.inView(scene), ...this.portrait.face(walker.shrunk)];
  };

  /** In the first seconds the place he jumps to may not be loaded yet. Then it's the next one. */
  private hasten(jump?: Jump) {
    this.jump = jump;
    if (!jump) return;
    const { route, sizes } = this;
    this.here.town.load(this.walker.end.cam, sizes.cols, sightsAlong(route, sizes.tall)).catch(() => {});
  }

  /** For the tests: everybody has arrived. */
  idle(): boolean {
    return this.on && !this.busy && this.walker.arrived(Math.max(0, scrollY));
  }

  private look(now: number): Scene {
    const hour = Math.round(hourAt(this.walker.at) * 48) / 48;
    if (hour !== this.scene?.hour) changeDaylight(hour);
    return { sizes: this.sizes, cam: this.walker.at.cam, hour, lift: this.walker.jump?.lift ?? 0, time: now / 1000, breeze: this.breeze };
  }

  /** Softens the change from one place to the next when nobody walks there. */
  private blend() {
    for (const scene of [this.behind, this.front, this.near]) scene.animate([{ opacity: 0.15 }, { opacity: 1 }], 220);
  }

  private draw() {
    const { sizes, scene, here } = this;
    this.sky.draw(scene.hour);
    this.floats.draw(scene);
    here.town.draw(scene, world.views[sizes.layout].shift);
    here.boards.draw(scene.cam, sizes.cols);
    drawMist(this.houses, this.mist(), sizes.dot);
    this.lawn.draw(scene);
    this.air.draw(scene, this.quietPlaces);
    this.drawControls();
  }

  /** Someone scrolled so fast that the words are in place before he is. */
  private mist(): Mist | undefined {
    const { route, words, walker, sizes, scene, here } = this;
    const scroll = Math.max(0, scrollY);
    const { index, between } = where(route, scroll);
    if (index === 0 || between > 0 || words[index].card || walker.jump) return undefined;
    const top = wordsTop(route[index], sizes.vars.top, scroll) / sizes.dot;
    const lines = words[index].lines.map(([left, up, right, down]): Line => [left, up + top, right, down + top]);
    return mistOver(lines, (cam) => freeSky(here.street.skyline, sizes, cam), scene.cam, route[index].cam);
  }

  /** What stands on top of the town: his head in the bar, the choice at the start, and the bubbles. */
  private drawControls() {
    const { walker, figures, scene, talk } = this;
    const { at, jump, shrunk } = walker;
    this.bar.draw(at.index + at.between, jump);
    this.pick.draw(figures.who, shrunk < 0.2 && !jump, !talk.crying);
    talk.draw(scene, this.restingStop(), figures.who, figures.pet);
  }

  /** The stop where he has arrived and its words are in place, or -1. */
  private restingStop(): number {
    const { route, walker, still, leaving } = this;
    const scroll = Math.max(0, scrollY);
    const { index, between } = where(route, scroll);
    const { from, over } = route[index];
    const resting = between === 0 && !leaving && walker.arrived(still ? from : scroll) && scroll > from + over - ROUNDED;
    return resting ? index : -1;
  }
}

/** The part of the screen where light words stand in the evening. */
function eveningWords(words: Words[], route: Route, { vars: { top }, dot }: Sizes): Area {
  const [left, up, right, down] = around(words.filter((_, i) => route[i].hour > EVENING).flatMap(({ lines }) => lines));
  return [left - 5, up + top / dot - 5, right + 5, down + top / dot + 5];
}
