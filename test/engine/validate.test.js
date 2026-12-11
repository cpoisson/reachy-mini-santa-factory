import { test } from "node:test";
import assert from "node:assert/strict";
import { validateContent } from "../../web/engine/validate.js";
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
  assert.ok(has(problems((c) => { c.scenes.find((s) => s.id === "flight").need = 0; }), "flight.need"));
  assert.ok(has(problems((c) => { c.scenes.find((s) => s.id === "flight").need = 1.5; }), "flight.need"));
  assert.ok(has(problems((c) => { c.scenes.find((s) => s.id === "flight").voice = "no"; }), "voice"));
  assert.ok(has(problems((c) => { c.scenes.find((s) => s.id === "sleigh").story.rows = 0; }), "sleigh.story.rows"));
  assert.ok(has(problems((c) => { c.scenes.find((s) => s.id === "sleigh").solo.rows = 6; }), "sleigh.solo.rows"));
  assert.ok(has(problems((c) => { c.scenes.find((s) => s.id === "flight").rowMs = [1000]; }), "flight.rowMs"));
  assert.ok(has(problems((c) => { c.scenes.find((s) => s.id === "flight").slow.windowMs = 0; }), "flight.slow.windowMs"));
  assert.ok(has(problems((c) => { c.scenes.find((s) => s.id === "mail").swaps = "two"; }), "mail.swaps"));
  assert.ok(has(problems((c) => { delete c.modes.sleigh; }), "modes.sleigh"));
  assert.ok(has(problems((c) => { c.scenes.find((s) => s.id === "wrap").solo.rounds = 0; }), "wrap.solo.rounds"));
});

test("toys: a part for each pick in each slot, and its name in the pack", () => {
  assert.ok(has(problems((c) => { c.toys = { parts: c.toys.parts }; }), "toys.slots"));
  assert.ok(has(problems((c) => { c.toys = { ...c.toys, parts: { ...c.toys.parts, feet: { red: "wheels" } } }; }), "toys.parts.feet.green"));
  assert.ok(has(problems((c) => { c.toyNames = { ...c.toyNames, parts: { ...c.toyNames.parts, head: { red: "bear" } } }; }), "toyNames.parts.head.yellow"));
});

test("lines: shape, emotion and placeholders", () => {
  assert.ok(has(problems((c) => { c.lines.idle.variants = ["", "x"]; }), "lines.idle.variants[0]"));
  assert.ok(has(problems((c) => { c.lines.idle.emotion = "no_such_move"; }), "unknown emotion"));
  assert.ok(has(problems((c) => { c.lines.idle.variants = ["hello {name}"]; }), "{name}"));
  assert.ok(has(problems((c) => { c.lines.idle = ["a"]; }), "lines.idle"));
});
