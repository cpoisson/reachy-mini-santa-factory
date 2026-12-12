import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { mergeContent, PACK_JSON } from "../web/content.js";

const load = (path) => JSON.parse(readFileSync(new URL(`../content/${path}.json`, import.meta.url), "utf8"));
const data = Object.fromEntries(["picks", "scenes", "toys", "lines", "settings", "emotions"].map((n) => [n, load(n)]));
const pack = Object.fromEntries(PACK_JSON.map((n) => [n, load(`fr/${n}`)]));

test("the data and the French pack make the content of the engine", () => {
  const content = mergeContent(data, pack);
  for (const key of ["picks", "scenes", "toys", "lines", "settings", "emotions", "numbers", "modes", "toyNames", "screen"]) {
    assert.ok(key in content, key);
  }
  assert.deepEqual(content.picks[0], { id: "red", color: "#e5343a", seal: "heart", arrow: "ArrowLeft", key: "r", label: "Rouge", spoken: "rouge", say: "à gauche", words: ["cœur", "gauche"] });
  assert.deepEqual(content.picks.map((p) => p.key), ["r", "v", "j"]);
  assert.equal(content.scenes, data.scenes);
  assert.equal(content.toys, data.toys);
  assert.deepEqual(Object.keys(content.lines), Object.keys(data.lines));
  for (const [category, line] of Object.entries(content.lines)) {
    assert.equal(line.emotion, data.lines[category].emotion, category);
    assert.ok(line.variants.length >= 3, category);
  }
  assert.equal(content.lines.welcome.emotion, "welcoming1");
  assert.equal(content.emotions, data.emotions.moves);
  assert.equal(content.numbers[3], "trois");
  assert.deepEqual(Object.keys(content.modes), ["story", "mail", "machine", "wrap", "sleigh", "flight", "choir"]);
  assert.equal(content.modes.mail.label, "Le courrier");
  for (const slot of data.toys.slots) {
    for (const pick of content.picks) assert.ok(content.toyNames.parts[slot][pick.id], `${slot}.${pick.id}`);
  }
  assert.equal(content.toyNames.parts.head.red, "un ours");
  assert.equal(content.go[0], "abracadabra", "the magic word asked by voice for Go");
  assert.ok(content.toyWords.bear.includes("nounours"));
  assert.equal(content.screen.title, "La Fabrique à jouets du Père Noël");
  assert.equal(content.screen.finale, "Joyeux Noël");
  assert.ok(content.guide.situations.arrival);
});

test("a pack without texts still gives every key, with empty values", () => {
  const content = mergeContent(data, {});
  assert.deepEqual(content.picks[1], data.picks[1]);
  assert.deepEqual(content.lines.turn, { emotion: null, info: true, variants: [] });
  assert.deepEqual(content.toyNames, {});
  assert.deepEqual(content.screen, {});
});
