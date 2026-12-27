import assert from "node:assert/strict";
import { test } from "node:test";
import { menu, STOPS } from "../lib/content.ts";
import { currentPlace, headAt, squares } from "../lib/walk/marks.ts";

const places = menu.map(({ to }) => STOPS.indexOf(to));
/** The middle of every word in the bar. Projects has three squares, 14 apart. */
const words = places.map((stop, i) => ({ stop, x: 30 + i * 60, squares: menu[i].to === "hiowy" ? 3 : 1 }));
const line = squares(words, 14);
const at = (stop: (typeof STOPS)[number], between = 0) => headAt(line, STOPS.indexOf(stop) + between);

test("his head stands on the square of the place he's at", () => {
  assert.equal(at("about"), 30);
  assert.equal(at("hiowy"), 90 - 14);
  assert.equal(at("uemkasolve"), 90);
  assert.equal(at("logicheck"), 90 + 14);
  assert.equal(at("experience"), 150);
  assert.equal(at("stage"), 210);
  assert.equal(at("awards"), 270);
  assert.equal(at("contact"), 330);
});

test("in between it's in between, and it never goes back", () => {
  assert.equal(at("education"), (30 + 76) / 2);
  assert.equal(at("hiowy-app"), (76 + 90) / 2);
  let last = -Infinity;
  for (let way = 0; way <= STOPS.length - 1; way += 0.05) {
    const x = headAt(line, way);
    assert.ok(x > last, `${way}: ${x} after ${last}`);
    last = x;
  }
});

test("before the first place it comes from the left", () => {
  assert.ok(at("start") < 30 - 20, `${at("start")}`);
});

test("the bar names the section, not the single stop", () => {
  const named = STOPS.map((_, i) => menu[currentPlace(places, i)]?.label);
  assert.deepEqual(named, [
    undefined,
    ...["About me", "About me"],
    ...Array(6).fill("Projects"),
    ...["Experience", "Experience", "On stage", "Awards", "Contact"],
  ]);
});
