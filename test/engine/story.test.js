import { test } from "node:test";
import assert from "node:assert/strict";
import { runGame } from "../../web/engine/story.js";
import { IDLE_REMINDERS_BEFORE_TITLE } from "../../web/engine/context.js";
import { makeContent, createFakeIo, play, bot, limited, PICK, GO, MENU, MODE, MODE_KEYS, CAROLS, WAIT, ABORT } from "./fixtures.js";

const unhandled = [];
process.on("unhandledRejection", (e) => unhandled.push(e));
test.after(() => assert.deepEqual(unhandled, []));

const T = { timeout: 5000 };
const count = (arr, x) => arr.filter((y) => y === x).length;
const shown = (calls) => calls.filter(([x]) => x !== null && x !== false);
const IDLE = IDLE_REMINDERS_BEFORE_TITLE;
const IDLE_MS = makeContent().settings.idleMs; // the real setting: one reminder after this much silence

// ---- menu ---------------------------------------------------------------------------------

test("start: welcome, then the menu: Story on 1, the five workshops on 2 to 6, the choir on 7", T, async () => {
  const f = await play({ script: [MODE("2")] });
  assert.deepEqual(f.cats().slice(0, 3), ["welcome", "menu", "mail_intro"]);
  const menu = f.calls("showMenu")[0][0];
  assert.deepEqual(menu.map((m) => [m.key, m.id]), [["1", "story"], ["2", "mail"], ["3", "machine"], ["4", "wrap"], ["5", "sleigh"], ["6", "flight"], ["7", "choir"]]);
  assert.deepEqual(menu[0], { key: "1", id: "story", episode: false, label: "Label story", hint: "Hint story" });
  assert.deepEqual(menu[1], { key: "2", id: "mail", episode: true, label: "Label mail", hint: "Hint mail" });
  assert.deepEqual(f.calls("showMenu")[1], [null]);
  assert.deepEqual(MODE_KEYS, Object.fromEntries(menu.map((m) => [m.id, m.key])));
});

test("an episode starts the Story at that workshop and chains on to the end", T, async () => {
  const f = await play({ script: [bot({ menu: "4", episode: true, stopAfter: "bye" })] });
  const scenes = f.calls("goTo").map(([id]) => id);
  assert.deepEqual(scenes, ["wrap", "sleigh", "flight", "finale"]);
  const trays = f.log.filter((e) => e.name === "factory.setStory" && e.args[0]);
  assert.deepEqual(trays[1].args[0], { letter: true, badges: ["stamp", "bolt"] }); // what the earlier workshops gave him
  assert.ok(f.cats().includes("story_earned")); // the finale is the Story's
});

test("the first episode is the whole Story from its first workshop's scene on", T, async () => {
  const f = await play({ script: [bot({ menu: "2", episode: true, stopAfter: "bye" })] });
  assert.deepEqual(f.calls("goTo").map(([id]) => id), ["mail", "machine", "wrap", "sleigh", "flight", "finale"]);
});

test("start after a title screen: no welcome line", T, async () => {
  const f = await play({ script: [MODE("2")] }, makeContent({ settings: { skipWelcome: true } }));
  assert.deepEqual(f.cats().slice(0, 2), ["menu", "mail_intro"]);
});

test("menu: picks, Go and keys of no game are ignored; a game by its id is taken too", T, async () => {
  const f = await play({ script: [PICK("red"), GO, MODE("9"), { type: "mode", id: "sleigh" }] });
  assert.equal(f.calls("showMenu").length, 2);
  assert.deepEqual(f.calls("goTo")[0], ["sleigh"]);
  const verdicts = f.ios("verdict").map(([x, v]) => v);
  assert.deepEqual(verdicts.slice(0, 3), ["not_now", "not_now", "unknown"]);
});

test("the banner shows the workshop, and is cleared back on the menu", T, async () => {
  const f = await play({ script: [MODE("2"), MENU, ABORT] });
  assert.deepEqual(shown(f.calls("setMode"))[0], [{ id: "mail", label: "Label mail" }]);
  assert.deepEqual(f.calls("setMode").at(-1), [null]);
});

test("invalid content stops the game at once, with every problem", T, async () => {
  const c = makeContent();
  c.picks = [];
  c.numbers = [];
  const { io } = createFakeIo();
  await assert.rejects(runGame(io, c), /Invalid game content \(\d+ problems\):[\s\S]*picks[\s\S]*numbers/);
});

// ---- Escape -------------------------------------------------------------------------------

for (const [id, key] of Object.entries(MODE_KEYS)) {
  for (const answers of id === "choir" ? [0] : [0, 1, 4, 9]) { // the choir asks for no answer (Escape in it: below)
    test(`Escape in ${id} after ${answers} answers: back to the menu, the scene cleared`, T, async () => {
      const f = await play({ script: [MODE(key), limited(bot(), answers), MENU, MODE("2"), ABORT] });
      // the menu is shown again, announced again, and the next game starts
      assert.equal(f.calls("showMenu").filter(([m]) => m).length, 2);
      assert.equal(count(f.cats(), "menu"), 2);
      const t = f.trace();
      const menuAt = t.lastIndexOf("say:menu");
      const before = t.slice(0, menuAt);
      assert.ok(before.lastIndexOf("factory.reset") > before.lastIndexOf("factory.goTo:" + (id === "story" ? "outside" : id)));
      assert.deepEqual(f.calls("goTo").at(-1), ["mail"]); // the next game, chosen on the menu, starts
      assert.deepEqual(f.calls("setPrompt").at(-1), [null]);
    });
  }
}

test("Escape pressed during a speech is not lost", T, async () => {
  const f = await play({ script: [MODE("2"), bot(), ABORT], noise: [{ on: "say", match: /^mail_intro/, inputs: [MENU] }] });
  assert.equal(f.calls("mailOpen").length, 0); // nothing is played: the menu comes first
  assert.equal(count(f.cats(), "menu"), 2);
});

test("Escape pressed during an animation is not lost either", T, async () => {
  const f = await play({ script: [MODE("3"), bot(), ABORT], noise: [{ on: "factory.machineGears", inputs: [MENU] }] });
  assert.equal(f.calls("machineFit").length, 0);
  assert.equal(count(f.cats(), "menu"), 2);
});

test("other keys pressed during a speech are dropped, not queued", T, async () => {
  const f = await play({ script: [MODE("2"), bot(), ABORT], noise: [{ on: "say", match: /^mail_intro/, inputs: [PICK("red"), PICK("red"), PICK("red")] }] });
  // the sack waits for a pick that is not one of the dropped ones: the first sack opened comes from the bot
  assert.equal(f.calls("mailOpen").length >= 1, true);
  assert.equal(f.log.filter((e) => e.name === "input" && e.args[0].type === "pick").length, f.calls("mailOpen").length);
});

test("Escape on the menu goes back to the title screen; the menu is announced again", T, async () => {
  const f = await play({ title: true, script: [MENU, MODE("2"), ABORT] });
  assert.equal(f.ios("title").length, 1);
  assert.equal(count(f.cats(), "menu"), 2);
  assert.deepEqual(f.calls("goTo")[0], ["mail"]);
});

test("Escape on the menu with no title screen does nothing", T, async () => {
  const f = await play({ script: [MENU, MODE("2"), ABORT] });
  assert.equal(count(f.cats(), "menu"), 1);
  assert.deepEqual(f.calls("goTo")[0], ["mail"]);
});

// ---- nobody plays -------------------------------------------------------------------------------

test("nobody plays on the menu: the reminders, then the title screen", T, async () => {
  const f = await play({ title: true, script: [...Array(IDLE).fill(0).map(() => WAIT(IDLE_MS)), MODE("2"), ABORT] });
  assert.deepEqual(f.cats().slice(0, 2 + IDLE + 1), ["welcome", "menu", ...Array(IDLE).fill("idle"), "back_to_title"]);
  assert.equal(f.ios("title").length, 1);
  assert.deepEqual(f.cats().slice(2 + IDLE + 1, 2 + IDLE + 3), ["menu", "mail_intro"]);
  assert.equal(f.now >= IDLE * IDLE_MS, true);
});

/** The how-to a game says again at the first silence in a row (the child seems stuck). */
const STUCK = { mail: "mail_find", machine: "machine_gear", sleigh: "sleigh_ask" }; // sleigh_where or sleigh_side

test("nobody plays in a game: the reminders, the scene is cleared, the title screen, then the menu", T, async () => {
  for (const [id, key] of Object.entries(MODE_KEYS)) {
    if (id === "story" || id === "choir") continue; // the choir asks nothing of anyone
    const f = await play({ title: true, script: [MODE(key), limited(bot(), 0), WAIT(IDLE * IDLE_MS + (id === "flight" ? 3000 : 0)), MODE("2"), ABORT] });
    const cats = f.cats();
    const at = cats.indexOf("back_to_title");
    assert.ok(at > 0, id);
    // the odd parcel's hint, the slingshot's own reminder; elsewhere the how-to comes back first, then idle
    const reminders = id === "wrap" ? Array(IDLE).fill("wrap_hint") : id === "flight" ? Array(IDLE).fill("flight_pull")
      : [STUCK[id], ...Array(IDLE - 1).fill("idle")];
    assert.deepEqual(cats.slice(at - IDLE, at).map((c) => (c.startsWith("sleigh_") ? "sleigh_ask" : c)), reminders, id);
    const t = f.trace();
    const titleAt = t.indexOf("title");
    assert.ok(t.slice(t.indexOf("say:back_to_title"), titleAt).includes("factory.reset"), id); // cleared before the title
    assert.equal(f.ios("title").length, 1, id);
    assert.equal(cats[at + 1], "menu", id);
  }
});

test("any input resets the reminders", T, async () => {
  const f = await play({ title: true, script: [MODE("2"), WAIT(IDLE_MS), WAIT(IDLE_MS), GO, WAIT(IDLE_MS), WAIT(IDLE_MS)] });
  // the how-to at the first letter, then twice: the first reminder of each run of silences
  assert.equal(count(f.cats(), "mail_find"), 1 + 2);
  assert.equal(count(f.cats(), "idle"), 2);
  assert.ok(!f.cats().includes("back_to_title"));
  const g = await play({ title: true, script: [MODE("2"), WAIT(IDLE_MS), WAIT(IDLE_MS), { type: "stir" }, WAIT(IDLE_MS), WAIT(IDLE_MS)] });
  assert.ok(!g.cats().includes("back_to_title"));
});

test("with no title screen the reminders go on", T, async () => {
  const f = await play({ script: [MODE("2"), WAIT(IDLE_MS), WAIT(IDLE_MS), WAIT(IDLE_MS), WAIT(IDLE_MS), WAIT(IDLE_MS)] });
  assert.equal(count(f.cats(), "mail_find"), 1 + 1); // the how-to, then the first reminder
  assert.equal(count(f.cats(), "idle"), 4);
  assert.ok(!f.cats().includes("back_to_title"));
});

test("the reminder time is settings.idleMs", T, async () => {
  const f = await play({ script: [MODE("2"), WAIT(5000)] }, makeContent({ settings: { idleMs: 5000 } }));
  assert.equal(count(f.cats(), "mail_find"), 1 + 1); // the how-to, then the reminder
  assert.ok(f.ios("nextInput").some(([ms]) => ms === 5000));
});

// ---- several players ----------------------------------------------------------------------------

const turnLines = (f) => f.says().filter((s) => s.startsWith("turn ")).map((s) => s.replace(/^turn [AB] /, ""));

test("one player: no turn line, no player on screen", T, async () => {
  const f = await play({ script: [MODE("2"), limited(bot(), 14), ABORT] });
  assert.deepEqual(turnLines(f), []);
  assert.deepEqual(shown(f.calls("setTurn")), []);
});

test("several players: the turn passes at each letter, said only when the child changes", T, async () => {
  const f = await play({ script: [MODE("2"), limited(bot(), 7), ABORT] }, makeContent({ players: 3 }));
  // 7 letters answered: children 1, 2, 3, 1, 2, 3, 1 (and the eighth is on the belt)
  assert.deepEqual(turnLines(f).slice(0, 7), ["one", "two", "three", "one", "two", "three", "one"]);
  assert.deepEqual(shown(f.calls("setTurn")).slice(0, 4), [[1], [2], [3], [1]]);
});

test("several players: a wrong sack does not change the child, nor repeat the line", T, async () => {
  let n = 0;
  const others = (id) => ["red", "green", "yellow"].filter((x) => x !== id);
  const f = await play({
    script: [MODE("2"), limited(bot({ wrong: (_, right) => (n < 2 ? PICK(others(right.id)[n++]) : undefined) }), 5), ABORT],
  }, makeContent({ players: 2 }));
  assert.deepEqual(turnLines(f).slice(0, 2), ["one", "two"]);
  const t = f.trace();
  // between the first letter and the second turn line: two wrong sacks and the right one, one turn line only
  const from = t.indexOf("say:turn");
  const second = t.indexOf("say:turn", from + 1);
  assert.equal(t.slice(from, second).filter((x) => x.startsWith("factory.mailOpen")).length, 3);
});

test("several players: the sleigh, the machine (each gear) and the wrap pass the turn at each item too", T, async () => {
  for (const id of ["machine", "sleigh"]) {
    const f = await play({ script: [bot({ menu: MODE_KEYS[id], stopAfter: `${id}_done` })] }, makeContent({ players: 2 }));
    // one child for each gear of the machine, and for each present of the sleigh
    const end = f.log.findIndex((e) => e.name === "say" && e.args[1]?.category === `${id}_done`);
    const per = id === "machine" ? 3 : f.log.slice(0, end).filter((e) => e.name === "factory.sleighDrop").length;
    assert.ok(per >= 3, id);
    // (the next pass has already called its first child when the bot stops)
    const lines = turnLines(f);
    assert.equal(lines.length, per + 1, id);
    assert.ok(lines.every((x, i) => x === (i % 2 === 0 ? "one" : "two")), id);
  }
  const f = await play({ script: [bot({ menu: "1", stopAfter: "wrap_done" })] }, makeContent({ players: 2 }));
  // mail 3, machine 3 gears, wrap 3: nine children in a row
  assert.ok(turnLines(f).length >= 9);
  assert.deepEqual(turnLines(f).slice(0, 9), Array.from({ length: 9 }, (_, i) => (i % 2 === 0 ? "one" : "two")));
});

test("several players: the flight is for everyone, no turn", T, async () => {
  const f = await play({ script: [bot({ menu: "6", stopAfter: "flight_done" })] }, makeContent({ players: 3 }));
  assert.deepEqual(turnLines(f), []);
});

test("several players in Story: the turn goes on from one scene to the next", T, async () => {
  const f = await play({ script: [bot({ menu: "1", stopAfter: "bye" })] }, makeContent({ players: 2 }));
  const lines = turnLines(f);
  assert.ok(lines.length >= 3 + 3 + 3 + 3); // three letters, three gears, three rounds, the sleigh
  assert.ok(lines.every((x, i) => x === (i % 2 === 0 ? "one" : "two")));
});

// ---- aborted signal -------------------------------------------------------------------------------

test("an aborted signal resolves runGame, wherever the game waits", T, async () => {
  const cases = {
    "on a wait": { script: [ABORT] },
    "in a speech": { script: [MODE("2"), bot()], noise: [{ on: "say", match: /^mail_intro/, abort: true }] },
    "in an animation that never ends": {
      script: [MODE("2"), bot()],
      noise: [{ on: "factory.mailLetter", abort: true }],
      factoryOptions: { hang: ["mailLetter"] },
    },
    "in a travel that never ends": {
      script: [MODE("1"), bot()],
      noise: [{ on: "factory.goTo", abort: true }],
      factoryOptions: { hang: ["goTo"] },
    },
    "in the title screen": { title: true, script: [MENU], noise: [{ on: "title", abort: true }] },
  };
  for (const [name, options] of Object.entries(cases)) {
    await play(options); // play() fails when runGame does not return
    assert.ok(true, name);
  }
});

test("a signal already aborted ends the game before it starts", T, async () => {
  const fake = createFakeIo();
  fake.controller.abort();
  await runGame(fake.io, makeContent());
  assert.equal(fake.cats().length, 0);
});

// ---- a failing voice, gesture, animation or store never blocks the game ------------------------------

test("a failing voice does not block the Story", T, async () => {
  const f = await play({ sayFails: true, script: [bot({ menu: "1", stopAfter: "bye" })] });
  assert.ok(f.cats().includes("bye"));
});

test("a failing animation does not block the Story", T, async () => {
  const f = await play({
    script: [bot({ menu: "1", stopAfter: "bye" })],
    factoryOptions: {
      fail: ["duck", "celebrate", "setPicks", "flightSpawn", "flightLane"],
      reject: ["mailOpen", "mailShuffle", "machineFeed", "machineRun", "wrapRun", "wrapPerfect", "wrapReveal", "sleighPiece", "sleighDrop", "sleighFill", "sleighRow", "flightDrop"],
    },
  });
  assert.ok(f.cats().includes("bye"));
  assert.equal(f.calls("mailOpen").filter(([, ok]) => ok).length, 3);
});

test("a failing store, gesture or look does not block the game", T, async () => {
  const fake = createFakeIo({ script: [bot({ menu: "4", stopAfter: "wrap_done" })] });
  fake.io.store.get = async () => { throw new Error("store"); };
  fake.io.store.set = async () => { throw new Error("store"); };
  fake.io.emote = async () => { throw new Error("move"); };
  fake.io.look = () => { throw new Error("look"); };
  const c = makeContent();
  c.scenes.find((s) => s.id === "wrap").solo.rounds = 3;
  await runGame(fake.io, c);
  assert.ok(fake.cats().includes("wrap_done"));
});

test("a missing category says nothing and never crashes", T, async () => {
  const c = makeContent();
  c.lines = {};
  const f = await play({ script: [bot({ menu: "1" })] }, c);
  assert.deepEqual(f.says(), []);
  assert.equal(f.calls("finale").length, 1); // the Story is played to the end all the same
  const g = makeContent();
  delete g.lines.mail_good;
  delete g.lines.turn;
  const h = await play({ script: [bot({ menu: "2", stopAfter: "mail_done" })] }, g);
  assert.ok(h.cats().includes("mail_done"));
});

test("the lines carry their category, the gesture before the speech, and numbers in words", T, async () => {
  const f = await play({ script: [bot({ menu: "1", stopAfter: "bye" })] });
  assert.ok(f.log.filter((e) => e.name === "say").every((e) => typeof e.args[1]?.category === "string"));
  const e = f.log.findIndex((x) => x.name === "emote" && x.args[0] === "welcoming2");
  assert.equal(f.log[e + 1].name, "say");
  assert.equal(f.log[e + 1].args[1].category, "arrival");
  assert.ok(f.says().every((s) => !/\d/.test(s)));
});

test("never the same variant twice in a row for a category", T, async () => {
  const f = await play({ script: [bot({ menu: "2", stopAfter: "mail_done" })], random: () => 0 });
  const bads = f.says().filter((s) => s.startsWith("mail_good"));
  assert.ok(bads.every((s, i) => s !== bads[i - 1]));
  const said = f.says();
  assert.ok(said.every((s, i) => i === 0 || s !== said[i - 1] || s.startsWith("menu")));
});

// ---- the duck choir --------------------------------------------------------------------------------

const CHOIR_TRACE = /^(say|factory\.(goTo|flock|duckHat|setStory|setClock|showCarols))/;

test("the choir from the menu: five cards, the first lit; each card plays its carol, then the menu", T, async () => {
  assert.deepEqual(CAROLS, ["jingle_bells", "we_wish_you", "deck_the_halls", "o_tannenbaum", "les_anges"]);
  for (const [i, id] of CAROLS.entries()) {
    // a card by its key, by its id (voice) and by a touch (the HUD sends both)
    for (const card of [{ type: "mode", key: String(i + 1) }, { type: "mode", id }, { type: "mode", key: String(i + 1), id }]) {
      const f = await play({ script: [MODE(MODE_KEYS.choir), card, MODE("2"), ABORT] });
      const t = f.trace().filter((x) => CHOIR_TRACE.test(x));
      assert.deepEqual(t.slice(0, 9), ["say:welcome", "say:menu", "factory.duckHat", "factory.showCarols", "say:choir_choose",
        "factory.showCarols", "factory.goTo:finale", "say:choir_intro", "factory.flock:gather"], id);
      const page = f.calls("showCarols")[0][0];
      assert.equal(page.title, "Label choir");
      assert.deepEqual(page.cards, CAROLS.map((c, k) => ({ key: String(k + 1), id: c, label: `Carol ${c}` })));
      assert.equal(page.at, 0, "the first card is lit");
      assert.deepEqual(f.calls("showCarols").at(-1), [null], "the page goes once a card is picked");
      // the ducks gather and sing the picked carol, and Reachy names it in one line, then is quiet
      assert.deepEqual(f.calls("flock"), [["gather", id], ["choir", id]]);
      assert.match(f.says()[f.cats().indexOf("choir_intro")], new RegExp(`Carol ${id}$`));
      const concert = f.cats().slice(f.cats().indexOf("choir_choose") + 1, f.cats().lastIndexOf("menu"));
      assert.deepEqual(concert, ["choir_intro"], "one line, no bravo, no bye");
      // then the menu again, and no Story: no letter, no badge, no photo, no clock
      assert.equal(f.calls("showMenu").filter(([m]) => m).length, 2);
      assert.deepEqual(f.calls("setStory"), []);
      assert.ok(!f.cats().some((c) => /^(photo|story_)/.test(c)));
      assert.deepEqual(f.calls("goTo").slice(1), [["mail"]]);
    }
  }
});

test("the choir keeps push-to-talk off while the ducks sing, and restores it (also when Escape leaves)", T, async () => {
  const f = await play({ script: [MODE(MODE_KEYS.choir), { type: "mode", key: "1" }, MODE("2"), ABORT] });
  assert.deepEqual(f.ios("quiet"), [[true], [false]]);
  const escaped = await play({ script: [MODE(MODE_KEYS.choir), { type: "mode", key: "1" }, { type: "menu" }, ABORT], factoryOptions: { hang: ["flock:choir"] } });
  assert.deepEqual(escaped.ios("quiet"), [[true], [false]]);
});

test("the carols page: left and right move the light around the cards, Go sings the lit one", T, async () => {
  const f = await play({ script: [MODE(MODE_KEYS.choir), PICK("yellow"), PICK("yellow"), PICK("red"), GO, ABORT] });
  assert.deepEqual(f.calls("showCarols").filter(([p]) => p).map(([p]) => p.at), [0, 1, 2, 1]);
  assert.deepEqual(f.calls("flock"), [["gather", "we_wish_you"], ["choir", "we_wish_you"]]);
  const g = await play({ script: [MODE(MODE_KEYS.choir), PICK("red"), GO, ABORT] });
  assert.deepEqual(g.calls("showCarols").filter(([p]) => p).map(([p]) => p.at), [0, 4], "left of the first: the last");
  assert.deepEqual(g.calls("flock")[1], ["choir", "les_anges"]);
});

test("the carols page: the middle pick lights the middle card, it never sings", T, async () => {
  const f = await play({ script: [MODE(MODE_KEYS.choir), PICK("green"), GO, ABORT] });
  assert.deepEqual(f.calls("showCarols").filter(([p]) => p).map(([p]) => p.at), [0, 2]);
  assert.deepEqual(f.calls("flock")[1], ["choir", "deck_the_halls"], "Go sings the lit one");
});

test("the carols page: other keys and games are refused; Escape goes back to the menu", T, async () => {
  const f = await play({ script: [MODE(MODE_KEYS.choir), MODE("9"), { type: "mode", id: "mail" }, PICK("green"), PICK("red"), MENU, MODE("2"), ABORT] });
  const verdicts = f.ios("verdict").map(([, v]) => v);
  assert.deepEqual(verdicts.slice(1, 4), ["unknown", "unknown", "ok"]);
  assert.deepEqual(f.calls("showCarols").at(-1), [null]);
  assert.deepEqual(f.calls("goTo").map(([id]) => id), ["mail"], "never on the stage");
  assert.deepEqual(f.calls("flock"), []);
  assert.equal(count(f.cats(), "menu"), 2);
});

test("the Story never plays the choir's menu scene: it sings in the finale, once, the setting's piece", T, async () => {
  const f = await play({ script: [bot({ menu: "1", stopAfter: "bye" })] });
  assert.deepEqual(f.calls("goTo").map(([id]) => id), ["outside", "mail", "machine", "wrap", "sleigh", "flight", "finale"]);
  // no piece given: the factory sings `settings.choirPiece`
  assert.deepEqual(f.calls("flock").filter(([s]) => s === "gather" || s === "choir"), [["gather"], ["choir"]]);
  assert.deepEqual(f.calls("showCarols"), []);
});

test("after a concert, the Story's finale still sings the setting's piece", T, async () => {
  const f = await play({ script: [MODE(MODE_KEYS.choir), MODE("3"), bot({ menu: "1", stopAfter: "bye" })] });
  const sung = f.calls("flock").filter(([s]) => s === "choir");
  assert.deepEqual(sung, [["choir", "deck_the_halls"], ["choir"]]);
});

test("while the ducks sing, nobody is asked anything: keys only (the microphone closed), looked at often", T, async () => {
  for (const script of [
    [MODE(MODE_KEYS.choir), GO, WAIT(3000), MODE("2"), ABORT], // the concert, from the menu
    [bot({ menu: "1" })], // the Story's finale (the bot lets the time pass while they sing; the fake io ends the run)
  ]) {
    const f = await play({ script, factoryOptions: { hang: ["flock:choir"] } });
    const from = f.log.findIndex((e) => e.name === "factory.flock" && e.args[0] === "choir");
    assert.ok(from > 0, "the choir sings");
    const waits = f.log.slice(from).filter((e) => e.name === "nextInput" && e.args[0] > 0);
    assert.ok(waits.length >= 20, `${waits.length} waits during the carol`);
    for (const e of waits.slice(0, 20)) assert.deepEqual(e.args, [100, false], "a short wait, without the voice");
  }
});

test("the pause on the duck's letter is keys only: the finale never listens", T, async () => {
  const f = await play({ script: [bot({ menu: "1" })] });
  const from = f.log.findIndex((e) => e.name === "factory.showLetter" && typeof e.args[0] === "string");
  const to = f.log.findIndex((e, i) => i > from && e.name === "factory.showLetter" && e.args[0] === null);
  assert.ok(from > 0 && to > from, "the letter is shown, then put away");
  const waits = f.log.slice(from, to).filter((e) => e.name === "nextInput" && e.args[0] > 0);
  assert.ok(waits.length > 0, "the letter waits for Go");
  for (const e of waits) assert.equal(e.args[1], false, "a wait without the voice");
});

test("Escape during the choir goes back to the menu", T, async () => {
  const f = await play({
    script: [MODE(MODE_KEYS.choir), GO, WAIT(5000), MODE("2"), ABORT],
    noise: [{ on: "factory.flock", match: /^choir$/, inputs: [MENU] }],
    factoryOptions: { hang: ["flock:choir"] },
  });
  assert.deepEqual(f.calls("flock").at(-1), ["choir", "jingle_bells"]);
  assert.equal(count(f.cats(), "menu"), 2);
  assert.deepEqual(f.calls("goTo").at(-1), ["mail"]);
});
