import { Sprite } from "@/components/Sprite";
import { companions, labels, type Companion } from "@/lib/content";

/** On the first screen: one button on each of the three animals. lib/walk/pick.ts puts them in place. */
export function Pick() {
  return (
    <div className="pick" role="group" aria-labelledby="question">
      <p className="question box on-paper" id="question">
        {labels.who}
      </p>
      <span className="arrow">
        <Sprite name="arrow" />
      </span>
      {(Object.keys(companions) as Companion[]).map((who) => (
        <button key={who} type="button" data-who={who} data-says={companions[who].says} aria-pressed={who === "panda"}>
          <span>{companions[who].name}</span>
        </button>
      ))}
    </div>
  );
}
