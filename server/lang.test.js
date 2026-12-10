import { test } from "node:test";
import assert from "node:assert/strict";
import { listLanguages, loadLanguage, personaInstructions } from "./lang.js";

import { contentDir, categories } from "../test/fixtures/guide.js";

test("the French pack is found and loaded", () => {
  assert.ok(listLanguages(contentDir).includes("fr"));
  const fr = loadLanguage(contentDir, "fr");
  assert.equal(fr.pack.name, "Français");
  assert.match(fr.instructions, /\[USINE\]/);
  assert.ok(fr.greeting.length > 0);
  assert.deepEqual(fr.categories, categories, "the categories of lines come with the pack");
  assert.ok(fr.texts.situations && fr.texts.announce);
});

test("the server builds the persona with the page's function (web/persona.js)", () => {
  const fr = loadLanguage(contentDir, "fr");
  assert.equal(personaInstructions(fr, []), fr.instructions);
  assert.match(personaInstructions(fr, ["Alpha"]), /Alpha/);
});
