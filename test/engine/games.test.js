import { test } from "node:test";
import assert from "node:assert/strict";
import { makeContent, play, bot, limited, PICK, GO, MODE, MODE_KEYS, WAIT, ABORT, seeded } from "./fixtures.js";

const unhandled = [];
process.on("unhandledRejection", (e) => unhandled.push(e));
test.after(() => assert.deepEqual(unhandled, []));

const T = { timeout: 5000 };
const idx = (arr, x, from = 0) => arr.indexOf(x, from);
const count = (arr, x) => arr.filter((y) => y === x).length;
const shown = (calls) => calls.filter(([x]) => x !== null && x !== false); // what is put on screen, not the clearing
const other = (id) => (id === "red" ? "green" : "red");
const GAMES = ["mail", "machine", "wrap", "sleigh", "flight"];
const SCENE_OF_SOLO = { mail: "letters", machine: "toys", wrap: "rounds", sleigh: "presents", flight: "houses" };

/** One workshop alone, until its `_done` line. */
const solo = (id, options = {}, content = makeContent()) =>
  play({ script: [bot({ menu: MODE_KEYS[id], stopAfter: `${id}_done`, ...options.bot })], ...options.io }, content);
/** The whole Story, until `bye`. */
const story = (options = {}, content = makeContent()) =>
  play({ script: [bot({ menu: "1", stopAfter: "bye", ...options.bot })], ...options.io }, content);

// ---- every game played to the end, in Story and alone -----------------------------------------

for (const id of GAMES) {
  test(`${id}: played to the end alone, with its intro and its party`, T, async () => {
    const c = makeContent();
    c.scenes.find((x) => x.id === "wrap").solo.rounds = 4; // alone, wrap has no end: here it has
    const f = await solo(id, {}, c);
    assert.ok(f.cats().includes(`${id}_intro`));
    assert.ok(f.cats().includes(`${id}_done`));
    assert.deepEqual(f.calls("goTo")[0], [id]);
    assert.equal(f.calls("celebrate").length, 1);
    assert.deepEqual(shown(f.calls("setMode"))[0], [{ id, label: `Label ${id}` }]);
  });

  test(`${id}: played to the end in Story, the numbers of the Story`, T, async () => {
    const f = await story();
    assert.ok(f.cats().includes(`${id}_done`));
    assert.ok(f.cats().indexOf(`${id}_intro`) < f.cats().indexOf(`${id}_done`));
  });
}

test("the Story goes through every scene in order, and ends on the menu", T, async () => {
  const f = await story();
  assert.deepEqual(f.calls("goTo").map((a) => a[0]), ["outside", "mail", "machine", "wrap", "sleigh", "flight", "finale"]);
  const cats = f.cats();
  assert.equal(cats.at(-2), "bye");
  assert.equal(cats.at(-1), "menu"); // back to the menu once the Story is over
  assert.equal(f.calls("showMenu").length, 3); // shown, hidden, shown again
});

// ---- outside --------------------------------------------------------------------------------

test("outside: the duck slides in while Reachy speaks, Go opens the door", T, async () => {
  const f = await story();
  const t = f.trace();
  const from = idx(t, "factory.goTo:outside");
  assert.deepEqual(
    t.slice(from, idx(t, "say:door_open") + 1).filter((x) => !/setPicks|setMode|setObjective|setTurn|setCount|setListening|reset/.test(x)),
    ["factory.goTo:outside", "factory.duck:slide_in", "say:arrival", "say:story_eve", "say:door_ask", "factory.setPrompt:go", "factory.setPrompt", "factory.openDoor", "say:door_open"],
  );
  // he looks at the screen before the gag, at the children after
  const looks = f.ios("look").map((a) => a[0]);
  assert.equal(looks[0], "screen");
  assert.equal(looks[1], "front");
});

test("outside: nothing but Go opens the door", T, async () => {
  const f = await play({ script: [MODE("1"), PICK("red"), { type: "stir" }, GO] });
  assert.equal(f.calls("openDoor").length, 1);
  assert.equal(f.ios("verdict").find(([x]) => x.type === "pick")[1], "not_now");
});

// ---- mail -----------------------------------------------------------------------------------

test("mail: every letter goes to its bag, the numbers of Story and solo", T, async () => {
  const s = await story();
  assert.equal(s.calls("mailLetter").length, 6);
  assert.equal(s.calls("mailSort").filter(([, ok]) => ok).length, 6);
  // with no mistake, the bag is always the seal of the letter on the belt
  assert.deepEqual(s.calls("mailSort").map(([id]) => id), s.calls("mailLetter").map(([id]) => id).slice(0, 6));
  const a = await solo("mail");
  // the next pass has already put its first letter on the belt when the bot stops
  assert.equal(a.calls("mailSort").filter(([, ok]) => ok).length, 12);
});

test("mail: the duck falls into a bag once, between two letters", T, async () => {
  const f = await story();
  const t = f.trace();
  assert.equal(count(t, "factory.duck:fall_in_bag"), 1);
  assert.equal(count(t, "say:duck_bag"), 1);
  const i = idx(t, "factory.duck:fall_in_bag");
  assert.ok(t.slice(0, i).some((x) => x === "factory.mailSort:" + f.calls("mailLetter")[0][0]));
  assert.ok(t.slice(i).some((x) => x.startsWith("factory.mailLetter")));
});

test("mail: a wrong bag bounces the letter back, kindly; after two, a hint", T, async () => {
  let n = 0;
  const f = await solo("mail", { bot: { wrong: (_, right) => (n++ < 3 ? PICK(other(right.id)) : undefined) } });
  const sorts = f.calls("mailSort");
  const seal = f.calls("mailLetter")[0][0];
  assert.deepEqual(sorts.slice(0, 4).map(([, ok]) => ok), [false, false, false, true]);
  assert.equal(sorts[3][0], seal);
  assert.equal(count(f.cats(), "mail_bad"), 3);
  // hint from the second wrong pick on, never before
  const hints = f.calls("flashPick").filter(([id, kind]) => kind === "hint");
  assert.deepEqual(hints.map(([id]) => id), [seal, seal]);
  assert.equal(count(f.cats(), "mail_hint"), 2);
  assert.ok(f.calls("flashPick").some(([id, kind]) => kind === "bad"));
  // the letter is the same one throughout: only one letter before the right bag
  assert.equal(f.trace().indexOf("factory.mailLetter:" + seal) < f.trace().indexOf("factory.mailSort:" + seal), true);
});

// ---- machine --------------------------------------------------------------------------------

test("machine: the three parts in order, then Go pulls the lever", T, async () => {
  const f = await solo("machine");
  const toys = f.calls("machineOrder").map(([id]) => id);
  assert.equal(f.calls("machineRun").length, 5);
  const content = makeContent();
  const steps = (id) => content.toys.find((t) => t.id === id).steps;
  const fed = f.calls("machineFeed").map(([p]) => p);
  assert.deepEqual(fed, toys.slice(0, 5).flatMap(steps));
  assert.deepEqual(f.calls("machineRun").map(([id]) => id), toys.slice(0, 5));
  // never twice the same toy in a row, never a funny one alone
  assert.ok(toys.every((id, i) => id !== toys[i - 1]));
  assert.ok(f.calls("machineRun").every(([id]) => !content.toys.find((t) => t.id === id).funny));
  const t = f.trace();
  const from = idx(t, "factory.machineOrder:" + toys[0]);
  assert.deepEqual(
    t.slice(from, idx(t, "say:machine_toy") + 1).filter((x) => /^(say|factory\.(machine|setPrompt:go))/.test(x)),
    ["factory.machineOrder:" + toys[0], "say:machine_order", "factory.machineFeed:" + steps(toys[0])[0],
      ...t.slice(from, idx(t, "say:machine_toy")).filter((x) => /machineFeed|say:machine_good/.test(x)).slice(1),
      "say:machine_go", "factory.setPrompt:go", "factory.machineRun:" + toys[0], "say:machine_toy"],
  );
  assert.ok(f.says().some((s) => s.startsWith("machine_order") && s.includes(`name_${toys[0]}`)));
  assert.deepEqual(shown(f.calls("setObjective"))[0], [{ steps: steps(toys[0]), done: 0, hidden: false }]);
});

test("machine: a wrong part feeds nothing and gets a hint after two", T, async () => {
  let n = 0;
  const f = await solo("machine", { bot: { wrong: (_, right) => (n++ < 2 ? PICK(other(right.id)) : undefined) } });
  const toy = f.calls("machineOrder")[0][0];
  const first = makeContent().toys.find((t) => t.id === toy).steps[0];
  assert.equal(count(f.cats().slice(0, 12), "machine_bad"), 2);
  assert.deepEqual(f.calls("flashPick").filter(([, k]) => k === "hint")[0], [first, "hint"]);
  assert.equal(f.calls("machineFeed")[0][0], first); // the first part fed is the right one
});

test("machine: in Story the duck sometimes pulls the lever himself, never for the first toy", T, async () => {
  const f = await story({ io: { random: () => 0 } });
  const toys = f.calls("machineOrder").map(([id]) => id);
  const runs = f.calls("machineRun").map(([id]) => id);
  assert.equal(runs[0], toys[0]); // the first toy is a real one, with its Go
  assert.equal(runs[1], "giant_rubber_duck");
  assert.equal(f.calls("machineRun").length, 2);
  const t = f.trace();
  const lever = idx(t, "factory.duck:pull_lever");
  assert.ok(lever > idx(t, "factory.machineRun:" + toys[0]));
  const after = t.slice(lever).filter((x) => /^say:|machineRun|duck/.test(x));
  assert.deepEqual(after.slice(0, 4), ["factory.duck:pull_lever", "factory.machineRun:giant_rubber_duck", "say:duck_lever", "say:machine_funny"]);
  // that toy counts as done: no Go was asked for it
  assert.equal(count(f.calls("setPrompt").map(([k]) => k), "go") >= 1, true);
  assert.equal(count(t, "say:machine_go"), 1);
  assert.ok(f.says().some((s) => s.startsWith("machine_funny") && s.includes("name_giant_rubber_duck")));
  const looks = f.log.filter((e) => e.name === "look" || e.name === "factory.machineRun");
  assert.ok(looks.some((e, i) => e.name === "factory.machineRun" && looks[i - 1]?.args[0] === "screen")); // he looks at the screen first
});

test("machine: alone, never the duck's gag", T, async () => {
  const f = await solo("machine", { io: { random: () => 0 } });
  assert.equal(f.calls("duck").filter(([g]) => g === "pull_lever").length, 0);
});

// ---- wrap -----------------------------------------------------------------------------------

test("wrap: the sequence grows by one at each success, and the record follows", T, async () => {
  const f = await story();
  assert.deepEqual(f.calls("wrapShow").length, 2 + 3 + 4);
  assert.deepEqual(f.calls("wrapFinish"), [[true], [true], [true]]);
  assert.equal(f.calls("wrapAdd").length, 9);
  // the sequence shown is the sequence repeated
  const shown = f.calls("wrapShow").map(([p]) => p).slice(0, 2);
  assert.deepEqual(f.calls("wrapAdd").map(([p]) => p).slice(0, 2), shown);
  // objective hidden while it is repeated
  assert.ok(f.calls("setObjective").some(([o]) => o?.hidden === true));
  assert.deepEqual(f.calls("setRecord").at(-1), [4]);
  assert.equal(f.storeValue("santa.wrapRecord"), 4);
  assert.ok(f.cats().includes("wrap_record"));
  assert.ok(f.says().some((s) => s.startsWith("wrap_record") && s.endsWith("four")));
});

test("wrap: a mistake pops the paper, funny and never sad; the next child restarts at the start; the record is kept", T, async () => {
  const f = await story({ bot: { wrong: (sim, right) => (sim.state.shown.length === 3 && sim.state.added.length === 0 ? PICK(other(right.id)) : undefined) } });
  assert.deepEqual(f.calls("wrapFinish"), [[true], [false], [true]]);
  // 2 (ok), 3 (mistake), 2 again
  assert.equal(f.calls("wrapShow").length, 2 + 3 + 2);
  assert.equal(count(f.cats(), "wrap_oops"), 1);
  assert.deepEqual(f.calls("setRecord").filter(([n]) => n !== null).at(-1), [2]);
  assert.equal(f.storeValue("santa.wrapRecord"), 2);
  // the mistake never ends the scene: the party and wrap_done come after
  assert.ok(f.cats().includes("wrap_done"));
  assert.equal(f.calls("wrapAdd").length, 2 + 0 + 2);
});

test("wrap: an old record is shown, and only a longer sequence beats it", T, async () => {
  const f = await story({ io: { store: { "santa.wrapRecord": 5 } } });
  assert.deepEqual(f.calls("setRecord")[0], [5]);
  assert.equal(f.storeValue("santa.wrapRecord"), 5);
  assert.equal(count(f.cats(), "wrap_record"), 0);
  const beaten = await story({ io: { store: { "santa.wrapRecord": 3 } } });
  assert.equal(beaten.storeValue("santa.wrapRecord"), 4);
});

test("wrap: the sequence stops growing at max", T, async () => {
  const c = makeContent();
  const wrap = c.scenes.find((s) => s.id === "wrap");
  wrap.story.rounds = 5;
  wrap.max = 3;
  const f = await story({}, c);
  assert.equal(f.calls("wrapShow").length, 2 + 3 + 2 + 3 + 2);
});

test("wrap: the duck gets wrapped once, not on the first present", T, async () => {
  const f = await story();
  const t = f.trace();
  assert.equal(count(t, "factory.duck:wrapped"), 1);
  assert.ok(idx(t, "factory.duck:wrapped") > idx(t, "factory.wrapFinish"));
  assert.equal(count(t, "say:duck_wrapped"), 1);
});

test("wrap: alone, rounds go on without end (until Escape)", T, async () => {
  const f = await play({ script: [MODE("4"), limited(bot(), 60), ABORT] });
  assert.ok(f.calls("wrapFinish").length > 5);
  assert.ok(!f.cats().includes("wrap_done"));
});

// ---- sleigh ---------------------------------------------------------------------------------

test("sleigh: red goes left, yellow goes right, the sleigh leans by the difference", T, async () => {
  const f = await play({ script: [MODE("5"), PICK("red"), PICK("yellow"), PICK("yellow")], random: () => 0.5 }); // size 2 every time
  assert.deepEqual(f.calls("sleighOffer").slice(0, 3), [[2], [2], [2]]);
  assert.deepEqual(f.calls("sleighLoad"), [["left", -2], ["right", 0], ["right", 2]]);
  assert.deepEqual(shown(f.calls("setPicks"))[0], [["red", "yellow"]]);
});

test("sleigh: green is not offered and is ignored", T, async () => {
  const f = await play({ script: [MODE("5"), PICK("green"), PICK("red")], random: () => 0.5 });
  assert.equal(f.calls("sleighLoad").length, 1);
  assert.equal(f.ios("verdict").find(([x]) => x.id === "green")[1], "not_now");
});

test("sleigh: too much on one side spills the present softly, and it is offered again", T, async () => {
  // size 3 every time: yellow, yellow spills; yellow again spills (a hint), then red
  const f = await play({ script: [MODE("5"), PICK("yellow"), PICK("yellow"), PICK("yellow"), bot()], random: () => 0.99 });
  assert.deepEqual(f.calls("sleighLoad").slice(0, 4), [["right", 3], ["right", 6], ["right", 6], ["left", 0]]);
  assert.equal(f.calls("sleighSpill").length, 2);
  assert.equal(count(f.cats(), "sleigh_spill"), 2);
  assert.deepEqual(f.calls("sleighOffer").slice(0, 5), [[3], [3], [3], [3], [3]]); // the same present again
  assert.deepEqual(f.calls("flashPick").filter(([, k]) => k === "hint")[0], ["red", "hint"]);
  // nothing counted for a spilled present: 10 loaded presents in the end
  const g = await solo("sleigh", { io: { random: () => 0.99 } });
  assert.equal(g.calls("sleighLoad").filter(([, d], i, all) => Math.abs(d) <= 3).length >= 10, true);
  assert.equal(g.calls("sleighOffer").length >= 11, true);
});

test("sleigh: when all are loaded, the reindeer are harnessed; the duck hides in the sack once", T, async () => {
  const f = await story();
  assert.equal(f.calls("sleighReady").length, 1);
  assert.equal(count(f.cats(), "duck_sack"), 1);
  assert.equal(f.calls("duck").filter(([g]) => g === "hide_in_sack").length, 1);
  const loads = f.calls("sleighLoad").filter(([, d]) => Math.abs(d) <= 3);
  assert.equal(loads.length, 6);
});

// ---- flight ---------------------------------------------------------------------------------

test("flight: Go fills the gauge, one step leaks every leakMs with no Go", T, async () => {
  const f = await play({ script: [MODE("6"), GO, GO, WAIT(1500), GO, WAIT(1500), WAIT(1500), WAIT(1500)] });
  const g = f.calls("flightCharge").map(([r]) => r);
  assert.deepEqual(g, [0, 0.05, 0.1, 0.05, 0.1, 0.05, 0]);
  assert.ok(f.calls("setPrompt").some(([k]) => k === "mash"));
  assert.equal(count(f.cats(), "flight_charge"), 1); // encouraged once
  assert.equal(f.calls("takeoff").length, 0);
});

test("flight: when full, take-off, the duck rides, then the houses", T, async () => {
  const f = await story();
  const t = f.trace();
  assert.equal(f.calls("flightCharge").at(-1)[0], 1);
  assert.ok(idx(t, "factory.takeoff") < idx(t, "factory.flightHouse:" + f.calls("flightHouse")[0][0]));
  assert.ok(t.includes("factory.duck:ride") && t.includes("say:takeoff"));
  assert.equal(f.calls("flightHouse").length, 6);
  assert.deepEqual(f.calls("flightHouse")[0].slice(1), [5000]);
  assert.deepEqual(f.calls("flightDrop").map(([, ok]) => ok), [true, true, true, true, true, true]);
  assert.deepEqual(shown(f.calls("setCount")).at(-1), [{ n: 6, total: 6 }]);
  assert.ok(f.says().some((s) => s.startsWith("flight_done") && s.endsWith("six")));
});

test("flight: a present in the wrong chimney lands in the snow, nobody fails", T, async () => {
  let n = 0;
  const f = await story({ bot: { wrong: (sim, right) => (sim.state.house && n++ < 2 ? PICK(other(right.id)) : undefined) } });
  assert.deepEqual(f.calls("flightDrop").map(([, ok]) => ok), [false, false, true, true, true, true]);
  assert.deepEqual(f.calls("flightDrop")[0][0], other(f.calls("flightHouse")[0][0]));
  assert.equal(f.calls("flightHouse").length, 6);
  assert.ok(f.says().some((s) => s.startsWith("flight_done") && s.endsWith("four")));
});

test("flight: windows with no input: the house goes by, nothing falls, no failure", T, async () => {
  const f = await story({ bot: { silent: (sim) => !!sim.state.house } });
  assert.equal(f.calls("flightHouse").length, 6);
  assert.equal(f.calls("flightDrop").length, 0);
  // each window waits windowMs for a pick
  assert.equal(f.ios("nextInput").filter(([ms]) => ms === 5000).length, 6);
  assert.ok(f.says().some((s) => s.startsWith("flight_done") && s.endsWith("zero")));
  assert.deepEqual(shown(f.calls("setCount")).at(-1), [{ n: 6, total: 6 }]);
  // six silent windows of five seconds: one reminder, no back to the title
  assert.equal(count(f.cats(), "idle"), 1);
  assert.ok(!f.cats().includes("back_to_title"));
});

test("flight: windows with no input for long: three reminders, then the title screen", T, async () => {
  const f = await solo("flight", { bot: { silent: (sim) => !!sim.state.house }, io: { title: true } });
  assert.equal(count(f.cats(), "idle"), 3);
  assert.equal(count(f.cats(), "back_to_title"), 1);
  assert.equal(f.ios("title").length, 1);
  assert.ok(f.calls("flightHouse").length >= 12);
});

test("flight: taps on Go during a window do not close it", T, async () => {
  const f = await play({ script: [MODE("6"), limited(bot(), 20), GO, GO, PICK("red"), bot()] });
  assert.equal(f.calls("flightDrop").length >= 1, true);
  const first = f.calls("flightDrop")[0];
  assert.equal(first[0], "red");
});

// ---- finale ---------------------------------------------------------------------------------

test("finale: the duck's letter and hat, Merry Christmas, the fireworks and the big text, the duck waves, bye", T, async () => {
  const f = await story();
  const t = f.trace();
  const i = idx(t, "factory.goTo:finale");
  assert.deepEqual(
    t.slice(i).filter((x) => /^(say|factory\.(finale|duck:|goTo))/.test(x)),
    ["factory.goTo:finale", "say:story_reveal", "say:story_hat", "factory.duck:wave",
      "say:merry_christmas", "factory.finale:merry_christmas A", "factory.duck:wave", "say:story_done", "say:bye", "say:menu"]
      .map((x) => (x.startsWith("factory.finale:") ? t.find((y) => y.startsWith("factory.finale:")) : x)),
  );
  assert.ok(f.calls("finale")[0][0].startsWith("merry_christmas"));
  assert.ok(f.ios("emote").some(([m]) => m === "dance1")); // the dance comes with the line
});

test("finale: the big text comes from the pack screen when it has one", T, async () => {
  const c = makeContent();
  c.screen = { finale: "Merry Christmas" };
  const f = await story({}, c);
  assert.deepEqual(f.calls("finale")[0], ["Merry Christmas"]);
});

test("finale: with a microphone, the child says his wish; no answer is heard kindly", T, async () => {
  const heard = await story({ io: { listens: [true] } });
  assert.deepEqual(heard.cats().filter((c) => c === "wish_ask" || c === "wish_nothing"), ["wish_ask"]);
  assert.equal(heard.ios("listen").length, 1);
  const silent = await story({ io: { listens: [false] } });
  assert.deepEqual(silent.cats().filter((c) => c === "wish_ask" || c === "wish_nothing"), ["wish_ask", "wish_nothing"]);
  const broken = await story({ io: { listens: ["throw"] } });
  assert.ok(broken.cats().includes("bye")); // a failing microphone never blocks the game
  const none = await story();
  assert.ok(!none.cats().includes("wish_ask"));
});

// ---- the numbers of Story and solo come from scenes.json ----------------------------------------

test("rounds are the numbers of scenes.json", T, async () => {
  const c = makeContent();
  for (const s of c.scenes) { if (s.story) for (const k of Object.keys(s.story)) s.story[k] = 1; }
  const f = await story({}, c);
  assert.equal(f.calls("mailLetter").length, 1);
  assert.equal(f.calls("machineOrder").length, 1);
  assert.equal(f.calls("sleighOffer").length, 1);
  assert.equal(f.calls("flightHouse").length, 1);
  assert.equal(f.calls("wrapFinish").length, 1);
  assert.ok(SCENE_OF_SOLO.mail);
});
