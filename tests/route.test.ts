import assert from "node:assert/strict";
import { test } from "node:test";
import { STOPS } from "../lib/content.ts";
import { aim, buildRoute, hourAt, PACES, scrollOf, spot, where, type Pace, type Route } from "../lib/walk/route.ts";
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

function route(device: Device, pace: Pace = "medium"): Route {
  const { sizes } = screens[device];
  const { boards } = world.streets[sizes.layout === "phone" ? "phone" : "wide"];
  return buildRoute({ stops: world.views[sizes.layout].stops, boards, heights: heights[device], sizes, pace });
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
    assert.ok(Math.abs(scrollOf(places, index, between, inside) - y) < 0.001, `${y}`);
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
