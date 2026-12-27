import type { Pace } from "./route.ts";
import type { Companion } from "./world.ts";

/** What visitors can change. It's remembered on their own device and never sent anywhere. */
export type Choices = {
  companion: Companion;
  pace: Pace;
  wind: boolean;
  /** To walk although the device prefers less movement. */
  walking: boolean;
};

const KEY = "choices";
const USUAL: Choices = { companion: "panda", pace: "medium", wind: true, walking: false };
const POSSIBLE: { [Name in keyof Choices]: Choices[Name][] } = {
  companion: ["owy", "fluffy", "panda"],
  pace: ["slow", "medium", "fast"],
  wind: [true, false],
  walking: [true, false],
};

function chosen(): Partial<Choices> {
  try {
    const found = Object(JSON.parse(localStorage.getItem(KEY) ?? "{}"));
    const valid = Object.entries(POSSIBLE).filter(([name, values]) => (values as unknown[]).includes(found[name]));
    return Object.fromEntries(valid.map(([name]) => [name, found[name]]));
  } catch {
    return {};
  }
}

export const readChoices = (): Choices => ({ ...USUAL, ...chosen() });

export function remember(choice: Partial<Choices>) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...chosen(), ...choice }));
  } catch {
    // The browser doesn't allow it. Then the choice is only for this visit.
  }
}
