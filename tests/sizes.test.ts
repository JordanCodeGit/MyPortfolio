import assert from "node:assert/strict";
import { test } from "node:test";
import { measure, sameScreen, type Screen } from "../lib/walk/sizes.ts";
import world from "../lib/walk/world.json" with { type: "json" };

const at = (width: number, small: number, dpr: number, more: Partial<Screen> = {}) =>
  measure({ width, small, large: small, dpr, notch: 0, ...more });

const phones = [
  [320, 568, 2], [360, 560, 3], [360, 664, 3], [360, 640, 3], [360, 780, 3], [375, 667, 2], [390, 664, 3],
  [390, 844, 3], [393, 852, 3], [412, 785, 2.625], [412, 915, 2.625], [430, 932, 3],
];
const sideways = [[568, 320, 2], [667, 375, 2], [740, 360, 3], [844, 390, 3], [932, 430, 3]];
const tablets = [[600, 960, 2], [768, 1024, 2], [820, 1180, 2], [1024, 1366, 2]];
const windows = [
  [1024, 768, 2], [900, 700, 1], [1100, 700, 1], [1180, 820, 2], [1280, 585, 1.5], [1366, 633, 1], [1440, 900, 2],
  [1536, 730, 1.25], [1679, 991, 1.5], [1920, 950, 1], [2560, 1300, 1], [3440, 1300, 1],
];

test("one dot is a whole number of screen pixels", () => {
  for (const [w, h, dpr] of [...phones, ...sideways, ...tablets, ...windows]) {
    const pixels = at(w, h, dpr).dot * dpr;
    assert.ok(Math.abs(pixels - Math.round(pixels)) < 1e-9 && pixels >= 1, `${w} x ${h}: ${pixels}`);
  }
});

test("phones and upright tablets see 176 to 262 dots", () => {
  for (const [w, h, dpr] of [...phones, ...tablets]) {
    const { cols, layout } = at(w, h, dpr);
    assert.equal(layout, "phone");
    assert.ok(cols >= 176 && cols <= 262, `${w} x ${h}: ${cols}`);
  }
});

test("a phone held sideways is flat", () => {
  for (const [w, h, dpr] of sideways) {
    const { classes, layout } = at(w, h, dpr);
    assert.ok(classes.flat && classes.broad && layout !== "phone", `${w} x ${h}`);
  }
});

test("the whole height of the town fits into a window", () => {
  for (const [w, h, dpr] of windows) {
    const { rows, classes } = at(w, h, dpr);
    assert.ok(rows >= 296 && !classes.flat && !classes.tall, `${w} x ${h}: ${rows}`);
  }
});

test("his laptop", () => {
  const { layout, dot, cols, vars } = at(1679, 951, 1.5);
  assert.equal(layout, "wide");
  assert.equal(dot, 4 / 1.5);
  assert.equal(cols, 630);
  assert.equal(vars.side, 60);
});

test("his phone", () => {
  const { layout, dot, cols, rows, rowsAll, vars } = at(394, 674, 3.25, { large: 786 });
  assert.equal(layout, "phone");
  // His phone reported these numbers itself on 27 December.
  assert.equal(dot, 6 / 3.25);
  assert.equal(cols, 214);
  assert.ok(rows > 365 && rows < 366);
  assert.equal(rowsAll, 426);
  assert.equal(vars.text, 16.5);
});

test("a still picture has its street exactly where the town has it", () => {
  const lastRow = 304; // the pictures end there, see components/Still.tsx
  for (const [w, h, dpr] of [...phones, ...sideways, ...tablets, ...windows]) {
    const { dot, down, vars } = at(w, h, dpr);
    assert.ok(vars.below >= 0, `${w} x ${h}: there would be a gap below it`);
    assert.ok(Math.abs((h + vars.below) / dot - lastRow - down) < 1e-9, `${w} x ${h}`);
  }
});

test("words keep away from a notch", () => {
  assert.equal(at(844, 390, 3, { notch: 47 }).vars.side, 55);
  assert.equal(at(844, 390, 3).vars.side, 24);
});

test("measure needs nothing from outside, because the page runs it as text before the first paint", () => {
  const copy = new Function(`return (${measure.toString()})`)() as typeof measure;
  const screen = { width: 1366, small: 633, large: 633, dpr: 1, notch: 0 };
  assert.deepEqual(copy(screen), measure(screen));
});

test("a low window gives a part of the grass to the sky, but never the street", () => {
  const street = 270; // the last row of the drawing he walks on
  for (const [width, small, dpr] of [[1280, 593, 1.5], [1280, 665, 1], [1366, 633, 1], [1679, 951, 1.5], [390, 580, 3]]) {
    const { down, rows } = measure({ width, small, large: small, dpr, notch: 0 });
    assert.ok(down + street <= rows - 14, `${width}x${small}: the street ends at ${down + street} of ${rows}`);
  }
  const { down, dot, vars } = measure({ width: 1280, small: 593, large: 593, dpr: 1.5, notch: 0 });
  assert.ok((down + 190) * dot - vars.top >= 298, `${(down + 190) * dot - vars.top} px for the words`);
});

test("the sky behind the bar ends above the words", () => {
  for (const [w, h, dpr] of [...phones, ...sideways, ...tablets, ...windows]) {
    const { top, strip } = at(w, h, dpr).vars;
    assert.ok(strip <= top - 2, `${w} x ${h}: ${strip}, words at ${top}`);
  }
});

test("someone who enlarges the page to 400% still gets whole titles and a bar without a crush", () => {
  const tiny = measure({ width: 320, small: 256, large: 256, dpr: 4, notch: 0 });
  assert.ok(tiny.vars.h2 <= 24, `titles of ${tiny.vars.h2} pixels`);
  assert.ok(tiny.classes.noline, "no room for the dotted line");

  const sideways = measure({ width: 667, small: 331, large: 375, dpr: 2, notch: 0 });
  assert.equal(sideways.vars.h2, 40);
  assert.ok(!sideways.classes.noline);
  assert.ok(!measure({ width: 480, small: 270, large: 270, dpr: 2, notch: 0 }).classes.noline);
  assert.ok(!measure({ width: 320, small: 568, large: 568, dpr: 2, notch: 0 }).classes.noline, "upright it has its own row");
});

test("in a narrow window the words don't end up in front of the houses", () => {
  const narrow = [
    [700, 600, 1], [720, 600, 1], [800, 600, 1], [790, 740, 1], [1024, 900, 1], [1100, 1000, 1], [1000, 800, 1.5],
    [700, 640, 2], [1000, 900, 2], [1024, 768, 2],
  ];
  for (const [w, h, dpr] of narrow) {
    const { cols, rows, flat, dot } = at(w, h, dpr);
    const size = `${w} x ${h}: ${cols} x ${Math.round(rows)} dots`;
    // Either there's enough town beside them, or they stand in a paper box.
    assert.ok(cols >= 405 || flat, size);
    assert.ok(dot * dpr >= 2 && rows <= 500, size);
  }
});

test("in a low window on an ordinary screen one dot is two pixels", () => {
  for (const [w, h] of [[1280, 450], [1366, 500], [1920, 470], [800, 519]]) {
    const { dot, flat } = at(w, h, 1);
    assert.ok(dot === 2 && flat, `${w} x ${h}: ${dot}`);
  }
});

test("in a low or very wide window the town is neither tiny nor wider than it was drawn", () => {
  const windows = [
    [1280, 577, 1], [1366, 580, 1], [1920, 580, 1], [1280, 525, 1], [2560, 600, 1], [3440, 590, 1],
    [3840, 880, 1], [3840, 1080, 1], [5120, 1180, 1], [5120, 1440, 1], [7680, 2160, 1],
  ];
  const { stops } = world.views.wide;
  const { layers } = world.streets.wide;
  for (const [width, small, dpr] of windows) {
    const { cols, rows, flat, layout } = measure({ width, small, large: small, dpr, notch: 0 });
    const size = `${width}x${small}: ${cols} x ${Math.round(rows)} dots`;
    assert.equal(layout, "wide", size);
    assert.ok(rows < 460, size);
    // With less sky than that, the words stand in a box beside him.
    assert.equal(flat, rows < 296, size);
    for (const row of ["road", "tree", "mid"] as const) {
      const [, x, w] = layers[row].pieces.at(-1) as [string, number, number];
      assert.ok(x + w >= world.speeds[row] * stops.at(-1)![0] + cols, `${size}: ${row} ends too early`);
    }
  }
});

test("only a real change of the window counts, not the address bar of a phone", () => {
  const phone = { width: 394, small: 674, large: 786, dpr: 3.25, notch: 0 };
  assert.ok(sameScreen(phone, { ...phone }));
  assert.ok(sameScreen(phone, { ...phone, small: 674.6, large: 674 }), "browsers round, and the bar slides away");
  assert.ok(!sameScreen(phone, { ...phone, width: 674, small: 330 }), "the phone was turned");
  assert.ok(!sameScreen(phone, { ...phone, small: 600 }), "a lower window");
  assert.ok(!sameScreen(phone, { ...phone, dpr: 2 }), "another screen");
});
