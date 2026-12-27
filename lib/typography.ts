/** Curly apostrophes, and numbers that never get separated from the word that belongs to them. */
export const nice = (text: string) =>
  text
    .replaceAll("'", "\u2019")
    .replace(/(\d) (?=[a-z]|December)/g, "$1\u00a0")
    .replace(/\b(of|TOEIC) (?=\d)/g, "$1\u00a0");
