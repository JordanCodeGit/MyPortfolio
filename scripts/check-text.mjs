// Stops the build while a fact is still missing, so nobody ever sees a [PLACEHOLDER] on the live page.
// Set ALLOW_PLACEHOLDERS=1 to build a version for yourself in the meantime.
import { readFileSync } from "node:fs";

const file = "lib/content.ts";
const missing = readFileSync(file, "utf8")
  .split("\n")
  .map((line, index) => ({ line: line.trim(), number: index + 1 }))
  .filter(({ line }) => line.includes("[PLACEHOLDER") && !line.startsWith("*"));

for (const { line, number } of missing) console.error(`${file}:${number}  ${line}`);

if (missing.length > 0) {
  console.error(`${missing.length} missing fact(s).`);
  if (process.env.ALLOW_PLACEHOLDERS !== "1") process.exit(1);
}
