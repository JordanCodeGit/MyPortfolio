import assert from "node:assert/strict";
import { test } from "node:test";
import { STOPS } from "../lib/content.ts";
import { aim, buildRoute, PACES, type Pace } from "../lib/walk/route.ts";
import { measure } from "../lib/walk/sizes.ts";
import { heightAt, Walker } from "../lib/walk/walker.ts";
import world from "../lib/walk/world.json" with { type: "json" };

const sizes = measure({ width: 394, small: 674, large: 786, dpr: 3.25, notch: 0 });
const route = buildRoute({
  stops: world.views.phone.stops,
  boards: world.streets.phone.boards,
  heights: STOPS.map(() => 250),
  sizes,
  pace: "medium",
});
const walker = (pace: Pace = "medium") => new Walker(route, pace, sizes);

/** Where the page has to be scrolled so that he should be this many dots along the way. */
function scrollTo(way: number): number {
  let scroll = 0;
  while (aim(route, scroll) < way) scroll++;
  return scroll;
}

let clock = 0;

/** Lets time pass, and tells how fast he was at most. */
function pass(him: Walker, scroll: number, seconds: number, rate = 60) {
  let fastest = 0;
  for (let i = 1; i <= seconds * rate; i++) {
    clock += 1000 / rate;
    him.step(scroll, 1 / rate, clock);
    fastest = Math.max(fastest, Math.abs(him.speed));
  }
  return fastest;
}

test("a short scroll is a few steps at walking speed", () => {
  const him = walker();
  him.put(route[2].to);
  assert.equal(Math.round(pass(him, scrollTo(route[2].way + 60), 2)), PACES.medium.walk);
});

test("he runs when he's far behind", () => {
  const him = walker();
  him.put(route[2].to);
  const fastest = pass(him, route[3].from, 1);
  assert.ok(fastest > PACES.medium.walk * 1.5 && fastest <= PACES.medium.run, `${fastest}`);
  assert.ok(him.running);
});

test("he stops exactly at the place, at any speed", () => {
  for (const pace of Object.keys(PACES) as Pace[]) {
    for (const rate of [30, 60, 144]) {
      const him = walker(pace);
      him.put(route[4].to);
      pass(him, route[5].from, 8, rate);
      assert.equal(him.way, route[5].way, `${pace} at ${rate} pictures a second`);
      assert.equal(him.speed, 0);
      assert.equal(him.at.x, route[5].x);
    }
  }
});

test("he needs the same time on fast and slow screens", () => {
  const [a, b] = [30, 120].map((rate) => {
    const him = walker();
    him.put(route[4].to);
    pass(him, route[6].from, 1.2, rate);
    return him.way;
  });
  assert.ok(Math.abs(a - b) < 6, `${a} and ${b}`);
});

test("he turns around when the visitor scrolls up, and looks ahead again when he stands", () => {
  const him = walker();
  him.put(route[5].from);
  pass(him, route[4].to, 0.5);
  assert.equal(him.face, -1);
  assert.ok(him.speed < 0);
  pass(him, route[4].to, 8);
  assert.equal(him.way, route[4].way);
  assert.equal(him.face, 1);
});

test("the portrait becomes the small figure before he walks, and comes back at the start", () => {
  const him = walker();
  him.put(0);
  assert.equal(him.shrunk, 0);
  pass(him, 10, 1);
  assert.equal(him.shrunk, 0, "a tiny scroll isn't enough");
  pass(him, 200, PACES.medium.turn * 0.9);
  assert.ok(him.shrunk > 0.8 && him.shrunk < 1);
  assert.equal(him.way, 0);
  pass(him, route[1].from, 8);
  assert.equal(him.shrunk, 1);
  assert.equal(him.way, route[1].way);
  pass(him, 0, 8);
  assert.equal(him.way, 0);
  assert.equal(him.shrunk, 0);
});

test("he climbs the steps of the stage", () => {
  for (const [name, view] of [["phone", "phone"], ["wide", "wide"], ["wide", "laptop"]] as const) {
    const { ground, width } = world.streets[name];
    const stops = world.views[view].stops;
    const stage = STOPS.indexOf("stage");
    stops.forEach(([, x], i) => assert.equal(heightAt(ground, x + 11), i === stage ? 17 : 0, `${view} ${STOPS[i]}`));
    for (let x = 0; x < width; x++) {
      const step = Math.abs(heightAt(ground, x + 1) - heightAt(ground, x));
      assert.ok(step <= 5, `${view} at ${x}: ${step}`);
    }
  }
});
