import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { test } from "node:test";
import * as content from "../lib/content.ts";

type Found = { path: string; value: string };

/** Every string in the content file, with the path that leads to it. */
function strings(value: unknown, path = ""): Found[] {
  if (typeof value === "string") return [{ path, value }];
  if (value === null || typeof value !== "object") return [];
  return Object.entries(value).flatMap(([key, inner]) => strings(inner, `${path}.${key}`));
}

const all = strings(content);
const words = all.map(({ value }) => value).join("\n");
const links = all.filter(({ path }) => /\.href$|^\.me\.(cv|linkedin)$/.test(path));
const pictures = all.filter(({ path }) => path.endsWith(".src"));

test("the menu leads to stops that exist", () => {
  assert.ok(content.menu.length >= 6);
  for (const { label, to } of content.menu) {
    assert.ok(content.STOPS.includes(to), `${label} leads to ${to}`);
  }
});

test("every link is https, mail or a file on this site", () => {
  assert.ok(links.length >= 10);
  for (const { path, value } of links) {
    if (value.startsWith("/")) assert.ok(existsSync(`public${value}`), `${path}: ${value}`);
    else assert.match(value, /^(https:\/\/|mailto:)/, path);
  }
});

test("every picture has a real description", () => {
  assert.ok(pictures.length >= 5);
  for (const { path } of pictures) {
    // The full-size picture shares the description of the one on the billboard.
    const alt = all.find((other) => other.path === path.replace(/full\.src$|src$/, (end) => (end === "src" ? "alt" : "picture.alt")));
    assert.ok(alt && alt.value.length >= 20, `${path} has no description`);
  }
});

test("plain punctuation: no long dashes, no exclamation marks outside the animals", () => {
  for (const { path, value } of all) {
    assert.doesNotMatch(value, /[\u2013\u2014]/, path);
    if (!path.endsWith(".says")) assert.doesNotMatch(value, /!/, path);
  }
});

test("exact numbers and names", () => {
  for (const fact of [
    "Junior Project Manager",
    "Full-time from January 2028",
    "GPA 3.99 of 4.00, on a full OPES scholarship.",
    "3rd place, Outstanding Student 2026, across all four campuses.",
    "I'm the project manager in a team of six.",
    "19 teachers and staff gave the app 4.65 out of 5",
    "We presented it to a middle school on 10 December 2026, and we're handing it over now.",
    "I was the project manager in a team of five.",
    "task times fell by 12.82% on average",
    "I managed UEMKASolve, which has a registered copyright, and LogiCheck, which won a gold medal at ISIF 2025.",
    "It has a registered copyright, paid for by our university.",
    "I planned the features and coordinated our team of six.",
    "I'm shadowing a senior project manager on two client projects in Jira and Trello.",
    "First author of a paper on cafe reviews, published by IEEE in 2026.",
    "Head of Hospitality Division",
    "the operations team grew from 3 to 8 people",
    "47 grant proposals",
    "Central Java, Indonesia",
  ]) {
    assert.ok(words.includes(fact), `missing: ${fact}`);
  }
});

test("the line about the paper leads to the paper", () => {
  const paper = all.find(({ path, value }) => path.startsWith(".education.") && value.includes("published by IEEE"));
  const link = all.find(({ path }) => path === paper?.path.replace(/label$/, "href"));
  // The DOI keeps working when the publisher moves the page.
  assert.equal(link?.value, "https://doi.org/10.1109/IWBIS71523.2026.11829139");
});

test("the article about HiOwy is called ours, because the team wrote it", () => {
  const link = content.projects.find(({ id }) => id === "hiowy")?.app.link;
  assert.match(link?.href ?? "", /^https:\/\/jatengku\.com\//);
  assert.match(link?.label ?? "", /\bour\b/);
});
