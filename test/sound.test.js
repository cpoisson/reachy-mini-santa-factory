import { test } from "node:test";
import assert from "node:assert/strict";
import { TUNES, TUNE_IDS, PHRASES, PROGRAMMES, VARIATIONS, TENSION_LAYERS, buildEvents, buildProgramme, chordInfo, tuneBeats, varySection } from "../web/factory/tunes.js";
import { createTension, TENSION_CALLS } from "../web/factory/tension.js";

// the scenes' tunes, each with its programme; the religious carols stay in tunes.js, unplayed (#144)
const WANTED = ["jingle_bells", "o_tannenbaum", "jolly_old_nick", "up_on_housetop", "we_wish_you", "deck_the_halls"];
const RETIRED = ["silent_night", "il_est_ne", "good_king"];
const EFFECTS = ["stamp", "whoosh", "pop", "ding", "bells", "clunk", "machine", "puff", "paper", "bow", "slide", "quack", "tada", "firework", "tick", "boing"];

test("the tunes exist, and no scene's programme plays a religious carol", () => {
  assert.deepEqual([...TUNE_IDS].sort(), [...WANTED, ...RETIRED].sort());
  for (const p of Object.values(PROGRAMMES)) for (const s of p.sections) assert.ok(!RETIRED.includes(s.tune), `${s.tune} is played`);
});

for (const id of [...WANTED, ...RETIRED]) {
  test(`${id}: notes, bars, range`, () => {
    const t = TUNES[id];
    assert.ok(t.melody.length >= 8, "has a real length");
    assert.ok(t.tempo >= 50 && t.tempo <= 160);
    assert.equal(t.chords.length, t.melody.length, "one chord per bar");
    t.melody.forEach((bar, i) => {
      const sum = bar.reduce((s, n) => s + n.beats, 0);
      assert.ok(Math.abs(sum - t.beatsPerBar) < 1e-9, `bar ${i + 1} sums to ${sum}, not ${t.beatsPerBar}`);
      for (const n of bar) {
        assert.ok(n.beats > 0);
        if (n.midi !== null) assert.ok(n.midi >= 55 && n.midi <= 91, `pitch ${n.midi} out of range`);
      }
    });
    const ev = buildEvents(t);
    assert.ok(ev.some((e) => e.voice === "lead") && ev.some((e) => e.voice === "bass"), "has a second voice");
    assert.ok(ev.every((e, i) => i === 0 || ev[i - 1].t <= e.t), "sorted");
    assert.equal(tuneBeats(t), t.melody.length * t.beatsPerBar);
    for (const c of t.chords) {
      const { root, tones } = chordInfo(c);
      assert.ok(root >= 36 && root <= 59 && tones.every((m) => m >= 48 && m <= 80));
    }
  });
}

for (const [id, p] of Object.entries(PHRASES)) {
  test(`phrase ${id}: bars add up, one chord per bar`, () => {
    assert.equal(p.chords.length, p.melody.length);
    p.melody.forEach((bar, i) => {
      const sum = bar.reduce((s, n) => s + n.beats, 0);
      assert.ok(Math.abs(sum - p.beatsPerBar) < 1e-9, `bar ${i + 1} sums to ${sum}`);
    });
    for (const c of p.chords) chordInfo(c);
  });
}

const MELODY = new Set(["box", "celesta", "pipe"]);
const KNOWN = new Set([...MELODY, "harp", "bass", "pad", "counter", "shimmer", "sleigh", "tick", "riser", "glint"]);

for (const id of WANTED) for (let variant = 0; variant < VARIATIONS.length; variant++) {
  test(`${id}, variation ${variant}: a long programme that breathes and changes colour`, () => {
    const { events: all, length, gain } = buildProgramme(id, { variant });
    const events = all.filter((e) => !e.tense); // what plays with no tension
    assert.ok(all.every((e) => e.tense === undefined || (e.tense > 0 && e.tense < 1)));
    assert.ok(length >= 75, `one pass lasts ${length.toFixed(0)} s`);
    assert.ok(gain > 0 && gain <= 1);
    assert.ok(events.every((e, i) => i === 0 || events[i - 1].at <= e.at), "sorted");
    assert.ok(all.every((e) => KNOWN.has(e.voice) && e.at >= 0 && e.at < length && e.dur > 0 && e.vel > 0 && e.vel <= 1));
    const melody = events.filter((e) => MELODY.has(e.voice));
    assert.ok(melody.every((e) => e.midi >= 55 && e.midi <= 91), "melody in a gentle range");
    const parts = PROGRAMMES[id].sections.filter((s) => !s.rest);
    const colours = new Set(parts.map((s) => `${s.lead}/${s.octave ?? 0}/${s.accomp}/${s.counter ?? false}`));
    assert.ok(colours.size >= 2, "the melody changes instrument, octave or accompaniment between passes");
    // somewhere the melody rests for at least three seconds (a breath, not an immediate restart)
    let gap = melody[0].at;
    for (let i = 1; i < melody.length; i++) gap = Math.max(gap, melody[i].at - (melody[i - 1].at + melody[i - 1].dur));
    gap = Math.max(gap, length - melody.at(-1).at + melody[0].at);
    assert.ok(gap >= 3, `longest rest ${gap.toFixed(1)} s`);
    // the first second is quiet: the music never starts on a full note
    assert.ok(!melody.some((e) => e.at < 1));
  });
}

test("the wrap programme stays light: no pulse under the wheel and the search, in every variation and tension", () => {
  for (let variant = 0; variant < VARIATIONS.length; variant++) {
    const { events } = buildProgramme("o_tannenbaum", { variant });
    assert.ok(!events.some((e) => ["bass", "harp", "sleigh", "box", "celesta", "tick"].includes(e.voice)));
    assert.ok(events.some((e) => e.tense && e.voice === "riser"), "its tension is a rising pad");
  }
});

test("each pass comes in a new arrangement: instrument, register, accompaniment, counter-melody, key", () => {
  const sig = (id, variant) => PROGRAMMES[id].sections.filter((s) => !s.rest).map((s) => {
    const v = varySection(s, VARIATIONS[variant], !!PROGRAMMES[id].calm);
    return `${v.lead}/${v.octave}/${v.accomp}/${!!v.counter}/${v.key}`;
  }).join(" ");
  for (const id of WANTED) {
    const sigs = VARIATIONS.map((_, k) => sig(id, k));
    assert.equal(new Set(sigs).size, VARIATIONS.length, `${id}: every variation differs`);
  }
  assert.ok(VARIATIONS.some((v) => v.key), "a pass in another key");
  assert.ok(VARIATIONS.filter((v) => v.accomp).length >= 2, "more than one new rhythm");
  // a key change moves the whole band, not only the tune
  const a = buildProgramme("jingle_bells", { variant: 0 }), b = buildProgramme("jingle_bells", { variant: 2 });
  const firstPad = (p) => p.events.find((e) => e.voice === "pad").midi;
  assert.equal(firstPad(b) - firstPad(a), VARIATIONS[2].key);
  // the variant wraps around
  assert.deepEqual(buildProgramme("deck_the_halls", { variant: VARIATIONS.length + 1 }).events, buildProgramme("deck_the_halls", { variant: 1 }).events);
});

test("the tension layers fill every bar on the beat grid, in layers that come in one after the other", () => {
  for (const kind of ["lively", "calm"]) {
    const t = TENSION_LAYERS[kind].map((l) => l.tense);
    assert.deepEqual([...t].sort((x, y) => x - y), t, `${kind}: in order`);
  }
  for (const id of WANTED) {
    const prog = PROGRAMMES[id];
    const { events } = buildProgramme(id, { variant: 0 });
    let bars = 0, beats = 0;
    for (const s of prog.sections) {
      const n = s.rest ? s.rest : Math.min(s.to ?? (TUNES[s.tune] ?? PHRASES[s.tune]).melody.length, (TUNES[s.tune] ?? PHRASES[s.tune]).melody.length) - (s.from ?? 0);
      const bpb = s.rest ? s.beatsPerBar : (TUNES[s.tune] ?? PHRASES[s.tune]).beatsPerBar;
      bars += n;
      beats += n * bpb;
    }
    if (prog.calm) {
      assert.equal(events.filter((e) => e.voice === "riser").length, bars * 3, `${id}: a rising chord on every bar`);
    } else {
      assert.equal(events.filter((e) => e.voice === "tick").length, beats * 2, `${id}: the ostinato in eighths, every bar`);
      assert.equal(events.filter((e) => e.tense && e.voice === "bass").length, beats, `${id}: the bass on every beat`);
    }
  }
});

test("the tension follows a round: it builds up, a success lowers it, the party releases it", () => {
  const sent = [];
  const t = createTension((level, ms) => sent.push({ level, ms }));
  t.on("goTo", ["mail"]);
  assert.equal(t.level, 0);
  t.on("setCount", [{ n: 0, total: 3 }]);
  t.on("mailLetter", ["red"]);
  const start = t.level;
  t.on("mailShuffle", [[["red", "green"], ["green", "yellow"]], 900]);
  const shuffled = t.level;
  assert.ok(shuffled > start, "the shuffle builds up");
  assert.equal(sent.at(-1).ms, 1800, "over the length of the shuffle");
  t.on("mailOpen", ["green", false]);
  assert.ok(t.level >= shuffled, "a wrong sack keeps it up");
  t.on("mailOpen", ["red", true]);
  t.on("setCount", [{ n: 1, total: 3 }]);
  const after1 = t.level;
  assert.ok(after1 < shuffled, "the letter found brings it down");
  t.on("mailLetter", ["red"]);
  t.on("mailShuffle", [[["red", "green"]], 700]);
  t.on("setCount", [{ n: 2, total: 3 }]);
  assert.ok(t.level > shuffled, "later letters go higher");
  t.on("celebrate");
  assert.equal(t.level, 0);
  assert.equal(sent.at(-1).level, 0);
  // the wrap counts its rounds itself, and never goes over 1
  t.on("goTo", ["wrap"]);
  const lv = [];
  for (let r = 0; r < 5; r++) {
    t.on("wrapRun", ["cat", "red"]);
    lv.push(t.level);
    t.on("wrapHint", [3]);
    t.on("wrapPerfect", ["green"]);
    assert.ok(t.level <= 1);
    t.on("wrapReveal");
  }
  assert.ok(lv.every((x, i) => i === 0 || x > lv[i - 1]), "each round starts higher");
  // the flight: the elastic stretching is the top of the hall
  t.on("goTo", ["flight"]);
  t.on("flightSling", [{ max: 1, need: 0.7 }]);
  const armed = t.level;
  t.on("flightStretch", [1]);
  assert.ok(t.level > armed);
  t.on("takeoff");
  assert.ok(t.level < armed + 0.1);
  // unknown calls and odd arguments do nothing
  t.on("nothing", [1]);
  t.on("setCount", [null]);
  t.on("wrapHint", ["x"]);
  assert.ok(TENSION_CALLS.includes("celebrate") && TENSION_CALLS.includes("mailShuffle"));
});

test("every section of every programme names a known tune and a valid range", () => {
  for (const [id, p] of Object.entries(PROGRAMMES)) {
    assert.ok(TUNES[id], `${id} is a tune`);
    for (const s of p.sections) {
      if (s.rest) {
        assert.ok(s.tempo > 0 && s.beatsPerBar > 0 && chordInfo(s.chord));
        continue;
      }
      const t = TUNES[s.tune] ?? PHRASES[s.tune];
      assert.ok(t, `${id}: unknown tune ${s.tune}`);
      assert.ok((s.from ?? 0) < (s.to ?? t.melody.length) && (s.to ?? 0) <= t.melody.length);
    }
  }
});

test("modules import without touching AudioContext", async () => {
  let touched = false;
  const saved = globalThis.AudioContext;
  globalThis.AudioContext = class { constructor() { touched = true; } };
  try {
    const music = await import("../web/factory/music.js?fresh");
    const sfx = await import("../web/factory/sfx.js?fresh");
    assert.equal(typeof music.createMusic, "function");
    assert.equal(typeof sfx.createSfx, "function");
    const m = music.createMusic();
    const s = sfx.createSfx();
    for (const k of ["play", "duck", "tension", "setVolume", "setEnabled", "unlock"]) assert.equal(typeof m[k], "function");
    m.tension(0.5); // before any context: kept for later
    for (const k of ["play", "setVolume", "setEnabled", "unlock"]) assert.equal(typeof s[k], "function");
    assert.equal(touched, false);
  } finally {
    globalThis.AudioContext = saved;
  }
});

// A fake AudioContext that accepts any node graph, to run the real code paths.
function fakeNode() {
  const target = function () {};
  return new Proxy(target, {
    get: (_, k) => (k === "then" ? undefined : k === "value" ? 0 : fakeNode()),
    set: () => true,
    apply: () => fakeNode(),
  });
}
class FakeCtx {
  constructor() { this.currentTime = 0; this.state = "running"; this.sampleRate = 8000; this.destination = fakeNode(); }
  resume() { return Promise.resolve(); }
  createBuffer(_c, n) { const d = new Float32Array(n); return { getChannelData: () => d }; }
  createOscillator() { return fakeNode(); }
  createGain() { return fakeNode(); }
  createBiquadFilter() { return fakeNode(); }
  createBufferSource() { return fakeNode(); }
  createDynamicsCompressor() { return fakeNode(); }
}

test("music and sfx run against a fake AudioContext", async () => {
  const saved = globalThis.AudioContext;
  globalThis.AudioContext = FakeCtx;
  try {
    const { createMusic } = await import("../web/factory/music.js?fake");
    const { createSfx } = await import("../web/factory/sfx.js?fake");
    const m = createMusic();
    m.unlock();
    m.play("jingle_bells", { fadeMs: 100 });
    m.duck(true);
    m.setVolume(0.1);
    m.setEnabled(true);
    m.tension(1, { rampMs: 50 });
    m.play("jolly_old_nick", { fadeMs: 100 });
    await new Promise((r) => setTimeout(r, 200));
    m.tension(0, { rampMs: 0 });
    m.duck(false);
    m.duck(true);
    m.play("o_tannenbaum");
    m.play(null, { fadeMs: 0 });
    const s = createSfx();
    s.unlock();
    for (const n of EFFECTS) s.play(n);
    s.play("not_an_effect");
    s.setVolume(0.2);
    s.setEnabled(false);
    s.play("pop");
    await new Promise((r) => setTimeout(r, 120));
  } finally {
    globalThis.AudioContext = saved;
  }
});
