import assert from "node:assert/strict";
import { test } from "node:test";
import { STOPS } from "../lib/content.ts";
import { mistOver } from "../lib/walk/mist.ts";
import { measure } from "../lib/walk/sizes.ts";
import { freeSky, type Line } from "../lib/walk/words.ts";
import world from "../lib/walk/world.json" with { type: "json" };

const sizes = measure({ width: 1366, small: 633, large: 633, dpr: 1, notch: 0 });
const { stops } = world.views[sizes.layout];
const cams = ["uemkasolve-app", "logicheck"].map((id) => stops[STOPS.indexOf(id as (typeof STOPS)[number])][0]);
const skyAt = (cam: number) => freeSky(world.streets.wide.skyline, sizes, cam);

/** Three lines in the sky beside the coffee shop. The last one is lower than the billboard he passes on the way. */
const lines: Line[] = [
  [30, 60, 200, 80],
  [30, 100, 245, 112],
  [30, 180, 190, 192],
];

test("a billboard he runs past is pale where the words already are", () => {
  const [from, to] = cams;
  const way = Array.from({ length: to - from + 1 }, (_, i) => mistOver(lines, skyAt, from + i, to));
  const pale = way.filter((mist) => mist?.strength === 1);
  assert.ok(pale.length > 150, `${pale.length} dots of the way`);
  for (const mist of pale) assert.deepEqual([mist!.right, mist!.bottom], [245, 192], "as far as the words reach");

  for (const [i, mist] of way.entries()) {
    const free = skyAt(from + i);
    const covered = lines.some(([left, , right, bottom]) => bottom > free(left, right));
    if (covered) assert.equal(mist?.strength, 1, `${to - from - i} dots before he's there`);
  }
});

test("the houses get their colours back bit by bit, and he never stands there in the mist", () => {
  const [from, to] = cams;
  const strengths = Array.from({ length: to - from + 1 }, (_, i) => mistOver(lines, skyAt, from + i, to)?.strength ?? 0);
  assert.equal(strengths.at(-1), 0);
  const last = strengths.lastIndexOf(1);
  for (let i = last; i < strengths.length - 1; i++) {
    const less = strengths[i] - strengths[i + 1];
    assert.ok(less >= 0 && less < 0.25, `${i}: ${strengths[i]} to ${strengths[i + 1]}`);
  }
});

test("words that are high enough need no mist", () => {
  const [from, to] = cams;
  for (let cam = from; cam <= to; cam += 5) assert.equal(mistOver(lines.slice(0, 2), skyAt, cam, to), undefined);
});

test("a line that waits behind the houses anyway stays there", () => {
  const [from, to] = cams;
  const waiting: Line = [30, 230, 245, 242];
  const mist = mistOver([...lines, waiting], skyAt, from + 150, to);
  assert.deepEqual(mist, mistOver(lines, skyAt, from + 150, to));
  assert.equal(mistOver([waiting], skyAt, from + 150, to), undefined);
});
