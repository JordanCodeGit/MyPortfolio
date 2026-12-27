import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { readChoices, remember } from "../lib/walk/choices.ts";

/** As much of a browser's storage as is needed here. */
let kept: Record<string, string>;
const use = (storage: object) => Object.defineProperty(globalThis, "localStorage", { value: storage, configurable: true });

beforeEach(() => {
  kept = {};
  use({ getItem: (key: string) => kept[key] ?? null, setItem: (key: string, value: string) => (kept[key] = value) });
});

const USUAL = { companion: "panda", pace: "medium", wind: true, walking: false };

test("without a choice, Panda walks along at medium speed, with wind", () => {
  assert.deepEqual(readChoices(), USUAL);
});

test("every choice is remembered, and only what was chosen", () => {
  remember({ companion: "owy" });
  remember({ wind: false });
  assert.deepEqual(readChoices(), { ...USUAL, companion: "owy", wind: false });
  assert.deepEqual(JSON.parse(Object.values(kept)[0]), { companion: "owy", wind: false });
});

test("whatever else is in the storage, only possible choices count", () => {
  for (const junk of ["", "null", "7", "[]", "{", '"owy"', '{"companion":"pikachu","pace":2,"wind":"off","walking":null}']) {
    kept = { choices: junk };
    assert.deepEqual(readChoices(), USUAL, junk);
    remember({ pace: "fast" });
    assert.equal(readChoices().pace, "fast", junk);
  }
});

test("a browser that refuses to remember changes nothing", () => {
  const refuse = () => {
    throw new Error("SecurityError");
  };
  use({ getItem: refuse, setItem: refuse });
  assert.deepEqual(readChoices(), USUAL);
  remember({ companion: "fluffy" });
  Object.defineProperty(globalThis, "localStorage", { get: refuse, configurable: true });
  assert.deepEqual(readChoices(), USUAL);
  remember({ companion: "fluffy" });
});
