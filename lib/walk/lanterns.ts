import { threshold, type Dots } from "./dots.ts";
import { mix } from "./math.ts";
import type { Street } from "./world.ts";

type Lamp = [x: number, y: number, radius: number, strength: number, ...rest: number[]];

const ORANGE = [255, 170, 96];
const YELLOW = [255, 214, 140];
/** Under a lantern the colours of the day come back a bit warmer. */
const WARM = [1.04, 0.86 * 1.04, 0.62 * 1.04];

/** How light fades from the lamp (0) to the edge of its light (1). Worked out only once, because it's slow. */
const FINE = 4096;
const fading = (power: number) => Float32Array.from({ length: FINE + 1 }, (_, i) => (1 - i / FINE) ** power);
const GROUND = fading(0.85);
const AIR = fading(1.3);

/**
 * Lights a piece of the street in the evening: pools of light in steps of dots, and a glow in the air.
 * `left` and `top` say where the piece lies in the town.
 */
export function shine(evening: Dots, day: Dots, left: number, top: number, { lights, glow }: Pick<Street, "lights" | "glow">) {
  const { width, height } = evening;
  const light = () => new Float32Array(width * height);

  /** Where lights overlap, the brightest one counts. Pools of light on the ground are a bit flatter than a circle. */
  const spread = (to: Float32Array, [x, y, radius, strength]: Lamp, flat: number, fades: Float32Array) => {
    if (x + radius < left || x - radius > left + width) return;
    const last = Math.min(height, y + radius / flat - top);
    for (let v = Math.max(0, Math.floor(y - radius / flat - top)); v < last; v++) {
      const below = ((v + top - y) * flat) ** 2;
      const reach = Math.sqrt(Math.max(0, radius * radius - below));
      const end = Math.min(width, x + reach - left);
      for (let u = Math.max(0, Math.ceil(x - reach - left)); u < end; u++) {
        const beside = u + left - x;
        const away = Math.sqrt(beside * beside + below) / radius;
        const here = strength * fades[Math.round(away * FINE)];
        const i = v * width + u;
        if (here > to[i]) to[i] = here;
      }
    }
  };
  const [ground, orange, yellow] = [light(), light(), light()];
  for (const lamp of lights) spread(ground, lamp, 1.12, GROUND);
  for (const lamp of glow) spread(lamp[4] ? yellow : orange, lamp, 1, AIR);

  const { data } = evening;
  for (let i = 0; i < ground.length; i++) {
    const at = i * 4;
    const air = Math.max(orange[i], yellow[i]);
    const drawn = data[at + 3] > 0;
    if ((drawn ? ground[i] : air) === 0) continue;
    const dither = threshold((i % width) + left, Math.floor(i / width) + top);
    if (drawn) {
      const strength = Math.min(1, Math.floor(ground[i] * 6 + dither) / 6);
      for (let c = 0; c < 3; c++) data[at + c] = mix(data[at + c], Math.min(255, day.data[at + c] * WARM[c]), strength);
    } else {
      const color = yellow[i] > orange[i] ? YELLOW : ORANGE;
      for (let c = 0; c < 3; c++) data[at + c] = color[c];
      data[at + 3] = (Math.floor(air * 14 + dither) / 14) * 255;
    }
  }
}
