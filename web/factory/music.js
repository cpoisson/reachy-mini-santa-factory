// Christmas music, synthesised with WebAudio: a soft music box, celesta and pipe over a quiet pad,
// a bed under Reachy's voice. No file, no network. Nothing touches AudioContext until play() or
// unlock() is called. What each tune id plays (sections, rests, variations) is in tunes.js.
import { TUNES, buildProgramme } from "./tunes.js";

const DEFAULT_VOLUME = 0.18;
// The player's volume (0..1, the settings) is scaled by this: at the game's 0.35 the music sits
// well under the voice and the sound effects.
const MIX = 0.38;
const DUCK_LEVEL = 0.12; // about -18 dB while Reachy speaks
const DUCK_DOWN_S = 0.08; // time constant going down (about 250 ms to settle)
const DUCK_HOLD_S = 0.5; // after a line, wait a little: the next line often follows
const DUCK_UP_S = 0.5; // then come back slowly (about 2 s)
const FADE_IN_MIN_S = 2.5;
const BRIGHTNESS_HZ = 3200; // a gentle low-pass on the whole music: no piercing highs
const LOOKAHEAD_S = 0.4; // how far ahead notes are handed to the audio clock
const TICK_MS = 80;

const midiHz = (m) => 440 * 2 ** ((m - 69) / 12);

export function createMusic() {
  let ctx = null;
  let out = null; // music gain (volume, enabled)
  let duckGain = null;
  let noiseBuf = null;
  let volume = DEFAULT_VOLUME;
  let enabled = true;
  let ducked = false;
  let current = null; // the programme now playing: { id, bus, events, length, start, loop, idx }
  let wanted = null; // { id, fadeMs } asked before the context could run
  let timer = null;

  const level = () => (enabled ? volume * MIX : 0);

  function audio() {
    if (!ctx) {
      const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!AC) return null;
      try {
        ctx = new AC();
      } catch {
        return null;
      }
      out = ctx.createGain();
      out.gain.value = level();
      const soft = ctx.createBiquadFilter();
      soft.type = "lowpass";
      soft.frequency.value = BRIGHTNESS_HZ;
      soft.Q.value = 0;
      duckGain = ctx.createGain();
      duckGain.gain.value = ducked ? DUCK_LEVEL : 1;
      // Gentle limiter: nothing can clip, whatever the tunes add up to.
      const lim = ctx.createDynamicsCompressor();
      lim.threshold.value = -14;
      lim.knee.value = 12;
      lim.ratio.value = 12;
      lim.attack.value = 0.003;
      lim.release.value = 0.2;
      out.connect(soft);
      soft.connect(duckGain);
      duckGain.connect(lim);
      lim.connect(ctx.destination);
    }
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
    return ctx;
  }

  function noise(a) {
    if (!noiseBuf) {
      noiseBuf = a.createBuffer(1, a.sampleRate, a.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    return noiseBuf;
  }

  /** Stops a param's automation where it is now, so a new ramp starts from the current value. */
  function hold(p, t) {
    if (typeof p.cancelAndHoldAtTime === "function") p.cancelAndHoldAtTime(t);
    else {
      const v = p.value;
      p.cancelScheduledValues(t);
      p.setValueAtTime(v, t);
    }
  }

  // ---- instruments: each one starts at absolute time `t` into `dest` ----

  /** A sine with a soft attack and a bell-like decay. */
  function osc(a, dest, freq, t, { gain, attack = 0.01, decay }) {
    const o = a.createOscillator();
    o.type = "sine";
    o.frequency.value = freq;
    const g = a.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
    o.connect(g);
    g.connect(dest);
    o.start(t);
    o.stop(t + attack + decay + 0.05);
  }

  /** A sine that swells, holds for `dur`, then fades: pads, pipe, counter-melody. */
  function swell(a, dest, freq, t, { gain, attack, dur, release }) {
    const o = a.createOscillator();
    o.type = "sine";
    o.frequency.value = freq;
    const g = a.createGain();
    const top = t + Math.min(attack, Math.max(0.02, dur * 0.6));
    const end = Math.max(top + 0.02, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, top);
    g.gain.setValueAtTime(gain, end);
    g.gain.exponentialRampToValueAtTime(0.0001, end + release);
    o.connect(g);
    g.connect(dest);
    o.start(t);
    o.stop(end + release + 0.05);
  }

  /** Music box: sine, a quiet octave and a faint inharmonic shimmer, rounded attack. */
  function box(a, dest, midi, t, vel, dur) {
    const f = midiHz(midi);
    const decay = Math.min(1.8, 0.6 + dur * 0.5);
    osc(a, dest, f, t, { gain: 0.3 * vel, attack: 0.008, decay });
    osc(a, dest, f * 2, t, { gain: 0.04 * vel, attack: 0.008, decay: decay * 0.4 });
    osc(a, dest, f * 2.76, t, { gain: 0.012 * vel, attack: 0.008, decay: decay * 0.2 });
  }

  /** Celesta: almost pure, a little longer. */
  function celesta(a, dest, midi, t, vel, dur) {
    const f = midiHz(midi);
    const decay = Math.min(2.2, 0.8 + dur * 0.5);
    osc(a, dest, f, t, { gain: 0.26 * vel, attack: 0.012, decay });
    osc(a, dest, f * 2, t, { gain: 0.025 * vel, attack: 0.012, decay: decay * 0.3 });
  }

  /** A soft pipe: the melody sustained, legato, no attack at all. */
  function pipe(a, dest, midi, t, vel, dur) {
    const f = midiHz(midi);
    swell(a, dest, f, t, { gain: 0.085 * vel, attack: 0.07, dur: dur * 0.92, release: 0.25 });
    swell(a, dest, f * 2, t, { gain: 0.01 * vel, attack: 0.1, dur: dur * 0.85, release: 0.2 });
  }

  function harp(a, dest, midi, t, vel) {
    const f = midiHz(midi);
    osc(a, dest, f, t, { gain: 0.2 * vel, attack: 0.008, decay: 0.7 });
    osc(a, dest, f * 2, t, { gain: 0.02 * vel, attack: 0.008, decay: 0.25 });
  }

  function bass(a, dest, midi, t, vel) {
    osc(a, dest, midiHz(midi), t, { gain: 0.3 * vel, attack: 0.025, decay: 0.5 });
  }

  /** Pad: two slightly detuned sines an octave up, slow swell, long tail. */
  function pad(a, dest, midi, t, vel, dur) {
    const f = midiHz(midi + 12);
    for (const k of [1, 1.004]) swell(a, dest, f * k, t, { gain: 0.02 * vel, attack: 0.6, dur, release: 0.9 });
  }

  function counter(a, dest, midi, t, vel, dur) {
    swell(a, dest, midiHz(midi), t, { gain: 0.07 * vel, attack: 0.12, dur: dur * 0.95, release: 0.4 });
  }

  /** Soft sleigh bells: a few tiny filtered-noise bursts, a hair apart. */
  function sleigh(a, dest, t, vel) {
    for (let k = 0; k < 3; k++) {
      const at = t + k * 0.022;
      const src = a.createBufferSource();
      src.buffer = noise(a);
      src.loop = true;
      const f = a.createBiquadFilter();
      f.type = "bandpass";
      f.frequency.value = 5200 + k * 900;
      f.Q.value = 5;
      const g = a.createGain();
      g.gain.setValueAtTime(0.0001, at);
      g.gain.linearRampToValueAtTime(0.04 * vel, at + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, at + 0.16);
      src.connect(f);
      f.connect(g);
      g.connect(dest);
      src.start(at, Math.random() * 0.5);
      src.stop(at + 0.2);
    }
  }

  function playEvent(a, bus, e, t) {
    switch (e.voice) {
      case "box": return box(a, bus, e.midi, t, e.vel, e.dur);
      case "celesta": return celesta(a, bus, e.midi, t, e.vel, e.dur);
      case "shimmer": return celesta(a, bus, e.midi, t, e.vel * 0.5, e.dur);
      case "pipe": return pipe(a, bus, e.midi, t, e.vel, e.dur);
      case "harp": return harp(a, bus, e.midi, t, e.vel);
      case "bass": return bass(a, bus, e.midi, t, e.vel);
      case "pad": return pad(a, bus, e.midi, t, e.vel, e.dur);
      case "counter": return counter(a, bus, e.midi, t, e.vel, e.dur);
      case "sleigh": return sleigh(a, bus, t, e.vel);
    }
  }

  // ---- scheduler: runs on the audio clock, the timer only wakes it up ----

  function schedule() {
    timer = null;
    const a = ctx;
    if (!a || !current) return;
    if (a.state === "running") {
      const v = current;
      const horizon = a.currentTime + LOOKAHEAD_S;
      for (;;) {
        const e = v.events[v.idx];
        const t = v.start + v.loop * v.length + e.at;
        if (t > horizon) break;
        if (t >= a.currentTime - 0.05) playEvent(a, v.bus, e, Math.max(t, a.currentTime));
        if (++v.idx >= v.events.length) {
          v.idx = 0;
          v.loop++;
        }
      }
    }
    timer = setTimeout(schedule, TICK_MS);
  }

  function retire(v, fadeS) {
    if (!v) return;
    const t = ctx.currentTime;
    hold(v.bus.gain, t);
    v.bus.gain.linearRampToValueAtTime(0, t + Math.max(fadeS, 0.01));
    setTimeout(() => {
      try { v.bus.disconnect(); } catch { /* already gone */ }
    }, fadeS * 1000 + 3000);
  }

  function start(id, fadeMs) {
    const a = audio();
    if (!a) return;
    const prog = id ? buildProgramme(id) : null;
    if (id && !prog) return;
    if (current && current.id === id) return;
    const fadeS = Math.max(0, fadeMs) / 1000;
    retire(current, fadeS);
    current = null;
    if (!prog) return;
    // The new tune waits for the old one to be half gone, then fades in slowly.
    const t0 = a.currentTime + 0.08 + fadeS * 0.5;
    const bus = a.createGain();
    bus.gain.setValueAtTime(0, a.currentTime);
    bus.gain.setValueAtTime(0.0001, t0);
    bus.gain.linearRampToValueAtTime(prog.gain, t0 + Math.max(FADE_IN_MIN_S, fadeS));
    bus.connect(out);
    current = { id, bus, events: prog.events, length: prog.length, start: t0, loop: 0, idx: 0 };
    if (!timer) timer = setTimeout(schedule, 0);
  }

  function stopTimerIfIdle() {
    if (!current && timer) {
      clearTimeout(timer);
      timer = null;
    }
  }

  const api = {
    /** play("jingle_bells", { fadeMs }) cross-fades from the current tune; play(null) fades out. */
    play(id, { fadeMs = 1500 } = {}) {
      if (id && !TUNES[id]) return;
      wanted = { id: id ?? null, fadeMs };
      if (id === null || id === undefined) {
        if (ctx && current) {
          start(null, fadeMs);
          setTimeout(stopTimerIfIdle, fadeMs + 50);
        }
        return;
      }
      const a = audio();
      if (a && a.state === "running") {
        start(id, fadeMs);
        wanted = null;
      } else if (a) api.unlock(); // starts as soon as the browser lets the context run
    },
    /** Lowers the music well under Reachy's voice (or an open microphone), and back up slowly. */
    duck(on) {
      const was = ducked;
      ducked = !!on;
      if (!ctx || was === ducked) return;
      const t = ctx.currentTime;
      const p = duckGain.gain;
      hold(p, t);
      if (ducked) p.setTargetAtTime(DUCK_LEVEL, t, DUCK_DOWN_S);
      else p.setTargetAtTime(1, t + DUCK_HOLD_S, DUCK_UP_S);
    },
    setVolume(v) {
      volume = Math.min(1, Math.max(0, Number(v) || 0));
      if (out) out.gain.setTargetAtTime(level(), ctx.currentTime, 0.03);
    },
    setEnabled(on) {
      enabled = !!on;
      if (out) out.gain.setTargetAtTime(level(), ctx.currentTime, 0.05);
    },
    /** Call from the first key or click: browsers only start audio after a gesture. */
    unlock() {
      const a = audio();
      if (!a) return;
      const go = () => {
        if (wanted && a.state === "running") {
          const w = wanted;
          wanted = null;
          if (w.id) start(w.id, w.fadeMs);
        }
      };
      if (a.state === "running") go();
      else a.resume().then(go, () => {});
    },
  };
  return api;
}
