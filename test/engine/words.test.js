import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { numberWords, toyName, partName } from "../../web/engine/words.js";

const pack = (lang) => JSON.parse(readFileSync(new URL(`../../content/${lang}/pack.json`, import.meta.url), "utf8"));
const toys = JSON.parse(readFileSync(new URL("../../content/toys.json", import.meta.url), "utf8"));
const PICKS = ["red", "green", "yellow"];
const every = () => PICKS.flatMap((head) => PICKS.flatMap((body) => PICKS.map((feet) => ({ head, body, feet }))));

test("numberWords: words from the pack, digits outside the list", () => {
  assert.equal(numberWords(3, ["zero", "one", "two", "three"]), "three");
  assert.equal(numberWords(9, ["zero"]), "9");
});

test("toyName: a French toy is composed from its parts", () => {
  const names = pack("fr").toyNames;
  assert.equal(toyName({ head: "red", body: "red", feet: "red" }, names), "un ours à pois à roulettes");
  assert.equal(toyName({ head: "yellow", body: "green", feet: "yellow" }, names), "un dragon à rayures à palmes");
  // the 27 toys have 27 different names
  assert.equal(new Set(every().map((t) => toyName(t, names))).size, 27);
});

test("toyName: every language names its 27 toys, all different, with no placeholder left", () => {
  for (const lang of ["fr", "en", "de", "es", "pt"]) {
    const names = pack(lang).toyNames;
    const all = every().map((t) => toyName(t, names));
    assert.equal(new Set(all).size, 27, lang);
    assert.ok(all.every((n) => n && !/[{}]/.test(n) && !/\s{2}/.test(n)), lang);
  }
  assert.deepEqual(toys.slots, ["head", "body", "feet"]);
});

test("toyName: a template per head, and no template at all", () => {
  const parts = { head: { red: "bear", green: "rabbit" }, body: { red: "spotty" }, feet: { red: "on wheels" } };
  const perHead = { toy: { red: "a {body} {head} {feet}", green: "one {head}, {body}, {feet}" }, parts };
  assert.equal(toyName({ head: "red", body: "red", feet: "red" }, perHead), "a spotty bear on wheels");
  assert.equal(toyName({ head: "green", body: "red", feet: "red" }, perHead), "one rabbit, spotty, on wheels");
  assert.equal(toyName({ head: "red", body: "red", feet: "red" }, { parts }), "bear spotty on wheels");
  // a missing word leaves no hole
  assert.equal(toyName({ head: "red", body: "yellow", feet: "red" }, { toy: "a {body} {head} {feet}", parts }), "a bear on wheels");
  assert.equal(toyName({ head: "red" }, undefined), "");
});

test("partName: a wished part in words, with the wish template of its slot", () => {
  const names = pack("fr").toyNames;
  assert.equal(partName("head", "green", names), "un lapin");
  assert.equal(partName("body", "red", names), "un jouet à pois");
  assert.equal(partName("feet", "yellow", names), "un jouet à palmes");
  assert.equal(partName("body", "red", { parts: names.parts }), "à pois");
  assert.equal(partName("hands", "red", names), "");
});
