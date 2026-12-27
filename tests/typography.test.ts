import assert from "node:assert/strict";
import { test } from "node:test";
import { nice } from "../lib/typography.ts";

const shown = (text: string) => nice(text).replaceAll("\u00a0", "_");

test("apostrophes are curly", () => {
  assert.equal(shown("I'm"), "I\u2019m");
});

test("a number stays with its word", () => {
  assert.equal(shown("that day, 19 teachers and staff"), "that day, 19_teachers and staff");
  assert.equal(shown("gave the app 4.65 out of 5."), "gave the app 4.65_out of_5.");
  assert.equal(shown("on 10 December 2026"), "on 10_December 2026");
  assert.equal(shown("TOEIC 900 (2022)"), "TOEIC_900 (2022)");
});

test("other words can still break", () => {
  assert.equal(shown("in January 2028. I expect"), "in January 2028. I expect");
});
