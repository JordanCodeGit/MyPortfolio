import { scrollOf, where, type Route } from "./route.ts";

/** Finds the place again where someone was, after the page has changed its layout. */
export type FindAgain = (route: Route, top: number) => number;

const KEY = "at";

export function samePlace(route: Route, scroll: number): FindAgain {
  const { index, between, inside } = where(route, scroll);
  return (next) => scrollOf(next, index, between, inside);
}

/** The stop someone is reading in the page without the town. Its words stay at the same height of the screen. */
export function placeInText(): { index: number; find: FindAgain } {
  const stops = [...document.querySelectorAll<HTMLElement>(".stop")];
  const index = Math.max(0, stops.findLastIndex((stop) => stop.getBoundingClientRect().top < innerHeight * 0.4));
  if (index === 0) return { index, find: () => scrollY };
  const height = stops[index].querySelector(".copy")!.getBoundingClientRect().top;
  return {
    index,
    find(route, top) {
      const { from, to } = route[index];
      const below = height - top;
      // Opened by a link to this place: then he stands exactly there.
      if (Math.abs(below) < 24) return from;
      return below > 0 ? from - below : to - below;
    },
  };
}

/** Remembers the place for when the page is loaded again. */
export function rememberPlace(route: Route, scroll: number) {
  try {
    const { index, between, inside } = where(route, scroll);
    if (scroll > 2) sessionStorage.setItem(KEY, JSON.stringify([index, between, inside]));
    else sessionStorage.removeItem(KEY);
  } catch {
    // A private window doesn't remember.
  }
}

export function rememberedPlace(route: Route): { index: number; find: FindAgain } | undefined {
  try {
    const [entry] = performance.getEntriesByType("navigation") as PerformanceNavigationTiming[];
    const [index, between, inside] = JSON.parse(sessionStorage.getItem(KEY) ?? "[]");
    if (entry.type === "navigate" || !route[index]) return undefined;
    return { index, find: (next) => scrollOf(next, index, between, inside) };
  } catch {
    return undefined;
  }
}

/** Runs as text at the end of the words: when the page is loaded again, the same stop is up at once. */
function returnToStop(key: string) {
  try {
    const [entry] = performance.getEntriesByType("navigation") as PerformanceNavigationTiming[];
    const [index] = JSON.parse(sessionStorage.getItem(key) ?? "[]");
    const stop = document.querySelectorAll(".stop")[index];
    if (entry.type === "navigate" || !stop) return;
    history.scrollRestoration = "manual";
    stop.scrollIntoView();
  } catch {
    // Then it opens at the top.
  }
}

export const placeScript = `(${returnToStop})(${JSON.stringify(KEY)})`;
