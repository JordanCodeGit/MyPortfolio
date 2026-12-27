import assert from "node:assert/strict";
import { test } from "node:test";
import { Shrinker, type Dots } from "../lib/walk/dots.ts";
import { portraitFrame, type Room } from "../lib/walk/frame.ts";
import { measure } from "../lib/walk/sizes.ts";

const HEIGHTS = [250, 275, 300, 330, 362, 400];

/** The first screen with everything on it, in pixels: a phone, a laptop, a small phone and a small window. */
const rooms: Record<string, Room> = {
  phone: {
    ...screen(394, 674, 3.25),
    lines: [[20, 95, 193, 171], [20, 154, 227, 230], [20, 213, 263, 289], [20, 297, 362, 321], [20, 321, 171, 345], [20, 352, 226, 376], [20, 397, 119, 447], [131, 397, 235, 447]],
    reach: 352,
    animals: 172,
    figure: 203,
  },
  laptop: {
    ...screen(1679, 951, 1.5),
    lines: [[60, 103, 384, 244], [60, 213, 447, 354], [60, 323, 515, 464], [60, 478, 528, 509], [60, 510, 230, 541], [60, 549, 327, 580], [60, 609, 174, 663], [186, 609, 306, 663]],
    reach: 549,
    animals: 936,
    figure: 1232,
  },
  "small phone": {
    ...screen(360, 640, 3),
    lines: [[20, 96, 167, 160], [20, 146, 195, 210], [20, 196, 226, 260], [20, 265, 302, 289], [20, 288, 230, 312], [20, 317, 226, 341], [20, 355, 111, 399], [121, 355, 217, 399]],
    reach: 318,
    animals: 186,
    figure: 220,
  },
  "small window": {
    ...screen(820, 640, 1),
    lines: [[60, 77, 283, 174], [60, 152, 326, 249], [60, 228, 373, 325], [60, 334, 477, 361], [60, 363, 212, 390], [60, 398, 298, 425], [60, 455, 174, 509], [186, 455, 306, 509]],
    reach: 398,
    animals: 590,
    figure: 620,
  },
};

function screen(width: number, small: number, dpr: number) {
  return { width, small, dpr, sizes: measure({ width, small, large: small, dpr, notch: 0 }) };
}

test("the same drawing on his phone and on his laptop: 300 rows, four screen pixels per dot", () => {
  for (const name of ["phone", "laptop"]) {
    const { rows, dot, height } = portraitFrame(rooms[name], HEIGHTS);
    assert.equal(rows, 300, name);
    assert.equal(Math.round(dot * rooms[name].dpr * 1000) / 1000, 4, name);
    assert.equal(Math.round(height), Math.round(1200 / rooms[name].dpr), name);
  }
});

test("every dot covers whole screen pixels", () => {
  for (const [name, room] of Object.entries(rooms)) {
    const { dot, left, top } = portraitFrame(room, HEIGHTS);
    for (const v of [dot, left, top]) {
      assert.ok(Math.abs(v * room.dpr - Math.round(v * room.dpr)) < 1e-6, `${name}: ${v}`);
    }
  }
});

test("his hair, shoulders and arms stay away from the words", () => {
  const phone = rooms.phone;
  // The same phone, once with a longer translation, once with bigger letters.
  const wider: Room = { ...phone, lines: phone.lines.map(([a, b, c, d]) => [a, b, Math.min(374, c * 1.25), d]) };
  const bigger: Room = { ...phone, lines: phone.lines.map(([a, b, c, d]) => [a, b + 30, c, d + 30]) };
  for (const [name, room] of Object.entries({ ...rooms, wider, bigger })) {
    const { left, top, width, height } = portraitFrame(room, HEIGHTS);
    for (const [from, to, x] of [[0.06, 0.32, 0.36], [0.32, 0.4, 0.22], [0.4, 0.55, 0.17]]) {
      for (const [, up, right, down] of room.lines) {
        const beside = right <= left + x * width || down <= top + from * height || up >= top + to * height;
        assert.ok(beside, `${name}: a line up to ${right}, ${down}`);
      }
    }
  }
});

test("in a narrow window he gets smaller instead of standing in front of the animals", () => {
  const small = rooms["small window"];
  const room = { ...small, lines: small.lines.slice(0, 3) };
  const { left, width } = portraitFrame(room, HEIGHTS);
  assert.ok(room.animals <= left + 0.175 * width, `his arm begins at ${left + 0.175 * width}`);
});

test("on a small phone held sideways he moves over instead of getting smaller", () => {
  const room: Room = { ...screen(568, 320, 2), lines: [[24, 57, 330, 100], [24, 110, 380, 150], [24, 160, 221, 210]], reach: 0, animals: 360, figure: 328 };
  const { height, left, width } = portraitFrame(room, HEIGHTS);
  assert.ok(height > 270, `${height}`);
  assert.ok(left + 0.17 * width >= 360 && left + 0.87 * width <= 568);
});

test("without any room he's small, but he's there", () => {
  const { height } = portraitFrame({ ...rooms.phone, lines: [[0, 0, 394, 674]] }, HEIGHTS);
  assert.ok(height >= 190 && height < 260, `${height}`);
});

/** A round face in two colours with a dark outline of one dot, as the real ones have. */
function face(size: number): Dots {
  const data = new Uint8ClampedArray(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const away = Math.hypot(x + 0.5 - size / 2, y + 0.5 - size / 2);
      if (away > size / 2) continue;
      data.set(away > size / 2 - 1.5 ? [12, 12, 18, 255] : y < size / 2 ? [40, 30, 30, 255] : [200, 140, 110, 255], (y * size + x) * 4);
    }
  }
  return { width: size, height: size, data };
}

const at = ({ width, data }: Dots, x: number, y: number) => [...data.slice((y * width + x) * 4, (y * width + x) * 4 + 4)];

test("the smaller portrait has its own height and only colours of the big one", () => {
  const shrinker = new Shrinker(face(120));
  for (const rows of [90, 50, 34]) {
    const small = shrinker.to(rows, rows);
    assert.deepEqual([small.width, small.height], [rows + 2, rows + 2], "one more dot on every side for the outline");
    const known = new Set(shrinker.colors.map(String));
    for (let i = 0; i < small.data.length; i += 4) {
      if (small.data[i + 3]) assert.ok(known.has(String([...small.data.slice(i, i + 3)])), `${rows}: ${small.data.slice(i, i + 3)}`);
    }
  }
});

test("a dark line goes all around him, whatever his size", () => {
  const small = new Shrinker(face(120)).to(40, 40);
  for (let y = 0; y < small.height; y++) {
    const row = Array.from({ length: small.width }, (_, x) => at(small, x, y));
    const first = row.findIndex(([, , , alpha]) => alpha > 0);
    if (first < 0) continue;
    const last = row.findLastIndex(([, , , alpha]) => alpha > 0);
    assert.deepEqual(row[first], [12, 12, 18, 255], `row ${y}`);
    assert.deepEqual(row[last], [12, 12, 18, 255], `row ${y}`);
  }
});

test("at the end he turns into a white shape, so the small figure can take over", () => {
  const small = new Shrinker(face(120)).to(34, 34, 1);
  assert.deepEqual(at(small, 18, 18), [255, 255, 255, 255]);
  assert.equal(at(small, 0, 0)[3], 0);
});
