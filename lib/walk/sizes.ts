/**
 * How big everything is on this screen. The page runs these functions as text before the first paint, so the words
 * already have their final size when the town arrives. That's why none of them may use anything from outside itself.
 */

export type Screen = {
  width: number;
  /** Height with the address bar of a phone showing. */
  small: number;
  /** Height without it. */
  large: number;
  dpr: number;
  /** How far the notch of a phone held sideways reaches into the page. */
  notch: number;
};

export type Sizes = {
  /** Which drawing and which views: upright, a smaller window, or a wide one. */
  layout: "phone" | "laptop" | "wide";
  tall: boolean;
  flat: boolean;
  big: boolean;
  /** One dot of the drawing in CSS pixels, always a whole number of screen pixels. */
  dot: number;
  /** How many dots fit on the screen. */
  cols: number;
  rows: number;
  /** The same height without the address bar. */
  rowsAll: number;
  /** How many dots the drawing (300 high) starts below the top of the screen. */
  down: number;
  /** Height of the sky behind the bar, in dots. */
  strip: number;
  /** Classes for the page, see globals.css. */
  classes: Record<string, boolean>;
  /** CSS variables in pixels. */
  vars: Record<string, number>;
};

export function measure({ width, small, large, dpr, notch }: Screen): Sizes {
  const clamp = (v: number, least: number, most: number) => Math.min(most, Math.max(least, v));

  const tall = width <= small * 1.05 || (width < 700 && small >= 520); // upright: phones and tablets

  // How many screen pixels one dot is. Upright, the width decides. Otherwise the whole height of the town has to fit in.
  const across = width * dpr;
  const height = small * dpr;
  let flat = false; // no room for words above or beside the houses, so they stand in a paper box
  let n: number;
  if (tall) {
    n = Math.max(1, Math.floor(2 * dpr + 0.3));
    while (across / n > 262) n++;
    while (n > 1 && across / n < 176) n--;
    while (n > 1 && height / n < 310 && across / (n - 1) <= 262) n--;
  } else {
    // Nobody recognises anything if one dot is one pixel. And no place of the town is drawn wider than 1300 dots.
    const least = Math.max(height < 450 ? 1 : 2, Math.ceil(across / 1300));
    n = Math.max(least, Math.floor(height / 296));
    while (n > 2 && across / n < 405) n--;
    flat = small < 520 || height / n < 296 || across / n < 405; // a phone held sideways, or a small window
    if (flat) n = Math.max(least, Math.floor(height / (small < 520 ? 270 : 260)));
  }
  const dot = n / dpr;
  const cols = Math.ceil(width / dot);
  const rows = small / dot;

  const low = flat && small < 345; // a phone held sideways, with the browser's own bar still showing
  const big = tall && width >= 700; // a tablet held upright
  const little = tall ? small < 700 : small < 760;
  // On low screens a part of the grass goes below the edge, so the words get more sky.
  const drop = tall
    ? clamp((400 - rows) / 55, 0, 1) * 14
    : flat
      ? clamp((rows - 300) / 2, 0, 8)
      : 8 + clamp((320 - rows) / 24, 0, 1) * 6;

  // Text sizes and where the words rest.
  let top: number, h1: number, h2: number, text: number;
  if (tall) {
    top = little ? 104 : 110;
    h1 = clamp(Math.min(25 + small * 0.077, (small - 452) * 0.34), 54, big ? 128 : 96);
    h2 = clamp(h1 * 0.86, 58, big ? 104 : 78);
    text = big ? 21 : width < 350 ? 15 : little ? 16.5 : 17;
  } else if (flat) {
    top = low ? 57 : 62;
    h1 = low ? Math.min(42, width * 0.066) : Math.min(56, small * 0.15);
    h2 = Math.min(low ? 40 : 48, width * 0.07);
    text = low ? 13.5 : 15;
  } else {
    const k = clamp((small - 633) / 267, -0.4, 1.4);
    top = 100 + 32 * clamp(k, 0, 1);
    h1 = 96 + 38 * k;
    h2 = 84 + 35 * k;
    text = 19 + 2 * k;
  }

  const snug = !tall && width >= 980 && width < 1130;
  const side = tall ? (big ? 40 : 20) : flat ? 24 : snug ? 36 : 60;
  const strip = Math.ceil(Math.min(104, top - (flat ? 4 : tall ? 6 : 8)) / dot);
  const down = Math.round(rows) - 300 + Math.round(drop);

  return {
    layout: tall ? "phone" : cols < 590 ? "laptop" : "wide",
    tall,
    flat,
    big,
    dot,
    cols,
    rows,
    rowsAll: Math.ceil(large / dot),
    down,
    strip,
    classes: {
      tall,
      broad: !tall,
      big,
      flat,
      low,
      small: little,
      short: tall && small < 645,
      narrow: tall && width < 385,
      tiny: width < 350,
      // How much room the list of places has in the bar, from most to none.
      snug,
      slim: !tall && width >= 640 && width < 980,
      slimmer: !tall && width >= 640 && width < 780,
      nolist: !tall && width < 640,
      noline: !tall && width < 410,
    },
    vars: {
      dot,
      pixel: 1 / dpr,
      top,
      top0: tall || flat ? top : top - 13,
      side: Math.max(side, notch > 0 ? notch + 8 : 0),
      h1,
      h2,
      text,
      strip: strip * dot,
      // How much of a still picture hangs below the edge of the screen. They end at row 304 of the drawing.
      below: (down + 304 - rows) * dot,
    },
  };
}

/** Asks the browser for the numbers that `measure` needs. */
export function readScreen(): Screen {
  const probe = document.createElement("div");
  probe.style.cssText =
    "position:fixed;visibility:hidden;width:0;padding:0 env(safe-area-inset-right,0px) 0 env(safe-area-inset-left,0px)";
  document.body.append(probe);
  const height = (value: string) => {
    probe.style.height = value;
    return probe.getBoundingClientRect().height || innerHeight;
  };
  const small = height("100svh");
  const large = Math.max(small, height("100lvh"));
  const { paddingLeft, paddingRight } = getComputedStyle(probe);
  const notch = Math.max(parseFloat(paddingLeft) || 0, parseFloat(paddingRight) || 0);
  probe.remove();
  return { width: document.documentElement.clientWidth, small, large, dpr: devicePixelRatio || 1, notch };
}

/** The address bar of a phone sliding away is no reason to move anything, so only real changes count. */
export const sameScreen = (a: Screen, b: Screen) =>
  a.width === b.width && Math.abs(a.small - b.small) <= 1 && a.dpr === b.dpr;

/** Hands the sizes to the styles. */
export function applySizes({ classes, vars }: Pick<Sizes, "classes" | "vars">) {
  const root = document.documentElement;
  for (const [name, on] of Object.entries(classes)) root.classList.toggle(name, on);
  for (const [name, value] of Object.entries(vars)) root.style.setProperty(`--${name}`, `${value}px`);
}

/** Before the first paint, and whenever the window changes while there's no town. */
function fitPage(read: typeof readScreen, count: typeof measure, apply: typeof applySizes) {
  const fit = () => apply(count(read()));
  fit();
  addEventListener("resize", () => {
    if (!document.documentElement.dataset.walk) fit();
  });
}

/** People who save data get the page without the town. */
function respectDataSaving() {
  const { connection } = navigator as Navigator & { connection?: { saveData?: boolean } };
  if (connection?.saveData) document.documentElement.classList.add("plain");
}

/** The town will be there soon, so the still pictures of the other places wait until someone scrolls. */
function waitWithPictures() {
  const { classList } = document.documentElement;
  classList.add("early");
  addEventListener("scroll", () => classList.remove("early"), { once: true, passive: true });
}

/** All of it as a script for the page itself. */
export const sizesScript = [
  `(${fitPage})(${readScreen},${measure},${applySizes})`,
  `(${respectDataSaving})()`,
  `(${waitWithPictures})()`,
].join(";");
