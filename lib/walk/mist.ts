import { clamp } from "./math.ts";
import { around, tooLow, type Line } from "./words.ts";

/** How low words may go between two columns of the screen, see `freeSky`. */
type Free = (left: number, right: number) => number;

/** The town is pale up to this column and this row of the screen, in dots. 0: not at all, 1: as much as it gets. */
export type Mist = { right: number; bottom: number; strength: number };

/** Over so many dots the houses get their colours back. */
const LIFTING = 24;
const STEP = 4;
/** How strong their colours still are in the middle of it. */
const FAINT = 0.2;

/**
 * Someone scrolls very fast: the words are in place, but he's still on his way, and the houses he passes would cover
 * them. So the town is pale there until the last one has passed. `cam` is the view now, `rest` the one when he's there.
 */
export function mistOver(lines: Line[], skyAt: (cam: number) => Free, cam: number, rest: number): Mist | undefined {
  // On low screens some lines wait behind the houses even then.
  const free = skyAt(rest);
  const seen = lines.filter((line) => tooLow([line], free) < 0.5);
  const away = Math.abs(rest - cam);
  if (!away || !seen.length) return undefined;

  // From this far away on, nothing covers them anymore.
  const side = Math.sign(cam - rest);
  let clear = 0;
  while (clear < away + LIFTING && tooLow(seen, skyAt(rest + side * (clear + STEP))) < 0.5) clear += STEP;
  if (clear >= away + LIFTING) return undefined;

  const [, , right, bottom] = around(seen);
  return { right, bottom, strength: clamp(1 - (clear - away) / Math.min(LIFTING, clear || 1), 0, 1) };
}

export function drawMist(town: HTMLElement, mist: Mist | undefined, dot: number) {
  town.classList.toggle("misty", mist !== undefined);
  if (!mist) return;
  town.style.setProperty("--right", `${mist.right * dot}px`);
  town.style.setProperty("--bottom", `${mist.bottom * dot}px`);
  // The mask is made of two layers, so each of them lets through less than both together.
  town.style.setProperty("--thin", `${1 - Math.sqrt((1 - FAINT) * mist.strength)}`);
}
