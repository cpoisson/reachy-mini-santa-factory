// Sound effects of the factory, synthesised with WebAudio. No file, no network.
// Short, soft and friendly: Reachy's voice must always stay on top.
// Nothing touches AudioContext until play() or unlock() is called.

const DEFAULT_VOLUME = 0.35;

export const SFX_NAMES = [
  "stamp", "whoosh", "pop", "ding", "bells", "clunk", "machine", "puff",
  "paper", "bow", "slide", "quack", "tada", "firework", "tick", "boing", "drumroll",
];

const rnd = (a, b) => a + Math.random() * (b - a);
const midiHz = (m) => 440 * 2 ** ((m - 69) / 12);

export function createSfx() {
  let ctx = null;
  let master = null;
  let noiseBuf = null;
  let volume = DEFAULT_VOLUME;
  let enabled = true;

  function audio() {
    if (!ctx) {
      const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!AC) return null;
      try {
        ctx = new AC();
      } catch {
        return null;
      }
      master = ctx.createGain();
      master.gain.value = enabled ? volume : 0;
      const lim = ctx.createDynamicsCompressor();
      lim.threshold.value = -14;
      lim.knee.value = 12;
      lim.ratio.value = 12;
      master.connect(lim);
      lim.connect(ctx.destination);
    }
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
    return ctx;
  }

  // ---- building blocks (times are seconds from now) ----

  function env(g, t0, dur, gain, attack) {
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + Math.min(attack, dur * 0.5));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  }

  function tone(a, freq, dur, { type = "sine", gain = 0.3, at = 0, attack = 0.008, to = null, dest = null } = {}) {
    const t0 = a.currentTime + at;
    const o = a.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t0 + dur);
    const g = a.createGain();
    env(g, t0, dur, gain, attack);
    o.connect(g);
    g.connect(dest || master);
    o.start(t0);
    o.stop(t0 + dur + 0.05);
    return o;
  }

  function noise(a, dur, { at = 0, gain = 0.2, type = "lowpass", freq = 1000, to = null, q = 1, attack = 0.005 } = {}) {
    if (!noiseBuf) {
      noiseBuf = a.createBuffer(1, a.sampleRate * 2, a.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const t0 = a.currentTime + at;
    const src = a.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true;
    const f = a.createBiquadFilter();
    f.type = type;
    f.Q.value = q;
    f.frequency.setValueAtTime(freq, t0);
    if (to) f.frequency.exponentialRampToValueAtTime(to, t0 + dur);
    const g = a.createGain();
    env(g, t0, dur, gain, attack);
    src.connect(f);
    f.connect(g);
    g.connect(master);
    src.start(t0, Math.random());
    src.stop(t0 + dur + 0.05);
  }

  /** Music-box note: sine, soft triangle octave, quiet inharmonic partial. */
  function chime(a, freq, at, { gain = 0.25, decay = 0.9 } = {}) {
    tone(a, freq, decay, { gain, at, attack: 0.004 });
    tone(a, freq * 2, decay * 0.5, { type: "triangle", gain: gain * 0.3, at, attack: 0.004 });
    tone(a, freq * 2.76, decay * 0.25, { gain: gain * 0.14, at, attack: 0.004 });
  }

  const jingle = (a, at, gain = 0.1) => {
    for (let k = 0; k < 3; k++) noise(a, 0.14, { at: at + k * 0.02, type: "bandpass", freq: 5200 + k * 900, q: 5, gain });
  };

  // ---- the effects ----

  const effects = {
    stamp(a) {
      tone(a, 150, 0.14, { to: 55, gain: 0.5 });
      noise(a, 0.07, { freq: 900, gain: 0.18 });
      tone(a, 1500, 0.05, { at: 0.07, gain: 0.05 });
    },
    whoosh(a) {
      noise(a, 0.55, { type: "bandpass", freq: 400, to: 2200, q: 0.8, gain: 0.22, attack: 0.18 });
      noise(a, 0.3, { at: 0.3, type: "bandpass", freq: 2200, to: 600, q: 0.8, gain: 0.08, attack: 0.05 });
    },
    pop(a) {
      const f = rnd(520, 700);
      tone(a, f, 0.09, { to: f * 1.9, gain: 0.3 });
      noise(a, 0.03, { type: "highpass", freq: 3500, gain: 0.05 });
    },
    ding(a) {
      chime(a, 1318.5, 0, { gain: 0.3, decay: 1.2 });
    },
    bells(a) {
      for (let i = 0; i < 9; i++) jingle(a, i * 0.07 + rnd(0, 0.03), 0.1 - i * 0.006);
      tone(a, 2637, 0.5, { gain: 0.03 });
    },
    clunk(a) {
      tone(a, 120, 0.16, { type: "triangle", to: 70, gain: 0.45 });
      noise(a, 0.08, { freq: 700, gain: 0.2 });
      tone(a, 210, 0.08, { at: 0.09, type: "triangle", to: 150, gain: 0.15 });
    },
    machine(a) {
      // two seconds of friendly chugging, ending on a happy ding
      for (let i = 0; i < 8; i++) {
        const at = i * 0.24;
        noise(a, 0.16, { at, type: "bandpass", freq: 700, to: 350, q: 1, gain: 0.16, attack: 0.02 });
        tone(a, i % 2 ? 98 : 123, 0.18, { at, type: "triangle", gain: 0.2, attack: 0.02 });
      }
      noise(a, 1.6, { at: 0.2, type: "bandpass", freq: 3000, q: 2, gain: 0.015, attack: 0.5 });
      chime(a, 1046.5, 1.85, { gain: 0.16, decay: 0.7 });
    },
    puff(a) {
      noise(a, 0.4, { type: "bandpass", freq: 900, to: 300, q: 0.7, gain: 0.2, attack: 0.04 });
    },
    paper(a) {
      for (let i = 0; i < 9; i++) {
        noise(a, 0.05, { at: i * 0.045 + rnd(0, 0.02), type: "highpass", freq: rnd(2500, 4500), gain: rnd(0.04, 0.1), attack: 0.01 });
      }
    },
    bow(a) {
      // a little ribbon: soft whip, then two bright notes
      noise(a, 0.12, { type: "bandpass", freq: 2500, to: 5000, q: 2, gain: 0.07 });
      chime(a, 1568, 0.1, { gain: 0.16, decay: 0.45 });
      chime(a, 2093, 0.2, { gain: 0.14, decay: 0.6 });
    },
    slide(a) {
      const o = tone(a, 1300, 0.45, { to: 260, gain: 0.22, attack: 0.02 });
      const lfo = a.createOscillator();
      const depth = a.createGain();
      lfo.frequency.value = 9;
      depth.gain.value = 18;
      lfo.connect(depth);
      depth.connect(o.frequency);
      lfo.start();
      lfo.stop(a.currentTime + 0.5);
    },
    quack(a, { rate = 1 } = {}) {
      // `rate`: the pitch of the voice (the other ducks of the finale: smaller is deeper)
      // a soft nasal "quack-quack": falling saw through two formant filters, mellowed
      [0, 0.2].forEach((at, k) => {
        const t0 = a.currentTime + at;
        const dur = k ? 0.13 : 0.17;
        const o = a.createOscillator();
        o.type = "sawtooth";
        o.frequency.setValueAtTime((k ? 360 : 330) * rate, t0);
        o.frequency.exponentialRampToValueAtTime((k ? 230 : 210) * rate, t0 + dur);
        const mix = a.createGain();
        env(mix, t0, dur, 0.5, 0.012);
        for (const [fq, q, gn] of [[800, 5, 1], [1900, 7, 0.45]]) {
          const f = a.createBiquadFilter();
          f.type = "bandpass";
          f.frequency.value = fq * (k ? 1.1 : 1) * rate ** 0.5;
          f.Q.value = q;
          const g = a.createGain();
          g.gain.value = gn;
          o.connect(f);
          f.connect(g);
          g.connect(mix);
        }
        const soft = a.createBiquadFilter();
        soft.type = "lowpass";
        soft.frequency.value = 3200;
        mix.connect(soft);
        soft.connect(master);
        o.start(t0);
        o.stop(t0 + dur + 0.05);
      });
    },
    tada(a) {
      [72, 76, 79].forEach((m, i) => chime(a, midiHz(m), i * 0.11, { gain: 0.2, decay: 0.6 }));
      [72, 76, 79, 84].forEach((m) => chime(a, midiHz(m), 0.38, { gain: 0.14, decay: 1.4 }));
      jingle(a, 0.38, 0.08);
    },
    firework(a) {
      tone(a, 420, 0.5, { to: 1700, gain: 0.07, attack: 0.1 });
      noise(a, 0.35, { at: 0.5, type: "bandpass", freq: 2500, to: 600, q: 0.8, gain: 0.18 });
      tone(a, 110, 0.3, { at: 0.5, to: 60, gain: 0.25 });
      for (let i = 0; i < 7; i++) chime(a, midiHz(84 + [0, 4, 7, 9, 12][i % 5]), 0.6 + i * 0.07 + rnd(0, 0.04), { gain: 0.07, decay: 0.5 });
    },
    tick(a) {
      tone(a, 1800, 0.035, { gain: 0.22, attack: 0.002 });
      noise(a, 0.02, { type: "highpass", freq: 4000, gain: 0.06, attack: 0.002 });
    },
    drumroll(a) {
      // a soft snare roll that swells for under two seconds, then one bright hit
      for (let i = 0; i < 30; i++) {
        const at = i * 0.058 + rnd(0, 0.008);
        noise(a, 0.06, { at, type: "bandpass", freq: 2400, q: 0.9, gain: 0.025 + (i / 30) * 0.09, attack: 0.004 });
      }
      tone(a, 140, 0.25, { at: 1.75, type: "triangle", to: 80, gain: 0.3 });
      noise(a, 0.2, { at: 1.75, type: "highpass", freq: 3000, gain: 0.12 });
    },
    boing(a) {
      const t0 = a.currentTime;
      const o = a.createOscillator();
      o.type = "sine";
      o.frequency.setValueAtTime(170, t0);
      o.frequency.exponentialRampToValueAtTime(460, t0 + 0.08);
      o.frequency.exponentialRampToValueAtTime(190, t0 + 0.22);
      o.frequency.exponentialRampToValueAtTime(340, t0 + 0.32);
      o.frequency.exponentialRampToValueAtTime(230, t0 + 0.5);
      const g = a.createGain();
      env(g, t0, 0.55, 0.3, 0.01);
      const lfo = a.createOscillator();
      const depth = a.createGain();
      lfo.frequency.value = 24;
      depth.gain.value = 22;
      lfo.connect(depth);
      depth.connect(o.frequency);
      o.connect(g);
      g.connect(master);
      o.start(t0);
      lfo.start(t0);
      o.stop(t0 + 0.6);
      lfo.stop(t0 + 0.6);
    },
  };

  return {
    names: SFX_NAMES.slice(),
    play(name, opts) {
      const play = effects[name];
      const fx = play && ((a) => play(a, opts ?? undefined));
      if (!fx || !enabled) return;
      const a = audio();
      if (!a) return;
      if (a.state !== "running") {
        a.resume().then(() => fx(a), () => {});
        return;
      }
      fx(a);
    },
    setVolume(v) {
      volume = Math.min(1, Math.max(0, Number(v) || 0));
      if (master) master.gain.setTargetAtTime(enabled ? volume : 0, ctx.currentTime, 0.02);
    },
    setEnabled(on) {
      enabled = !!on;
      if (master) master.gain.setTargetAtTime(enabled ? volume : 0, ctx.currentTime, 0.02);
    },
    /** Call from the first key or click: browsers only start audio after a gesture. */
    unlock() {
      audio();
    },
  };
}
