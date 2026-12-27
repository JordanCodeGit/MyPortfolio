import { hourAt, spot, type Route } from "./route.ts";

/** A view on the way: where it starts, and what time it is there. */
export type Sight = { cam: number; hour: number };

/** Everything that passes by on the way, so each picture is only coloured for the hours it's seen in. */
export function sightsAlong(route: Route, tall: boolean): Sight[] {
  const sights: Sight[] = [];
  const end = route.at(-1)!.way;
  for (let way = 0; way <= end + 12; way += 12) {
    const at = spot(route, Math.min(way, end), tall);
    sights.push({ cam: at.cam, hour: hourAt(at) });
  }
  return sights;
}
