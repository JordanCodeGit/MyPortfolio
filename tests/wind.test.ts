import assert from "node:assert/strict";
import { test } from "node:test";
import { fireflies, gust, LEAF, leanAt, Wind, type Field } from "../lib/walk/wind.ts";
import type { Line } from "../lib/walk/words.ts";

const phone: Field = { cols: 214, top: 140, bottom: 340 };
const lines: Line[] = [
  [11, 130, 190, 142],
  [11, 146, 150, 158],
  [11, 200, 120, 212],
];
const TICK = 1 / 12;

/** Lets the wind blow for some minutes, twelve pictures a second. */
function blow(minutes: number, boxes: Line[], look: (wind: Wind, t: number) => void, field = phone) {
  const wind = new Wind();
  for (let i = 0; i < minutes * 60 * 12; i++) {
    const t = i * TICK;
    // Now and then he walks on, and everything slides to the left.
    wind.blow(TICK, t, i % 100 < 20 ? 7 : 0, field, boxes);
    look(wind, t);
  }
}

const crosses = (x: number, y: number, size: number, [left, top, right, bottom]: Line) =>
  x < right && x + size > left && y < bottom && y + size > top;

test("no leaf and no line of wind ever crosses a word", () => {
  blow(20, lines, ({ leaves, gusts }, t) => {
    for (const { x, y, shown } of leaves) {
      if (shown > 0) assert.ok(!lines.some((line) => crosses(x, y, LEAF, line)), `leaf at ${x}, ${y} after ${t} s`);
    }
    for (const { dots } of gusts) {
      for (const [x, y] of dots) assert.ok(!lines.some((line) => crosses(x, y, 1, line)), `wind at ${x}, ${y}`);
    }
  });
});

test("there are always leaves in the air, all over the screen", () => {
  const columns = [0, 0, 0, 0];
  blow(10, [], ({ leaves }) => {
    const seen = leaves.filter(({ x, shown }) => shown > 0 && x > 0 && x < phone.cols);
    assert.ok(seen.length >= 4, `${seen.length}`);
    for (const { x } of seen) columns[Math.floor((x / phone.cols) * 4)]++;
  });
  assert.ok(Math.min(...columns) > Math.max(...columns) * 0.6, columns.join(", "));
});

test("leaves stay between the sky and the grass", () => {
  blow(10, [], ({ leaves }) => {
    for (const { y } of leaves) assert.ok(y > phone.top - 24 && y < phone.bottom + 10, `${y}`);
  });
});

test("a leaf that comes to a word disappears softly", () => {
  const steps = new Set<number>();
  blow(5, lines, ({ leaves }) => leaves.forEach(({ shown }) => steps.add(shown)));
  assert.ok(steps.size >= 3, [...steps].join(", "));
});

test("now and then there's a gust, but most of the time only a breeze", () => {
  let strong = 0;
  let pause = 0;
  let longest = 0;
  for (let t = 0; t < 1200; t += TICK) {
    if (gust(t) > 0.5) {
      strong++;
      pause = 0;
    }
    pause += TICK;
    longest = Math.max(longest, pause);
  }
  assert.ok(strong / (1200 * 12) > 0.04 && strong / (1200 * 12) < 0.3, `${strong}`);
  assert.ok(longest < 30, `${longest} s without one`);
});

test("lines of wind come and go quickly, on every screen", () => {
  for (const cols of [214, 420, 840]) {
    let pictures = 0;
    let longest = 0;
    let time = 0;
    const look = ({ gusts }: Wind) => {
      const seen = gusts.some(({ dots }) => dots.some(([x]) => x >= 0 && x < cols));
      time = seen ? time + TICK : 0;
      longest = Math.max(longest, time);
      if (seen) pictures++;
    };
    blow(20, [], look, { ...phone, cols });
    const share = pictures / (20 * 60 * 12);
    assert.ok(share > 0.08 && share < 0.35, `${cols} dots: ${share}`);
    assert.ok(longest < 4, `${cols} dots: ${longest} s`);
  }
});

test("the grass moves, but never more than three dots", () => {
  const leans = new Set<number>();
  for (let t = 0; t < 120; t += TICK) for (let x = 0; x < 200; x += 9) leans.add(leanAt(x, t));
  assert.ok(leans.has(0) && leans.size >= 4, [...leans].join(", "));
  for (const lean of leans) assert.ok(Math.abs(lean) <= 3, `${lean}`);
});

test("fireflies stay near the trees and never fly in front of words", () => {
  const low: Line = [20, 215, 90, 230];
  const levels = new Set<number>();
  for (let t = 0; t < 300; t += TICK) {
    for (const { x, y, light } of fireflies(t, 100, 214, 60, [low])) {
      levels.add(light);
      assert.ok(x >= -4 && x <= 218, `${x}`);
      assert.ok(y >= 60 + 180 && y <= 60 + 268, `${y}`);
      if (light > 0) assert.ok(!crosses(x - 1, y - 1, 3, low));
    }
  }
  assert.ok(levels.has(0) && Math.max(...levels) === 1);
});
