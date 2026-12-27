import type { CSSProperties } from "react";
import { art } from "@/lib/walk/world";

/** Small drawings and their size in dots. */
const SIZES = {
  head: [22, 19],
  arrow: [9, 6],
  "icon-owy": [22, 25],
  "icon-fluffy": [23, 17],
  "icon-panda": [20, 15],
  "front-owy": [22, 25],
  "front-fluffy": [33, 25],
  "front-panda": [31, 25],
} as const;

/** Enlarged so that one dot is always a whole number of screen pixels, see controls.css. */
export function Sprite({ name }: { name: keyof typeof SIZES }) {
  const [width, height] = SIZES[name];
  const style = { "--wide": width } as CSSProperties;
  return <img className="sprite" src={art(name)} alt="" width={width} height={height} style={style} loading="lazy" />;
}
