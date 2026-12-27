import type { Homes } from "./figures.ts";
import { clamp } from "./math.ts";
import type { Sizes } from "./sizes.ts";
import type { View } from "./world.ts";

/** From the middle of one animal to the next, so there's room for their names and for a finger. In pixels. */
const APART = 52;

/**
 * Where the animals wait. Upright the drawing has a place for them. Otherwise they stand right of the buttons, and in
 * a narrow window a bit closer to them, so the portrait fits next to the animals. `buttons`: where they end, in pixels.
 */
export function homesOn({ homes }: View, { tall, flat, dot, cols, rows }: Sizes, buttons: number): Homes {
  if (tall) return homes;
  const { owy, fluffy, panda } = homes;
  const apart = Math.max(flat ? 33 : 35, Math.ceil(APART / dot));
  const row = (first: number): Homes => ({
    owy: [first, owy[1]],
    fluffy: [first - 4 + apart, fluffy[1]],
    panda: [first - 2 + 2 * apart, panda[1]],
  });
  // Where the dots are small, the button for the owl is wider than the owl.
  const least = Math.ceil(buttons / dot + Math.max(10 / dot, (APART / 2 + 4) / dot - 11));
  if (flat) return row(Math.max(least, owy[0] - 4));
  const elbow = cols - 0.42 * rows - 26 / dot; // of a portrait in full size at the right edge
  const over = row(owy[0]).panda[0] + 31 - elbow;
  return row(Math.max(least, owy[0] - Math.round(clamp(over, 0, owy[0]))));
}
