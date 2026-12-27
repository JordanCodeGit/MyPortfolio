import assert from "node:assert/strict";
import { test } from "node:test";
import { STOPS } from "../lib/content.ts";
import {
  aim,
  buildRoute,
  hourAt,
  type Pace,
  PACES,
  readable,
  ROUNDED,
  type Route,
  scrollOf,
  spot,
  where,
  wordsTop,
} from "../lib/walk/route.ts";
import { measure } from "../lib/walk/sizes.ts";
import world from "../lib/walk/world.json" with { type: "json" };

/** How high the words are on Jordan's own two screens, in pixels. */
const heights = {
  phone: [360, 335, 226, 340, 255, 360, 230, 330, 215, 330, 300, 260, 430, 330],
  laptop: [430, 400, 260, 350, 230, 330, 200, 330, 240, 330, 260, 270, 440, 380],
};
const screens = {
  phone: { height: 674, sizes: measure({ width: 394, small: 674, large: 786, dpr: 3.25, notch: 0 }) },
  laptop: { height: 951, sizes: measure({ width: 1679, small: 951, large: 951, dpr: 1.5, notch: 0 }) },
};
type Device = keyof typeof screens;
const devices = Object.keys(screens) as Device[];

function route(device: Device, pace: Pace = "medium", over?: number[]): Route {
  const { sizes } = screens[device];
  const { boards } = world.streets[sizes.layout === "phone" ? "phone" : "wide"];
  return buildRoute({ stops: world.views[sizes.layout].stops, boards, heights: heights[device], over, sizes, pace });
}

test("every stop has a place on the route", () => {
  for (const device of devices) assert.equal(route(device).length, STOPS.length);
});

test("he never walks backwards on the way down", () => {
  for (const device of devices) {
    const places = route(device);
    let before = 0;
    for (let y = 0; y <= places.at(-1)!.to; y += 7) {
      const now = aim(places, y);
      assert.ok(now >= before, `${device} at ${y}: ${before} to ${now}`);
      before = now;
    }
  }
});

test("he stands still at a place", () => {
  for (const device of devices) {
    const places = route(device);
    for (const { from, to, way } of places) {
      assert.equal(aim(places, from), way);
      assert.equal(aim(places, (from + to) / 2), way);
      assert.equal(aim(places, to), way);
    }
  }
});

test("where and scrollOf undo each other", () => {
  const places = route("phone");
  for (let y = 0; y <= places.at(-1)!.to; y += 13) {
    const { index, between, inside } = where(places, y);
    assert.ok(Math.abs(scrollOf(places, index, between, inside) - y) <= ROUNDED, `${y}`);
  }
});

test("about 15 screens long at medium speed, shorter when fast and longer when slow", () => {
  for (const device of devices) {
    const { height } = screens[device];
    const length = (pace: Pace) => (route(device, pace).at(-1)!.to + height) / height;
    assert.ok(length("medium") > 13.5 && length("medium") < 16.5, `${device}: ${length("medium")}`);
    assert.ok(length("fast") < length("medium") && length("medium") < length("slow"));
  }
});

test("words have left before the next ones come", () => {
  for (const device of devices) {
    for (const pace of Object.keys(PACES) as Pace[]) {
      const places = route(device, pace);
      for (let i = 2; i < places.length; i++) {
        const gap = places[i].from - places[i - 1].to;
        assert.ok(gap >= heights[device][i - 1] + 24, `${device} ${pace} ${STOPS[i]}: ${gap}`);
      }
    }
  }
});

test("a list that is too long for the sky comes up line by line while he stands still", () => {
  const awards = STOPS.indexOf("awards");
  const usual = route("phone")[awards];
  const place = route("phone", "medium", STOPS.map((_, i) => (i === awards ? 120 : 0)))[awards];
  assert.equal(place.over, 120);
  assert.equal(place.to - place.from, usual.to - usual.from + 120);
  // First the top of the list rests at 104, then it moves up, and its last lines rest.
  assert.equal(wordsTop(place, 104, place.from - 50), 154);
  assert.equal(wordsTop(place, 104, place.from), 104);
  assert.equal(wordsTop(place, 104, place.from + 70), 34);
  assert.equal(wordsTop(place, 104, place.from + 120), -16);
  assert.equal(wordsTop(place, 104, place.to), -16);
  assert.equal(wordsTop(place, 104, place.to + 30), -46);
});

test("he is at the right place when he has walked that far", () => {
  const places = route("laptop");
  for (const [i, { way, cam, x }] of places.entries()) {
    const at = spot(places, way, false);
    assert.deepEqual([at.index, at.cam, at.x], [i, cam, x]);
  }
});

test("a billboard fits into the narrowest phone", () => {
  const sizes = measure({ width: 320, small: 568, large: 568, dpr: 2, notch: 0 });
  const { boards } = world.streets.phone;
  const { stops } = world.views.phone;
  const places = buildRoute({ stops, boards, heights: heights.phone, sizes, pace: "medium" });
  for (const [k, id] of (["hiowy-app", "uemkasolve-app", "logicheck-app"] as const).entries()) {
    const { cam } = places[STOPS.indexOf(id)];
    assert.ok(boards[k][0] >= cam && boards[k][0] + 140 <= cam + sizes.cols, id);
  }
});

test("the day goes from morning to night", () => {
  const places = route("laptop");
  let before = 0;
  for (let way = 0; way <= places.at(-1)!.way; way += 5) {
    const hour = hourAt(spot(places, way, false));
    assert.ok(hour >= before);
    before = hour;
  }
  assert.equal(before, 4);
});

test("the next words wait behind the trees until he walks on", () => {
  for (const device of devices) {
    const { sizes } = screens[device];
    for (const pace of Object.keys(PACES) as Pace[]) {
      const places = route(device, pace);
      for (const [i, place] of places.entries()) {
        if (i === 0) continue;
        const top = wordsTop(place, sizes.vars.top, places[i - 1].to);
        const row = top / sizes.dot - sizes.down;
        assert.ok(row >= 215, `${device}, ${pace}, ${STOPS[i]}: row ${row}`);
      }
    }
  }
});

test("the next paper card waits below the screen", () => {
  const sizes = measure({ width: 844, small: 390, large: 390, dpr: 3, notch: 47 });
  const places = buildRoute({
    stops: world.views[sizes.layout].stops,
    boards: world.streets.wide.boards,
    heights: STOPS.map(() => 180),
    cards: STOPS.map((_, i) => i > 0),
    sizes,
    pace: "fast",
  });
  for (const [i, place] of places.entries()) {
    if (i > 0) assert.ok(wordsTop(place, sizes.vars.top, places[i - 1].to) >= 390, STOPS[i]);
  }
});

test("he's in the picture at every place, however narrow the window", () => {
  const windows = [
    [700, 520, 1], [720, 600, 1], [780, 560, 1], [640, 480, 2], [1024, 768, 2], [1100, 640, 1.25],
    [360, 560, 3], [375, 667, 2], [320, 568, 2], [320, 256, 4], [568, 320, 2], [1280, 577, 1],
  ];
  for (const [width, small, dpr] of windows) {
    const sizes = measure({ width, small, large: small, dpr, notch: 0 });
    const places = buildRoute({
      stops: world.views[sizes.layout].stops,
      boards: world.streets[sizes.layout === "phone" ? "phone" : "wide"].boards,
      heights: STOPS.map(() => 200),
      sizes,
      pace: "medium",
      room: sizes.flat ? sizes.cols * 0.7 : 0,
    });
    for (const [i, { cam, x }] of places.entries()) {
      if (i === 0) continue;
      const where = `${width} x ${small}, ${STOPS[i]}: ${Math.round(x - cam)} of ${sizes.cols}`;
      assert.ok(x - cam >= 24 && x - cam <= sizes.cols - 30, where);
    }
  }
});

test("a link that gets the focus is brought to where its words can be read", () => {
  const place = { from: 1000, to: 1300, over: 100, cam: 0, x: 0, menu: 0, hour: 0, way: 0 };
  const height = 400;
  assert.deepEqual(readable(place, height, 0, 30), [1000, 1000], "the first line is gone as soon as they move");
  assert.deepEqual(readable(place, height, 60, 90), [1000, 1060], "one that scrolls by");
  assert.deepEqual(readable(place, height, 200, 230), [1000, 1300], "one that's always there");
  assert.deepEqual(readable(place, height, 350, 380), [1080, 1300], "one that has to come up first");
  for (const [top, bottom] of [[0, 30], [60, 90], [200, 230], [350, 380], [370, 400]]) {
    for (const scroll of readable(place, height, top, bottom)) {
      const words = wordsTop(place, 100, scroll);
      assert.ok(words + top >= 100 && words + bottom <= 100 + height - place.over, `${top} at ${scroll}`);
    }
  }
});
