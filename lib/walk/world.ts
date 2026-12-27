import data from "./world.json";

/**
 * What is written down about the drawings: where everything stands and which colours the hours have.
 * Every position and size is in dots. The street is 300 dots high.
 */

export type Color = [red: number, green: number, blue: number];
export type Box = [x: number, y: number, width: number, height: number];
export type Companion = "owy" | "fluffy" | "panda";

export type Hour = {
  /** From the top (0) to the bottom (1). */
  sky: [height: number, color: Color][];
  /** What the light of this hour does to every colour. */
  tint: Color;
  /** The colour of the air, and how much of it lies over the mountains, the hills and the trees. */
  haze: Color;
  amount: [far: number, middle: number, trees: number];
  /** Light side, middle and shadow of a cloud. */
  clouds: [Color, Color, Color];
  /** 1: the lanterns are on. */
  lamp: number;
  stars: number;
};

export type RowName = "far" | "mid" | "tree" | "road" | "audience";
export type Row = { top: number; height: number; pieces: [file: string, x: number, width: number][] };

export type Street = {
  width: number;
  layers: Record<RowName, Row>;
  /** The highest row of the houses, billboards and lanterns, for every 8 dots of the street. 200: only hills. */
  skyline: number[];
  /** Upper left corners of the three billboards. */
  boards: [x: number, y: number][];
  /** The big screen on the stage. */
  screen: Box;
  /** From this x on the ground is this much higher: the steps of the stage. */
  ground: [x: number, height: number][];
  lights: [x: number, y: number, radius: number, strength: number][];
  /** Light in the air around a lantern (0, orange) or a lamp (1, yellow). */
  glow: [x: number, y: number, radius: number, strength: number, yellow: number][];
  bulbs: Box[];
  /** Where Owy waits at the school, and where the bench at the end stands. */
  owl: [x: number, foot: number];
  bench: [x: number, foot: number];
};

export type View = {
  /** For every stop: left edge of the view, and where Jordan stands. */
  stops: [cam: number, x: number][];
  /** Where the three animals wait on the first screen. */
  homes: Record<Companion, [x: number, foot: number]>;
  /** The mountains stand this many dots further to the right. */
  shift: number;
  /** What floats in the sky, as seen in the view of its stop. */
  kite: [x: number, y: number];
  birds: [x: number, y: number];
  moon: [x: number, y: number];
  clouds: [stop: number, x: number, y: number, kind: string][];
};

export type World = {
  version: string;
  /** How far each row moves when the street moves by one dot. */
  speeds: Record<"far" | "mid" | "tree" | "road" | "grass" | "clouds" | "birds" | "kite", number>;
  /** Where each figure is in people.webp. */
  sprites: Record<string, Box>;
  /** Where each cloud is in clouds.webp: first row, height, and the row it floats on. */
  cloudKinds: Record<string, [top: number, height: number, base: number]>;
  hours: Record<"morning" | "noon" | "golden" | "dusk" | "night", Hour>;
  streets: Record<"phone" | "wide", Street>;
  views: Record<"phone" | "laptop" | "wide", View>;
  /** The portrait comes in these heights. */
  faces: Record<string, [width: number, height: number]>;
  /** The part of the song that repeats, in seconds. */
  song: { start: number; length: number };
};

export const world = data as unknown as World;

/** The address of a picture. It changes when the drawings change, so browsers can keep the old one forever. */
export const art = (name: string) => `/town/${name}.webp?v=${world.version}`;
