import { makeDiv, sizeInDots } from "./canvas.ts";
import type { Scene } from "./scene.ts";
import type { Line } from "./words.ts";
import type { Box, Street } from "./world.ts";

/** The stops with a picture. The first three hang on billboards, the last one is on the screen of the stage. */
const STOPS = ["hiowy-app", "uemkasolve-app", "logicheck-app", "stage"];
const BOARD = [140, 78];

/** The sign in the corner of a picture that can be opened. */
const SIGN = 13;

type Board = { box: Box; image: HTMLImageElement; source: string };

/** Copies of the pictures in the text, hanging in the town. A click on one presses the link in the text. */
export class Boards {
  private readonly boards: Board[];

  constructor(street: Street, road: HTMLElement) {
    const boxes: Box[] = [...street.boards.map(([x, y]): Box => [x, y, BOARD[0], BOARD[1]]), street.screen];
    this.boards = STOPS.flatMap((id, i) => {
      const original = document.querySelector<HTMLImageElement>(`#${id} .shot img`);
      if (!original) return [];
      const [x, y, width, height] = boxes[i];
      const image = new Image();
      image.alt = "";
      image.className = "board";
      sizeInDots(image, width, height, x, y);
      road.append(image);
      const link = original.closest("a");
      if (link) {
        image.classList.add("opens");
        image.addEventListener("click", () => link.click());
        const sign = makeDiv("corner", road);
        sign.append(link.querySelector("svg")!.cloneNode(true));
        sizeInDots(sign, SIGN, SIGN, x + width - SIGN, y + height - SIGN);
      }
      return [{ box: boxes[i], image, source: original.src }];
    });
  }

  /** Only loads the pictures that are coming closer. */
  draw(cam: number, cols: number) {
    for (const { box, image, source } of this.boards) {
      if (!image.src && Math.abs(box[0] - cam) < cols * 2) image.src = source;
    }
  }

  /** Where the pictures are on the screen, in dots. */
  inView({ sizes: { cols, down }, cam, lift }: Pick<Scene, "sizes" | "cam" | "lift">): Line[] {
    return this.boards.flatMap(({ box: [x, y, width, height] }) => {
      const [left, top] = [x - Math.round(cam), y + down + lift];
      return left < cols && left + width > 0 ? [[left, top, left + width, top + height] as Line] : [];
    });
  }
}
