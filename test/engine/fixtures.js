// A fixture language pack, the neutral data of content/, a fake factory that records every call,
// and a scripted fake `io` on virtual time. No language pack of the repository is read.

import { readFileSync } from "node:fs";
import { runGame } from "../../web/engine/story.js";

const data = (name) => JSON.parse(readFileSync(new URL(`../../content/${name}.json`, import.meta.url), "utf8"));

export const NUMBERS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven",
  "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen", "twenty", "twenty-one"];
export const MODE_KEYS = { story: "1", mail: "2", machine: "3", wrap: "4", sleigh: "5", flight: "6", choir: "7" };

const PLACEHOLDER = { turn: " {numero}", machine_toy: " {jouet}", flight_done: " {nombre}", flight_stars: " {nombre}", choir_intro: " {chant}" };
// The concert's carols, in the order of their cards (scenes.json), and their names in the fixture.
export const CAROLS = data("scenes").find((s) => s.id === "choir").carols;

/** Toy names of the fixture: the part ids of toys.json, "bear spots wheels"; a wished body is "toy spots". */
export function fixtureToyNames(toys = data("toys")) {
  return {
    toy: "{head} {body} {feet}",
    wish: { head: "{head}", body: "toy {body}", feet: "toy {feet}" },
    parts: toys.parts,
  };
}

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
    carols: Object.fromEntries(CAROLS.map((id) => [id, { label: `Carol ${id}` }])),
    toyNames: fixtureToyNames(toys),
  };
}

// ---- inputs ---------------------------------------------------------------------------
export const PICK = (id) => ({ type: "pick", id });
export const GO = { type: "go" };
export const PULL = (power = 1) => ({ type: "pull", power });
export const MENU = { type: "menu" };
// A workshop key plays that workshop alone (`alone`: the old solo loop most tests are written for);
// EPISODE is what the menu now sends: the Story started at that workshop.
export const MODE = (key) => (key === "1" ? { type: "mode", key } : { type: "mode", key, alone: true });
export const EPISODE = (key) => ({ type: "mode", key });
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

/**
 * Fake factory: every method of the contract exists, resolves at once and records its call; it keeps
 * what a child would see, for the bots.
 */
function createFakeFactory(record, { fail = [], hang = [], reject = [] } = {}, clock = () => 0) {
  const s = {
    menu: null, prompt: null, picks: null, letterAt: null, pegs: null, peg: null, offer: null, oddAt: null, hint: 0,
    piece: null, aimed: null, count: null, turn: null, mode: null,
    flying: false, lane: null, objects: [], sling: null,
  };
  const resolve = (kinds, lane) => {
    const t = clock();
    const o = s.objects.find((x) => !x.done && kinds.includes(x.kind) && x.at <= t && (lane === undefined || x.lane === lane));
    if (o) o.done = true;
  };
  const handlers = {
    showMenu: (m) => { s.menu = m; },
    setPrompt: (k) => { s.prompt = k; },
    setPicks: (p) => { s.picks = p; },
    setObjective: () => {},
    setCount: (n) => { s.count = n; },
    setTurn: (n) => { s.turn = n; },
    setMode: (m) => { s.mode = m; },
    mailLetter: (id) => { s.letterAt = id; },
    mailShuffle: (swaps) => {
      for (const [a, b] of swaps) {
        if (s.letterAt === a) s.letterAt = b;
        else if (s.letterAt === b) s.letterAt = a;
      }
    },
    mailOpen: (id, found) => { if (found) s.letterAt = null; },
    machineGears: (pegs) => { s.pegs = pegs; },
    machineOffer: (peg, offer) => { s.peg = peg; s.offer = offer; },
    machineRun: () => { s.offer = null; },
    wrapRun: (odd, place) => { s.oddAt = place; s.hint = 0; s.round = (s.round ?? 0) + 1; },
    wrapHint: (level) => { s.hint = level; },
    wrapReveal: () => { s.oddAt = null; },
    sleighPiece: (shape, offered, next) => { s.piece = { shape, offered, next }; s.aimed = null; },
    sleighAim: (pick) => { s.aimed = pick; },
    sleighDrop: () => { s.piece = null; s.aimed = null; },
    sleighAside: () => { s.piece = null; },
    flightSling: (st) => { s.sling = st ?? null; },
    takeoff: () => { s.flying = true; s.sling = null; },
    flightLane: (id) => { s.lane = id; },
    flightSpawn: (kind, lane, eta) => { s.objects.push({ kind, lane, at: clock() + eta }); },
    flightHit: (kind, lane) => { resolve(kind === "miss" ? ["star", "cloud", "house"] : [kind], lane); },
    flightDrop: () => { resolve(["house"]); },
    celebrate: () => { s.flying = false; },
    reset: () => {
      Object.assign(s, { letterAt: null, pegs: null, peg: null, offer: null, oddAt: null, hint: 0, piece: null, aimed: null,
        flying: false, lane: null, objects: [], sling: null });
    },
  };
  const factory = new Proxy({}, {
    get: (_, name) => (...args) => {
      record(`factory.${name}`, ...args);
      const value = handlers[name]?.(...args); // what the child sees is shown even when the call then fails
      if (fail.includes(name)) throw new Error(`${name} failed`);
      if (hang.includes(name) || hang.includes(`${name}:${args[0]}`)) return new Promise(() => {}); // "flock:choir": one step only
      if (reject.includes(name)) return Promise.reject(new Error(`${name} rejected`));
      return Promise.resolve(value);
    },
  });
  return { factory, state: s };
}

/** The flight seen by a child: the house under the sleigh now, or the next star or house to reach. */
export function flightTarget(s, t) {
  const pending = s.objects.filter((o) => !o.done);
  const house = pending.find((o) => o.kind === "house" && o.at <= t);
  if (house) return { house };
  const next = pending.filter((o) => o.kind !== "cloud" && o.at >= t).sort((a, b) => a.at - b.at)[0];
  return { next };
}

/**
 * A child who plays by what the factory shows: the right answer to whatever is waited for (in the
 * machine, `choose(state)` or the gear that fits the shining hole; in the sleigh, `place(piece)` or the
 * first place offered, then Go). `wrong(sim, right)` may return another
 * input instead (a mistake); `stopAfter` is a category: once it has been said, the bot ends the run
 * at the next wait (the signal aborts). `silent(sim, right)`: true lets the time pass instead.
 */
export function bot({ menu = null, episode = false, stopAfter = null, wrong = null, silent = null, choose = null, place = null } = {}) {
  let chose = false;
  return (sim) => {
    const s = sim.state;
    if (stopAfter && sim.cats().includes(stopAfter)) return ABORT;
    if (s.menu) {
      if (!menu || chose) return ABORT; // the game is over, back on the menu
      chose = true;
      return episode ? EPISODE(menu) : MODE(menu);
    }
    let right;
    if (s.flying && s.picks) {
      const { house, next } = flightTarget(s, sim.now());
      // Go only while the window is open: a house the clock says is due may not be open yet
      if (house) right = s.lane !== house.lane ? PICK(house.lane) : s.prompt === "go" ? GO : null;
      else if (next && next.lane !== s.lane) right = PICK(next.lane);
    } else if (s.prompt === "pull" || (s.sling && !s.flying)) right = PULL(1);
    else if (s.prompt === "go") right = GO;
    else if (s.letterAt && s.picks) right = PICK(s.letterAt);
    else if (s.offer && s.picks) right = PICK(choose?.(s) ?? Object.keys(s.offer).find((id) => s.offer[id] === s.pegs?.[s.peg]));
    else if (s.oddAt && s.picks) right = PICK(s.oddAt);
    else if (s.piece && s.picks) right = PICK(place?.(s.piece) ?? s.piece.offered[0].pick);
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
  title = false, sayFails = false, factoryOptions = {}, realTime = false,
} = {}) {
  const controller = new AbortController();
  const queue = [...script];
  const buffer = [];
  const log = [];
  const data = new Map(Object.entries(initial).map(([k, v]) => [k, JSON.stringify(v)]));
  const pendingNoise = noise.map((n) => ({ ...n }));
  let now = 0;
  // realTime: no io clock, the engine uses the computer's; the factory and the bot read it too,
  // and a short silence really passes (a frozen clock would make the bot press Go forever)
  const t0 = performance.now();
  const clock = realTime ? () => performance.now() - t0 : () => now;
  const silence = (ms) => (realTime && ms < 1000 ? new Promise((res) => setTimeout(() => res(null), ms)) : Promise.resolve(null));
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
  }, factoryOptions, clock);

  const calls = (name) => log.filter((e) => e.name === name);
  const sim = {
    state,
    cats: () => calls("say").map((e) => e.args[1]?.category),
    now: clock,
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
      // In flight the sky goes on while Reachy speaks: no time is taken from it.
      if (!state.flying) now += speechMs;
      return undefined;
    },
    async emote(move) { record("emote", move); },
    quiet(on) { record("quiet", on); },
    async look(where) { record("look", where); },
    async sleep(ms) { record("sleep", ms); now += ms; },
    now: () => now,
    random,
    store: {
      async get(key) { record("store.get", key); return data.has(key) ? JSON.parse(data.get(key)) : null; },
      async set(key, value) { record("store.set", key, value); data.set(key, JSON.stringify(value)); },
    },
    nextInput({ timeoutMs, verdict, voice = true }) {
      record("nextInput", timeoutMs, voice);
      if (log.length > 20000) { controller.abort(); return hang(); } // a runaway game ends the test, not the machine
      if (buffer.length > 0) return Promise.resolve(buffer.shift());
      if (timeoutMs === 0) return Promise.resolve(null);
      let left = timeoutMs;
      for (;;) {
        let item = queue[0];
        if (!item) { controller.abort(); return hang(); }
        const isBot = typeof item === "function";
        sim.verdict = verdict ?? null;
        if (isBot) item = item(sim);
        if (!item) { queue.shift(); continue; }
        if (item.abort) { queue.shift(); controller.abort(); return hang(); }
        if (item.wait !== undefined) {
          if (left <= item.wait) {
            if (!isBot) item.wait -= left;
            now += left;
            return silence(left);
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
  if (realTime) delete io.now;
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

  const clean = (list) => list.filter((e) => !["nextInput", "verdict", "input", "sleep", "emote", "look", "quiet"].includes(e.name) && !e.name.startsWith("store."));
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
