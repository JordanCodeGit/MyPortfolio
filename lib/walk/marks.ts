import { mix } from "./math.ts";

/** A square on the dotted line in the bar, and the stop it stands for. */
export type Square = { stop: number; x: number };

/** This far before the first square he comes in. */
const BEFORE = 64;

/** The words in the bar with the middle of each one. Projects has three squares, one for every second stop. */
export function squares(words: { stop: number; x: number; squares: number }[], apart: number): Square[] {
  const line = words.flatMap(({ stop, x, squares: many }) =>
    Array.from({ length: many }, (_, i) => ({ stop: stop + 2 * i, x: x + (i - (many - 1) / 2) * apart })),
  );
  return [{ stop: 0, x: line[0].x - BEFORE }, ...line];
}

/** Where his head is. `at` 2.5 means halfway between the third and the fourth stop. */
export function headAt(line: Square[], at: number): number {
  const next = line.findIndex(({ stop }) => stop > at);
  if (next < 1) return (next === 0 ? line[0] : line.at(-1)!).x;
  const [before, after] = [line[next - 1], line[next]];
  return mix(before.x, after.x, (at - before.stop) / (after.stop - before.stop));
}

/** Which word in the bar this stop belongs to. -1: none, he's still at the start. */
export const currentPlace = (places: number[], stop: number) => places.findLastIndex((place) => place <= stop);
