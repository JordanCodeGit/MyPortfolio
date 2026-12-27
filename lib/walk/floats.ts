import { Layer, loadPicture, makeSheet, sizeInDots } from "./canvas.ts";
import { findFreeSpots, type Floating, type SkyView } from "./clouds.ts";
import { HOURS, split } from "./light.ts";
import { clamp } from "./math.ts";
import type { Route } from "./route.ts";
import type { Scene } from "./scene.ts";
import type { Sizes } from "./sizes.ts";
import type { Sprites } from "./sprites.ts";
import { Strip } from "./strip.ts";
import { around, type Words } from "./words.ts";
import { world, type Color, type View } from "./world.ts";

const { speeds, cloudKinds } = world;
const CLOUD_WIDTH = 120;
/** Pictures wider than this are cut, because old phones can't show them. */
const LONGEST = 1024;

/** The stops where the kite, the birds and the moon belong. */
const KITE = 5;
const BIRDS = 7;
const MOON = 13;

type Spot = { x: number; y: number };

/** The clouds, the kite above the shop, the birds in the golden hour and the moon at the end. */
export class Floats {
  private readonly clouds: Strip;
  private readonly kite = new Layer(makeSheet(1, 1).canvas);
  private readonly birds = [0, 1].map(() => new Layer(makeSheet(1, 1).canvas));
  private readonly moon = new Layer(makeSheet(1, 1).canvas);
  private readonly sprites: Sprites;
  /** Clouds in plain red, green and blue. Every hour has its own three colours for them. */
  private plain?: ImageData;
  private painted: (HTMLCanvasElement | undefined)[] = [];

  private spots: { kite?: Spot; birds?: Spot; moon?: Spot } = {};
  private cams: number[] = [];

  constructor(parent: HTMLElement, sprites: Sprites) {
    this.clouds = new Strip(parent, speeds.clouds, 0.5);
    this.sprites = sprites;
    for (const { element } of [this.moon, this.kite, ...this.birds]) parent.append(element);
  }

  async load() {
    try {
      const picture = await loadPicture("clouds");
      const { ink } = makeSheet(picture.width, picture.height, true);
      ink.drawImage(picture, 0, 0);
      this.plain = ink.getImageData(0, 0, picture.width, picture.height);
    } catch {
      // A blue sky is fine too.
    }
  }

  /** Gives everything a free piece of sky, away from the words at every stop. */
  arrange(view: View, route: Route, words: Words[], sizes: Sizes) {
    const { tall, rows, cols, dot, down, strip, vars } = sizes;
    this.cams = route.map(({ cam }) => cam);
    const views = route.map(({ cam }, i): SkyView => {
      const top = (i === 0 ? vars.top0 : vars.top) / dot;
      const boxes = words[i].blocks.map(([a, b, c, d]): SkyView["words"][number] => [a, b + top, c, d + top]);
      return { cam, words: tall ? boxes : boxes.length ? [around(boxes)] : [] };
    });
    const room = { cols, top: strip + 2, bottom: down + 118 };
    // They were placed for a high screen. On a lower one they come down by a part of the difference.
    const higher = tall ? Math.max(0, 422 - rows) * 0.55 : Math.max(0, 317 - rows) * 0.5;

    const [moon] = findFreeSpots(
      [{ stop: 0, x: view.moon[0], y: view.moon[1] - higher, half: 17, above: 16, below: 16, speed: 0, whole: true }],
      [views[MOON]],
      { ...room, bottom: down + 140 },
    );
    if (moon) views[MOON].words.push([moon.x - 16, moon.y - 16, moon.x + 16, moon.y + 16]);

    const clouds = view.clouds.map(([stop, x, y, kind]): Floating => {
      const size = parseInt(kind);
      return { stop, x, y: y - higher, half: size * 2.7 + 8, above: size * 1.25, below: 5, speed: speeds.clouds };
    });
    const [kite, birds, ...free] = findFreeSpots(
      [
        { stop: KITE, x: view.kite[0], y: view.kite[1] - higher, half: 12, above: 12, below: 26, speed: speeds.kite, whole: true, string: 34 },
        { stop: BIRDS, x: view.birds[0], y: view.birds[1] - higher, half: 38, above: 10, below: 24, speed: speeds.birds },
        ...clouds,
      ],
      views,
      room,
    );
    this.spots = { kite, birds, moon };
    this.hangClouds(view, free);
    this.drawKite(kite, down + 196);
    this.drawSmall();
  }

  private hangClouds(view: View, spots: (Spot | undefined)[]) {
    this.clouds.clear();
    const placed = spots.flatMap((spot, i) => {
      const [stop, , , kind] = view.clouds[i];
      return spot ? [{ kind, x: Math.round(spot.x + speeds.clouds * this.cams[stop]), y: Math.round(spot.y) }] : [];
    });
    if (!placed.length || !this.plain) return;
    const first = Math.min(...placed.map(({ x }) => x)) - 66;
    const last = Math.max(...placed.map(({ x }) => x)) + 66;
    const height = Math.max(...placed.map(({ y }) => y)) + 10;
    for (let left = first; left < last; left += LONGEST) {
      const width = Math.min(LONGEST, last - left);
      this.clouds.add(left, 0, width, height, (hour) => {
        const { canvas, ink } = makeSheet(width, height);
        for (const { kind, x, y } of placed) {
          const [top, rows, base] = cloudKinds[kind];
          const at = x - CLOUD_WIDTH / 2 - left;
          ink.drawImage(this.paintClouds(hour), 0, top, CLOUD_WIDTH, rows, at, y - base, CLOUD_WIDTH, rows);
        }
        return canvas;
      });
    }
  }

  private paintClouds(hour: number): HTMLCanvasElement {
    const known = this.painted[hour];
    if (known) return known;
    const { width, height, data } = this.plain!;
    const { canvas, ink } = makeSheet(width, height);
    const image = ink.createImageData(width, height);
    const colors: Color[] = HOURS[hour].clouds;
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] === 0) continue;
      const color = colors[data[i] > 127 ? 0 : data[i + 1] > 127 ? 1 : 2];
      image.data.set(color, i);
      image.data[i + 3] = 255;
    }
    ink.putImageData(image, 0, 0);
    this.painted[hour] = canvas;
    return canvas;
  }

  /** The kite with its string, which ends behind the trees. */
  private drawKite(spot: Spot | undefined, ground: number) {
    const { element } = this.kite;
    if (!spot) return;
    const height = Math.ceil(ground + 24 - spot.y);
    element.width = 51;
    element.height = height;
    sizeInDots(element, 51, height);
    const ink = element.getContext("2d")!;
    ink.fillStyle = "#f4f1e6";
    for (let i = 0; i < 60; i++) {
      const t = i / 60;
      const y = 18 + (ground - spot.y - 8) * t + 21 * Math.sin(Math.PI * t);
      ink.fillRect(Math.round(42 - 34 * t), Math.round(y), 1, 1);
    }
    this.sprites.drawPlain(ink, "kite", 34, 0);
  }

  private drawSmall() {
    const things: [Layer<HTMLCanvasElement>, string][] = [
      [this.birds[0], "bird0"],
      [this.birds[1], "bird1"],
      [this.moon, "moon"],
    ];
    for (const [{ element }, name] of things) {
      const [width, height] = this.sprites.size(name);
      element.width = width;
      element.height = height;
      sizeInDots(element, width, height);
      this.sprites.drawPlain(element.getContext("2d")!, name, 0, 0);
    }
  }

  draw(scene: Scene) {
    const { hour, cam, lift } = scene;
    const { time } = scene.breeze;
    const { dot, cols } = scene.sizes;
    // They get dark before the rest of the sky does, because the words in front of them turn light.
    const [index, next] = split(hour);
    this.clouds.draw({ ...scene, hour: index < 2 ? hour : index + Math.min(1, next * 2.6) }, 0, Math.round(7 * Math.sin(time * 0.09)));

    const { kite, birds, moon } = this.spots;
    const place = (thing: Layer, x: number, y: number, width: number, on = true) => {
      const visible = on && this.sprites.ready && x > -width && x < cols;
      thing.show(visible);
      if (visible) thing.move(Math.round(x), Math.round(y + lift * 0.5), dot);
    };
    const seen = (spot: Spot | undefined, stop: number, speed: number) =>
      (spot?.x ?? -999) - (cam - this.cams[stop]) * speed;

    const kiteX = seen(kite, KITE, speeds.kite) + 3 * Math.sin(time * 1.1);
    place(this.kite, kiteX - 42, (kite?.y ?? 0) - 10 + 3 * Math.sin(time * 1.7), 51, !!kite);

    const birdX = seen(birds, BIRDS, speeds.birds) + 5 * Math.sin(time * 0.2);
    const wings = Math.floor(time * 4) % 2;
    this.birds.forEach((bird, i) => place(bird, birdX - 36, (birds?.y ?? 0) - 6, 72, !!birds && i === wings));

    const risen = clamp((cam - this.cams[MOON - 1]) / (this.cams[MOON] - this.cams[MOON - 1]), 0, 1);
    place(this.moon, (moon?.x ?? 0) - 12, (moon?.y ?? 0) - 12 + 60 * (1 - risen), 25, !!moon && risen > 0);
  }
}
