import { bubbleAt } from "./bubble.ts";
import { Layer, makeDiv } from "./canvas.ts";
import { clamp } from "./math.ts";
import type { Route } from "./route.ts";
import type { Scene } from "./scene.ts";
import type { Sizes } from "./sizes.ts";
import { heightAt } from "./walker.ts";
import type { Line, Words } from "./words.ts";
import { world, type Companion, type Street } from "./world.ts";

/** His hair begins at this row of the drawing, and its middle is so many dots from his left side. */
const HAIR = 226;
const MIDDLE = 11;
/** A bubble gets wider (in em) until its words fit into so many lines. On a phone a narrow one hides less of the town. */
const WIDTHS = [13, 15, 17, 19, 21, 23, 25];
const LINES = { tall: 4, broad: 3 };
/** The shortest tip, in dots. */
const TIP = 4;
/** So long the sound of an animal stays, in milliseconds. */
const CRY = 1400;

type Bubble = { stop: number; box: HTMLElement; placed: boolean };
type Find = (size: { width: number; height: number }) => ReturnType<typeof bubbleAt>;

/**
 * What Jordan says at some places, and the sound of the animal someone picks. The words are copies for the eyes; the
 * ones for screen readers are in the text of the page.
 */
export class Talk {
  crying = false;
  private readonly bubbles: Bubble[];
  private readonly cry: Layer;
  private readonly changed: () => void;
  private hush = 0;

  /** `changed` is called when the animal is quiet again. */
  constructor(parent: HTMLElement, changed: () => void) {
    this.changed = changed;
    this.bubbles = [...document.querySelectorAll(".stop")].flatMap((section, stop) => {
      const said = section.querySelector(".said");
      if (!said) return [];
      const box = makeDiv("bubble box on-paper", parent);
      box.textContent = said.textContent;
      return [{ stop, box, placed: false }];
    });
    this.cry = new Layer(makeDiv("bubble cry box on-paper", parent));
  }

  /** Finds a place for every bubble where it covers neither words nor pictures. */
  arrange(words: Words[], route: Route, street: Street, boards: (cam: number) => Line[], sizes: Sizes) {
    const { dot, cols, down, vars, tall } = sizes;
    const most = tall ? LINES.tall : LINES.broad;
    const room = { left: Math.min(vars.side, 20), right: cols * dot - 14, top: vars.top, tip: TIP * dot };
    for (const bubble of this.bubbles) {
      const { cam, x, over } = route[bubble.stop];
      const { card, copy, lines } = words[bubble.stop];
      const { left, right } = copy.getBoundingClientRect();
      const top = vars.top - over;
      const taken: Line[] = card
        ? [[left, top, right, top + copy.offsetHeight]]
        : lines.map((line) => [line[0] * dot, line[1] * dot + top, line[2] * dot, line[3] * dot + top]);
      for (const picture of boards(cam)) taken.push(picture.map((v) => v * dot) as Line);
      const head = { x: (x - cam + MIDDLE) * dot, y: (down + HAIR - heightAt(street.ground, x + MIDDLE)) * dot };
      bubble.placed = this.place(bubble.box, most, room.right - room.left, (size) => bubbleAt(size, head, room, taken));
    }
  }

  /** Tries one width after the other. False if there's no free place for this bubble. */
  private place(box: HTMLElement, lines: number, widest: number, find: Find): boolean {
    const { style } = box;
    const { fontSize, lineHeight, paddingTop, paddingLeft } = getComputedStyle(box);
    const highest = parseFloat(lineHeight) * (lines + 0.5) + 2 * parseFloat(paddingTop);
    for (const [i, em] of WIDTHS.entries()) {
      const width = em * parseFloat(fontSize);
      const last = i === WIDTHS.length - 1 || width >= widest;
      style.width = `${Math.min(width, widest)}px`;
      if (box.offsetHeight > highest && !last) continue;
      // Not wider than its longest line.
      const range = document.createRange();
      range.selectNodeContents(box);
      const longest = Math.max(...[...range.getClientRects()].map((line) => line.width));
      style.width = `${Math.ceil(longest + 2 * parseFloat(paddingLeft)) + 1}px`;
      const at = find({ width: box.offsetWidth, height: box.offsetHeight });
      if (at) {
        point(box, at.tail, at.reach);
        style.left = `${at.left}px`;
        style.top = `${at.top}px`;
        return true;
      }
      if (last) break;
    }
    return false;
  }

  /** An animal was picked. */
  say(text: string) {
    const { element } = this.cry;
    element.textContent = text;
    this.crying = true;
    clearTimeout(this.hush);
    this.hush = window.setTimeout(() => {
      this.crying = false;
      element.classList.remove("on");
      this.changed();
    }, CRY);
  }

  /** `stop`: where he has arrived and can talk, or -1. `pet`: where the companion is right now. */
  draw({ sizes: { dot, cols, down }, cam }: Scene, stop: number, who: Companion, pet: { x: number; foot: number }) {
    for (const bubble of this.bubbles) {
      bubble.box.classList.toggle("on", bubble.placed && bubble.stop === stop && !this.crying);
    }
    if (!this.crying) return;
    const { element } = this.cry;
    const [, , width, height] = world.sprites[`${who}0`];
    const middle = (pet.x - cam + width / 2) * dot;
    const left = clamp(middle - element.offsetWidth / 2, 8, cols * dot - element.offsetWidth - 8);
    const reach = TIP * dot;
    this.cry.move(left, (pet.foot + down - height) * dot - reach - element.offsetHeight, 1);
    point(element, clamp(middle - left, 12, element.offsetWidth - 12), reach);
    element.classList.add("on");
  }
}

/** Tells the styles where the tip of a bubble is and how long it is. */
function point({ style }: HTMLElement, tail: number, reach: number) {
  style.setProperty("--tail", `${tail}px`);
  style.setProperty("--reach", `${reach}px`);
}
