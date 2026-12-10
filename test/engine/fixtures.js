// A fixture language pack, the neutral data of content/, a fake factory that records every call,
// and a scripted fake `io` on virtual time. No language pack of the repository is read.

import { readFileSync } from "node:fs";
import { runGame } from "../../web/engine/story.js";

const data = (name) => JSON.parse(readFileSync(new URL(`../../content/${name}.json`, import.meta.url), "utf8"));

export const NUMBERS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven",
  "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen", "twenty", "twenty-one"];
export const MODE_KEYS = { story: "1", mail: "2", machine: "3", wrap: "4", sleigh: "5", flight: "6" };

const PLACEHOLDER = { turn: " {numero}", machine_order: " {jouet}", machine_toy: " {jouet}", machine_funny: " {jouet}",
  flight_done: " {nombre}", wrap_record: " {record}" };

/** The merged content the engine receives, with lines "<category> A" / "<category> B". */
export function makeContent({ players = 1, settings = {} } = {}) {
  const toys = data("toys");
  const lines = {};
  for (const [cat, { emotion }] of Object.entries(data("lines"))) {
    lines[cat] = { emotion, variants: [`${cat} A${PLACEHOLDER[cat] ?? ""}`, `${cat} B${PLACEHOLDER[cat] ?? ""}`] };
  }
  const modes = {};
  for (const id of Object.keys(MODE_KEYS)) modes[id] = { label: `Label ${id}`, hint: `Hint ${id}` };
  return {
    picks: data("picks"),
    scenes: data("scenes"),
    toys,
    lines,
    settings: { ...data("settings"), players, ...settings },
    emotions: data("emotions"),
    numbers: NUMBERS,
    modes,
    toyNames: Object.fromEntries(toys.map((t) => [t.id, `name_${t.id}`])),
  };
}

// ---- inputs ---------------------------------------------------------------------------
export const PICK = (id) => ({ type: "pick", id });
export const GO = { type: "go" };
export const MENU = { type: "menu" };
export const MODE = (key) => ({ type: "mode", key });
export const WAIT = (ms) => ({ wait: ms });
export const ABORT = { abort: true };

/** A seeded random in [0, 1). */
export function seeded(seed = 7) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Fake factory: records every call and keeps what a child would see, for the bots. */
function createFakeFactory(record, { fail = [], hang = [], reject = [] } = {}) {
  const s = {
    menu: null, prompt: null, picks: null, letter: null, objective: null, fed: [], shown: [], added: [],
    size: null, diff: 0, prevDiff: 0, house: null, count: null, turn: null, mode: null, title: false,
  };
  const handlers = {
    showMenu: (m) => { s.menu = m; },
    setPrompt: (k) => { s.prompt = k; },
    setPicks: (p) => { s.picks = p; },
    setObjective: (o) => { s.objective = o; },
    setCount: (n) => { s.count = n; },
    setTurn: (n) => { s.turn = n; },
    setMode: (m) => { s.mode = m; },
    mailLetter: (id) => { s.letter = id; },
    mailSort: (id, ok) => { if (ok) s.letter = null; },
    machineOrder: () => { s.fed = []; },
    machineFeed: (p) => { s.fed.push(p); },
    machineRun: () => { s.fed = []; },
    wrapShow: (p) => { s.shown.push(p); },
    wrapAdd: (p) => { s.added.push(p); },
    wrapFinish: () => { s.shown = []; s.added = []; },
    sleighOffer: (n) => { s.size = n; },
    sleighLoad: (_side, diff) => { s.size = null; s.prevDiff = s.diff; s.diff = diff; },
    sleighSpill: () => { s.diff = s.prevDiff; },
    flightHouse: (id) => { s.house = id; },
    flightDrop: () => { s.house = null; },
    reset: () => { s.letter = null; s.objective = null; s.fed = []; s.shown = []; s.added = []; s.size = null; s.diff = 0; s.house = null; },
  };
  const factory = new Proxy({}, {
    get: (_, name) => (...args) => {
      record(`factory.${name}`, ...args);
      handlers[name]?.(...args); // what the child sees is shown even when the call then fails
      if (fail.includes(name)) throw new Error(`${name} failed`);
      if (hang.includes(name)) return new Promise(() => {});
      if (reject.includes(name)) return Promise.reject(new Error(`${name} rejected`));
      return Promise.resolve();
    },
  });
  return { factory, state: s };
}

/**
 * A child who plays by what the factory shows: the right answer to whatever is waited for.
 * `wrong(sim, right)` may return another input instead (a mistake); `stopAfter` is a category:
 * once it has been said, the bot ends the run at the next wait (the signal aborts).
 */
export function bot({ menu = null, stopAfter = null, wrong = null, silent = null } = {}) {
  let chose = false;
  return (sim) => {
    const s = sim.state;
    if (stopAfter && sim.cats().includes(stopAfter)) return ABORT;
    if (s.menu) {
      if (!menu || chose) return ABORT; // the game is over, back on the menu
      chose = true;
      return MODE(menu);
    }
    let right;
    if (s.prompt === "go" || s.prompt === "mash") right = GO;
    else if (s.letter) right = PICK(s.letter);
    else if (s.size && s.picks) right = PICK(s.diff > 0 ? "red" : "yellow");
    else if (s.house) right = PICK(s.house);
    else if (s.objective && !s.objective.hidden && s.picks) right = PICK(s.objective.steps[s.fed.length]);
    else if (s.objective?.hidden && s.picks) right = PICK(s.shown[s.added.length]);
    if (silent?.(sim, right)) return WAIT(1e9);
    if (!right) return WAIT(1e9);
    return wrong?.(sim, right) ?? right;
  };
}

/**
 * Scripted fake io on virtual time. `script` is delivered to the real waits (nextInput with
 * timeoutMs > 0), in order: an input object; WAIT(ms) (silence: a wait shorter than that gets null);
 * ABORT; or a function `(sim) => item` that stays at the head of the queue (a bot). When the script
 * runs out the signal aborts and the wait never resolves (the engine must still exit).
 * `noise`: `{ on: "say", match, inputs, abort }` fires once on a matching call; its inputs land in
 * the buffer, like keys pressed during a speech.
 */
export function createFakeIo({
  script = [], noise = [], random = seeded(), store: initial = {}, speechMs = 2000, listens = null,
  title = false, sayFails = false, factoryOptions = {},
} = {}) {
  const controller = new AbortController();
  const queue = [...script];
  const buffer = [];
  const log = [];
  const data = new Map(Object.entries(initial).map(([k, v]) => [k, JSON.stringify(v)]));
  const pendingNoise = noise.map((n) => ({ ...n }));
  let now = 0;
  const hang = () => new Promise(() => {});
  const record = (name, ...args) => log.push({ t: now, name, args });
  const fireNoise = (on, arg) => {
    for (const n of pendingNoise) {
      if (n.done || n.on !== on) continue;
      if (!(n.match === undefined || (n.match instanceof RegExp ? n.match.test(String(arg)) : n.match(arg)))) continue;
      n.done = true;
      buffer.push(...(n.inputs ?? []));
      if (n.abort) controller.abort();
    }
  };
  const { factory, state } = createFakeFactory((name, ...args) => {
    record(name, ...args);
    fireNoise(name, args[0]);
  }, factoryOptions);

  const calls = (name) => log.filter((e) => e.name === name);
  const sim = {
    state,
    cats: () => calls("say").map((e) => e.args[1]?.category),
    log,
  };

  const io = {
    factory,
    signal: controller.signal,
    async say(text, meta) {
      record("say", text, meta);
      fireNoise("say", text);
      if (controller.signal.aborted) return hang();
      if (sayFails) throw new Error("voice failed");
      now += speechMs;
      return undefined;
    },
    async emote(move) { record("emote", move); },
    async look(where) { record("look", where); },
    async sleep(ms) { record("sleep", ms); now += ms; },
    random,
    store: {
      async get(key) { record("store.get", key); return data.has(key) ? JSON.parse(data.get(key)) : null; },
      async set(key, value) { record("store.set", key, value); data.set(key, JSON.stringify(value)); },
    },
    nextInput({ timeoutMs, verdict }) {
      record("nextInput", timeoutMs);
      if (log.length > 20000) { controller.abort(); return hang(); } // a runaway game ends the test, not the machine
      if (buffer.length > 0) return Promise.resolve(buffer.shift());
      if (timeoutMs === 0) return Promise.resolve(null);
      let left = timeoutMs;
      for (;;) {
        let item = queue[0];
        if (!item) { controller.abort(); return hang(); }
        const isBot = typeof item === "function";
        if (isBot) item = item(sim);
        if (!item) { queue.shift(); continue; }
        if (item.abort) { queue.shift(); controller.abort(); return hang(); }
        if (item.wait !== undefined) {
          if (left <= item.wait) {
            if (!isBot) item.wait -= left;
            now += left;
            return Promise.resolve(null);
          }
          left -= item.wait; now += item.wait; queue.shift();
          continue;
        }
        if (!isBot) queue.shift();
        if (verdict) record("verdict", item, verdict(item));
        record("input", item);
        return Promise.resolve(item);
      }
    },
  };
  if (title) {
    io.title = async () => { record("title"); fireNoise("title"); };
  }
  if (listens) {
    const answers = [...listens];
    io.listen = async (options) => {
      record("listen", options);
      if (controller.signal.aborted) return hang();
      now += 4000;
      const heard = answers.length > 0 ? answers.shift() : true;
      if (heard === "throw") throw new Error("microphone failed");
      return { heard };
    };
  }

  const clean = (list) => list.filter((e) => !["nextInput", "verdict", "input", "sleep", "emote", "look"].includes(e.name) && !e.name.startsWith("store."));
  return {
    io, controller, log, state, sim,
    get now() { return now; },
    says: () => calls("say").map((e) => e.args[0]),
    cats: () => sim.cats(),
    /** Arguments of every call of a factory method. */
    calls: (name) => calls(`factory.${name}`).map((e) => e.args),
    /** Compact trace of says and factory calls: "say:cat", "factory.mailSort:red"... */
    trace: () => clean(log).map((e) => e.name === "say" ? `say:${e.args[1]?.category}` : e.args.length && typeof e.args[0] === "string" ? `${e.name}:${e.args[0]}` : e.name),
    ios: (name) => calls(name).map((e) => e.args),
    storeValue: (key) => (data.has(key) ? JSON.parse(data.get(key)) : null),
  };
}

/** Runs the engine until the script ends (abort); fails if the engine does not return. */
export async function play(options = {}, content = makeContent()) {
  const fake = createFakeIo(options);
  let timer;
  const stuck = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error("runGame did not return after the signal aborted")), 3000);
  });
  try {
    await Promise.race([runGame(fake.io, content), stuck]);
  } finally {
    clearTimeout(timer);
  }
  return fake;
}

/** A bot that answers k times, then steps aside for the next items of the script. */
export function limited(botFn, k) {
  let n = 0;
  return (sim) => (n++ < k ? botFn(sim) : undefined);
}
