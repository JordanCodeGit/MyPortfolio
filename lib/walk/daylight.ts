import { css, EVENING, HOURS, split } from "./light.ts";
import { mix } from "./math.ts";
import { skyColor } from "./sky.ts";

/** What isn't a drawing changes with the day too: the colour of the words, and the browser's own bar on phones. */
export function changeDaylight(hour: number) {
  document.documentElement.classList.toggle("night", hour > EVENING);
  const [index, next] = split(hour);
  const [now, soon] = [index, index + 1].map((h) => skyColor(HOURS[h].sky, 0.03));
  const bar = document.querySelector<HTMLMetaElement>("meta[name=theme-color]");
  if (bar) bar.content = css(now.map((v, i) => mix(v, soon[i], next)));
}
