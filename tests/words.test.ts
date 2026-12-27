import assert from "node:assert/strict";
import { test } from "node:test";
import { STOPS } from "../lib/content.ts";
import { measure } from "../lib/walk/sizes.ts";
import { HIDDEN, type Place } from "../lib/walk/route.ts";
import { freeSky, linesInView, tooLow, upTo, type Line, type Words } from "../lib/walk/words.ts";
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

test("the wind knows which lines are on the screen and where they are", () => {
  const { dot, vars } = phone;
  const words = (card = false) => ({ card, lines, height: 62 * dot, over: 0 }) as unknown as Words;
  const place = (from: number) => ({ from, to: from + 200, over: 0 }) as Place;
  const route = [place(0), place(1500), place(3000)];
  const seen = (scroll: number, card = false) => linesInView([words(), words(card), words()], route, scroll, phone);
  const at = (top: number) => lines.map(([left, up, right, down]) => [left, up + top, right, down + top]);

  assert.deepEqual(seen(0), at(vars.top0 / dot), "the first words, before anyone scrolls");
  assert.deepEqual(seen(1500), at(vars.top / dot), "words at rest");
  assert.deepEqual(seen(1600), at(vars.top / dot), "still at rest");
  assert.deepEqual(seen(1500 - 100), at((vars.top + 100) / dot), "words that come up");
  assert.deepEqual(seen(1700 + 50), at((vars.top - 50) / dot), "words that leave");
  assert.deepEqual(seen(2300), [], "nobody there on the way");
  assert.deepEqual(seen(1500, true), [], "a paper card stands in front of the leaves anyway");
  const trees = phone.down + HIDDEN;
  assert.deepEqual(seen(1500 + vars.top - (trees + 1) * dot), [], "words that wait behind the trees");
  const [first, ...more] = seen(1500 + vars.top - (trees - 10) * dot);
  assert.ok(first[3] <= trees && more.length === 0, "the first line looks over the trees");
});
