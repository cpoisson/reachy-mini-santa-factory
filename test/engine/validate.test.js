import { test } from "node:test";
import assert from "node:assert/strict";
import { validateContent } from "../../web/engine/validate.js";
import { numberWords } from "../../web/engine/words.js";
import { makeContent } from "./fixtures.js";

const problems = (mutate) => {
  const c = makeContent();
  mutate(c);
  return validateContent(c, c.emotions);
};
const has = (list, text) => list.some((p) => p.includes(text));

test("the neutral data of content/ with a fixture pack is valid", () => {
  assert.deepEqual(validateContent(makeContent(), makeContent().emotions), []);
});

test("a missing category of lines is not a problem", () => {
  assert.deepEqual(problems((c) => { c.lines = {}; }), []);
});

test("picks, settings and numbers", () => {
  assert.ok(has(problems((c) => { c.picks = c.picks.slice(0, 2); }), "picks"));
  assert.ok(has(problems((c) => { c.settings.idleMs = 0; }), "settings.idleMs"));
  assert.ok(has(problems((c) => { c.settings.players = 0; }), "settings.players"));
  assert.ok(has(problems((c) => { c.numbers = ["zero"]; }), "numbers"));
});

test("scenes", () => {
  assert.ok(has(problems((c) => { c.scenes = c.scenes.filter((s) => s.id !== "wrap"); }), 'missing "wrap"'));
  assert.ok(has(problems((c) => { c.scenes.find((s) => s.id === "mail").story.letters = 0; }), "mail.story.letters"));
  assert.ok(has(problems((c) => { c.scenes.find((s) => s.id === "flight").taps = 0; }), "flight.taps"));
  assert.ok(has(problems((c) => { c.scenes.find((s) => s.id === "sleigh").tiltMax = 2; }), "tiltMax"));
  assert.ok(has(problems((c) => { delete c.modes.sleigh; }), "modes.sleigh"));
  assert.deepEqual(problems((c) => { c.scenes.find((s) => s.id === "wrap").solo.rounds = 0; }), []); // until Escape
});

test("toys and their names", () => {
  assert.ok(has(problems((c) => { c.toys[0].steps = ["red", "blue"]; }), 'unknown pick "blue"'));
  assert.ok(has(problems((c) => { delete c.toyNames.train; }), "toyNames.train"));
  assert.ok(has(problems((c) => { c.toys = c.toys.filter((t) => t.funny); }), "no toy to build"));
  assert.ok(has(problems((c) => { c.toys = c.toys.filter((t) => !t.funny); }), "no funny toy"));
});

test("lines: shape, emotion and placeholders", () => {
  assert.ok(has(problems((c) => { c.lines.idle.variants = ["", "x"]; }), "lines.idle.variants[0]"));
  assert.ok(has(problems((c) => { c.lines.idle.emotion = "no_such_move"; }), "unknown emotion"));
  assert.ok(has(problems((c) => { c.lines.idle.variants = ["hello {name}"]; }), "{name}"));
  assert.ok(has(problems((c) => { c.lines.idle = ["a"]; }), "lines.idle"));
});

test("numberWords: words from the pack, digits outside the list", () => {
  assert.equal(numberWords(3, ["zero", "one", "two", "three"]), "three");
  assert.equal(numberWords(9, ["zero"]), "9");
});
