import assert from "node:assert/strict";
import { test } from "node:test";
import { STOPS } from "../lib/content.ts";
import { measure } from "../lib/walk/sizes.ts";
import { freeSky, tooLow, upTo, type Line } from "../lib/walk/words.ts";
import world from "../lib/walk/world.json" with { type: "json" };

const phone = measure({ width: 394, small: 674, large: 786, dpr: 3.25, notch: 0 });
const laptop = measure({ width: 1366, small: 633, large: 633, dpr: 1, notch: 0 });

test("words may go down to the hills, but not in front of a roof", () => {
  const stop = STOPS.indexOf("logicheck");
  for (const [sizes, street, hills] of [
    [phone, world.streets.phone, 150],
    [laptop, world.streets.wide, 190],
  ] as const) {
    const [cam] = world.views[sizes.layout].stops[stop];
    const free = freeSky(street.skyline, sizes, cam);
    const coffee = Math.min(...Array.from({ length: sizes.cols / 8 }, (_, i) => free(i * 8, i * 8)));
    assert.equal(free(10, 30), sizes.down + hills, "beside the coffee shop");
    assert.ok(coffee < sizes.down + 130, `above its roof: ${coffee - sizes.down}`);
    assert.equal(free(10, sizes.cols), coffee, "a long line stops above the roof too");
  }
});

const lines: Line[] = [
  [10, -2, 60, 20],
  [10, 26, 90, 36],
  [10, 38, 50, 48],
  [10, 50, 90, 60],
];

test("only the line that stands in front of something moves the words", () => {
  const free = (_: number, right: number) => (right > 80 ? 45 : 70);
  assert.equal(tooLow(lines, free), 15); // the last line: 60 instead of 45
  assert.equal(tooLow(lines.slice(0, 3), free), 0);
});

test("words that scroll by first stop where something begins", () => {
  const begins = [26, 38, 50];
  assert.equal(upTo(begins, 0), 0);
  assert.equal(upTo(begins, 15), 26);
  assert.equal(upTo(begins, 27), 38);
  assert.equal(upTo(begins, 55), 55, "after the last one");
});
