import assert from "node:assert/strict";
import { test } from "node:test";
import { bubbleAt, questionAt } from "../lib/walk/bubble.ts";
import type { Line } from "../lib/walk/words.ts";

const phone = { left: 20, right: 374, top: 100, tip: 8 };
const small = { width: 212, height: 90 };

test("a bubble stands above his head, inside the screen, and points at him", () => {
  for (const x of [30, 90, 200, 340, 370]) {
    const { left, top, tail, reach } = bubbleAt(small, { x, y: 480 }, phone, [])!;
    assert.equal(top + 90 + reach, 480);
    assert.equal(reach, 8);
    assert.ok(left >= phone.left && left + 212 <= phone.right, `${x}: ${left}`);
    assert.ok(tail >= 8 && tail <= 212 - 8, `${x}: ${tail}`);
    if (x > 40 && x < 350) assert.ok(Math.abs(left + tail - x) < 1, `${x}: ${left + tail}`);
  }
});

test("it moves aside for a picture next to him", () => {
  const screen: Line = [848, 400, 1141, 590];
  const { left, tail, reach } = bubbleAt({ width: 320, height: 108 }, { x: 1187, y: 696 }, { ...phone, right: 1600 }, [screen])!;
  assert.ok(left > 1141, `${left}`);
  assert.equal(left + tail, 1187);
  assert.equal(reach, 8);
});

test("without room beside the picture it goes above it, with a longer tip", () => {
  const words: Line = [20, 104, 360, 270];
  const screen: Line = [55, 400, 258, 530];
  const { top, reach } = bubbleAt({ width: 300, height: 85 }, { x: 290, y: 508 }, phone, [words, screen])!;
  assert.ok(top > 270 && top + 85 < 400, `${top}`);
  assert.equal(top + 85 + reach, 508);
});

test("it never covers words", () => {
  const words: Line = [20, 104, 360, 380];
  const screen: Line = [55, 400, 258, 530];
  assert.equal(bubbleAt({ width: 300, height: 85 }, { x: 290, y: 508 }, phone, [words, screen]), undefined);
});

const question = { width: 128, height: 52 };
/** A title, a sentence, and a row of buttons that ends at this height. */
const words = (low: number): Line[] => [
  [20, 100, 330, 280],
  [20, 300, 360, 340],
  [20, low - 50, 240, low],
];

test("the question stands above the animals", () => {
  assert.deepEqual(questionAt(question, { left: 14, bottom: 470, end: 1000, lines: words(400) }), { left: 14, top: 418 });
});

test("if the buttons are at the same height, it moves to their right", () => {
  const room = { bottom: 470, end: 1000, lines: words(430) };
  assert.deepEqual(questionAt(question, { ...room, left: 14 }), { left: 254, top: 418 });
  assert.deepEqual(questionAt(question, { ...room, left: 300 }), { left: 300, top: 418 });
});

test("without room it stays away, because the names below the animals say enough", () => {
  assert.equal(questionAt(question, { left: 14, bottom: 470, end: 370, lines: words(430) }), undefined);
});
