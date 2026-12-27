import { HIDDEN, wordsTop, type Route } from "./route.ts";
import type { Sizes } from "./sizes.ts";

/** The words are normal text of the page. This makes them fit into the sky and measures them. */

/** A line or a button, in dots, counted from the top of the words. */
export type Line = [left: number, top: number, right: number, bottom: number];

export type Words = {
  section: HTMLElement;
  copy: HTMLElement;
  /** In pixels, and how much of it doesn't fit and has to scroll by. */
  height: number;
  over: number;
  /** They stand in a paper box in front of the town, because there's too little sky. */
  card: boolean;
  lines: Line[];
  /** One box for every title, paragraph and button. */
  blocks: Line[];
};

/** The hills begin at this row of the drawing. Above it, the words have the sky for themselves. */
const HILLS = { tall: 150, broad: 190 };

/** How far down the screen words may go between two columns: to the hills, or only to a roof. */
export function freeSky(skyline: number[], { tall, down }: Sizes, cam: number) {
  const block = (x: number) => Math.max(0, Math.floor((cam + x) / 8));
  return (left: number, right: number) => {
    const roof = Math.min(...skyline.slice(block(left), block(right) + 1));
    return down + Math.min(tall ? HILLS.tall : HILLS.broad, roof - 5);
  };
}

/** How many dots the words have to move up until every line is in the free sky. */
export function tooLow(lines: Line[], free: (left: number, right: number) => number): number {
  return Math.max(0, ...lines.map(([left, , right, bottom]) => bottom - free(left, right)));
}

/** Rounds that up to where a line or an award begins, so the bar never cuts one in half. */
export function upTo(begins: number[], by: number): number {
  const later = begins.filter((top) => top >= by);
  return by > 0 && later.length ? Math.min(...later) : by;
}

/** Text in this size (0: as it is) and, with `beside`, in a column that ends before the first house. */
type Try = { size: number; line: number; beside?: boolean };

/** What to try, one after the other, until the words fit into the sky. */
function tries({ tall, big, vars, classes }: Sizes): Try[] {
  const usual = { size: 0, line: 0 };
  const smaller = { size: 0.94 * vars.text, line: 1.46 };
  const smallest = { size: 0.88 * vars.text, line: 1.42 };
  if (!tall) return [usual, smaller, smallest].flatMap((way) => [way, { ...way, beside: true }]);
  return big || classes.tiny ? [usual, smaller] : [usual, { size: 16, line: 1.46 }, { size: 15.5, line: 1.42 }];
}

/** `cams`: where the view of every stop starts. */
export function fitWords(sizes: Sizes, cams: number[], skyline: number[]): Words[] {
  const { flat, dot, rows, cols, vars, classes } = sizes;

  return [...document.querySelectorAll<HTMLElement>(".stop")].map((section, index) => {
    const copy = section.querySelector<HTMLElement>(".copy")!;
    const free = freeSky(skyline, sizes, cams[index]);
    const low = () => tooLow(measureWords(copy, dot).lines, (left, right) => free(left, right) - vars.top / dot);
    let house = vars.side / dot;
    while (house < cols && free(house, house) >= free(0, 0)) house += 8;
    const set = ({ size, line, beside }: Try) => {
      const { style } = copy;
      style.fontSize = size ? `${size}px` : "";
      style.lineHeight = size ? `${line}` : "";
      style.width = beside ? `min(100%, ${Math.floor((house - 8) * dot)}px)` : "";
    };

    set({ size: 0, line: 0 });
    section.classList.toggle("card", index > 0 && flat);
    let card = index > 0 && flat;
    let over = 0;
    if (index > 0 && !flat) {
      const enough = tries(sizes).some((way) => {
        set(way);
        return low() <= 0;
      });
      // Not enough sky for them, however small: a paper box on very low phones, or line by line.
      if (!enough) {
        set({ size: 0, line: 0 });
        card = classes.short;
        section.classList.toggle("card", card);
        over = card ? 0 : low();
      }
    }
    const { lines, blocks, begins } = measureWords(copy, dot);
    const height = copy.offsetHeight;
    if (card) over = Math.max(0, (vars.top + height + 8) / dot - rows);
    return { section, copy, height, over: Math.ceil(upTo(begins, over) * dot), card, lines, blocks };
  });
}

type Measured = Pick<Words, "lines" | "blocks"> & { begins: number[] };

function measureWords(copy: HTMLElement, dot: number): Measured {
  const { top } = copy.getBoundingClientRect();
  const toDots = (box: DOMRect): Line => [
    box.left / dot,
    (box.top - top) / dot,
    box.right / dot,
    (box.bottom - top) / dot,
  ];
  const lines: Line[] = [];
  const blocks: Line[] = [];
  const begins: number[] = [];
  for (const text of copy.querySelectorAll("h1, h2, p, li, .button")) {
    const range = document.createRange();
    range.selectNodeContents(text);
    const boxes = text.matches(".button") ? [text.getBoundingClientRect()] : [...range.getClientRects()];
    const parts = boxes.filter(({ width }) => width > 1).map(toDots);
    if (!parts.length) continue;
    lines.push(...parts);
    blocks.push(around(parts));
    // A paragraph may be cut after any line, but an award only before its first one.
    if (text.matches("p")) begins.push(...parts.map(([, y]) => y));
    else if (text.matches("li")) begins.push(parts[0][1]);
  }
  return { lines, blocks, begins };
}

/** The smallest box around all of them. */
export const around = (boxes: Line[]): Line => [
  Math.min(...boxes.map(([left]) => left)),
  Math.min(...boxes.map(([, top]) => top)),
  Math.max(...boxes.map(([, , right]) => right)),
  Math.max(...boxes.map(([, , , bottom]) => bottom)),
];

/** The lines that can be seen right now, in dots of the screen. Paper cards don't count: nothing flies over them. */
export function linesInView(words: Words[], route: Route, scroll: number, { vars, dot, down, rowsAll }: Sizes): Line[] {
  return words.flatMap(({ card, lines, height }, i) => {
    const top = (i === 0 ? vars.top0 - scroll : wordsTop(route[i], vars.top, scroll)) / dot;
    // The first words stand in front of the trees, all others wait behind them.
    const end = i === 0 ? rowsAll : down + HIDDEN;
    if (card || top > end || top + height / dot < 0) return [];
    return lines
      .map(([left, upper, right, lower]): Line => [left, upper + top, right, Math.min(lower + top, end)])
      .filter(([, upper]) => upper < end);
  });
}

/** Leaves as much room between the words as the way through the town is long. */
export function spaceWords(words: Words[], route: Route, { vars: { top }, rows, dot }: Sizes) {
  words.forEach(({ section, height, over }, i) => {
    const { style } = section;
    const { from, to } = route[i];
    const next = route[i + 1];
    if (i === 0) {
      style.height = `${next.from + top}px`;
      return;
    }
    const after = next ? next.from - to : Math.max(0, rows * dot - top);
    style.height = `${height + (to - from) - over}px`;
    style.marginBottom = `${after + over - height}px`;
    style.setProperty("--over", `${over}px`);
  });
}
