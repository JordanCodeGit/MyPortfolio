import { sizeInDots } from "./canvas.ts";
import type { Box, Street } from "./world.ts";

/** The stops with a picture. The first three hang on billboards, the last one is on the screen of the stage. */
const STOPS = ["hiowy-app", "uemkasolve-app", "logicheck-app", "stage"];
const BOARD = [140, 78];

type Board = { x: number; image: HTMLImageElement; source: string };

/** Copies of the pictures in the text, hanging in the town. */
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
      return [{ x, image, source: original.src }];
    });
  }

  /** Only loads the pictures that are coming closer. */
  draw(cam: number, cols: number) {
    for (const { x, image, source } of this.boards) {
      if (!image.src && Math.abs(x - cam) < cols * 2) image.src = source;
    }
  }
}
