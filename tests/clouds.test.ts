import assert from "node:assert/strict";
import { test } from "node:test";
import { findFreeSpots, type Floating, type SkyView } from "../lib/walk/clouds.ts";

const cloud = (x: number, y: number, stop = 0): Floating => ({ stop, x, y, half: 40, above: 20, below: 5, speed: 0.45 });
const view = (cam: number, words: number[][] = []): SkyView => ({ cam, words: words as SkyView["words"] });
const room = { cols: 200, top: 30, bottom: 200 };

test("a cloud with nothing in its way stays where it was drawn", () => {
  assert.deepEqual(findFreeSpots([cloud(100, 90)], [view(0)], room), [{ x: 100, y: 90 }]);
});

test("a cloud keeps away from the words", () => {
  const words = [[20, 60, 180, 120]];
  const [spot] = findFreeSpots([cloud(100, 90)], [view(0, words)], room);
  assert.ok(spot);
  const { x, y } = spot;
  assert.ok(x + 40 < 20 || x - 40 > 180 || y + 5 < 60 || y - 20 > 120, `${x}, ${y}`);
});

test("it also keeps away from words at the next place, where it's still in sight", () => {
  // From place 0 to place 1 the view moves 100 dots, and the cloud 45.
  const [spot] = findFreeSpots([cloud(100, 90)], [view(0), view(100, [[0, 60, 90, 120]])], room);
  assert.ok(spot);
  const x = spot.x - 45;
  assert.ok(x - 40 > 90 || spot.y + 5 < 60 || spot.y - 20 > 120, `${x}, ${spot.y}`);
});

test("two clouds don't lie on top of each other", () => {
  const [a, b] = findFreeSpots([cloud(100, 90), cloud(100, 90)], [view(0)], room);
  assert.ok(a && b);
  assert.ok(Math.abs(a.x - b.x) >= 60 || Math.abs(a.y - b.y) >= 15);
});

test("a cloud without a free spot is left out", () => {
  assert.deepEqual(findFreeSpots([cloud(100, 90)], [view(0, [[-300, 0, 500, 300]])], room), [undefined]);
});

test("the moon is never cut off by the edge of the screen", () => {
  const room = { cols: 200, top: 60, bottom: 220 };
  const moon = { stop: 0, x: 160, y: 150, half: 17, above: 16, below: 16, speed: 0, whole: true };
  // Three buttons in a row leave a gap at the right that is too narrow for it.
  const buttons: SkyView = { cam: 0, words: [[11, 140, 175, 162]] };
  const [spot] = findFreeSpots([moon], [buttons], room);
  assert.ok(spot, "there's room below");
  assert.ok(spot.x + 12.5 <= 200 && spot.x - 12.5 >= 0, `${spot.x}`);
  assert.ok(spot.y - 16 > 162 || spot.y + 16 < 140, `${spot.y}`);
});

test("the string of the kite doesn't run behind words", () => {
  const kite: Floating = { stop: 0, x: 160, y: 60, half: 12, above: 12, below: 26, speed: 0.7, whole: true, string: 34 };
  // Beside the title there's room for the kite, but its string would cross the lines below.
  const title = [11, 50, 140, 75];
  const lines = [11, 85, 165, 110];
  const [spot] = findFreeSpots([kite], [view(0, [title, lines])], room);
  assert.ok(spot, "there's room below the words");
  assert.ok(spot.y - 12 > 110, `${spot.y}`);
  assert.deepEqual(findFreeSpots([kite], [view(0, [title, [11, 85, 165, 230]])], room), [undefined]);
});
