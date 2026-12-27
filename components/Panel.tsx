import { Sprite } from "@/components/Sprite";
import { companions, labels, type Companion } from "@/lib/content";

function Switch({ id, on, children }: { id: string; on: boolean; children: string }) {
  return (
    <button className="switch" id={id} type="button" role="switch" aria-checked={on}>
      {children}
      <span aria-hidden="true">
        <span className="on">{labels.on}</span>
        <span className="off">{labels.off}</span>
      </span>
    </button>
  );
}

/** Opens from the companion's face in the bar. The browser closes it with Escape or a click beside it. */
export function Panel() {
  return (
    <div className="panel box on-paper" id="panel" popover="auto" role="dialog" aria-label={labels.settings}>
      <div role="group" aria-labelledby="who">
        <p id="who">{labels.who}</p>
        {(Object.keys(companions) as Companion[]).map((name) => (
          <button className="animal" key={name} type="button" data-who={name} aria-pressed={name === "panda"}>
            <span className="picture">
              <Sprite name={`front-${name}`} />
            </span>
            <span>
              <b>{companions[name].name}</b> <span className="about">{companions[name].who}</span>
            </span>
          </button>
        ))}
      </div>
      <div>
        <div className="pace" role="group" aria-labelledby="pace">
          <p id="pace">{labels.pace}</p>
          <div>
            {Object.entries(labels.paces).map(([pace, name]) => (
              <button key={pace} type="button" data-pace={pace} aria-pressed={pace === "medium"}>
                {name}
              </button>
            ))}
          </div>
        </div>
        <Switch id="sound" on={false}>
          {labels.sound}
        </Switch>
        <Switch id="wind" on>
          {labels.wind}
        </Switch>
        <Switch id="walking" on={false}>
          {labels.walking}
        </Switch>
      </div>
    </div>
  );
}
