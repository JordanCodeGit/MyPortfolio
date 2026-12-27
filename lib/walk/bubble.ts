import { clamp } from "./math.ts";
import type { Line } from "./words.ts";

/** Where boxes with words stand on top of the town. Everything in pixels of the screen. */

type Size = { width: number; height: number };
/** The part of the screen a bubble may use, and how long its tip is at least. */
type Room = { left: number; right: number; top: number; tip: number };

/** The tip of a bubble keeps away from the corners, and a bubble keeps away from words and pictures. */
const CORNER = 12;
const APART = 7;

const touch = ([left, top, right, bottom]: Line, other: Line) =>
  left - APART < other[2] && right + APART > other[0] && top - APART < other[3] && bottom + APART > other[1];

/**
 * Above somebody's head, and if words or pictures are in the way, a bit to the side or higher up with a longer tip.
 * `tail`: how far from its left edge the tip is, `reach`: how long it is. Nothing if there's no free place.
 */
export function bubbleAt({ width, height }: Size, head: { x: number; y: number }, room: Room, taken: Line[]) {
  const starts = [width * 0.3, CORNER * 2, width - CORNER * 2];
  const lefts = starts.map((before) => clamp(head.x - before, room.left, room.right - width));
  for (let bottom = head.y - room.tip; bottom - height >= room.top; bottom -= 3) {
    const top = bottom - height;
    const left = lefts.find((from) => !taken.some((box) => touch([from, top, from + width, bottom], box)));
    if (left !== undefined) return { left, top, tail: clamp(head.x - left, CORNER, width - CORNER), reach: head.y - bottom };
  }
  return undefined;
}

/** The question on the first screen: above the animals, and next to whatever is already there. */
export function questionAt(
  { width, height }: Size,
  { left, bottom, end, lines }: { left: number; bottom: number; end: number; lines: Line[] },
): { left: number; top: number } | undefined {
  const top = bottom - height;
  const beside = lines.filter(([, up, , down]) => down + APART > top && up - APART < bottom);
  const from = Math.max(left, ...beside.map(([, , right]) => right + 2 * APART));
  return from + width <= end ? { left: from, top } : undefined;
}
