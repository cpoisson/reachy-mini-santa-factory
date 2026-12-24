import { test } from "node:test";
import assert from "node:assert/strict";
import { makeContent, play, bot, limited, PICK, PULL, GO, MENU, MODE, MODE_KEYS, WAIT, ABORT, seeded, flightTarget } from "./fixtures.js";
import { followSack, mailLevel } from "../../web/engine/mail.js";
import { GEAR_SIZES, gearOffer } from "../../web/engine/machine.js";
import { ODDITIES, WHEEL_GAGS, MAX_HINT, levelOf } from "../../web/engine/wrap.js";
import { SHAPES, HELPERS, landing, options, stack, makeLoad } from "../../web/engine/sleigh.js";

const unhandled = [];
process.on("unhandledRejection", (e) => unhandled.push(e));
test.after(() => assert.deepEqual(unhandled, []));

const T = { timeout: 5000 };
const idx = (arr, x, from = 0) => arr.indexOf(x, from);
const count = (arr, x) => arr.filter((y) => y === x).length;
const IDLE_MS = makeContent().settings.idleMs; // the real setting: one reminder after this much silence
const shown = (calls) => calls.filter(([x]) => x !== null && x !== false); // what is put on screen, not the clearing
const PICKS = ["red", "green", "yellow"];
const others = (id) => ["red", "green", "yellow"].filter((x) => x !== id);
const GAMES = ["mail", "machine", "wrap", "sleigh", "flight"];
const voice = () => makeContent({ settings: { playMode: "voice" } });
const scene = (c, id) => c.scenes.find((s) => s.id === id);
/** The calls of a factory method made before the first line of category `cat` (alone, the next pass starts after). */
const before = (f, name, cat) => {
  const end = f.log.findIndex((e) => e.name === "say" && e.args[1]?.category === cat);
  return f.log.slice(0, end < 0 ? undefined : end).filter((e) => e.name === `factory.${name}`).map((e) => e.args);
};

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
    const f = await solo(id, {}, c);
    assert.ok(f.cats().includes(`${id}_intro`));
    assert.ok(f.cats().includes(`${id}_done`));
    assert.deepEqual(f.calls("goTo")[0], [id]);
    assert.equal(f.calls("celebrate").length, 1);
    assert.deepEqual(shown(f.calls("setMode"))[0], [{ id, label: `Label ${id}` }]);
  });

  test(`${id}: played to the end in Story, the numbers of the Story`, T, async () => {
    const f = await story();
    // mail, machine, wrap: in the Story the badge is the party, no line after it
    const party = ["mail", "machine", "wrap"].includes(id);
    const end = party ? `story_${id}_badge` : `${id}_done`;
    assert.ok(f.cats().includes(end));
    if (party) assert.ok(!f.cats().includes(`${id}_done`), "the party is said once");
    assert.ok(f.cats().indexOf(`${id}_intro`) < f.cats().indexOf(end));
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

test("a Story played with random keys at random times always reaches its end (autoplay)", T, async () => {
  for (let seed = 1; seed <= 12; seed++) {
    const r = seeded(1000 + seed);
    const keys = [PICK("red"), PICK("green"), PICK("yellow"), GO, PULL(0.3), PULL(1)];
    let chose = false;
    // like ?autoplay: a key the wait accepts, now and then nothing for a while
    const monkey = (sim) => {
      if (sim.cats().includes("bye")) return ABORT;
      if (sim.state.menu) return chose ? ABORT : ((chose = true), MODE("1"));
      const ok = keys.filter((k) => !sim.verdict || sim.verdict(k) === "ok");
      return r() < 0.25 || ok.length === 0 ? WAIT(1e9) : ok[Math.floor(r() * ok.length)];
    };
    const f = await play({ script: [monkey], random: seeded(seed) });
    assert.ok(f.cats().includes("bye"), `seed ${seed}`);
    assert.ok(f.log.length < 20000, `seed ${seed}: no runaway`);
  }
});

// ---- outside --------------------------------------------------------------------------------

test("outside: the duck slides in while Reachy speaks, Go opens the door", T, async () => {
  const f = await story();
  const t = f.trace();
  const from = idx(t, "factory.goTo:outside");
  assert.deepEqual(
    t.slice(from, idx(t, "say:door_open") + 1).filter((x) => !/setPicks|setMode|setObjective|setTurn|setCount|setListening|reset/.test(x)),
    ["factory.goTo:outside", "factory.duck:slide_in", "say:arrival", "say:story_eve", "say:story_goal", "say:door_ask", "factory.setPrompt:go", "factory.setPrompt", "factory.openDoor", "say:door_open"],
  );
  const looks = f.ios("look").map((a) => a[0]);
  assert.equal(looks[0], "screen");
  assert.equal(looks[1], "front");
});

test("outside: nothing but Go opens the door", T, async () => {
  const f = await play({ script: [MODE("1"), PICK("red"), { type: "stir" }, GO] });
  assert.equal(f.calls("openDoor").length, 1);
  assert.equal(f.ios("verdict").find(([x]) => x.type === "pick")[1], "not_now");
});

// ---- mail: the shell game ---------------------------------------------------------------------

test("mail: the letter drops in a sack, the sacks are swapped, the child finds it; Story and solo numbers", T, async () => {
  for (const [f, letters] of [[await story(), 3], [await solo("mail"), 3]]) {
    const dropped = f.calls("mailLetter").map(([p]) => p);
    const shuffles = f.calls("mailShuffle");
    const opened = f.calls("mailOpen");
    assert.equal(opened.filter(([, ok]) => ok).length, letters);
    // with no mistake, the sack opened is the one the letter's sack went to
    opened.forEach(([place, ok], i) => {
      assert.equal(ok, true);
      assert.equal(place, followSack(dropped[i], shuffles[i][0]));
    });
    const end = f.cats().includes("mail_done") ? "mail_done" : "story_mail_badge"; // the Story: the badge is the party
    assert.deepEqual(before(f, "setCount", end).at(-1), [{ n: letters, total: letters }]);
  }
  const t = (await story()).trace();
  const from = t.findIndex((x) => x.startsWith("factory.mailLetter"));
  assert.deepEqual(t.slice(from, from + 5).map((x) => x.split(":")[0]),
    ["factory.mailLetter", "say", "factory.mailShuffle", "say", "factory.setPicks"]);
  assert.equal(t[from + 1], "say:mail_watch"); // once the letter is in its bag, not before
  assert.equal(t[from + 3], "say:mail_find");
  // the how-to at the first letter only; later letters, one cue at most (mail_faster when the swaps grow)
  const cats = (await story()).cats();
  assert.equal(count(cats, "mail_find"), 1);
  assert.equal(count(cats, "mail_watch"), 1);
  assert.equal(count(cats, "mail_faster"), 1);
});

test("mail: followSack follows the sack through every swap", () => {
  assert.equal(followSack("red", []), "red");
  assert.equal(followSack("red", [["red", "green"]]), "green");
  assert.equal(followSack("red", [["green", "yellow"]]), "red");
  assert.equal(followSack("red", [["red", "green"], ["yellow", "green"], ["red", "yellow"]]), "red");
});

test("mail: three letters, one easy, one faster, one with more swaps; the first swap moves the letter", T, async () => {
  const cfg = { swaps: [2, 4], stepMs: [1000, 700] };
  assert.deepEqual([0, 1, 2].map((i) => mailLevel(i, cfg)), [{ count: 2, stepMs: 1000 }, { count: 2, stepMs: 850 }, { count: 4, stepMs: 700 }]);
  assert.deepEqual(mailLevel(30, cfg), { count: 4, stepMs: 700 });
  const f = await solo("mail");
  const shuffles = before(f, "mailShuffle", "mail_done");
  const counts = shuffles.map(([s]) => s.length);
  const steps = shuffles.map(([, ms]) => ms);
  assert.equal(counts[0], 2);
  assert.equal(steps[0], 1000);
  assert.ok(counts.every((n, i) => i === 0 || n >= counts[i - 1]));
  assert.ok(steps.every((n, i) => i === 0 || n <= steps[i - 1]));
  assert.deepEqual(counts, [2, 2, 4]);
  assert.deepEqual(steps, [1000, 850, 700]);
  const dropped = f.calls("mailLetter").map(([p]) => p);
  shuffles.forEach(([swaps], i) => {
    assert.ok(swaps[0].includes(dropped[i]), "the first swap moves the letter's sack");
    assert.ok(swaps.every(([a, b]) => a !== b));
    assert.ok(swaps.every((s, k) => k === 0 || [...s].sort().join() !== [...swaps[k - 1]].sort().join()), "never the same swap twice in a row");
  });
  // the Story plays the same three letters; Madame Stamp speeds up out loud
  const s = await story();
  assert.ok(s.calls("mailShuffle").every(([swaps]) => swaps.length <= 4));
  assert.ok(f.cats().includes("mail_faster"));
});

test("mail: a wrong sack lets something funny out; the child picks among the others; after two, the right sack wiggles", T, async () => {
  let n = 0;
  const f = await solo("mail", { bot: { wrong: (_, right) => (n < 2 ? PICK(others(right.id)[n++]) : undefined) } });
  const letter = f.calls("mailOpen").find(([, ok]) => ok)[0];
  assert.deepEqual(f.calls("mailOpen").slice(0, 3).map(([, ok]) => ok), [false, false, true]);
  assert.deepEqual(f.calls("mailOpen").slice(0, 2).map(([p]) => p), others(letter));
  assert.equal(count(f.cats(), "mail_bad"), 2);
  assert.deepEqual(f.calls("mailReveal"), [[letter]]);
  assert.equal(count(f.cats(), "mail_hint"), 1);
  // the sacks already opened are no longer offered
  const offered = shown(f.calls("setPicks")).map(([p]) => p.length);
  assert.deepEqual(offered.slice(0, 3), [3, 2, 1]);
});

test("mail: a sack already opened is ignored", T, async () => {
  let n = 0;
  const f = await solo("mail", { bot: { wrong: (_, right) => (n < 3 ? (n++, PICK(others(right.id)[0])) : undefined) } });
  assert.deepEqual(f.calls("mailOpen").slice(0, 2).map(([, ok]) => ok), [false, true]);
  assert.ok(f.ios("verdict").some(([x, v]) => x.type === "pick" && v === "not_now"));
});

test("mail: in the Story, Micro Duck climbs out of a bag once, with the letter, after the last letter", T, async () => {
  const f = await story();
  const t = f.trace();
  assert.equal(count(t, "factory.duck:fall_in_bag"), 0, "no second gag: he climbs out of a bag once");
  assert.equal(count(t, "factory.duck:letter"), 1);
  assert.equal(count(t, "say:duck_bag"), 1);
  assert.equal(count(t, "say:story_letter"), 1);
  const i = idx(t, "factory.duck:letter");
  const done = idx(t, "say:story_mail_badge"); // in the Story, the badge is the party
  assert.equal(t.slice(0, i).filter((x) => x.startsWith("factory.mailLetter")).length, scene(makeContent(), "mail").story.letters);
  assert.ok(t.slice(0, i).some((x) => x.startsWith("factory.mailOpen")));
  assert.ok(idx(t, "say:story_letter") > i && idx(t, "say:story_letter") < done, "before the party of the mail");
});

test("mail: alone, the duck falls into a bag once, after the last letter of the first pass only", T, async () => {
  const c = makeContent();
  scene(c, "mail").solo.letters = 3;
  const inner = bot({ menu: MODE_KEYS.mail });
  const f = await play({ script: [(sim) => (count(sim.cats(), "mail_done") >= 3 ? ABORT : inner(sim))] }, c);
  const t = f.trace();
  assert.equal(count(f.cats(), "mail_done"), 3, "three passes");
  assert.equal(count(t, "factory.duck:fall_in_bag"), 1);
  assert.equal(count(t, "say:duck_bag"), 1);
  assert.equal(count(t, "factory.duck:letter"), 0, "no Story beat alone");
  const i = idx(t, "factory.duck:fall_in_bag");
  assert.equal(t.slice(0, i).filter((x) => x.startsWith("factory.mailLetter")).length, 3);
  assert.ok(i < idx(t, "say:mail_done"), "before the party of the first pass");
});

test("mail: played by voice, the shell game is the same, the how-to said once", T, async () => {
  const keys = await solo("mail", { io: { random: seeded(3) } });
  const voiced = await solo("mail", { io: { random: seeded(3) } }, voice());
  const ramp = (f) => before(f, "mailShuffle", "mail_done").map(([swaps, ms]) => [swaps.length, ms]);
  assert.deepEqual(ramp(voiced), ramp(keys));
  assert.equal(count(voiced.cats(), "mail_find"), 1 + 1); // the first letter only, by voice too (and the next pass starts)
});

// ---- machine: the gear puzzle -------------------------------------------------------------------

/** A child who tries every wrong gear of a peg first (a bot `choose`), then the one that fits. */
const wrongFirst = () => {
  const tried = new Map();
  return (s) => {
    const done = tried.get(s.peg) ?? new Set();
    tried.set(s.peg, done);
    const wrong = Object.keys(s.offer).find((id) => s.offer[id] !== s.pegs[s.peg] && !done.has(id));
    if (!wrong) return undefined;
    done.add(wrong);
    return wrong;
  };
};

test("machine: three pegs, small, medium and big; the gear that fits goes in; Go, then a toy", T, async () => {
  const f = await solo("machine");
  const t = f.trace();
  const pegs = f.calls("machineGears")[0][0];
  assert.deepEqual([...pegs].sort(), [...GEAR_SIZES].sort());
  const offers = before(f, "machineOffer", "machine_done").filter(([i]) => i !== null);
  assert.deepEqual(offers.map(([i]) => i), [0, 1, 2]);
  for (const [, offer] of offers) assert.deepEqual(Object.values(offer).sort(), [...GEAR_SIZES].sort());
  // every fit is the gear of the right size, in its peg
  const fits = before(f, "machineFit", "machine_done");
  assert.deepEqual(fits.map(([i]) => i), [0, 1, 2]);
  fits.forEach(([i, pick]) => assert.equal(offers[i][1][pick], pegs[i]));
  assert.deepEqual(before(f, "setCount", "machine_done").filter(([c]) => c).map(([c]) => c.n), [0, 1, 2, 3]);
  // the lines, in order: the ask once, then Go, the run, the toy by name
  assert.deepEqual(t.slice(idx(t, "say:machine_intro"), idx(t, "say:machine_done") + 1).filter((x) => /^say|setPrompt:go|machineRun/.test(x) && x !== "say:machine_good"),
    ["say:machine_intro", "say:machine_gear", "say:machine_go", "factory.setPrompt:go", "factory.machineRun", "say:machine_toy", "say:machine_done"]);
  const runs = f.calls("machineRun").map(([toy]) => toy);
  assert.equal(runs.length, 1);
  assert.deepEqual(Object.keys(runs[0]), ["head", "body", "feet"]);
  const parts = makeContent().toys.parts;
  assert.ok(f.says().some((s) => s.startsWith("machine_toy") && s.endsWith(`${parts.head[runs[0].head]} ${parts.body[runs[0].body]} ${parts.feet[runs[0].feet]}`)));
  assert.ok(f.calls("flashPick").every(([, kind]) => kind === "ok"));
  assert.equal(t[idx(t, "say:machine_done") + 1], "factory.celebrate");
});

test("machine: a wrong gear bounces off with a joke, too big or too small, and leaves the picks", T, async () => {
  const f = await solo("machine", { bot: { choose: wrongFirst() } });
  const pegs = f.calls("machineGears")[0][0];
  const offers = before(f, "machineOffer", "machine_done").filter(([i]) => i !== null).map(([, o]) => o);
  const fits = before(f, "machineFit", "machine_done");
  assert.equal(fits.length, 9); // two gears that do not fit, then the one that does, at each peg
  const jokes = f.cats().slice(0, f.cats().indexOf("machine_done")).filter((c) => c === "machine_gear_big" || c === "machine_gear_small");
  assert.equal(jokes.length, 6);
  const order = ["small", "medium", "big"];
  fits.forEach(([i, pick], k) => {
    const fitting = offers[i][pick] === pegs[i];
    assert.equal(fitting, k % 3 === 2, `fit ${k}`);
    if (!fitting) assert.equal(jokes[i * 2 + (k % 3)], order.indexOf(offers[i][pick]) > order.indexOf(pegs[i]) ? "machine_gear_big" : "machine_gear_small");
  });
  // a gear that bounced off is no longer offered; the last one left is shown as the hint
  const picks = before(f, "setPicks", "machine_done").filter(([p]) => p).map(([p]) => p.length);
  assert.deepEqual(picks.slice(0, 3), [3, 2, 1]);
  assert.equal(before(f, "flashPick", "machine_done").filter(([, kind]) => kind === "bad").length, 6);
  assert.equal(before(f, "flashPick", "machine_done").filter(([, kind]) => kind === "hint").length, 3);
  assert.equal(f.calls("machineRun").length, 1); // and the machine still makes its toy
});

test("machine: the ask is said at the first peg only, by voice too; a silence brings it back once", T, async () => {
  for (const content of [undefined, voice()]) {
    const f = await solo("machine", {}, content);
    assert.equal(count(f.cats().slice(0, f.cats().indexOf("machine_done")), "machine_gear"), 1);
  }
  const g = await play({ script: [MODE(MODE_KEYS.machine), limited(bot(), 1), WAIT(3 * IDLE_MS), ABORT] });
  assert.deepEqual(g.cats().filter((c) => c === "machine_gear" || c === "idle"), ["machine_gear", "machine_gear", "idle", "idle"]);
});

test("machine: in Story Micro Duck carries one gear to its hole, never the first one", T, async () => {
  const f = await story({ io: { random: () => 0.99 } });
  const t = f.trace();
  const duck = idx(t, "factory.duck:hand_gear");
  assert.ok(duck > 0);
  assert.equal(count(t, "factory.duck:hand_gear"), 1);
  const fits = t.slice(idx(t, "factory.goTo:machine"), duck).filter((x) => x === "factory.machineFit");
  assert.ok(fits.length >= 1, "never the first peg");
  assert.deepEqual(t.slice(duck).filter((x) => /^say:|machineFit|duck/.test(x)).slice(0, 3), ["factory.duck:hand_gear", "say:duck_gear", "factory.machineFit"]);
  const looks = f.log.filter((e) => e.name === "look" || e.name === "factory.duck");
  assert.ok(looks.some((e, i) => e.name === "factory.duck" && e.args[0] === "hand_gear" && looks[i - 1]?.args[0] === "screen"));
  assert.equal(count(t, "factory.duck:pull_lever"), 0);
});

test("machine: alone, Micro Duck's help only comes now and then", T, async () => {
  const never = await solo("machine", { io: { random: () => 0.99 } });
  assert.equal(never.calls("duck").filter(([g]) => g === "hand_gear").length, 0);
  const once = await solo("machine", { io: { random: () => 0 } });
  assert.equal(once.calls("duck").filter(([g]) => g === "hand_gear").length, 1);
});

test("machine: the gear that fits is never on the same pick twice in a row", () => {
  let n = 0;
  const randInt = (k) => (n++ * 7) % k;
  let avoid = null;
  for (let i = 0; i < 30; i++) {
    const size = GEAR_SIZES[i % 3];
    const offer = gearOffer(PICKS, randInt, size, avoid);
    assert.deepEqual(Object.values(offer).sort(), [...GEAR_SIZES].sort());
    const right = PICKS.find((id) => offer[id] === size);
    assert.notEqual(right, avoid);
    avoid = right;
  }
});

test("machine: over a game, the right gear moves from pick to pick", T, async () => {
  for (let seed = 0; seed < 5; seed++) {
    const run = await solo("machine");
    const offers = run.calls("machineOffer").filter(([i, o]) => o);
    const gears = run.calls("machineGears")[0][0];
    const rights = offers.map(([i, o]) => PICKS.find((id) => o[id] === gears[i]));
    for (let k = 1; k < rights.length; k++) assert.notEqual(rights[k], rights[k - 1]);
  }
});

// ---- wrap: spot the odd parcel ----------------------------------------------------------------

const PLACES = ["red", "green", "yellow"];
const LEVEL = Object.fromEntries(ODDITIES.map((o) => [o.id, o.level]));
/** A child who first shows `n` parcels that are not the odd one, at each round. */
const misses = (n) => {
  let round = -1, done = 0;
  return (sim, right) => {
    if (sim.state.oddAt == null || right?.type !== "pick") return undefined;
    const runs = sim.state.round;
    if (runs !== round) { round = runs; done = 0; }
    const left = sim.state.picks.map((p) => p.id ?? p).filter((id) => id !== right.id);
    return done++ < n && left.length ? PICK(left[0]) : undefined;
  };
};

test("wrap: three rounds in Story, a different oddity each, subtler each time, on a place of the game", T, async () => {
  const f = await story();
  const runs = f.calls("wrapRun");
  assert.equal(runs.length, 3);
  assert.equal(new Set(runs.map(([odd]) => odd)).size, 3);
  assert.deepEqual(runs.map(([odd]) => LEVEL[odd]), [1, 2, 3]);
  assert.ok(runs.every(([, place]) => PLACES.includes(place)));
  assert.equal(f.calls("wrapReveal").length, 3);
  assert.equal(f.calls("wrapPerfect").length, 0);
  const cats = f.cats();
  assert.deepEqual(cats.filter((c) => c.startsWith("wrap_odd_")), runs.map(([odd]) => `wrap_odd_${odd}`));
  // one line says how to play, with the first run; then no instruction, and no party after the badge
  assert.equal(count(cats, "wrap_intro"), 1);
  assert.equal(count(cats, "wrap_which"), 0);
  assert.ok(!cats.includes("wrap_done"));
  const t = f.trace();
  assert.ok(idx(t, "say:wrap_intro") < idx(t, "factory.wrapReveal"));
});

test("wrap: alone, the passes after the first start with a short reminder, not the intro", T, async () => {
  const inner = bot({ menu: MODE_KEYS.wrap });
  // the second pass has said its first line: stop there
  const secondPass = (sim) => sim.cats().includes("wrap_done") && sim.cats().slice(sim.cats().indexOf("wrap_done")).includes("wrap_which");
  const f = await play({ script: [(sim) => (secondPass(sim) ? ABORT : inner(sim))] });
  const cats = f.cats();
  assert.equal(count(cats, "wrap_intro"), 1);
  assert.equal(count(cats, "wrap_which"), 1);
  assert.ok(cats.indexOf("wrap_done") < cats.indexOf("wrap_which"));
});

test("wrap: the pool holds at least eight oddities, three levels, and the levels rise", () => {
  assert.ok(ODDITIES.length >= 8);
  for (const level of [1, 2, 3]) assert.ok(ODDITIES.filter((o) => o.level === level).length >= 2);
  assert.deepEqual([0, 1, 2].map((r) => levelOf(r, 3)), [1, 2, 3]);
  assert.deepEqual([0, 1, 2, 3, 4].map((r) => levelOf(r, 5)), [1, 1, 2, 2, 3]);
  assert.equal(levelOf(0, 1), 1);
});

test("wrap: the odd parcel lands on every place over the games", T, async () => {
  const places = new Set();
  for (let seed = 1; seed <= 12; seed++) {
    const f = await solo("wrap", { io: { random: seeded(seed) } });
    for (const [, place] of f.calls("wrapRun")) places.add(place);
    assert.ok(f.calls("wrapRun").every(([odd]) => odd in LEVEL));
  }
  assert.deepEqual([...places].sort(), [...PLACES].sort());
});

test("wrap: a parcel that was not the odd one is perfect: no blame, the hint grows, the round goes on", T, async () => {
  const f = await story({ bot: { wrong: misses(1) } });
  assert.equal(f.calls("wrapRun").length, 3);
  assert.equal(f.calls("wrapPerfect").length, 3);
  assert.equal(f.calls("wrapReveal").length, 3);
  assert.equal(count(f.cats(), "wrap_perfect"), 3);
  assert.ok(f.cats().includes("story_wrap_badge"));
  const t = f.trace();
  const run = t.findIndex((x) => x.startsWith("factory.wrapRun"));
  const perfect = t.findIndex((x) => x.startsWith("factory.wrapPerfect"));
  assert.ok(run < perfect && perfect < idx(t, "factory.wrapReveal"));
  assert.deepEqual(f.calls("wrapHint"), [[1], [1], [1]]);
  // the parcel that left is no longer offered
  const [gone] = f.calls("wrapPerfect")[0];
  const after = f.log.slice(f.log.findIndex((e) => e.name === "factory.wrapPerfect"));
  const offered = after.find((e) => e.name === "factory.setPicks" && e.args[0]);
  assert.ok(!offered.args[0].map((p) => p.id ?? p).includes(gone));
});

test("wrap: two perfect parcels, then the odd one is the only one left", T, async () => {
  const f = await solo("wrap", { bot: { wrong: misses(2) } });
  const runs = before(f, "wrapRun", "wrap_done").length;
  assert.equal(before(f, "wrapPerfect", "wrap_done").length, runs * 2);
  assert.equal(before(f, "wrapReveal", "wrap_done").length, runs);
  assert.deepEqual(f.calls("wrapHint").slice(0, 2), [[1], [2]]);
  assert.ok(f.calls("wrapHint").every(([n]) => n >= 1 && n <= MAX_HINT));
});

test("wrap: a silence makes the odd parcel move more, up to the biggest hint, and nothing ever ends the round", T, async () => {
  let waited = 0;
  const f = await solo("wrap", { bot: { silent: (sim) => sim.state.oddAt != null && sim.state.round === 1 && waited++ < 6 } });
  const first = f.log.findIndex((e) => e.name === "factory.wrapReveal");
  const hints = f.log.slice(0, first).filter((e) => e.name === "factory.wrapHint").map((e) => e.args[0]);
  assert.deepEqual(hints.slice(0, 3), [1, 2, 3]);
  assert.ok(hints.every((n) => n <= MAX_HINT));
  assert.ok(count(f.cats(), "wrap_hint") >= 3);
  assert.equal(before(f, "wrapReveal", "wrap_done").length, 5);
  assert.ok(f.cats().includes("wrap_done"));
});

test("wrap: no line of the game blames, and the wrong parcel gets its applause before the next try", T, async () => {
  const f = await story({ bot: { wrong: misses(1) } });
  const t = f.trace();
  const at = t.findIndex((x) => x.startsWith("factory.wrapPerfect"));
  assert.ok(t.slice(at, at + 4).includes("say:wrap_perfect"));
  assert.ok(!f.cats().some((c) => /oops|bad|wrong|lost/.test(c) && c.startsWith("wrap")));
});

test("wrap: one wheel gag per game, never on the first round", T, async () => {
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const f = await story({ io: { random: seeded(seed) } });
    const gags = f.calls("duck").map(([g]) => g).filter((g) => WHEEL_GAGS.includes(g));
    assert.equal(gags.length, 1);
    const t = f.trace();
    const at = idx(t, `factory.duck:${gags[0]}`);
    assert.ok(at > idx(t, "factory.wrapReveal"));
    assert.equal(count(f.cats(), `duck_${gags[0]}`), 1);
  }
});

test("wrap: alone, five rounds, then the party; Escape leaves at any time", T, async () => {
  const f = await solo("wrap");
  const runs = before(f, "wrapRun", "wrap_done");
  assert.equal(runs.length, 5);
  assert.equal(new Set(runs.map(([odd]) => odd)).size, 5);
  assert.ok(f.cats().includes("wrap_done"));
  const g = await play({ script: [MODE("4"), MENU, ABORT] });
  assert.ok(!g.cats().includes("wrap_done"));
});

// ---- sleigh: the present puzzle -------------------------------------------------------------

/** Where the presents of a load go in the bay they were cut from: the pick of each one, in order. */
const solution = (load) => load.map(({ shape, col }) => (SHAPES[shape].length > 1 ? (col === 0 ? "red" : "yellow") : PICKS[col]));
/** A bot option: the child who puts each present where it belongs (the load of a constant random). */
const solver = (rows, r) => {
  const places = solution(makeLoad(rows, (n) => Math.min(n - 1, Math.floor(r * n))));
  return { bot: { place: () => places.shift() }, io: { random: () => r } };
};
/** The bay of a run, rebuilt from what the factory was told: the holes filled and the heights at the end. */
const bay = (f, until = "sleigh_done") => {
  let heights = [0, 0, 0], holes = 0, piece = null;
  const end = f.log.findIndex((e) => e.name === "say" && e.args[1]?.category === until);
  for (const e of f.log.slice(0, end < 0 ? undefined : end)) {
    if (e.name === "factory.sleighPiece") piece = { shape: e.args[0], offered: e.args[1] };
    if (e.name === "factory.sleighDrop") {
      const at = piece.offered.find((o) => o.pick === e.args[0]);
      holes += landing(heights, piece.shape, at.col, 99).holes.length;
      heights = stack(heights, piece.shape, at.col, at.row);
    }
  }
  return { heights, holes };
};

test("sleigh: every load is cut out of a full bay: dropped where it belongs, in order, it leaves no hole", () => {
  for (const rows of [1, 2, 3, 4, 5]) {
    for (let seed = 1; seed <= 400; seed++) {
      const r = seeded(seed);
      const load = makeLoad(rows, (n) => Math.floor(r() * n));
      let heights = [0, 0, 0];
      for (const { shape, col, row } of load) {
        const at = landing(heights, shape, col, rows);
        assert.deepEqual(at, { row, holes: [], fits: true }, `rows ${rows} seed ${seed}`);
        // the place it belongs to is one of the places offered
        assert.ok(options(heights, shape, rows, PICKS).some((o) => o.col === col), `rows ${rows} seed ${seed}`);
        heights = stack(heights, shape, col, row);
      }
      assert.deepEqual(heights, [rows, rows, rows], `rows ${rows} seed ${seed}`);
      const cells = load.reduce((n, p) => n + SHAPES[p.shape].reduce((a, b) => a + b, 0), 0);
      assert.equal(cells, 3 * rows);
      if (rows === 4) assert.ok(load.length >= 6 && load.length <= 8 && new Set(load.map((p) => p.shape)).size >= 3, `seed ${seed}: ${load.length} presents`);
    }
  }
});

test("sleigh: where a present lands, the hole it leaves, the places offered", () => {
  assert.deepEqual(landing([0, 0, 0], "big", 0, 4), { row: 0, holes: [], fits: true });
  assert.deepEqual(landing([2, 0, 0], "wide", 0, 4), { row: 2, holes: [{ col: 1, row: 0 }, { col: 1, row: 1 }], fits: true });
  assert.equal(landing([3, 3, 0], "tall", 0, 4).fits, false);
  assert.equal(landing([0, 0, 0], "wide", 2, 4).fits, false); // it would stick out of the sleigh
  // a present one column wide: left, middle, right
  assert.deepEqual(options([0, 1, 2], "cube", 4, PICKS).map((o) => [o.pick, o.col, o.row]), [["red", 0, 0], ["green", 1, 1], ["yellow", 2, 2]]);
  // a wide one: against the left side (red) or against the right side (yellow), never the middle
  for (const shape of ["wide", "big", "ell", "jay"]) {
    assert.deepEqual(options([0, 0, 0], shape, 4, PICKS).map((o) => [o.pick, o.col]), [["red", 0], ["yellow", 1]], shape);
  }
  // a place where it would stick out of the top is not offered
  assert.deepEqual(options([4, 3, 2], "tall", 4, PICKS).map((o) => o.pick), ["yellow"]);
  assert.deepEqual(options([4, 3, 3], "tall", 4, PICKS), []);
  assert.deepEqual(stack([2, 0, 0], "ell", 0, 2), [4, 3, 0]);
});

test("sleigh: a pick aims, Go drops; every present where it belongs: full rows, no hole, the perfect bay", T, async () => {
  for (const r of [0, 0.3, 0.5, 0.77, 0.99]) {
    const f = await solo("sleigh", solver(4, r));
    assert.deepEqual(f.calls("sleighBay")[0], [4]);
    const pieces = before(f, "sleighPiece", "sleigh_done");
    assert.ok(pieces.length >= 5, `${r}: ${pieces.length} presents`);
    // the next present is announced, the last one has none
    pieces.forEach(([, , next], i) => assert.equal(next, pieces[i + 1]?.[0] ?? null));
    assert.equal(before(f, "sleighAim", "sleigh_done").length, pieces.length);
    assert.equal(before(f, "sleighDrop", "sleigh_done").length, pieces.length);
    assert.equal(f.calls("sleighFill").length, 0);
    assert.equal(f.calls("sleighAside").length, 0);
    assert.deepEqual(bay(f), { heights: [4, 4, 4], holes: 0 });
    assert.deepEqual(before(f, "sleighRow", "sleigh_done").flatMap(([rows]) => rows), [0, 1, 2, 3]);
    assert.deepEqual(before(f, "setCount", "sleigh_done").at(-1), [{ n: 4, total: 4 }]);
    assert.equal(before(f, "sleighPerfect", "sleigh_done").length, 1);
    const cats = f.cats().slice(0, f.cats().indexOf("sleigh_done"));
    assert.equal(count(cats, "sleigh_perfect"), 1);
    assert.equal(count(cats, "sleigh_where") + count(cats, "sleigh_side"), 1); // asked for the first present only
    assert.equal(count(cats, "sleigh_go"), 1); // and Go explained once
    assert.ok(count(cats, "sleigh_row") >= 1);
    assert.equal(f.calls("sleighReady").length, 1);
  }
});

test("sleigh: the same pick again drops too; Go before any aim, or a place not offered, does nothing", T, async () => {
  const f = await play({ script: [MODE("5"), GO, PICK("red"), PICK("yellow"), PICK("yellow"), ABORT], random: () => 0 });
  // (a constant random: the first present is a cube, offered everywhere)
  assert.deepEqual(f.calls("sleighAim"), [["red"], ["yellow"]]);
  assert.deepEqual(f.calls("sleighDrop"), [["yellow"]]);
  assert.equal(f.ios("verdict").find(([x]) => x.type === "go")[1], "not_now");
  // a constant random whose first present is a wide one
  const r = [0.3, 0.4, 0.5, 0.6, 0.7, 0.8].find((x) => SHAPES[makeLoad(4, (n) => Math.floor(x * n))[0].shape].length > 1);
  const wide = await play({ script: [MODE("5"), PICK("green"), PICK("red"), GO, ABORT], random: () => r });
  const [shape, offered] = wide.calls("sleighPiece")[0];
  assert.ok(SHAPES[shape].length > 1);
  assert.deepEqual(offered.map((o) => o.pick), ["red", "yellow"]);
  assert.deepEqual(shown(wide.calls("setPicks"))[0], [["red", "yellow"]]);
  assert.equal(wide.ios("verdict").find(([x]) => x.id === "green")[1], "not_now");
  assert.deepEqual(wide.calls("sleighDrop"), [["red"]]);
});

test("sleigh: nothing is timed: a present waits as long as it takes", T, async () => {
  const f = await play({ script: [MODE("5"), WAIT(10 * 60 * 1000), PICK("red"), WAIT(10 * 60 * 1000), GO, ABORT] });
  assert.equal(f.calls("sleighPiece").length, 2); // the same present was still there, then the next one came
  assert.equal(f.calls("sleighDrop").length, 1);
});

test("sleigh: a hole is never a failure: a helper fills it, the game goes on, the bay ends full and is celebrated", T, async () => {
  for (let seed = 1; seed <= 40; seed++) {
    // a child who always answers the last place offered, whatever comes
    const f = await solo("sleigh", { bot: { place: (p) => p.offered.at(-1).pick }, io: { random: seeded(seed) } });
    const fills = before(f, "sleighFill", "sleigh_done");
    const cats = f.cats().slice(0, f.cats().indexOf("sleigh_done"));
    const b = bay(f);
    assert.deepEqual(b.heights, [4, 4, 4], `seed ${seed}`);
    assert.equal(fills.reduce((n, [holes]) => n + holes.length, 0), b.holes, `seed ${seed}`);
    // the elf and the penguin take turns, each with its line
    assert.deepEqual(fills.map(([, who]) => who), fills.map((_, i) => HELPERS[i % 2]), `seed ${seed}`);
    assert.equal(count(cats, "sleigh_hole_elf") + count(cats, "sleigh_hole_penguin"), fills.length, `seed ${seed}`);
    assert.equal(before(f, "sleighPerfect", "sleigh_done").length, b.holes === 0 ? 1 : 0, `seed ${seed}`);
    assert.deepEqual(before(f, "setCount", "sleigh_done").at(-1), [{ n: 4, total: 4 }], `seed ${seed}`);
    assert.equal(f.calls("sleighReady").length, 1, `seed ${seed}`);
    assert.equal(f.calls("celebrate").length, 1, `seed ${seed}`);
    // a present that fits nowhere any more is put aside, never forced in
    assert.equal(count(cats, "sleigh_aside"), before(f, "sleighAside", "sleigh_done").length, `seed ${seed}`);
    for (const [shape, offered] of before(f, "sleighPiece", "sleigh_done")) {
      for (const o of offered) assert.ok(o.row + Math.max(...SHAPES[shape]) <= 4, `seed ${seed}`);
    }
  }
});

test("sleigh: a present that fits nowhere waits for the next trip, and small ones finish the bay", T, async () => {
  let aside = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const f = await solo("sleigh", { bot: { place: (p) => p.offered.at(-1).pick }, io: { random: seeded(seed) } });
    const pieces = before(f, "sleighPiece", "sleigh_done");
    const put = pieces.filter(([, offered]) => offered.length === 0);
    assert.equal(before(f, "sleighAside", "sleigh_done").length, put.length);
    aside += put.length;
  }
  assert.ok(aside > 0);
});

test("sleigh: played by voice, the place said is where it falls, at once: no Go, and the question once", T, async () => {
  const f = await solo("sleigh", solver(4, 0.5), voice());
  const drops = before(f, "sleighDrop", "sleigh_done");
  assert.ok(drops.length >= 6);
  assert.equal(f.calls("sleighAim").length, 0);
  assert.ok(!f.calls("setPrompt").some(([k]) => k === "go"));
  const cats = f.cats().slice(0, f.cats().indexOf("sleigh_done"));
  // three places for a narrow present, the two sides for a wide one
  assert.equal(count(cats, "sleigh_where") + count(cats, "sleigh_side"), 1); // the first present only, by voice too
  assert.equal(count(cats, "sleigh_go"), 0);
  assert.equal(before(f, "sleighPerfect", "sleigh_done").length, 1);
});

test("sleigh: when the bay is full, the reindeer are harnessed; the duck is wrapped by mistake once", T, async () => {
  const f = await story();
  assert.equal(f.calls("sleighReady").length, 1);
  assert.equal(count(f.cats(), "duck_parcel"), 1);
  assert.equal(f.calls("duck").filter(([g]) => g === "parcel").length, 1);
  assert.deepEqual(bay(f).heights, [4, 4, 4]);
  const t = f.trace();
  // the gag comes in the middle of the game, between two presents
  assert.ok(idx(t, "factory.duck:parcel") > idx(t, "factory.sleighDrop:" + f.calls("sleighDrop")[0][0]));
  assert.ok(idx(t, "factory.duck:parcel") < idx(t, "say:sleigh_done"));
});

// ---- flight ---------------------------------------------------------------------------------

test("flight: the slingshot: a pull far enough takes off at once", T, async () => {
  const f = await play({ script: [MODE("6"), PULL(0.9), ABORT] });
  assert.deepEqual(f.calls("flightSling")[0], [{ max: 1, need: 0.7 }]);
  assert.equal(f.calls("flightHop").length, 0);
  assert.equal(f.calls("takeoff").length, 1);
  assert.ok(f.calls("setPrompt").some(([k]) => k === "pull"));
});

test("flight: the take-off follows the release with no wait: no line, no animation, no timer between", T, async () => {
  // a task queued by the page at the release must still be waiting when the take-off starts
  let released = false;
  let nextTask = false;
  const child = (sim) => {
    if (released) return ABORT;
    released = true;
    setTimeout(() => (nextTask = true), 0); // first in line: any timer queued after the release fires later
    setImmediate(() => (nextTask = true));
    const push = sim.log.push;
    sim.log.push = function (e) {
      if (e.name === "factory.takeoff") e.afterNextTask = nextTask;
      return push.call(this, e);
    };
    return PULL(0.9);
  };
  const f = await play({ script: [MODE("6"), child] });
  const at = f.log.findIndex((e) => e.name === "input" && e.args[0].type === "pull");
  const off = f.log.findIndex((e) => e.name === "factory.takeoff");
  assert.ok(at >= 0 && off > at);
  assert.equal(f.log[off].afterNextTask, false, "the take-off starts before the page's next task");
  const between = f.log.slice(at + 1, off);
  assert.deepEqual(between.map((e) => e.name), ["factory.setPrompt", "factory.flightSling"]);
  assert.ok(between.every((e) => e.t === f.log[at].t), "no time passes between the release and the take-off");
});

test("flight: a weak pull is a funny hop, never a failure; each hop asks less, and it always takes off", T, async () => {
  const f = await play({ script: [MODE("6"), PULL(0.1), PULL(0.4), PULL(0.2), PULL(0.16), ABORT] });
  assert.deepEqual(f.calls("flightHop").map(([p]) => p), [0.1, 0.4, 0.2]);
  assert.equal(count(f.cats(), "flight_hop"), 3);
  // the elastic asks 0.7, then 0.5, 0.3; after the third hop any pull flies
  assert.deepEqual(f.calls("flightSling").filter(([x]) => x).map(([x]) => x.need), [0.7, 0.5, 0.3, 0]);
  assert.equal(f.calls("takeoff").length, 1);
  assert.ok(!f.cats().some((c) => /fail|bad/.test(c)));
});

test("flight: any run of pulls, however weak, ends in take-off", T, async () => {
  for (let seed = 1; seed <= 40; seed++) {
    const random = seeded(seed);
    const pulls = Array.from({ length: 4 }, () => PULL(0.05 + random() * 0.6));
    const f = await play({ script: [MODE("6"), ...pulls, ABORT] });
    assert.equal(f.calls("takeoff").length, 1, `seed ${seed}`);
    assert.ok(f.calls("flightHop").length <= 3, `seed ${seed}`);
  }
});

test("flight: the take-off and the sky ask nothing by voice and refuse what is said", T, async () => {
  const f = await solo("flight", {}, voice());
  const goTo = f.log.findIndex((e) => e.name === "factory.goTo" && e.args[0] === "flight");
  const waits = f.log.slice(goTo).filter((e) => e.name === "nextInput" && e.args[0] > 0);
  assert.ok(waits.length > 10);
  assert.ok(waits.every((e) => e.args[1] === false));
  // in another workshop, the voice is asked as usual
  const m = await solo("mail", {}, voice());
  assert.ok(m.log.filter((e) => e.name === "nextInput" && e.args[0] > 0).some((e) => e.args[1] === true));
});

test("flight: take-off, then the sky: stars, clouds and houses come down three lanes; three presents delivered", T, async () => {
  const f = await story();
  const t = f.trace();
  assert.deepEqual(f.calls("flightStretch"), []); // the Story pulls all the way: no stretch by itself
  assert.ok(idx(t, "factory.takeoff") < t.findIndex((x) => x.startsWith("factory.flightSpawn")));
  assert.ok(t.includes("factory.duck:ride") && t.includes("say:takeoff"));
  const spawns = f.calls("flightSpawn");
  assert.equal(spawns.filter(([k]) => k === "house").length, 3);
  assert.ok(spawns.every(([k, lane, eta]) => ["star", "cloud", "house"].includes(k) && ["red", "green", "yellow"].includes(lane) && eta > 0));
  assert.deepEqual(f.calls("flightDrop"), [[true], [true], [true]]);
  assert.deepEqual(shown(f.calls("setCount")).at(-1), [{ n: 3, total: 3 }]);
  assert.ok(f.says().some((s) => s.startsWith("flight_done") && s.endsWith("three")));
  // the sleigh starts in the middle lane; each pick moves it at once
  assert.deepEqual(f.calls("flightLane")[0], ["green"]);
  const picks = f.log.filter((e) => e.name === "input" && e.args[0].type === "pick" && f.log.indexOf(e) > f.log.findIndex((x) => x.name === "factory.takeoff"));
  assert.equal(f.calls("flightLane").length, picks.length + 1);
  // every thing that came is resolved once: caught, bumped, gone by, or a present dropped
  assert.equal(f.calls("flightHit").length + f.calls("flightDrop").length, spawns.length);
  const stars = f.calls("flightHit").filter(([k]) => k === "star").length;
  assert.ok(stars > 0);
  assert.ok(f.says().some((s) => s.startsWith("flight_stars") && s.endsWith(makeContent().numbers[stars])));
});

test("flight: a star or a cloud counts only in the sleigh's lane; a cloud is a laugh, nothing lost", T, async () => {
  // a child who flies into every cloud
  const cloudy = (sim) => {
    const s = sim.state;
    if (s.menu) return s.flying || sim.cats().includes("flight_intro") ? ABORT : MODE("6");
    if (sim.cats().includes("flight_done")) return ABORT;
    if (s.prompt === "pull") return PULL(1);
    if (s.flying && s.picks) {
      const { house } = flightTarget(s, sim.now());
      if (house) return s.lane === house.lane ? GO : PICK(house.lane);
      const cloud = s.objects.filter((o) => !o.done && o.kind === "cloud" && o.at >= sim.now()).sort((a, b) => a.at - b.at)[0];
      if (cloud && cloud.lane !== s.lane) return PICK(cloud.lane);
    }
    return WAIT(1e9);
  };
  const f = await play({ script: [cloudy] });
  const hits = f.calls("flightHit");
  assert.ok(hits.some(([k]) => k === "cloud"));
  assert.deepEqual(f.calls("flightDrop"), [[true], [true], [true]]); // clouds lose nothing
  assert.ok(f.says().some((s) => s.startsWith("flight_done") && s.endsWith("three")));
});

test("flight: Go over a house in another lane: the present bounces back, another house comes; nobody fails", T, async () => {
  let n = 0;
  const f = await story({
    bot: { wrong: (sim, right) => {
      const { house } = flightTarget(sim.state, sim.now());
      if (house && n < 2 && sim.state.flying) {
        n += right.type === "go" ? 0 : 1;
        return sim.state.lane === house.lane ? PICK(others(house.lane)[0]) : GO;
      }
      return undefined;
    } },
  });
  assert.equal(f.calls("flightDrop")[0][0], false);
  const misses = f.calls("flightDrop").filter(([ok]) => !ok).length;
  assert.ok(misses >= 1);
  assert.ok(f.cats().includes("flight_miss")); // always a funny line: the present comes back
  // the flight goes on until the three presents are delivered: one more house per miss
  assert.equal(f.calls("flightDrop").filter(([ok]) => ok).length, 3);
  assert.equal(f.calls("flightSpawn").filter(([k]) => k === "house").length, 3 + misses);
  assert.deepEqual(shown(f.calls("setCount")).at(-1), [{ n: 3, total: 3 }]);
  assert.ok(f.says().some((s) => s.startsWith("flight_done") && s.endsWith("three")));
});

test("flight: a house's window: Go is shown while it is open; with no Go the house goes by and the next comes in the sleigh's lane", T, async () => {
  // the first two houses go by: the child plays once the third is on its way
  const f = await story({ bot: { silent: (sim) => sim.state.flying && sim.state.objects.filter((o) => o.kind === "house").length < 3 } });
  const takeoff = f.log.findIndex((x) => x.name === "factory.takeoff");
  const done = f.log.findIndex((e) => e.name === "say" && e.args[1].category === "flight_done");
  const opens = f.log.filter((e, i) => e.name === "factory.setPrompt" && e.args[0] === "go" && i > takeoff && i < done).map((e) => e.t);
  // each of the two windows stays open, then the house goes by: a kind word, no present lost
  const gone = f.log.filter((e) => e.name === "factory.flightHit" && e.args[0] === "miss" && opens.some((o) => e.t === o + 1400 || e.t === o + 2240));
  assert.ok(gone.length >= 2);
  assert.ok(count(f.cats(), "flight_pass") >= 2);
  // after a house that went by, the next comes in the sleigh's lane (it never moved: green), its window longer
  const houses = f.calls("flightSpawn").filter(([k]) => k === "house");
  assert.deepEqual(houses.slice(1, 3).map(([, lane]) => lane), ["green", "green"]);
  assert.ok(gone.some((e) => opens.some((o) => e.t === o + 2240)));
  assert.deepEqual(f.calls("flightDrop"), [[true], [true], [true]]);
  assert.ok(f.says().some((s) => s.startsWith("flight_done") && s.endsWith("three")));
  assert.ok(!f.cats().includes("back_to_title"));
});

test("flight: nobody plays for long in the sky: reminders, then the title screen", T, async () => {
  const c = makeContent();
  scene(c, "flight").solo.houses = 20;
  const f = await solo("flight", { bot: { silent: (sim) => sim.state.flying }, io: { title: true } }, c);
  // three silences in a row; a reminder that would talk over the sky's own lines is left out
  assert.ok(count(f.cats(), "idle") >= 2);
  assert.equal(count(f.cats(), "back_to_title"), 1);
  assert.equal(f.ios("title").length, 1);
  assert.ok(f.cats().indexOf("idle") < f.cats().indexOf("back_to_title"));
});

test("flight: Escape in the sky goes back to the menu", T, async () => {
  const f = await play({ script: [bot({ menu: "6" })], noise: [{ on: "factory.flightSpawn", inputs: [MENU] }] });
  assert.equal(count(f.cats(), "menu"), 2);
  assert.ok(!f.cats().includes("flight_done"));
  assert.deepEqual(f.calls("setPicks").at(-1), [null]);
});

test("flight: in voice mode the flight keeps the pace of the keys; the slow pace still slows it", T, async () => {
  const f = await solo("flight", {}, voice());
  const spawns = f.calls("flightSpawn");
  assert.ok(spawns.filter(([k]) => k === "house").every(([, , eta]) => eta === 4500));
  assert.ok(spawns.filter(([k]) => k !== "house").every(([, , eta]) => eta === 2500));
  assert.deepEqual(f.calls("flightDrop").filter(([ok]) => ok).length, 3);
  const slow = await solo("flight", {}, makeContent({ settings: { playMode: "voice", pace: "slow" } }));
  assert.ok(slow.calls("flightSpawn").filter(([k]) => k === "house").every(([, , eta]) => eta === 7000));
});

test("flight: the same random gives the same sky", T, async () => {
  const a = await solo("flight", { io: { random: seeded(11) } });
  const b = await solo("flight", { io: { random: seeded(11) } });
  assert.deepEqual(a.calls("flightSpawn"), b.calls("flightSpawn"));
});

// ---- finale ---------------------------------------------------------------------------------

test("finale: the letter, the hat, the friends, the picture, the choir, Merry Christmas, the fireworks and the big text, bye", T, async () => {
  const f = await story();
  const t = f.trace();
  const i = idx(t, "factory.goTo:finale");
  assert.deepEqual(f.ios("quiet"), [[true], [false]], "push-to-talk is off only while the duck choir sings");
  assert.deepEqual(
    t.slice(i).filter((x) => /^(say|factory\.(finale|flock|duck:|goTo))/.test(x)),
    ["factory.goTo:finale", "say:story_reveal", "say:story_wish", "say:story_alone", "factory.flock:alone", "say:story_earned",
      "say:story_hat", "factory.duck:wave", "say:story_sack", "factory.flock:sack", "say:story_friends", "factory.flock:arrive",
      "say:story_quack", "factory.flock:meet", "say:story_report", "factory.flock:dance", "say:photo", "factory.flock:photo",
      "say:photo_smile", "factory.flock:shot", // the flash comes after the count down, never before
      "say:choir_gather", "factory.flock:gather", "factory.flock:choir", "say:choir_bravo", // the duck choir
      "say:merry_christmas", "factory.finale:merry_christmas A", "say:story_done", "say:bye", "say:menu"]
      .map((x) => (x.startsWith("factory.finale:") ? t.find((y) => y.startsWith("factory.finale:")) : x)),
  );
  assert.ok(f.calls("finale")[0][0].startsWith("merry_christmas"));
  assert.ok(f.ios("emote").some(([m]) => m === "dance1"));
});

test("finale: the big text comes from the pack screen when it has one", T, async () => {
  const c = makeContent();
  c.screen = { finale: "Merry Christmas" };
  const f = await story({}, c);
  assert.deepEqual(f.calls("finale")[0], ["Merry Christmas"]);
});

test("finale: even with a microphone, nobody is asked for a wish", T, async () => {
  const f = await story({ io: { listens: [true] } });
  assert.equal(f.ios("listen").length, 0);
  assert.ok(f.cats().includes("bye"));
});

// ---- the numbers of Story and solo come from scenes.json ----------------------------------------

test("rounds are the numbers of scenes.json", T, async () => {
  const c = makeContent();
  for (const s of c.scenes) { if (s.story) for (const k of Object.keys(s.story)) s.story[k] = 1; }
  const f = await story({}, c);
  assert.equal(f.calls("mailLetter").length, 1);
  assert.equal(f.calls("machineRun").length, 1);
  assert.deepEqual(f.calls("sleighBay"), [[1]]);
  assert.equal(f.calls("flightSpawn").filter(([k]) => k === "house").length, 1);
  assert.equal(f.calls("wrapRun").length, 1);
});
