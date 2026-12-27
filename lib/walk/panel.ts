import { readChoices, remember, type Choices } from "./choices.ts";
import type { Pace } from "./route.ts";
import { Sound } from "./sound.ts";
import type { Companion } from "./world.ts";

const all = (selector: string) => [...document.querySelectorAll<HTMLElement>(selector)];

/**
 * What visitors can change: with the panel behind the companion's face, with the note in the bar, and by picking an
 * animal on the first screen.
 */
export class Panel {
  readonly choices = readChoices();
  readonly sound: Sound;

  /** `changed` hears of every choice, also when it's the same animal again. */
  constructor(changed: (choice: keyof Choices) => void, signal: AbortSignal) {
    this.sound = new Sound(() => this.show(), signal);
    const press = (selector: string, act: (button: HTMLElement) => void) => {
      for (const button of all(selector)) button.addEventListener("click", () => act(button), { signal });
    };
    const choose = <Name extends keyof Choices>(name: Name, value: Choices[Name]) => {
      this.choices[name] = value;
      remember({ [name]: value });
      this.show();
      changed(name);
    };
    press("[data-who]", ({ dataset }) => choose("companion", dataset.who as Companion));
    press("[data-pace]", ({ dataset }) => choose("pace", dataset.pace as Pace));
    press("#wind", () => choose("wind", !this.choices.wind));
    press("#walking", () => choose("walking", !this.choices.walking));
    press("#note, #sound", () => void this.sound.turn(!this.sound.on));
    signal.addEventListener("abort", () => document.querySelector<HTMLElement>("#panel")?.hidePopover?.());
    this.show();
  }

  /** The buttons, the face in the bar and the last sentence of About me say what was chosen. */
  private show() {
    const { companion, pace, wind, walking } = this.choices;
    for (const button of all("[data-who]")) button.setAttribute("aria-pressed", `${button.dataset.who === companion}`);
    for (const button of all("[data-pace]")) button.setAttribute("aria-pressed", `${button.dataset.pace === pace}`);
    for (const face of all("[data-face]")) face.hidden = face.dataset.face !== companion;
    const { on } = this.sound;
    for (const [id, checked] of Object.entries({ wind, walking, sound: on })) {
      document.getElementById(id)!.setAttribute("aria-checked", `${checked}`);
    }
    document.getElementById("note")!.setAttribute("aria-pressed", `${on}`);

    const [name, who] = all(`.animal[data-who=${companion}] :is(b, .about)`).map(({ textContent }) => textContent);
    const sentence = document.getElementById("walking-with")!;
    sentence.querySelector("b")!.textContent = name;
    sentence.lastChild!.textContent = `, ${who}.`;
  }
}

/** The sound of an animal as a word, such as "Meow!". */
export const saysOf = (who: Companion) =>
  document.querySelector<HTMLElement>(`[data-who=${who}][data-says]`)?.dataset.says ?? "";
