import type { StopId } from "@/lib/content";

type Props = {
  id: StopId;
  /** From Experience on it's dark outside, so the words are light. */
  evening?: boolean;
  /** Stands next to the words instead of between them. */
  photo?: React.ReactNode;
  children: React.ReactNode;
};

/** One place in the town. The words are normal page text; the town is drawn behind and in front of them. */
export function Stop({ id, evening = false, photo, children }: Props) {
  return (
    <section id={id} className={evening ? "stop evening" : "stop"}>
      {photo}
      <div className="copy">{children}</div>
    </section>
  );
}
