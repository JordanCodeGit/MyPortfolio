import assert from "node:assert/strict";
import { test } from "node:test";
import type { Dots } from "../lib/walk/dots.ts";
import { shine } from "../lib/walk/lanterns.ts";
import type { Street } from "../lib/walk/world.ts";

/** A wall in one colour, with sky above row 12. */
const wall = (width: number, color: number[]): Dots => {
  const dots = { width, height: 40, data: new Uint8ClampedArray(width * 40 * 4) };
  for (let i = 12 * width; i < 40 * width; i++) dots.data.set([...color, 255], i * 4);
  return dots;
};
const DAY = [200, 100, 50];
const EVENING = [40, 40, 90];
const lantern: Pick<Street, "lights" | "glow"> = { lights: [[32, 24, 14, 1]], glow: [[32, 6, 10, 0.6, 0]] };

/** A piece of the street that begins `left` dots further along. Tells the colour of every dot. */
const lit = (width: number, left = 0) => {
  const evening = wall(width, EVENING);
  shine(evening, wall(width, DAY), left, 0, lantern);
  return (x: number, y: number) => [...evening.data.slice((y * width + x) * 4, (y * width + x + 1) * 4)];
};

test("under a lantern the colours of the day come back, a bit warmer, and further away it stays evening", () => {
  const at = lit(64);
  assert.deepEqual(at(32, 24), [208, 89, 32, 255], "right under it");
  assert.deepEqual(at(32 + 15, 24), [...EVENING, 255], "outside its light");
  assert.deepEqual(at(2, 38), [...EVENING, 255], "far away");
});

test("the light fades in a few steps, like something drawn", () => {
  const at = lit(64);
  const reds = new Set(Array.from({ length: 64 }, (_, x) => at(x, 24)[0]));
  assert.ok(reds.size > 3 && reds.size <= 7, `${reds.size} steps`);
});

test("the empty air around the lamp glows, but not further away and not on the wall", () => {
  const at = lit(64);
  const [red, green, blue, alpha] = at(32, 6);
  assert.deepEqual([red, green, blue], [255, 170, 96]);
  assert.ok(alpha > 100 && alpha < 200, `${alpha}`);
  assert.equal(at(32 + 11, 6)[3], 0);
  assert.equal(at(32, 13)[3], 255);
});

test("a lantern between two pieces of the street lights both of them, without a seam", () => {
  const [whole, left, right] = [lit(64), lit(32), lit(32, 32)];
  for (let y = 0; y < 40; y++) {
    for (let x = 0; x < 64; x++) assert.deepEqual(x < 32 ? left(x, y) : right(x - 32, y), whole(x, y), `${x}, ${y}`);
  }
});
