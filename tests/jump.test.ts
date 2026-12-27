import assert from "node:assert/strict";
import { test } from "node:test";
import { STOPS, type StopId } from "../lib/content.ts";
import type { Jump } from "../lib/walk/jump.ts";
import { buildRoute, PACES } from "../lib/walk/route.ts";
import { measure } from "../lib/walk/sizes.ts";
import { Walker } from "../lib/walk/walker.ts";
import world from "../lib/walk/world.json" with { type: "json" };

const sizes = measure({ width: 394, small: 674, large: 786, dpr: 3.25, notch: 0 });
const route = buildRoute({
  stops: world.views.phone.stops,
  boards: world.streets.phone.boards,
  heights: STOPS.map(() => 250),
  sizes,
  pace: "medium",
});
const at = (id: StopId) => route[STOPS.indexOf(id)];

let clock = 0;

/** He stands at a place, and the page has been still for a while. */
function standing(id: StopId): Walker {
  const him = new Walker(route, "medium", sizes);
  him.put(at(id).from);
  clock += 1000;
  return him;
}

/** One picture after the other, until `done` or four seconds are over. Returns how long it took. */
function pass(him: Walker, scroll: number, done: (jump?: Jump) => boolean, rate = 60): number {
  let seconds = 0;
  while (seconds < 4) {
    clock += 1000 / rate;
    seconds += 1 / rate;
    him.step(scroll, 1 / rate, clock);
    if (done(him.jump)) break;
  }
  return seconds;
}

/** A link was pressed: the page is already there, and he jumps after it. */
function jump(him: Walker, scroll: number, watch: (jump: Jump) => void = () => {}, rate = 60): number {
  let flown = false;
  him.hurry(clock);
  return pass(
    him,
    scroll,
    (now) => {
      if (now) watch(now);
      flown ||= now !== undefined;
      return flown && !now;
    },
    rate,
  );
}

test("a jump takes less than 1.5 seconds, however far, and ends exactly at the place", () => {
  const ways: [StopId, StopId][] = [
    ["about", "education"],
    ["about", "contact"],
    ["contact", "about"],
    ["experience", "hiowy"],
    ["stage", "start"],
  ];
  for (const rate of [12, 60, 144]) {
    for (const [from, to] of ways) {
      const him = standing(from);
      const seconds = jump(him, at(to).from, undefined, rate);
      const name = `${from} to ${to} at ${rate} pictures a second`;
      assert.ok(seconds > 0.9 && seconds < 1.5, `${name}: ${seconds}`);
      assert.equal(him.way, at(to).way, name);
      assert.equal(him.at.x, at(to).x, name);
    }
  }
});

test("a new goal in the air changes the landing", () => {
  const him = standing("education");
  him.hurry(clock);
  pass(him, at("experience").from, (now) => (now?.progress() ?? 0) > 0.5);
  const before = him.at.x - him.at.cam;
  him.step(at("hiowy").from, 1 / 60, (clock += 1000 / 60));
  assert.ok(Math.abs(him.at.x - him.at.cam - before) < 4, "he doesn't move sideways at once");
  const seconds = pass(him, at("hiowy").from, (now) => !now);
  assert.ok(seconds < 1.4, `${seconds}`);
  assert.equal(him.way, at("hiowy").way);
});

test("scrolling a little while he's in the air only moves the place where he lands", () => {
  const him = standing("about");
  him.hurry(clock);
  pass(him, at("experience").from, (now) => (now?.progress() ?? 0) > 0.5);
  const first = him.jump;
  him.step(at("experience-more").from, 1 / 60, (clock += 1000 / 60));
  assert.equal(him.jump, first);
  pass(him, at("experience-more").from, (now) => !now);
  assert.equal(him.way, at("experience-more").way);
});

test("without a link he only jumps when he's very far behind, and not while someone is still scrolling", () => {
  const him = standing("about");
  for (let scroll = at("about").from; scroll < at("contact").from; scroll += 400) {
    him.step(scroll, 1 / 60, (clock += 1000 / 60));
    assert.equal(him.jump, undefined, `at ${scroll}`);
  }
  assert.ok(pass(him, at("contact").from, (now) => now !== undefined) < 0.25);

  const close = standing("about");
  pass(close, at("education").from, (now) => {
    assert.equal(now, undefined);
    return close.way === at("education").way;
  });
  assert.equal(close.way, at("education").way);
});

test("nobody sees the town rush by: it has dropped before it changes, and he stays in the picture", () => {
  const him = standing("about");
  const room = sizes.rows - sizes.down;
  let cam = him.at.cam;
  let seen = 0;
  jump(him, at("contact").from, ({ lift }) => {
    const step = him.at.cam - cam;
    if (lift < room * 0.6) seen = Math.max(seen, step);
    cam = him.at.cam;
    const left = him.at.x - him.at.cam;
    assert.ok(left > 0 && left < sizes.cols - 22, `${left}`);
  });
  assert.ok(seen < 16, `${seen} dots in one picture`);
});

test("after a jump to the start the portrait comes back quickly, and from there he jumps after it has shrunk", () => {
  const him = standing("experience");
  jump(him, 0);
  assert.equal(him.way, 0);
  assert.ok(pass(him, 0, () => him.shrunk === 0) < PACES.medium.turn * 0.6);

  him.hurry(clock);
  const wait = pass(him, at("awards").from, (now) => now !== undefined);
  assert.equal(him.shrunk, 1);
  assert.ok(wait < PACES.medium.turn * 0.6, `${wait}`);
});

test("he looks where he jumps, and ahead again when he has landed", () => {
  const him = standing("experience");
  jump(him, at("about").from, () => assert.equal(him.face, -1));
  pass(him, at("about").from, () => him.quiet(clock) > 600);
  assert.equal(him.face, 1);
});

test("when the window changes in the air, he stands at the place at once", () => {
  const him = standing("about");
  him.hurry(clock);
  pass(him, at("stage").from, (now) => (now?.progress() ?? 0) > 0.4);
  him.put(at("stage").from);
  assert.equal(him.jump, undefined);
  assert.equal(him.way, at("stage").way);
  assert.ok(him.arrived(at("stage").from));
});
