import { Note } from "@/components/Sign";
import { Sprite } from "@/components/Sprite";
import { companions, labels, me, menu, type Companion } from "@/lib/content";

/** The bar at the top: name, places, CV, sound and companion. The dotted line shows how far he has walked. */
export function Bar() {
  return (
    <nav className="bar" aria-label={labels.bar}>
      <a className="name" href="#start">
        {me.name}
      </a>
      <ol className="places">
        {menu.map(({ label, short, to }) => (
          <li key={to} className={to === "hiowy" ? "three" : undefined}>
            <a href={`#${to}`}>
              {short ?? label}
              {short && <span className="long">{label.slice(short.length)}</span>}
            </a>
          </li>
        ))}
      </ol>
      <a className="button full cv" id="cv" href={me.cv} target="_blank" rel="noopener">
        <span className="long">{labels.viewCv.slice(0, -labels.cv.length)}</span>
        {labels.cv}
      </a>
      <button className="square on-paper" id="note" type="button" aria-pressed="false" aria-label={labels.sound} title={labels.sound}>
        <Note />
      </button>
      <button className="square on-paper" id="companion" type="button" popoverTarget="panel" aria-label={labels.settings}>
        {(Object.keys(companions) as Companion[]).map((who) => (
          <span key={who} data-face={who} hidden={who !== "panda"}>
            <Sprite name={`icon-${who}`} />
          </span>
        ))}
      </button>
      <span className="head" aria-hidden="true">
        <Sprite name="head" />
      </span>
    </nav>
  );
}
