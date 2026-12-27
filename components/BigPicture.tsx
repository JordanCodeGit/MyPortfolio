import { Cross } from "@/components/Sign";
import { labels } from "@/lib/content";

/** A picture of the page in full size. lib/walk/pictures.ts puts it in here and opens it. */
export const BigPicture = () => (
  <dialog className="full" id="full" aria-label={labels.full}>
    <button className="square on-paper" type="button" aria-label={labels.close}>
      <Cross />
    </button>
  </dialog>
);
