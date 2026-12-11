import { test } from "node:test";
import assert from "node:assert/strict";
import { TUNES, TUNE_IDS, PHRASES, PROGRAMMES, buildEvents, buildProgramme, chordInfo, tuneBeats } from "../web/factory/tunes.js";

const WANTED = ["jingle_bells", "o_tannenbaum", "silent_night", "il_est_ne", "we_wish_you", "deck_the_halls", "good_king"];
const EFFECTS = ["stamp", "whoosh", "pop", "ding", "bells", "clunk", "machine", "puff", "paper", "bow", "slide", "quack", "tada", "firework", "tick", "boing"];

test("the six tunes exist", () => {
  assert.deepEqual([...TUNE_IDS].sort(), [...WANTED].sort());
});

for (const id of WANTED) {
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
const KNOWN = new Set([...MELODY, "harp", "bass", "pad", "counter", "shimmer", "sleigh"]);

for (const id of WANTED) {
  test(`${id}: a long programme that breathes and changes colour`, () => {
    const { events, length, gain } = buildProgramme(id);
    assert.ok(length >= 75, `one pass lasts ${length.toFixed(0)} s`);
    assert.ok(gain > 0 && gain <= 1);
    assert.ok(events.every((e, i) => i === 0 || events[i - 1].at <= e.at), "sorted");
    assert.ok(events.every((e) => KNOWN.has(e.voice) && e.at >= 0 && e.at < length && e.dur > 0 && e.vel > 0 && e.vel <= 1));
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

test("the wrap programme stays light: no pulse under the wheel and the search", () => {
  const { events } = buildProgramme("o_tannenbaum");
  assert.ok(!events.some((e) => ["bass", "harp", "sleigh", "box", "celesta"].includes(e.voice)));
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
    for (const k of ["play", "duck", "setVolume", "setEnabled", "unlock"]) assert.equal(typeof m[k], "function");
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
    m.play("silent_night", { fadeMs: 100 });
    await new Promise((r) => setTimeout(r, 200));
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
