import { STOPS, type StopId } from "@/lib/content";
import { STOP_HOURS } from "@/lib/walk/route";
import { skyGradient } from "@/lib/walk/sky";

/** Not upright, or too low to see enough of the town upright. The styles use the same line. */
const WIDE = "(min-aspect-ratio: 21/20) and (min-width: 700px), (min-aspect-ratio: 21/20) and (max-height: 519px)";

/**
 * A picture of the town at this place. It's there until the town itself has loaded, and it stays for people without
 * scripts or with data saving. One pixel is one dot, and the sky is a plain gradient behind it.
 */
export function Still({ stop }: { stop: StopId }) {
  const sky = skyGradient(STOP_HOURS[STOPS.indexOf(stop)]);
  return (
    <picture className="still" style={{ background: sky }}>
      <source media={WIDE} srcSet={`/stills/${stop}-wide.webp`} width={860} height={176} />
      <img
        src={`/stills/${stop}-phone.webp`}
        alt=""
        width={262}
        height={176}
        loading={stop === "start" ? "eager" : "lazy"}
        decoding="async"
      />
    </picture>
  );
}
