import assert from "node:assert/strict";
import { test } from "node:test";
import { samePlace } from "../lib/walk/place.ts";
import { buildRoute, where, type Route } from "../lib/walk/route.ts";
import { measure } from "../lib/walk/sizes.ts";
import world from "../lib/walk/world.json" with { type: "json" };

const routeOn = (width: number, small: number, dpr: number, height: number): Route => {
  const sizes = measure({ width, small, large: small, dpr, notch: 0 });
  const { stops } = world.views[sizes.layout];
  const { boards } = world.streets[sizes.layout === "phone" ? "phone" : "wide"];
  const heights = stops.map((_, i) => height + i * 7.3);
  return buildRoute({ stops, boards, sizes, heights, pace: "medium" } as unknown as Parameters<typeof buildRoute>[0]);
};

const upright = routeOn(394, 674, 3.25, 211.4);
const sideways = routeOn(786, 330, 3.25, 147.8);

/** Browsers only scroll to whole pixels of the screen, and when the screen changes, they drop the rest too. */
const rounded = (scroll: number) => Math.floor(Math.floor(scroll * 3.25) / 3.25);

test("turning the phone and turning it back leads to the same stop, although browsers round the position", () => {
  for (const [i, { from }] of upright.entries()) {
    const turned = rounded(samePlace(upright, rounded(from))(sideways, 0));
    const back = rounded(samePlace(sideways, turned)(upright, 0));
    assert.ok(Math.abs(back - from) <= 1, `stop ${i}: ${from} became ${back}`);
  }
});

test("a pixel before a stop counts as the stop", () => {
  for (const [i, { from }] of upright.entries()) {
    const { index, between } = where(upright, Math.max(0, from - 1));
    assert.deepEqual([index, between], [i, 0]);
  }
});
