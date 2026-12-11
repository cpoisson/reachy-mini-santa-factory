// Voice play on the page: web/voice-play.js (the input queue shared by keys and voice actions, the
// microphone policy), with the real engine on the fake io of test/engine/fixtures.js.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createInputQueue, actionToInput, createMicPolicy, MIC_REARM_MS, VOICE_MIC_OPEN_SECONDS, HOLD_MAX_MS } from "../web/voice-play.js";
import { runGame, IDLE_REMINDERS_BEFORE_TITLE } from "../web/engine/story.js";
import { makeContent, createFakeIo } from "./engine/fixtures.js";

const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const T = { timeout: 5000 };

async function until(check, what = "condition") {
  for (let i = 0; i < 400; i++) {
    if (check()) return;
    await pause(2);
  }
  assert.fail(`timed out waiting for ${what}`);
}

// ---- the queue: one path for keys and voice actions ------------------------------------------
test("queue: a voice action is judged by the wait's verdict, and only an ok one is handed over", async () => {
  const q = createInputQueue();
  assert.equal(q.offer({ type: "go" }), "not_now", "nobody waits");
  const verdict = (x) => (x.type === "pick" ? (x.id === "red" ? "not_now" : "ok") : "not_now");
  const waiting = q.nextInput({ timeoutMs: 1000, verdict });
  assert.equal(q.waiting, true);
  assert.equal(q.offer({ type: "go" }), "not_now");
  assert.equal(q.offer({ type: "pick", id: "red" }), "not_now");
  assert.equal(q.offer(null), "unknown");
  assert.equal(q.waiting, true, "a refusal leaves the wait as it was");
  assert.equal(q.offer({ type: "pick", id: "blue" }), "ok");
  assert.deepEqual(await waiting, { type: "pick", id: "blue" });
  assert.equal(q.waiting, false);
});

test("queue: a key and a voice action never both act on the same wait", async () => {
  const q = createInputQueue();
  const first = q.nextInput({ timeoutMs: 1000, verdict: () => "ok" });
  assert.equal(q.press({ type: "go" }), true);
  assert.equal(q.offer({ type: "go" }), "not_now", "the key took the wait");
  assert.deepEqual(await first, { type: "go" });

  const second = q.nextInput({ timeoutMs: 1000, verdict: () => "ok" });
  assert.equal(q.offer({ type: "pick", id: "red" }), "ok");
  assert.equal(q.press({ type: "pick", id: "green" }), false, "the voice action took the wait: the key is dropped");
  assert.deepEqual(await second, { type: "pick", id: "red" });

  // Keys are handed over whatever the verdict says (the engine sorts them out).
  const third = q.nextInput({ timeoutMs: 1000, verdict: () => "not_now" });
  assert.equal(q.press({ type: "pick", id: "green" }), true);
  assert.deepEqual(await third, { type: "pick", id: "green" });
});

test("queue: Escape with nobody waiting is kept for the next wait; a silent wait ends with null", async () => {
  const seen = [];
  const q = createInputQueue({ onWaiting: (on) => seen.push(on) });
  assert.equal(q.press({ type: "menu" }), false);
  assert.deepEqual(await q.nextInput({ timeoutMs: 1000 }), { type: "menu" });
  assert.equal(await q.nextInput({ timeoutMs: 0 }), null);
  assert.equal(await q.nextInput({ timeoutMs: 10 }), null);
  assert.deepEqual(seen, [true, false], "the drain is not a wait; the silent one starts and ends");
});

test("queue: someone playing without an input restarts the silence and leaves one stir for the drain", async () => {
  const q = createInputQueue();
  assert.equal(q.press({ type: "pick", id: "red" }), false, "nobody waits: dropped");
  assert.deepEqual(await q.nextInput({ timeoutMs: 0 }), { type: "stir" });
  assert.equal(await q.nextInput({ timeoutMs: 0 }), null, "one stir, read once");
  // A refused voice action during a wait: the wait goes on, its silence starts again.
  const started = Date.now();
  const waiting = q.nextInput({ timeoutMs: 80, verdict: () => "not_now" });
  await pause(50);
  assert.equal(q.offer({ type: "pick", id: "red" }), "not_now");
  assert.equal(await waiting, null);
  assert.ok(Date.now() - started >= 120, "the silence was counted from the refusal");
  assert.deepEqual(await q.nextInput({ timeoutMs: 0 }), { type: "stir" });
  q.stir();
  assert.deepEqual(await q.nextInput({ timeoutMs: 0 }), { type: "stir" }, "p, another key, a click beside");
});

test("a game.action becomes the input its key gives; unknown picks and games are refused", () => {
  const ctx = { picks: ["red", "blue"], scenes: [{ id: "mail", menu: true }, { id: "outside", menu: false }] };
  assert.deepEqual(actionToInput({ type: "pick", id: "blue" }, ctx), { type: "pick", id: "blue" });
  assert.deepEqual(actionToInput({ type: "go" }, ctx), { type: "go" });
  assert.deepEqual(actionToInput({ type: "mode", id: "story" }, ctx), { type: "mode", id: "story" });
  assert.deepEqual(actionToInput({ type: "mode", id: "mail" }, ctx), { type: "mode", id: "mail" });
  assert.deepEqual(actionToInput({ type: "menu" }, ctx), { type: "menu" });
  for (const bad of [{ type: "pick", id: "pink" }, { type: "mode", id: "outside" }, { type: "mode", id: "cooking" }, { type: "dance" }, null]) {
    assert.equal(actionToInput(bad, ctx), null);
  }
  assert.equal(actionToInput({ type: "pick", id: "red" }), null, "no picks given: none offered");
  const q = createInputQueue();
  q.nextInput({ timeoutMs: 20, verdict: () => "ok" });
  assert.equal(q.offer(actionToInput({ type: "mode", id: "cooking" }, ctx)), "unknown");
});

// ---- the microphone ----------------------------------------------------------------------------
function fakeTimers() {
  let id = 0;
  const pending = new Map();
  return {
    setTimeout: (fn, ms) => (pending.set(++id, { fn, ms }), id),
    clearTimeout: (key) => pending.delete(key),
    fire() {
      const due = [...pending.entries()];
      pending.clear();
      for (const [, { fn }] of due) fn();
      return due.map(([, { ms }]) => ms);
    },
    get count() {
      return pending.size;
    },
  };
}

function micSetup({ voice = true } = {}) {
  const calls = [];
  const signs = [];
  const timers = fakeTimers();
  const mic = createMicPolicy({ mic: async (on) => calls.push(on), setListening: (on) => signs.push(on), voice, timers, log: { warn() {} } });
  return { mic, calls, signs, timers };
}

test("mic by voice: open while the engine waits, closed while the guide speaks, shown on the screen", async () => {
  const { mic, calls, signs } = micSetup();
  mic.setWaiting(true);
  await mic.settled();
  assert.deepEqual(calls, [true]);
  let release;
  const speech = mic.speaking(() => new Promise((r) => (release = r)));
  await mic.settled();
  assert.deepEqual(calls, [true, false], "closed for the guide's line");
  release("done");
  assert.equal(await speech, "done");
  await mic.settled();
  assert.deepEqual(calls, [true, false, true], "open again once the guide has finished, the wait going on");
  mic.setWaiting(false);
  await mic.settled();
  assert.deepEqual(calls, [true, false, true, false]);
  assert.deepEqual(signs, [true, false, true, false]);
  // A wait that starts while the guide speaks opens nothing until he is done.
  const quiet = micSetup();
  const line = quiet.mic.speaking(() => pause(10));
  quiet.mic.setWaiting(true);
  await quiet.mic.settled();
  assert.deepEqual(quiet.calls, []);
  await line;
  await quiet.mic.settled();
  assert.deepEqual(quiet.calls, [true]);
});

test("mic by voice: re-armed (muted, then opened) before the app's limit, only while open", async () => {
  assert.ok(MIC_REARM_MS < VOICE_MIC_OPEN_SECONDS * 1000);
  const { mic, calls, timers } = micSetup();
  mic.setWaiting(true);
  assert.deepEqual(timers.fire(), [MIC_REARM_MS]);
  assert.deepEqual(timers.fire(), [MIC_REARM_MS], "and again for a very long wait");
  await mic.settled();
  assert.deepEqual(calls, [true, false, true, false, true]);
  mic.setWaiting(false);
  assert.equal(timers.count, 0, "closed: nothing to re-arm");
});

test("mic: push-to-talk works in both ways of playing; with keys a wait opens nothing", async () => {
  const keys = micSetup({ voice: false });
  keys.mic.setWaiting(true);
  keys.mic.hold(true);
  keys.mic.hold(true);
  keys.mic.hold(false);
  await keys.mic.settled();
  assert.deepEqual(keys.calls, [true, false]);
  assert.deepEqual(keys.signs, [], "no sign with keys, as before");
  assert.equal(keys.timers.count, 0);

  const voice = micSetup();
  voice.mic.setWaiting(true);
  voice.mic.hold(true);
  voice.mic.hold(false);
  await voice.mic.settled();
  assert.deepEqual(voice.calls, [true], "releasing p during a wait leaves it open");
  voice.mic.setWaiting(false);
  voice.mic.hold(true);
  voice.mic.hold(false);
  await voice.mic.settled();
  assert.deepEqual(voice.calls, [true, false, true, false]);
});

test("mic: a hidden page closes it at once and never re-arms it; visible again, it opens per the rules", async () => {
  const { mic, calls, signs, timers } = micSetup();
  mic.setWaiting(true);
  mic.setHidden(true);
  assert.equal(mic.open, false);
  assert.equal(timers.count, 0, "nothing re-armed while hidden");
  mic.hold(true);
  assert.equal(mic.open, false, "not even p");
  mic.hold(false);
  mic.setHidden(false);
  assert.equal(mic.open, true, "the wait goes on: open again");
  await mic.settled();
  assert.deepEqual(calls, [true, false, true]);
  assert.deepEqual(signs, [true, false, true]);
  // Hidden with the microphone already closed by the policy: closed again anyway (a game's own listening).
  const idle = micSetup();
  idle.mic.setHidden(true);
  await idle.mic.settled();
  assert.deepEqual(idle.calls, [false]);
});

test("mic: p opens for HOLD_MAX_MS at most and is never re-armed; a held key repeating does not reopen it", async () => {
  assert.equal(HOLD_MAX_MS, 30000);
  const { mic, calls, timers } = micSetup({ voice: false });
  mic.hold(true);
  mic.hold(true);
  assert.deepEqual(timers.fire(), [HOLD_MAX_MS], "only the hold limit, no re-arm");
  assert.equal(mic.open, false);
  mic.hold(false);
  await mic.settled();
  assert.deepEqual(calls, [true, false]);
  const voice = micSetup();
  voice.mic.hold(true);
  assert.deepEqual(voice.timers.fire(), [HOLD_MAX_MS], "by voice too, outside a wait");
});

// ---- with the real engine ----------------------------------------------------------------------
// The engine on the fake io, its inputs through the page's queue, its lines through the mic policy.
function voiceGame({ title = false, idleMs = 300, voice = true } = {}) {
  const content = makeContent();
  content.settings.players = 1;
  content.settings.idleMs = idleMs;
  const fake = createFakeIo();
  const calls = [];
  const opened = []; // [on, ms] for each change of the microphone, in real time
  const mic = createMicPolicy({ mic: async (on) => calls.push(on), setListening: (on) => opened.push([on, performance.now()]), voice, log: { warn() {} } });
  // The title screen: the game waits there until the test lets it go.
  const titles = [];
  if (title) {
    fake.io.title = () => new Promise((resolve) => titles.push({ mic: mic.open, waiting: queue.waiting, back: resolve }));
  }
  const queue = createInputQueue({ onWaiting: (on) => mic.setWaiting(on) });
  const saidWithMic = [];
  const say = fake.io.say;
  fake.io.say = (text, meta) => mic.speaking(() => {
    saidWithMic.push([text.split(" ")[0], mic.open]);
    return say(text, meta);
  });
  fake.io.nextInput = queue.nextInput;
  const game = runGame(fake.io, content);
  const act = async (action) => {
    await until(() => queue.waiting, `a wait before ${JSON.stringify(action)}`);
    return queue.offer(actionToInput(action, { picks: content.picks, scenes: content.scenes }));
  };
  const end = async () => {
    fake.controller.abort();
    await game;
  };
  return { fake, queue, mic, calls, opened, titles, saidWithMic, act, end, content };
}

test("by voice with the engine: the menu's verdicts, then a workshop chosen by voice", T, async () => {
  const g = voiceGame();
  assert.equal(await g.act({ type: "go" }), "not_now", "Go is no choice on the menu");
  assert.equal(await g.act({ type: "mode", id: "cooking" }), "unknown", "no such workshop");
  assert.equal(await g.act({ type: "mode", id: "mail" }), "ok");
  await until(() => g.fake.cats().includes("turn") || g.fake.cats().length > 2, "the workshop to start");
  await g.end();
  assert.deepEqual(g.saidWithMic.filter(([, open]) => open), [], "never open while the guide speaks");
  assert.ok(g.calls.filter((on) => on).length >= 2, "opened for the menu and for the workshop");
});

test("by voice with the engine: a key and a voice action at once act once; the mic closes on Escape", T, async () => {
  const g = voiceGame();
  assert.equal(await g.act({ type: "mode", id: "mail" }), "ok");
  await until(() => g.queue.waiting, "the first wait of the workshop");
  assert.equal(g.mic.open, true);
  g.queue.press({ type: "menu" });
  assert.equal(g.mic.open, false, "closed at once on Escape");
  await until(() => g.fake.calls("showMenu").filter(([m]) => m).length === 2, "the menu again");
  await g.end();
});

// ---- nobody plays: the overall guarantee -----------------------------------------------------------
// Seconds the microphone is open, in total, after the last input when nobody plays: one idleMs per
// idle reminder before the title screen (the lines are said with it closed).
const openAfter = (opened, from, until) => {
  let total = 0;
  let since = null;
  for (const [on, at] of opened) {
    if (on && since == null) since = Math.max(at, from);
    if (!on && since != null) {
      total += Math.max(0, at - since);
      since = null;
    }
  }
  if (since != null) total += until - since;
  return total;
};

test("nobody plays, by voice: open at most IDLE_REMINDERS_BEFORE_TITLE x idleMs after the last input, then the title", T, async () => {
  const idleMs = 300;
  const g = voiceGame({ title: true, idleMs });
  assert.equal(await g.act({ type: "mode", id: "mail" }), "ok");
  const last = performance.now();
  await until(() => g.titles.length === 1, "the title screen");
  const atTitle = performance.now();
  const cats = g.fake.cats();
  assert.deepEqual(cats.slice(-3), ["idle", "idle", "back_to_title"]);
  assert.deepEqual(g.saidWithMic.filter(([, open]) => open), [], "every line with the microphone closed");
  assert.equal(g.titles[0].mic, false, "closed on the title screen");
  assert.equal(g.titles[0].waiting, false, "nothing waits for a child there");
  const open = openAfter(g.opened, last, atTitle);
  assert.ok(open <= IDLE_REMINDERS_BEFORE_TITLE * idleMs + 60, `open ${Math.round(open)} ms after the last input`);
  assert.ok(open >= IDLE_REMINDERS_BEFORE_TITLE * idleMs - 60, "and it was open for every wait");
  // Nothing opens it while the title screen is up; the space bar brings back the menu, and listening.
  await pause(3 * idleMs);
  assert.equal(g.mic.open, false);
  assert.equal(g.fake.cats().at(-1), "back_to_title", "no reminder on the title screen");
  g.titles[0].back();
  await until(() => g.mic.open, "listening again on the menu");
  assert.equal(g.fake.cats().at(-1), "menu");
  await g.end();
});

test("nobody plays: a refused voice action counts as playing, and the keys go back to the title too", T, async () => {
  const idleMs = 200;
  const g = voiceGame({ title: true, idleMs });
  assert.equal(await g.act({ type: "mode", id: "mail" }), "ok");
  await until(() => g.fake.cats().filter((c) => c === "idle").length === 1, "the first reminder");
  assert.equal(await g.act({ type: "pick", id: "pink" }), "unknown", "a child spoke");
  await until(() => g.titles.length === 1, "the title screen");
  assert.equal(g.fake.cats().filter((c) => c === "idle").length, 1 + IDLE_REMINDERS_BEFORE_TITLE, "the whole count again after the refusal");
  await g.end();

  const keys = voiceGame({ title: true, idleMs, voice: false });
  await until(() => keys.queue.waiting, "the menu");
  keys.queue.press({ type: "mode", key: "2" });
  await until(() => keys.titles.length === 1, "the title screen, with keys");
  assert.deepEqual(keys.fake.cats().slice(-3), ["idle", "idle", "back_to_title"]);
  assert.deepEqual(keys.calls, [], "with keys the microphone never opened");
  await keys.end();
});
