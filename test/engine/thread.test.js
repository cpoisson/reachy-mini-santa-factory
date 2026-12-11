// The thread of the Story, Micro Duck's wish (docs/specs/contract.md, "The story"): its beats in
// order, the clock, the hat, the stuck gauge of the flight, the letter; none of it in a workshop alone.

import { test } from "node:test";
import assert from "node:assert/strict";
import { runGame } from "../../web/engine/story.js";
import { makeContent, createFakeIo, play, bot, limited, MENU, MODE, MODE_KEYS, WAIT, ABORT } from "./fixtures.js";

const unhandled = [];
process.on("unhandledRejection", (e) => unhandled.push(e));
test.after(() => assert.deepEqual(unhandled, []));

const T = { timeout: 5000 };
const LETTER = "Cher Père Noël, je veux être lutin. Coin";
const withLetter = () => {
  const c = makeContent();
  c.screen = { duckLetter: LETTER };
  return c;
};
const story = (options = {}, content = withLetter()) =>
  play({ script: [bot({ menu: "1", stopAfter: "bye", ...options.bot })], ...options.io }, content);

/** The calls of the thread, in order: lines, clock, hat, letter, the duck's gags, the gauge when full. */
function beats(f) {
  const out = [];
  for (const e of f.log) {
    const [a] = e.args;
    if (e.name === "say") out.push(`say:${e.args[1]?.category}`);
    else if (e.name === "factory.setClock") out.push(`clock:${a}`);
    else if (e.name === "factory.duckHat") out.push(`hat:${a}`);
    else if (e.name === "factory.showLetter") out.push(`letter:${a === null ? "null" : a}`);
    else if (e.name === "factory.duck") out.push(`duck:${a}`);
    else if (e.name === "factory.flightCharge" && a === 1) out.push("charge:1");
    else if (e.name === "factory.takeoff") out.push("takeoff");
    else if (e.name === "title") out.push("title");
  }
  return out;
}
const STORY_CATS = ["story_eve", "story_letter", "story_stuck", "story_spark", "story_reveal", "story_hat", "story_done"];
const charge = (sim) => sim.log.filter((e) => e.name === "factory.flightCharge").at(-1)?.args[0] ?? 0;
const letterOpen = (sim) => typeof sim.log.filter((e) => e.name === "factory.showLetter").at(-1)?.args[0] === "string";

test("the Story: every beat of Micro Duck's wish, in order", T, async () => {
  const f = await story();
  const keep = new Set(["hat:false", "hat:true", "clock:19", "clock:21", "clock:22", "clock:23", "clock:24", "clock:null",
    "say:arrival", "say:duck_bag", "duck:letter", "duck:spark", "charge:1", "takeoff", `letter:${LETTER}`, "letter:null",
    "say:merry_christmas", "say:bye", ...STORY_CATS.map((c) => `say:${c}`)]);
  assert.deepEqual(beats(f).filter((b) => keep.has(b)), [
    "hat:false", "clock:19", "say:arrival", "say:story_eve",
    "say:duck_bag", "duck:letter", "say:story_letter",
    "clock:21", "clock:22", "clock:23",
    "say:story_stuck", "duck:spark", "say:story_spark", "charge:1", "clock:24", "takeoff",
    "say:story_reveal", `letter:${LETTER}`, "letter:null", "hat:true", "say:story_hat",
    "say:merry_christmas", "say:story_done", "say:bye", "clock:null",
  ]);
  // each beat once
  for (const c of STORY_CATS) assert.equal(f.cats().filter((x) => x === c).length, 1, c);
  // the clock of each workshop comes once its scene starts
  const t = f.trace();
  for (const [scene, hour] of [["machine", 21], ["wrap", 22], ["sleigh", 23]]) {
    const at = f.log.findIndex((e) => e.name === "factory.setClock" && e.args[0] === hour);
    const goTo = f.log.findIndex((e) => e.name === "factory.goTo" && e.args[0] === scene);
    const reset = f.log.findLastIndex((e, i) => i < goTo && e.name === "factory.reset");
    assert.ok(reset < at && at < goTo, scene);
  }
  assert.ok(t.includes("factory.goTo:finale"));
});

test("the Story: the duck's beats look at the screen, then back at the children", T, async () => {
  const f = await story();
  const names = f.log.map((e) => (e.name === "say" ? `say:${e.args[1].category}` : e.name === "look" ? `look:${e.args[0]}` : e.name === "factory.duck" ? `duck:${e.args[0]}` : null)).filter(Boolean);
  for (const [gag, line] of [["duck:letter", "say:story_letter"], ["duck:spark", "say:story_spark"]]) {
    const g = names.indexOf(gag);
    const lastLook = names.slice(0, g).filter((x) => x.startsWith("look:")).at(-1);
    assert.equal(lastLook, "look:screen", gag);
    const l = names.indexOf(line);
    assert.ok(l > g, gag);
    assert.equal(names.slice(l).find((x) => x.startsWith("look:")), "look:front", gag);
  }
  const r = names.indexOf("say:story_reveal");
  assert.equal(names.slice(0, r).filter((x) => x.startsWith("look:")).at(-1), "look:screen");
  assert.equal(names.slice(names.indexOf("say:story_hat")).find((x) => x.startsWith("look:")), "look:front");
});

// ---- the hat ------------------------------------------------------------------------------------

test("the hat: off at the start of the Story, given at the reveal; on at the start of a workshop alone", T, async () => {
  const f = await story();
  assert.deepEqual(f.calls("duckHat"), [[false], [true]]);
  const t = f.trace();
  assert.ok(t.indexOf("factory.duckHat") < t.indexOf("factory.goTo:outside"));
  const b = beats(f);
  // the hat comes once the letter is put away, before the line about it
  assert.ok(b.indexOf("letter:null") < b.indexOf("hat:true") && b.indexOf("hat:true") < b.indexOf("say:story_hat"));
  for (const id of ["mail", "machine", "wrap", "sleigh", "flight"]) {
    const c = withLetter();
    c.scenes.find((x) => x.id === "wrap").solo.rounds = 3;
    const g = await play({ script: [bot({ menu: MODE_KEYS[id], stopAfter: `${id}_done` })] }, c);
    assert.deepEqual(g.calls("duckHat"), [[true]], id);
    assert.ok(g.trace().indexOf("factory.duckHat") < g.trace().indexOf(`factory.goTo:${id}`), id);
  }
});

// ---- a workshop alone: none of the thread ------------------------------------------------------

test("a workshop alone: no beat of the Story, no clock, no letter", T, async () => {
  for (const id of ["mail", "machine", "wrap", "sleigh", "flight"]) {
    const c = withLetter();
    c.scenes.find((x) => x.id === "wrap").solo.rounds = 3;
    const f = await play({ script: [bot({ menu: MODE_KEYS[id], stopAfter: `${id}_done` })] }, c);
    assert.deepEqual(f.cats().filter((x) => STORY_CATS.includes(x)), [], id);
    assert.deepEqual(f.calls("setClock"), [], id);
    assert.deepEqual(f.calls("showLetter"), [], id);
    assert.deepEqual(f.calls("duck").filter(([g]) => g === "letter" || g === "spark"), [], id);
  }
  // alone, the gauge fills with the taps: twenty taps, full, take-off
  const f = await play({ script: [bot({ menu: MODE_KEYS.flight, stopAfter: "takeoff" })] });
  const taps = f.log.filter((e) => e.name === "input" && e.args[0].type === "go").length;
  assert.equal(taps, 20);
  assert.equal(f.calls("flightCharge").at(-1)[0], 1);
});

// ---- the clock -------------------------------------------------------------------------------------

test("the clock: seven in the evening, nine, ten, eleven, midnight; hidden after the Story", T, async () => {
  const f = await story();
  assert.deepEqual(f.calls("setClock").map(([h]) => h), [19, 21, 22, 23, 24, null]);
  // hidden once back on the menu
  const b = beats(f);
  assert.ok(b.indexOf("clock:null") > b.indexOf("say:bye"));
  assert.equal(b.indexOf("clock:null"), b.lastIndexOf("clock:null"));
});

test("the clock is hidden when the Story is left for the menu, or for the title screen", T, async () => {
  for (const answers of [0, 3, 12]) {
    const f = await play({ script: [MODE("1"), limited(bot(), answers), MENU, MODE("2"), ABORT] }, withLetter());
    assert.deepEqual(f.calls("setClock").at(-1), [null], String(answers));
    const t = f.trace();
    assert.ok(t.lastIndexOf("factory.setClock") < t.lastIndexOf("factory.goTo:mail"), String(answers));
  }
  const g = await play({ title: true, script: [MODE("1"), WAIT(60000), MODE("2"), ABORT] }, withLetter());
  const b = beats(g);
  assert.ok(b.includes("title"));
  assert.ok(b.indexOf("clock:null") < b.indexOf("title"));
});

// ---- the flight: the stuck gauge ------------------------------------------------------------------

test("the Story's gauge stops one tap short of full; three more taps do nothing, then the spark fills it", T, async () => {
  const f = await story({ bot: { stopAfter: "takeoff" } });
  const flight = f.log.findIndex((e) => e.name === "factory.goTo" && e.args[0] === "flight");
  const stuck = f.log.findIndex((e) => e.name === "say" && e.args[1].category === "story_stuck");
  const spark = f.log.findIndex((e) => e.name === "factory.duck" && e.args[0] === "spark");
  const between = f.log.slice(flight, stuck);
  // nineteen taps fill nineteen twentieths; three more are taken (ok) but the gauge does not move
  const taps = between.filter((e) => e.name === "input" && e.args[0].type === "go");
  assert.equal(taps.length, 19 + 3);
  assert.ok(between.filter((e) => e.name === "verdict" && e.args[0].type === "go").every((e) => e.args[1] === "ok"));
  const gauge = between.filter((e) => e.name === "factory.flightCharge").map((e) => e.args[0]);
  assert.equal(Math.max(...gauge), 19 / 20);
  assert.equal(gauge.filter((g) => g === 19 / 20).length, 1);
  // it cannot fill before the spark; it fills after
  const full = f.log.findIndex((e) => e.name === "factory.flightCharge" && e.args[0] === 1);
  assert.ok(spark > stuck && full > spark);
  assert.ok(full < f.log.findIndex((e) => e.name === "factory.takeoff"));
});

test("the Story's stuck gauge: with no tap, Reachy notices after four seconds; the gauge does not leak", T, async () => {
  const f = await story({ bot: { stopAfter: "takeoff", silent: (sim) => charge(sim) >= 0.95 && charge(sim) < 1 } });
  assert.ok(f.cats().includes("story_stuck"));
  assert.ok(f.ios("nextInput").some(([ms]) => ms === 4000));
  const flight = f.log.findIndex((e) => e.name === "factory.goTo" && e.args[0] === "flight");
  const top = f.log.findIndex((e, i) => i > flight && e.name === "factory.flightCharge" && e.args[0] === 0.95);
  const stuck = f.log.findIndex((e) => e.name === "say" && e.args[1].category === "story_stuck");
  assert.deepEqual(f.log.slice(top + 1, stuck).filter((e) => e.name === "factory.flightCharge"), []);
  assert.equal(f.log[stuck].t - f.log[top].t, 4000);
});

test("the Story's stuck gauge: Escape still goes back to the menu", T, async () => {
  const f = await play({
    script: [bot({ menu: "1", silent: (sim) => charge(sim) >= 0.95 })],
    noise: [{ on: "factory.flightCharge", match: (r) => r === 0.95, inputs: [MENU] }],
  }, withLetter());
  assert.ok(!f.cats().includes("story_stuck"));
  assert.equal(f.cats().filter((c) => c === "menu").length, 2);
  assert.deepEqual(f.calls("setClock").at(-1), [null]);
});

// ---- the finale: the letter ---------------------------------------------------------------------

test("the letter stays a few seconds on screen, or until Go", T, async () => {
  const quiet = await story({ bot: { silent: letterOpen } });
  const at = (f, arg) => f.log.find((e) => e.name === "factory.showLetter" && e.args[0] === arg).t;
  assert.equal(at(quiet, null) - at(quiet, LETTER), 6000);
  const go = await story();
  assert.equal(at(go, null) - at(go, LETTER), 0);
  assert.ok(go.calls("setPrompt").some(([k]) => k === "go"));
});

test("Escape while the letter is shown: back to the menu, no hat, no clock", T, async () => {
  const f = await play({
    script: [bot({ menu: "1" })],
    noise: [{ on: "factory.showLetter", match: (x) => typeof x === "string", inputs: [MENU] }],
  }, withLetter());
  assert.ok(!f.cats().includes("story_hat"));
  assert.deepEqual(f.calls("duckHat"), [[false]]);
  assert.equal(f.cats().filter((c) => c === "menu").length, 2);
  assert.deepEqual(f.calls("setClock").at(-1), [null]);
});

// ---- a factory without the new methods ---------------------------------------------------------------

test("a factory without the clock, the hat or the letter plays the Story all the same", T, async () => {
  const missing = ["setClock", "duckHat", "showLetter"];
  const fake = createFakeIo({ script: [bot({ menu: "1", stopAfter: "bye" })] });
  const base = fake.io.factory;
  fake.io.factory = new Proxy({}, { get: (_, name) => (missing.includes(name) ? undefined : base[name]) });
  await runGame(fake.io, withLetter());
  assert.ok(fake.cats().includes("story_done"));
  assert.ok(fake.cats().includes("bye"));
  const broken = await story({ io: { factoryOptions: { fail: missing, reject: ["duck"] } } });
  assert.ok(broken.cats().includes("bye"));
  const none = await story({}, makeContent()); // a pack with no letter text
  assert.deepEqual(none.calls("showLetter")[0], [""]);
});
