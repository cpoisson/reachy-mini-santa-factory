// What the guide tests share: a small content directory (test/fixtures/content) that stands for
// content/ and a language pack, so no test depends on the game's real texts.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

export const contentDir = fileURLToPath(new URL("./content", import.meta.url));
const read = (name) => readFileSync(new URL(`./content/${name}`, import.meta.url), "utf8");

/** content/lines.json: `{ category: { emotion, info?, gesture? } }`. */
export const categories = JSON.parse(read("lines.json"));
/** content/fr/guide.json, the texts the game tells the conversation model. */
export const fr = JSON.parse(read("fr/guide.json"));
/** content/fr/instructions.txt and greeting.txt. */
export const instructions = read("fr/instructions.txt");
export const greeting = read("fr/greeting.txt");
