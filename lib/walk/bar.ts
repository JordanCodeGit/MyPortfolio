import { Layer } from "./canvas.ts";
import type { Jump } from "./jump.ts";
import { currentPlace, headAt, squares, type Square } from "./marks.ts";

/** How high his head hops during a jump, in pixels. */
const HOP = 14;

/** His head on the dotted line at the top shows how far he has come. */
export class Bar {
  private readonly head = new Layer(document.querySelector<HTMLElement>(".bar .head")!);
  private readonly places = [...document.querySelectorAll<HTMLElement>(".places li")];
  private readonly links = this.places.map((place) => place.querySelector("a")!);
  /** The stop every link leads to. */
  private readonly stops: number[];
  private line: Square[] = [];
  private half = 0;
  private top = 0;
  private current = -1;

  constructor() {
    const ids = [...document.querySelectorAll(".stop")].map(({ id }) => `#${id}`);
    this.stops = this.links.map((link) => ids.indexOf(link.getAttribute("href")!));
  }

  /** Finds the squares again after the bar has changed. */
  arrange() {
    const { left, top } = document.querySelector(".bar")!.getBoundingClientRect();
    const { width, height } = this.head.element.getBoundingClientRect();
    const [first] = this.places;
    const apart = parseFloat(getComputedStyle(first.parentElement!).getPropertyValue("--apart"));
    const words = this.places.map((place, i) => {
      const box = place.getBoundingClientRect();
      return { stop: this.stops[i], x: box.left + box.width / 2 - left, squares: place.matches(".three") ? 3 : 1 };
    });
    this.line = squares(words, apart);
    const square = getComputedStyle(first, "::after");
    const middle = first.getBoundingClientRect().top - top + parseFloat(square.top) + parseFloat(square.height) / 2;
    this.half = width / 2;
    this.top = middle - height / 2;
  }

  /** `at` 2.5: he's halfway between the third and the fourth stop. */
  draw(at: number, jump?: Jump) {
    const p = jump?.progress() ?? 0;
    const sharp = (v: number) => Math.round(v * devicePixelRatio) / devicePixelRatio;
    this.head.show(at > 0.02);
    this.head.move(sharp(headAt(this.line, at) - this.half), sharp(this.top - HOP * 4 * p * (1 - p)), 1);

    const place = currentPlace(this.stops, Math.floor(at + 0.15));
    if (place === this.current) return;
    this.links[this.current]?.removeAttribute("aria-current");
    this.links[place]?.setAttribute("aria-current", "true");
    this.current = place;
  }
}
