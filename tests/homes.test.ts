import assert from "node:assert/strict";
import { test } from "node:test";
import { homesOn } from "../lib/walk/homes.ts";
import { measure, type Screen } from "../lib/walk/sizes.ts";
import world from "../lib/walk/world.json" with { type: "json" };
import type { View } from "../lib/walk/world.ts";

const screen = (width: number, small: number, dpr = 1): Screen => ({ width, small, large: small, dpr, notch: 0 });
const WINDOWS = [
  screen(568, 320, 2),
  screen(667, 375, 2),
  screen(844, 390, 3),
  screen(700, 520),
  screen(780, 560),
  screen(900, 700),
  screen(1024, 768),
  screen(1280, 593, 1.5),
  screen(1366, 633),
  screen(1679, 951, 1.5),
  screen(1920, 950),
  screen(2560, 1300),
];
const ANIMALS = ["owy", "fluffy", "panda"] as const;

const waiting = (window: Screen, buttons: number) => {
  const sizes = measure(window);
  const view = world.views[sizes.layout] as unknown as View;
  const homes = homesOn(view, sizes, buttons);
  const boxes = ANIMALS.map((who) => {
    const [, , width] = world.sprites[`${who}0`];
    return { left: homes[who][0], middle: homes[who][0] + width / 2, right: homes[who][0] + width };
  });
  return { sizes, homes, boxes, view };
};

test("next to each other they have room for their names, in every window", () => {
  for (const window of WINDOWS) {
    const { sizes, boxes } = waiting(window, 300);
    const apart = [boxes[1].middle - boxes[0].middle, boxes[2].middle - boxes[1].middle].map((dots) => dots * sizes.dot);
    assert.ok(Math.min(...apart) >= 52, `${window.width}x${window.small}: ${apart}`);
  }
});

test("they wait right of the buttons, and a finger can hit the first one without touching those", () => {
  for (const window of WINDOWS) {
    const { sizes, boxes } = waiting(window, 260);
    const [left, finger] = [boxes[0].left * sizes.dot, boxes[0].middle * sizes.dot - 26];
    assert.ok(left >= 269 && finger >= 262, `${window.width}x${window.small}: ${left}, ${finger}`);
  }
});

test("in a small window they leave room for the portrait", () => {
  for (const window of [screen(720, 600), screen(780, 560), screen(800, 600), screen(900, 700)]) {
    const { sizes, boxes } = waiting(window, 230);
    const portrait = 0.42 * window.small; // from his elbow to the edge of the window, if he's as big as he can be
    const free = window.width - boxes[2].right * sizes.dot;
    const close = boxes[0].left * sizes.dot < 230 + 30; // they can't get any closer to the buttons
    assert.ok(free >= portrait || close, `${window.width}x${window.small}: ${free} of ${portrait}`);
  }
});

test("on an upright phone they stay where the drawing has room for them", () => {
  const { homes, view } = waiting(screen(394, 674, 3.25), 240);
  assert.deepEqual(homes, view.homes);
});
