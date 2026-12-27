export const clamp = (v: number, least: number, most: number) => Math.min(most, Math.max(least, v));

/** From a to b, t runs from 0 to 1. */
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** Starts and ends gently. */
export const soft = (t: number) => t * t * (3 - 2 * t);
