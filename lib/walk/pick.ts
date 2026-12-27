import { questionAt } from "./bubble.ts";
import { sizeInDots } from "./canvas.ts";
import type { Homes } from "./figures.ts";
import { clamp } from "./math.ts";
import type { Sizes } from "./sizes.ts";
import type { Line } from "./words.ts";
import { world, type Companion } from "./world.ts";

/** Below the feet there's room for the name, in pixels. */
const NAME = 27;
/** At least this wide, so a finger can hit it, and not much wider than an animal. */
const [LEAST, MOST] = [44, 72];

type Plan = {
  homes: Homes;
  /** Left edge of the first view. */
  cam: number;
  sizes: Sizes;
  /** The words of the first screen, and where the portrait begins, in pixels. */
  lines: Line[];
  end: number;
};

/** The choice on the first screen: a button on every animal, the question above them, an arrow at the chosen one. */
export class Pick {
  private readonly group = document.querySelector<HTMLElement>(".pick")!;
  private readonly question = this.group.querySelector<HTMLElement>(".question")!;
  private readonly arrow = this.group.querySelector<HTMLElement>(".arrow")!;
  private readonly buttons = [...this.group.querySelectorAll("button")];
  private spots = new Map<string, { middle: number; top: number }>();
  private pointed = "";

  arrange(plan: Plan) {
    const { homes, cam, sizes } = plan;
    const { dot, down, rows } = sizes;
    const animals = this.buttons.map((button) => {
      const who = button.dataset.who as Companion;
      const [x, foot] = homes[who];
      const [, , width, height] = world.sprites[`${who}0`];
      return { button, who, middle: x - cam + width / 2, top: foot + down - height, foot: foot + down };
    });
    const bottom = Math.min(Math.max(...animals.map(({ foot }) => foot)) * dot + NAME, rows * dot - 2);
    let free = 0;
    for (const [i, { button, middle, top }] of animals.entries()) {
      // As wide as it can be without touching the next one.
      const apart = [animals[i - 1], animals[i + 1]].flatMap((other) => (other ? [Math.abs(other.middle - middle)] : []));
      const width = clamp(Math.min(2 * middle, ...apart) * dot, LEAST, MOST);
      const left = Math.max(free, middle * dot - width / 2);
      free = left + width;
      Object.assign(button.style, {
        left: `${left}px`,
        top: `${(top - 3) * dot}px`,
        width: `${width}px`,
        height: `${bottom - (top - 3) * dot}px`,
      });
    }
    this.spots = new Map(animals.map(({ who, middle, top }) => [who, { middle, top }]));
    this.pointed = "";
    this.placeQuestion(plan);
  }

  /** On one line if there's room between the words and the portrait, otherwise on two. */
  private placeQuestion({ homes, cam, sizes: { tall, flat, down, dot }, lines, end }: Plan) {
    const { question } = this;
    // Upright the sign with START stands there, so the question goes above it.
    const left = tall ? 14 : (homes.owy[0] - cam) * dot + (flat ? 0 : 24);
    const bottom = ((tall ? 210 : 213) + down) * dot;
    let at: ReturnType<typeof questionAt>;
    for (const two of [false, true]) {
      question.classList.toggle("two", two);
      at = questionAt({ width: question.offsetWidth, height: question.offsetHeight }, { left, bottom, end, lines });
      if (at) break;
    }
    question.style.visibility = at ? "visible" : "hidden";
    if (at) Object.assign(question.style, { left: `${at.left}px`, top: `${at.top}px` });
  }

  /** `here`: the animals are still in their place and wait. `quiet`: none of them is making a sound. */
  draw(who: Companion, here: boolean, quiet: boolean) {
    this.group.classList.toggle("off", !here);
    this.arrow.style.visibility = quiet ? "visible" : "hidden";
    if (this.pointed === who) return;
    this.pointed = who;
    const { middle, top } = this.spots.get(who)!;
    sizeInDots(this.arrow, 9, 6, middle - 4.5, top - 8);
  }
}
