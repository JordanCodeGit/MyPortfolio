const NOTE = [
  ".............",
  "....#########",
  "....#########",
  "....#.......#",
  "....#.......#",
  "....#.......#",
  "....#.......#",
  ".####....####",
  "#####...#####",
  "#####...#####",
  ".###.....###.",
  ".............",
];
const CROSS = [
  "##.....##",
  "###...###",
  ".###.###.",
  "..#####..",
  "...###...",
  "..#####..",
  ".###.###.",
  "###...###",
  "##.....##",
];

const CORNERS = [
  "###...###",
  "#.......#",
  "#.......#",
  ".........",
  ".........",
  ".........",
  "#.......#",
  "#.......#",
  "###...###",
];

const paint = (rows: string[]) =>
  rows.flatMap((row, y) => [...row].map((dot, x) => (dot === "#" ? `M${x} ${y}h1v1h-1z` : ""))).join("");

/** Signs on buttons, made of dots like the town. One dot is two pixels. */
function Sign({ rows, children }: { rows: string[]; children?: React.ReactNode }) {
  const [width, height] = [rows[0].length, rows.length];
  return (
    <svg viewBox={`0 0 ${width} ${height}`} width={width * 2} height={height * 2} shapeRendering="crispEdges" aria-hidden="true">
      <path fill="currentColor" d={paint(rows)} />
      {children}
    </svg>
  );
}

export const Cross = () => <Sign rows={CROSS} />;

/** A picture can be opened in full size. */
export const Corners = () => <Sign rows={CORNERS} />;

/** The line through it shows that the sound is off. */
export const Note = () => (
  <Sign rows={NOTE}>
    <g className="slash">
      <path fill="var(--color-paper)" d={NOTE.map((_, y) => `M${y - 1} ${y}h4v1h-4z`).join("")} />
      <path fill="currentColor" d={NOTE.map((_, y) => `M${y} ${y}h2v1h-2z`).join("")} />
    </g>
  </Sign>
);
