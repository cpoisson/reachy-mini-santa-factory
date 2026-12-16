// The small context shared by the games of the factory: the abort guard, the lines, the waits for
// the picks and Go, the turns between players. No DOM, no network, no timer: everything goes
// through `io` (see docs/specs/contract.md, route E).
//
// Rules of the engine:
//  - every wait goes through guard(), so an aborted signal always ends the game;
//  - the input buffer is drained (`nextInput({ timeoutMs: 0 })`) before every real wait: what was
//    pressed during a speech or an animation is dropped, except a menu request;
//  - a failing voice, gesture or animation never blocks the game;
//  - a category with no line says nothing.

import { numberWords, toyName, partName } from "./words.js";

/** Nobody plays: this many reminders in a row, then `back_to_title`. */
export const IDLE_REMINDERS_BEFORE_TITLE = 4;

const MAX_DRAIN = 200;
const PRAISE_PROBABILITY = 0.4; // the small "good" lines are not systematic
const ROUND_PAUSE_MS = 2500;    // time to look at the result before the next round

export class Quit extends Error {}    // io.signal aborted
export class ToMenu extends Error {}  // { type: "menu" } received
export class ToTitle extends Error {} // nobody plays: back to the title screen

export function createContext(io, content) {
  const signal = io.signal ?? new AbortController().signal;
  const factory = io.factory ?? {};
  const settings = { players: 1, idleMs: 45000, choirPiece: "we_wish_you", ...(content.settings ?? {}) };
  const players = Math.max(1, Math.floor(settings.players));
  const idleMs = settings.idleMs;
  const lines = content.lines ?? {};
  const variantsOf = (category) => io.offlineSpeech ? content.offlineLines?.[category] : lines[category]?.variants;
  const numbers = content.numbers ?? [];
  const picks = content.picks ?? [];
  const pickIds = picks.map((p) => p.id);
  const canLeave = typeof io.title === "function";
  // Played by voice, or set so: the timing games wait longer and forgive more (docs/specs/contract.md).
  const slow = (settings.pace ?? (settings.playMode === "voice" ? "slow" : "normal")) === "slow";
  /** The io's clock in ms (`io.now`), or the computer's: only differences are used. */
  const now = () => {
    try {
      const t = typeof io.now === "function" ? Number(io.now()) : NaN;
      return Number.isFinite(t) ? t : Date.now();
    } catch { return Date.now(); }
  };
  const st = { turn: 1, announced: null, quiet: 0, quietMs: 0, lastPraised: false };
  const lastVariant = new Map();

  // ---- abort guard ----------------------------------------------------------
  const QUIT = Symbol("quit");
  let onAbort;
  const abortP = new Promise((resolve) => {
    if (signal.aborted) resolve(QUIT);
    else {
      onAbort = () => resolve(QUIT);
      signal.addEventListener("abort", onAbort, { once: true });
    }
  });
  async function guard(promise) {
    if (signal.aborted) throw new Quit();
    const p = Promise.resolve(promise);
    p.catch(() => {}); // a late rejection of the loser must not go unhandled
    const v = await Promise.race([p, abortP]);
    if (v === QUIT || signal.aborted) throw new Quit();
    return v;
  }
  const dispose = () => { if (onAbort) signal.removeEventListener("abort", onAbort); };

  // ---- small helpers --------------------------------------------------------
  const randInt = (n) => Math.min(n - 1, Math.max(0, Math.floor(io.random() * n)));
  const randomItem = (list) => list[randInt(list.length)];
  /** Several promises at once; none left unhandled when one of them throws. */
  function together(...promises) {
    for (const p of promises) Promise.resolve(p).catch(() => {});
    return Promise.all(promises);
  }

  // ---- factory and robot calls ----------------------------------------------
  /** A call of the factory we wait for; an unknown method or a failing animation is skipped. */
  async function act(name, ...args) {
    if (signal.aborted) throw new Quit();
    let p;
    try {
      const f = factory[name];
      p = typeof f === "function" ? f.apply(factory, args) : undefined;
    } catch { p = undefined; }
    try {
      return await guard(p);
    } catch (e) {
      if (e instanceof Quit || signal.aborted) throw new Quit();
      return undefined;
    }
  }
  /** A call of the factory we do not wait for (HUD). */
  function fx(name, ...args) {
    try {
      const f = factory[name];
      const r = typeof f === "function" ? f.apply(factory, args) : undefined;
      if (r && typeof r.catch === "function") r.catch(() => {});
    } catch { /* the HUD never blocks the game */ }
  }
  function look(where) {
    try {
      const r = typeof io.look === "function" ? io.look(where) : undefined;
      if (r && typeof r.catch === "function") r.catch(() => {});
    } catch { /* a failing gesture never blocks the game */ }
  }

  // ---- lines ------------------------------------------------------------------
  function fill(text, vars = {}) {
    return text.replace(/\{(\w+)\}/g, (m, key) => {
      if (key === "numero") return numberWords(vars.numero ?? st.turn, numbers);
      if (key === "nombre") return vars[key] != null ? numberWords(vars[key], numbers) : m;
      return vars[key] != null ? String(vars[key]) : m;
    });
  }
  /** A random variant, never the same twice in a row for a given key. */
  function pickVariant(key, variants) {
    let i = randInt(variants.length);
    if (variants.length > 1 && lastVariant.get(key) === i) i = (i + 1) % variants.length;
    lastVariant.set(key, i);
    return i;
  }
  /**
   * Says a line of that category, the gesture starting just before. Never two at once (always
   * awaited). A category with no line says nothing. Resolves with the text said, or null.
   */
  async function say(category, vars = {}, detail) {
    const line = lines[category];
    const variants = variantsOf(category);
    if (!line || !Array.isArray(variants) || variants.length === 0) return null;
    if (signal.aborted) throw new Quit();
    const variant = pickVariant(category, variants);
    const text = io.offlineSpeech ? variants[variant] : fill(variants[variant], vars);
    if (line.emotion) {
      try { Promise.resolve(io.emote(line.emotion)).catch(() => {}); } catch { /* a failing gesture never blocks */ }
    }
    const meta = io.offlineSpeech ? { category, variant } : detail === undefined ? { category } : { category, detail };
    try {
      await guard(io.say(text, meta));
    } catch (e) {
      if (e instanceof Quit || signal.aborted) throw new Quit();
      // a failing voice never blocks the game
    }
    return text;
  }
  // A line said while the game goes on (flight): never awaited, never two at once; a line asked for
  // while another one is said is dropped. `hush()` waits for the one being said.
  let talking = null;
  function chatter(category, vars, detail) {
    if (talking || signal.aborted || !variantsOf(category)?.length) return false;
    talking = say(category, vars, detail).catch(() => {}).finally(() => { talking = null; });
    return true;
  }
  async function hush() {
    if (talking) await guard(talking);
  }
  /** A small line now and then, never twice in a row. */
  async function sometimes(category, vars, detail) {
    if (!st.lastPraised && io.random() < PRAISE_PROBABILITY) {
      st.lastPraised = true;
      await say(category, vars, detail);
    } else {
      st.lastPraised = false;
    }
  }

  // ---- turns between players ----------------------------------------------------
  // One child per item (letter, toy, sequence, present). `begin` shows the child on screen and, with
  // several players, says `turn` only when it is not the child already announced.
  const turn = {
    async begin() {
      if (players <= 1) return;
      fx("setTurn", st.turn);
      if (st.announced !== st.turn) {
        st.announced = st.turn;
        await say("turn", { numero: st.turn });
      }
    },
    next() { if (players > 1) st.turn = (st.turn % players) + 1; },
    reset() { st.turn = 1; st.announced = null; },
  };

  // ---- input ----------------------------------------------------------------------
  // A scene with `voice: false` (content/scenes.json) is played with the keyboard and the mouse
  // only: every wait tells the io so (`voice: false`), and the io keeps the microphone closed and
  // takes no voice action for it (web/voice-play.js).
  let voice = true;
  /** Whether the children may play the current scene by voice. */
  const setVoice = (on) => { voice = on !== false; };
  const nextInput = (options) => io.nextInput(voice ? options : { ...options, voice: false });
  const touch = () => { st.quiet = 0; st.quietMs = 0; };
  async function silence() {
    st.quiet++;
    if (canLeave && st.quiet >= IDLE_REMINDERS_BEFORE_TITLE) {
      st.quiet = 0;
      await say("back_to_title");
      throw new ToTitle();
    }
  }
  /**
   * Silent time that is not a wait for an input (flight): a reminder after idleMs, as elsewhere.
   * `live`: the game goes on meanwhile, so the reminder is not awaited.
   */
  async function noteSilence(ms, { live = false } = {}) {
    st.quietMs += ms;
    if (st.quietMs < idleMs) return;
    st.quietMs = 0;
    const leaving = canLeave && st.quiet + 1 >= IDLE_REMINDERS_BEFORE_TITLE;
    if (!live) await say("idle");
    else if (leaving) { await hush(); await say("idle"); }
    else chatter("idle");
    await silence();
  }
  // Drops whatever arrived while we were speaking or animating. A menu request is never dropped.
  async function drain({ menu = true } = {}) {
    let sawMenu = false;
    for (let i = 0; i < MAX_DRAIN; i++) {
      const x = await guard(nextInput({ timeoutMs: 0 }));
      if (!x) break;
      touch();
      if (x.type === "menu") sawMenu = true;
    }
    if (sawMenu && menu === true) throw new ToMenu();
    return sawMenu;
  }
  /**
   * Waits for an accepted input; the others are ignored. After idleMs of silence, a reminder, then
   * the wait goes on; at the fourth in a row, back to the title screen. `stuck`: the how-to of the
   * game, said instead of the first reminder in a row (the child seems stuck); the next ones are
   * `idle`. `menu`: true leaves for the menu, false ignores the request, "return" hands it to the
   * caller. `onIdle()` is called at each reminder, just before its line (a hint on screen).
   */
  async function awaitInput(accept, { idle = "idle", stuck = null, menu = true, prompt = null, verdict = null, onIdle = null } = {}) {
    const own = verdict ?? ((x) => (accept(x) ? "ok" : "not_now"));
    const judge = (x) => (x?.type === "menu" ? (menu === true ? "ok" : "not_now") : own(x));
    if (prompt) fx("setPrompt", prompt);
    try {
      for (;;) {
        if ((await drain({ menu })) && menu === "return") return { type: "menu" };
        const x = await guard(nextInput({ timeoutMs: idleMs, verdict: judge }));
        if (!x) {
          // An input refused during the wait was kept by the io: it is no silence.
          if ((await drain({ menu })) && menu === "return") return { type: "menu" };
          try { onIdle?.(); } catch { /* a failing hint never blocks the game */ }
          await say(stuck && st.quiet === 0 ? stuck : idle);
          await silence();
          continue;
        }
        touch();
        if (x.type === "menu") {
          if (menu === "return") return x;
          if (menu) throw new ToMenu();
          continue;
        }
        if (accept(x)) return x;
      }
    } finally {
      if (prompt) fx("setPrompt", null);
    }
  }
  const isPick = (allowed) => (x) => x.type === "pick" && allowed.includes(x.id);
  const pickVerdict = (allowed) => (x) =>
    x.type === "pick" ? (pickIds.includes(x.id) ? (allowed.includes(x.id) ? "ok" : "not_now") : "unknown") : "not_now";
  /** One of the picks `allowed`; resolves with its id. */
  async function pick(allowed = pickIds, options = {}) {
    fx("setPicks", allowed);
    const x = await awaitInput(isPick(allowed), { ...options, verdict: pickVerdict(allowed) });
    return x.id;
  }
  /** Go; the big key is shown while we wait (`prompt`: "go", "next"…). */
  async function go(prompt = "go", options = {}) {
    await awaitInput((x) => x.type === "go", { ...options, prompt, verdict: (x) => (x.type === "go" ? "ok" : "not_now") });
  }
  /**
   * Inputs and timers together (flight): `events` are `{ t, run }`, `t` in ms from the start; each
   * `run(at)` is called once its time has come, in order, and may `add(t, run)` more. Between them
   * every input is handed to `onInput(x, at)` at once (`at`: ms since the start). Built on
   * `io.nextInput({ timeoutMs })` and the io's clock: an event that comes late (a slow machine, a
   * reminder) runs as soon as it can, still in order. Resolves when no event is left.
   */
  async function timeline(events, { onInput = () => {}, verdict = null } = {}) {
    const queue = [];
    const add = (t, run) => {
      const e = { t: Math.max(0, Number(t) || 0), run };
      let i = queue.length;
      while (i > 0 && queue[i - 1].t > e.t) i--;
      queue.splice(i, 0, e);
      return e;
    };
    for (const e of events) add(e.t, e.run);
    await drain();
    const start = now();
    const elapsed = () => now() - start;
    let quietFrom = elapsed();
    while (queue.length > 0) {
      while (queue.length > 0 && queue[0].t <= elapsed()) {
        const e = queue.shift();
        await e.run(e.t, add);
      }
      if (queue.length === 0) break;
      const wait = Math.max(1, Math.ceil(queue[0].t - elapsed()));
      const x = await guard(nextInput({ timeoutMs: wait, verdict }));
      if (!x) {
        const quiet = elapsed() - quietFrom;
        quietFrom = elapsed();
        await noteSilence(Math.max(wait, quiet), { live: true });
        continue;
      }
      touch();
      quietFrom = elapsed();
      if (x.type === "menu") throw new ToMenu();
      await onInput(x, elapsed());
    }
  }
  /** The end of a round asks for no key: a short pause, then the game goes on with the next child. */
  async function endOfRound() {
    await guard(io.sleep(ROUND_PAUSE_MS));
    await drain();
  }

  // ---- store ------------------------------------------------------------------------
  async function load(key) {
    try { return await guard(io.store?.get(key)); } catch (e) { if (e instanceof Quit) throw e; return null; }
  }
  async function save(key, value) {
    try { await guard(io.store?.set(key, value)); } catch (e) { if (e instanceof Quit) throw e; }
  }

  // ---- scene -------------------------------------------------------------------------
  /** Clears the HUD and the props of the scene we leave. */
  async function cleanScene() {
    try { await hush(); } catch (e) { if (e instanceof Quit) throw e; }
    for (const [name, value] of [["setObjective", null], ["setTurn", null], ["setMode", null], ["setPicks", null],
      ["setPrompt", null], ["setCount", null], ["setListening", false]]) fx(name, value);
    await act("reset");
  }

  return {
    io, factory, content, signal, settings, players, idleMs, pickIds, st, slow, now,
    guard, dispose, randInt, randomItem, together, act, fx, look, say, sometimes, chatter, hush, fill,
    turn, awaitInput, pick, go, timeline, drain, endOfRound, touch, noteSilence, load, save, cleanScene,
    nextInput, setVoice,
    Quit, ToMenu, ToTitle,
    toyName: (toy) => toyName(toy, content.toyNames),
    partName: (slot, pick) => partName(slot, pick, content.toyNames),
  };
}
