// The thread of the Story, Micro Duck's wish (docs/specs/story.md): its beats in order, the clock,
// the hat, the letter that crosses every workshop, the hosts' worries, the four badges, the stuck
// gauge of the flight; none of it in a workshop alone.

import { test } from "node:test";
import { IDLE_REMINDERS_BEFORE_TITLE } from "../../web/engine/context.js";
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
    else if (e.name === "factory.storyBeat") out.push(`beat:${e.args.join(":")}`);
    else if (e.name === "factory.flock") out.push(`flock:${a}`);
    else if (e.name === "factory.setStory") out.push(a ? `tray:${a.letter ? "letter" : "-"}:${a.badges.join("+")}` : "tray:null");
    else if (e.name === "factory.goTo") out.push(`goTo:${a}`);
    else if (e.name === "factory.flightStretch") out.push(`stretch:${a}`);
    else if (e.name === "factory.takeoff") out.push("takeoff");
    else if (e.name === "title") out.push("title");
  }
  return out;
}
const WORKSHOPS = ["mail", "machine", "wrap", "sleigh"];
const STORY_CATS = ["story_eve", "story_goal", "story_letter", "story_stuck", "story_recall_a", "story_recall_b", "story_spark",
  "story_reveal", "story_wish", "story_alone", "story_earned", "story_hat", "story_sack", "story_friends", "story_quack",
  "story_report", "story_done",
  ...WORKSHOPS.flatMap((w) => [`story_${w}_worry`, ...(w === "mail" ? [] : [`story_${w}_letter`]), `story_${w}_badge`])];
const stretched = (sim, r) => sim.log.some((e) => e.name === "factory.flightStretch" && (r === undefined || e.args[0] === r));
const letterOpen = (sim) => typeof sim.log.filter((e) => e.name === "factory.showLetter").at(-1)?.args[0] === "string";

test("the Story: every beat of Micro Duck's wish, in order", T, async () => {
  const f = await story();
  const keep = new Set(["hat:false", "hat:true", "clock:19", "clock:21", "clock:22", "clock:23", "clock:24", "clock:null",
    "say:arrival", "say:duck_bag", "duck:letter", "duck:spark", "stretch:0.8", "stretch:1", "takeoff", `letter:${LETTER}`, "letter:null",
    "say:merry_christmas", "say:bye", "say:photo", ...STORY_CATS.map((c) => `say:${c}`),
    ...WORKSHOPS.flatMap((w) => [`say:${w}_intro`, `say:${w}_done`])]);
  assert.deepEqual(beats(f).filter((b) => keep.has(b) || b.startsWith("beat:")), [
    "hat:false", "clock:19", "say:arrival", "say:story_eve", "say:story_goal",
    // each workshop: the host's worry, the game, what happens to the letter, the badge
    "say:story_mail_worry", "beat:worry", "say:mail_intro",
    "say:duck_bag", "duck:letter", "say:story_letter", "say:story_mail_badge", "beat:badge:stamp",
    "clock:21", "say:story_machine_worry", "beat:worry", "say:machine_intro",
    "say:story_machine_letter", "beat:letter_machine", "say:story_machine_badge", "beat:badge:bolt",
    "clock:22", "say:story_wrap_worry", "beat:worry", "say:wrap_intro",
    "say:story_wrap_letter", "beat:letter_wrap", "say:story_wrap_badge", "beat:badge:ribbon",
    "clock:23", "say:story_sleigh_worry", "beat:worry", "say:sleigh_intro",
    "say:story_sleigh_letter", "beat:letter_sleigh", "say:story_sleigh_badge", "beat:badge:bell", "say:sleigh_done",
    // the stuck elastic: the four badges, then his quack
    "stretch:0.8", "say:story_stuck", "say:story_recall_a", "beat:recall:stamp", "beat:recall:bolt",
    "say:story_recall_b", "beat:recall:ribbon", "beat:recall:bell",
    "duck:spark", "say:story_spark", "clock:24", "stretch:1", "takeoff",
    // the letter: he wishes for friends; he helped everyone, so the hat and the wish; the picture
    "say:story_reveal", `letter:${LETTER}`, "say:story_wish", "letter:null", "say:story_alone", "say:story_earned", "beat:honor",
    "hat:true", "say:story_hat", "say:story_sack", "say:story_friends", "say:story_quack", "say:story_report",
    "say:photo", "say:merry_christmas", "say:story_done", "say:bye", "clock:null",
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
  for (const [gag, line] of [["duck:letter", "say:story_mail_badge"], ["duck:spark", "say:story_spark"]]) {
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
    assert.deepEqual(f.calls("storyBeat"), [], id);
    assert.deepEqual(f.calls("setStory"), [], id);
  }
  // alone, the elastic stretches all the way: one pull, take-off, nothing stuck
  const f = await play({ script: [bot({ menu: MODE_KEYS.flight, stopAfter: "takeoff" })] });
  assert.equal(f.log.filter((e) => e.name === "input" && e.args[0].type === "pull").length, 1);
  assert.deepEqual(f.calls("flightSling")[0], [{ max: 1, need: 0.7 }]);
  assert.deepEqual(f.calls("flightStretch"), []);
});

// ---- the letter and the badges ---------------------------------------------------------------------

test("the tray: empty at the start, the letter from the mail to the reveal, one badge more per workshop, gone after", T, async () => {
  const f = await story();
  const b = beats(f).filter((x) => x.startsWith("tray:") || x.startsWith("goTo:") || x === `letter:${LETTER}` || x === "say:bye");
  assert.deepEqual(b, [
    "tray:-:", "goTo:outside",
    "goTo:mail", "tray:letter:", "tray:letter:stamp",
    "goTo:machine", "tray:letter:stamp+bolt",
    "goTo:wrap", "tray:letter:stamp+bolt+ribbon",
    "goTo:sleigh", "tray:letter:stamp+bolt+ribbon+bell",
    "goTo:flight",
    "goTo:finale", "tray:-:stamp+bolt+ribbon+bell", `letter:${LETTER}`,
    "say:bye", "tray:null",
  ]);
});

test("each badge is given once the workshop's game is played, after its duck gag", T, async () => {
  const f = await story();
  const b = beats(f);
  for (const [scene, gag, badge] of [["mail", "letter", "stamp"], ["machine", "hand_gear", "bolt"], ["wrap", "wheel_", "ribbon"], ["sleigh", "parcel", "bell"]]) {
    const at = b.indexOf(`beat:badge:${badge}`);
    const blunder = b.findIndex((x) => x.startsWith(`duck:${gag}`)); // wrap: one of the wheel's gags
    assert.ok(blunder >= 0 && blunder < at, `${scene}: he blunders first`);
    assert.ok(b.indexOf(`goTo:${scene}`) < blunder, scene);
    if (scene === "sleigh") assert.ok(at < b.indexOf(`say:${scene}_done`), scene); // the others: the badge is the party
    // the tray shows the badge right after the beat, also when the factory has no animation
    assert.ok(b[at + 1].startsWith("tray:") && b[at + 1].endsWith(badge), scene);
  }
});

test("the take-off and the hat ask nothing of the children: a Story left alone from the stuck elastic ends by itself", T, async () => {
  let quiet = false;
  const f = await story({ bot: { silent: (sim) => (quiet ||= stretched(sim)) && !sim.state.picks } });
  const b = beats(f);
  // no input at all between the stuck gauge and the sky, nor in the finale
  const stuck = f.log.findIndex((e) => e.name === "say" && e.args[1].category === "story_stuck");
  const sky = f.log.findIndex((e) => e.name === "say" && e.args[1].category === "flight_houses");
  assert.deepEqual(f.log.slice(stuck, sky).filter((e) => e.name === "input"), []);
  const finale = f.log.findIndex((e) => e.name === "factory.goTo" && e.args[0] === "finale");
  assert.deepEqual(f.log.slice(finale).filter((e) => e.name === "input" && e.args[0].type !== "mode"), []);
  for (const x of ["beat:recall:stamp", "beat:recall:bell", "duck:spark", "takeoff", "beat:honor", "hat:true", "flock:alone", "flock:sack",
    "flock:arrive", "flock:meet", "flock:dance", "flock:photo", "say:story_report", "say:bye"]) assert.ok(b.includes(x), x);
  assert.ok(b.indexOf("beat:recall:bell") < b.indexOf("duck:spark") && b.indexOf("duck:spark") < b.indexOf("takeoff"));
  assert.ok(b.indexOf("beat:honor") < b.indexOf("hat:true"));
});

test("the Story left in the middle: the tray goes with the clock", T, async () => {
  for (const answers of [0, 3, 12, 40]) {
    const f = await play({ script: [MODE("1"), limited(bot(), answers), MENU, MODE("2"), ABORT] }, withLetter());
    assert.deepEqual(f.calls("setStory").at(-1), [null], String(answers));
    const t = f.trace();
    assert.ok(t.lastIndexOf("factory.setStory") < t.lastIndexOf("factory.goTo:mail"), String(answers));
  }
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
  const g = await play({ title: true, script: [MODE("1"), WAIT(IDLE_REMINDERS_BEFORE_TITLE * makeContent().settings.idleMs), MODE("2"), ABORT] }, withLetter());
  const b = beats(g);
  assert.ok(b.includes("title"));
  assert.ok(b.indexOf("clock:null") < b.indexOf("title"));
});

// ---- the flight: the stuck elastic ------------------------------------------------------------------

test("the Story's elastic sticks short of full: one pull, then the badges and the quack stretch it, midnight, take-off", T, async () => {
  const f = await story({ bot: { stopAfter: "takeoff" } });
  const flight = f.log.findIndex((e) => e.name === "factory.goTo" && e.args[0] === "flight");
  const stuck = f.log.findIndex((e) => e.name === "say" && e.args[1].category === "story_stuck");
  const spark = f.log.findIndex((e) => e.name === "factory.duck" && e.args[0] === "spark");
  const take = f.log.findIndex((e) => e.name === "factory.takeoff");
  // the elastic can only be pulled to 0.8 in the Story; one pull is taken, not the children's fault
  assert.deepEqual(f.calls("flightSling")[0], [{ max: 0.8, need: 0.7 }]);
  assert.equal(f.log.slice(flight, stuck).filter((e) => e.name === "input" && e.args[0].type === "pull").length, 1);
  assert.equal(f.calls("flightHop").length, 0);
  // stuck at 0.8; after the spark and its line, midnight strikes and the take-off line starts as it
  // stretches fully; then the take-off at once
  const s08 = f.log.findIndex((e) => e.name === "factory.flightStretch" && e.args[0] === 0.8);
  const s1 = f.log.findIndex((e) => e.name === "factory.flightStretch" && e.args[0] === 1);
  const midnight = f.log.findIndex((e) => e.name === "factory.setClock" && e.args[0] === 24);
  const line = f.log.findIndex((e) => e.name === "say" && e.args[1].category === "takeoff");
  assert.ok(flight < s08 && s08 < spark && spark < midnight && midnight < line && line < s1 && s1 < take);
  assert.equal(f.cats().filter((c) => c === "takeoff").length, 1);
});

test("the Story's elastic: no wait at full stretch, the sleigh flies when the stretch ends", T, async () => {
  const f = await story({ bot: { stopAfter: "takeoff", silent: (sim) => stretched(sim, 1) } });
  const s1 = f.log.findIndex((e) => e.name === "factory.flightStretch" && e.args[0] === 1);
  const take = f.log.findIndex((e) => e.name === "factory.takeoff");
  const between = f.log.slice(s1, take);
  assert.ok(!between.some((e) => e.name === "nextInput" || e.name === "factory.setPrompt"));
  assert.equal(f.calls("takeoff").length, 1);
  // the take-off line goes on over the stretch and the take-off, said once
  assert.equal(f.cats().filter((c) => c === "takeoff").length, 1);
});

test("the Story's elastic: Escape while pulling still goes back to the menu", T, async () => {
  const f = await play({
    script: [bot({ menu: "1", silent: (sim) => sim.state.sling?.max < 1 })],
    noise: [{ on: "factory.flightSling", match: (r) => r?.max === 0.8, inputs: [MENU] }],
  }, withLetter());
  assert.ok(!f.cats().includes("story_stuck"));
  assert.equal(f.cats().filter((c) => c === "menu").length, 2);
  assert.deepEqual(f.calls("setClock").at(-1), [null]);
});

// ---- the finale: the letter ---------------------------------------------------------------------

test("the letter stays on screen while it is read, then a few seconds, or until Go", T, async () => {
  const quiet = await story({ bot: { silent: letterOpen } });
  const at = (f, arg) => f.log.find((e) => e.name === "factory.showLetter" && e.args[0] === arg).t;
  const said = (f, cat) => f.log.findIndex((e) => e.name === "say" && e.args[1]?.category === cat);
  const shown = (f, arg) => f.log.findIndex((e) => e.name === "factory.showLetter" && e.args[0] === arg);
  // both lines of the letter are said while it is on screen: whose it is, then what it says
  for (const f of [quiet]) assert.ok(shown(f, LETTER) < said(f, "story_wish") && said(f, "story_wish") < shown(f, null) && shown(f, null) < said(f, "story_alone"));
  const go = await story();
  assert.equal(at(quiet, null) - at(quiet, LETTER) - (at(go, null) - at(go, LETTER)), 3000);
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

test("a factory without the clock, the hat, the letter, the tray or the beats plays the Story all the same", T, async () => {
  const missing = ["setClock", "duckHat", "showLetter", "setStory", "storyBeat", "flock"];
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
