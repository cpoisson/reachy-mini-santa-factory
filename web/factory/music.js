// Christmas music, synthesised with WebAudio (music box / glockenspiel, soft sleigh bells).
// No file, no network. Nothing touches AudioContext until play() or unlock() is called.
import { TUNES, buildEvents, tuneBeats } from "./tunes.js";

const DEFAULT_VOLUME = 0.18; // quiet: a background under a speaking robot
const DUCK_LEVEL = 0.25;
const DUCK_MS = 300;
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
  let current = null; // the voice now playing: { id, bus, events, spb, beats, start, loop, idx }
  let wanted = null; // { id, fadeMs } asked before the context could run
  let timer = null;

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
      out.gain.value = enabled ? volume : 0;
      duckGain = ctx.createGain();
      duckGain.gain.value = ducked ? DUCK_LEVEL : 1;
      // Gentle limiter: nothing can clip, whatever the tunes add up to.
      const lim = ctx.createDynamicsCompressor();
      lim.threshold.value = -14;
      lim.knee.value = 12;
      lim.ratio.value = 12;
      lim.attack.value = 0.003;
      lim.release.value = 0.2;
      out.connect(duckGain);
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

  // ---- instruments: each one starts at absolute time `t` into `dest` ----

  function osc(a, dest, type, freq, t, { gain, attack = 0.004, decay }) {
    const o = a.createOscillator();
    o.type = type;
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

  /** Music box: sine + soft triangle octave + one quiet inharmonic partial, fast attack, bell decay. */
  function bell(a, dest, midi, t, vel, dur) {
    const f = midiHz(midi);
    const decay = Math.min(2.2, 0.7 + dur * 0.5);
    osc(a, dest, "sine", f, t, { gain: 0.34 * vel, decay });
    osc(a, dest, "triangle", f * 2, t, { gain: 0.1 * vel, decay: decay * 0.55 });
    osc(a, dest, "sine", f * 2.76, t, { gain: 0.045 * vel, decay: decay * 0.25 });
  }

  /** Harp-ish accompaniment: the same bell, softer and shorter. */
  function harp(a, dest, midi, t, vel) {
    const f = midiHz(midi);
    osc(a, dest, "sine", f, t, { gain: 0.2 * vel, decay: 0.55 });
    osc(a, dest, "triangle", f * 2, t, { gain: 0.04 * vel, decay: 0.25 });
  }

  function bass(a, dest, midi, t, vel) {
    const f = midiHz(midi);
    osc(a, dest, "sine", f, t, { gain: 0.34 * vel, attack: 0.01, decay: 0.5 });
    osc(a, dest, "triangle", f * 2, t, { gain: 0.04 * vel, attack: 0.01, decay: 0.2 });
  }

  /** Celesta-like pad: slow attack, long soft tail. */
  function pad(a, dest, midi, t, vel, dur) {
    const f = midiHz(midi + 12);
    const d = dur + 0.8;
    const o = a.createOscillator();
    o.type = "sine";
    o.frequency.value = f;
    const g = a.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.05 * vel, t + 0.5);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g);
    g.connect(dest);
    o.start(t);
    o.stop(t + d + 0.05);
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
      g.gain.linearRampToValueAtTime(0.05 * vel, at + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, at + 0.16);
      src.connect(f);
      f.connect(g);
      g.connect(dest);
      src.start(at, Math.random() * 0.5);
      src.stop(at + 0.2);
    }
  }

  function playEvent(a, v, e, t, spb) {
    switch (e.voice) {
      case "lead": return bell(a, v.bus, e.midi, t, e.vel, e.dur * spb);
      case "harp": return harp(a, v.bus, e.midi, t, e.vel);
      case "bass": return bass(a, v.bus, e.midi, t, e.vel);
      case "pad": return pad(a, v.bus, e.midi, t, e.vel, e.dur * spb);
      case "sleigh": return sleigh(a, v.bus, t, e.vel);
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
        const t = v.start + (v.loop * v.beats + e.t) * v.spb;
        if (t > horizon) break;
        if (t >= a.currentTime - 0.05) playEvent(a, v, e, Math.max(t, a.currentTime), v.spb);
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
    v.bus.gain.cancelScheduledValues(t);
    v.bus.gain.setValueAtTime(v.bus.gain.value, t);
    v.bus.gain.linearRampToValueAtTime(0, t + Math.max(fadeS, 0.01));
    setTimeout(() => {
      try { v.bus.disconnect(); } catch { /* already gone */ }
    }, fadeS * 1000 + 3000);
  }

  function start(id, fadeMs) {
    const a = audio();
    if (!a) return;
    const tune = id ? TUNES[id] : null;
    if (id && !tune) return;
    if (current && current.id === id) return;
    const fadeS = Math.max(0, fadeMs) / 1000;
    retire(current, fadeS);
    current = null;
    if (!tune) return;
    const bus = a.createGain();
    bus.gain.setValueAtTime(fadeS > 0 ? 0.0001 : 1, a.currentTime);
    if (fadeS > 0) bus.gain.linearRampToValueAtTime(1, a.currentTime + fadeS);
    bus.connect(out);
    current = {
      id,
      bus,
      events: buildEvents(tune),
      spb: 60 / tune.tempo,
      beats: tuneBeats(tune),
      start: a.currentTime + 0.08,
      loop: 0,
      idx: 0,
    };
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
    play(id, { fadeMs = 1200 } = {}) {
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
    /** Lowers the music to about a quarter while Reachy speaks. */
    duck(on) {
      ducked = !!on;
      if (!ctx) return;
      const t = ctx.currentTime;
      duckGain.gain.cancelScheduledValues(t);
      duckGain.gain.setValueAtTime(duckGain.gain.value, t);
      duckGain.gain.linearRampToValueAtTime(ducked ? DUCK_LEVEL : 1, t + DUCK_MS / 1000);
    },
    setVolume(v) {
      volume = Math.min(1, Math.max(0, Number(v) || 0));
      if (out) out.gain.setTargetAtTime(enabled ? volume : 0, ctx.currentTime, 0.03);
    },
    setEnabled(on) {
      enabled = !!on;
      if (out) out.gain.setTargetAtTime(enabled ? volume : 0, ctx.currentTime, 0.05);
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
