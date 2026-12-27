import { labels, me, menu } from "@/lib/content";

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
    </nav>
  );
}
