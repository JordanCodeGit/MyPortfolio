import { Corners } from "@/components/Sign";
import { labels, type Picture } from "@/lib/content";

type Props = {
  picture: Picture;
  /** The bigger version that opens on a click. */
  full?: Omit<Picture, "alt">;
};

/**
 * A photo or screenshot in the text. While the town is there, the same picture hangs on a billboard or on the
 * stage, and this one only shows its link to people who use the keyboard.
 */
export function Shot({ picture, full }: Props) {
  const image = <img {...picture} loading="lazy" decoding="async" />;
  return (
    <figure className="shot">
      {full ? (
        <a href={full.src} data-full={`${full.width} ${full.height}`}>
          {image}
          <span>
            <Corners /> {labels.open}
          </span>
        </a>
      ) : (
        image
      )}
    </figure>
  );
}
