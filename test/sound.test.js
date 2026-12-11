import { test } from "node:test";
import assert from "node:assert/strict";
import { TUNES, TUNE_IDS, buildEvents, chordInfo, tuneBeats } from "../web/factory/tunes.js";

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
