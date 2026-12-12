// The promo's music, rendered offline to a WAV file (nothing is played): node music/render.mjs
//
// The notes are the game's own (web/factory/tunes.js, public-domain carols, the game's voicing),
// the instruments are those of web/factory/music.js (music box, harp, bass, pad, soft sleigh
// bells) redone sample by sample, with a small room reverb. The cut of src/lib.rs sits on it:
// - 0 to JB_START (INTRO_BARS bars, cut.mjs): the room lights up and Reachy opens: a music-box run over a soft chord, the
//   sleigh bells coming;
// - JB_START to JB_END: "Jingle Bells" at 132 BPM: the verse light, the chorus with the whole
//   band, and its last two bars once more as a tag (22 bars); the last chord rings and fades;
// - then nothing: the duck choir sings alone (its voices are the game's, recorded by the capture);
// - from TAG_AT: the end card's tag: a glockenspiel run goes up, the last chord, the bells, to END.
// TAG_AT and END come from the cut (env TAG_AT, END), their defaults are the cut's.
// Output: media/music.wav, 48 kHz stereo 16-bit, integrated loudness -16 LUFS (BS.1770, gated),
// peaks checked; music/music.json, the cues. Prints the numbers.
import { writeFileSync } from "node:fs";
import { TUNES, buildEvents } from "../../web/factory/tunes.js";

const SR = 48000;
const JB = TUNES.jingle_bells;
const JB_BEAT = 60 / JB.tempo; // 0.4545 s
const BAR = 4 * JB_BEAT; // 1.818 s
const INTRO = Number(process.env.INTRO_BARS ?? 5); // the intro's bars (cut.mjs: INTRO_BARS)
const JB_START = INTRO * BAR;
const TAG = 2; // the last two bars are played twice
const JB_BARS = JB.melody.length + TAG; // 22
const JB_END = JB_START + JB_BARS * BAR;
const TAG_AT = Number(process.env.TAG_AT ?? 55.5);
const END = Number(process.env.END ?? 61);
const TARGET_LUFS = -16;

const N = Math.ceil(END * SR);
const L = new Float32Array(N);
const R = new Float32Array(N);
const RV = new Float32Array(N); // send to the reverb (mono)

const hz = (m) => 440 * 2 ** ((m - 69) / 12);
// a seeded noise, so every render is the same
let seed = 12345;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296) * 2 - 1;

function add(i, v, pan, send) {
  if (i < 0 || i >= N) return;
  const a = (pan + 1) * Math.PI / 4;
  L[i] += v * Math.cos(a);
  R[i] += v * Math.sin(a);
  RV[i] += v * send;
}

// one oscillator with the envelope of music.js: linear attack, exponential decay to -80 dB
function osc(type, f, t, { gain, attack = 0.004, decay }, pan = 0, send = 0.25) {
  const i0 = Math.round(t * SR);
  const len = Math.round((attack + decay) * SR);
  const k = Math.log(0.0001 / 1) / (decay * SR); // per-sample exponential rate
  let ph = rnd() * 0.5 + 0.5;
  for (let n = 0; n < len; n++) {
    const tt = n / SR;
    const env = tt < attack ? gain * (tt / attack) : gain * Math.exp(k * (n - attack * SR));
    let w;
    ph += f / SR;
    ph -= Math.floor(ph);
    if (type === "sine") w = Math.sin(2 * Math.PI * ph);
    else w = 1 - 4 * Math.abs(ph - 0.5); // triangle
    add(i0 + n, w * env, pan, send);
  }
}

function bell(midi, t, vel, dur, pan = 0) {
  const f = hz(midi);
  const decay = Math.min(2.2, 0.7 + dur * 0.5);
  osc("sine", f, t, { gain: 0.34 * vel, decay }, pan, 0.3);
  osc("triangle", f * 2, t, { gain: 0.1 * vel, decay: decay * 0.55 }, pan, 0.3);
  osc("sine", f * 2.76, t, { gain: 0.045 * vel, decay: decay * 0.25 }, pan, 0.3);
}
function harp(midi, t, vel, pan = -0.3) {
  const f = hz(midi);
  osc("sine", f, t, { gain: 0.2 * vel, decay: 0.55 }, pan, 0.25);
  osc("triangle", f * 2, t, { gain: 0.04 * vel, decay: 0.25 }, pan, 0.25);
}
function bass(midi, t, vel) {
  const f = hz(midi);
  osc("sine", f, t, { gain: 0.34 * vel, attack: 0.01, decay: 0.5 }, 0, 0.05);
  osc("triangle", f * 2, t, { gain: 0.04 * vel, attack: 0.01, decay: 0.2 }, 0, 0.05);
}
function pad(midi, t, vel, dur) {
  const f = hz(midi + 12);
  const d = dur + 0.8;
  const i0 = Math.round(t * SR);
  const len = Math.round(d * SR);
  const k = Math.log(0.0001 / (0.05 * vel)) / ((d - 0.5) * SR);
  for (let n = 0; n < len; n++) {
    const tt = n / SR;
    const env = tt < 0.5 ? 0.05 * vel * (tt / 0.5) : 0.05 * vel * Math.exp(k * (n - 0.5 * SR));
    const w = Math.sin(2 * Math.PI * f * tt);
    add(i0 + n, w * env * 0.8, -0.5, 0.5);
    add(i0 + n, Math.sin(2 * Math.PI * f * 1.003 * tt) * env * 0.8, 0.5, 0.5);
  }
}
// soft sleigh bells: three tiny band-passed noise bursts a hair apart (RBJ band-pass, Q 5)
function sleigh(t, vel, pan = 0.35) {
  for (let k = 0; k < 3; k++) {
    const at = t + k * 0.022;
    const f0 = 5200 + k * 900, Q = 5;
    const w0 = 2 * Math.PI * f0 / SR, alpha = Math.sin(w0) / (2 * Q);
    const b0 = alpha, b2 = -alpha, a0 = 1 + alpha, a1 = -2 * Math.cos(w0), a2 = 1 - alpha;
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    const i0 = Math.round(at * SR);
    const len = Math.round(0.2 * SR);
    for (let n = 0; n < len; n++) {
      const tt = n / SR;
      const env = tt < 0.004 ? 0.05 * vel * (tt / 0.004) : 0.05 * vel * Math.exp(Math.log(0.0001 / (0.05 * vel)) * (tt - 0.004) / 0.156);
      const x = rnd();
      const y = (b0 * x + b2 * x2 - a1 * y1 - a2 * y2) / a0;
      x2 = x1; x1 = x; y2 = y1; y1 = y;
      // the band-pass leaves about a tenth of the level: bring it back to music.js's balance
      add(i0 + n, y * env * 3.2, pan, 0.2);
    }
  }
}

function play(e, t, spb, mix) {
  const g = mix[e.voice] ?? 0;
  if (!g) return;
  const vel = e.vel * g;
  if (e.voice === "lead") bell(e.midi, t, vel, e.dur * spb);
  else if (e.voice === "harp") harp(e.midi, t, vel);
  else if (e.voice === "bass") bass(e.midi, t, vel);
  else if (e.voice === "pad") pad(e.midi, t, vel, e.dur * spb);
  else if (e.voice === "sleigh") sleigh(t, vel);
}

// ---- 1. The room lights up: a soft chord, a music-box run going up, the sleigh bells coming ----
// (a soft chord held under his opening lines, the run once more halfway, softer)
pad(60, 0.3, 0.9, INTRO * BAR - 0.3);
pad(67, 0.3, 0.7, INTRO * BAR - 0.3);
const intro = [72, 76, 79, 84, 79, 76, 79, 84, 88];
intro.forEach((m, k) => bell(m, 0.5 + k * JB_BEAT, 0.4 + 0.04 * k, 0.8, -0.3 + k * 0.07));
if (INTRO >= 5) intro.forEach((m, k) => bell(m - 5, 2 * BAR + 0.5 + k * JB_BEAT, 0.25 + 0.03 * k, 0.8, 0.3 - k * 0.07));
for (let k = 0; k < 12; k++) sleigh((INTRO - 1) * BAR + k * (BAR / 12), 0.15 + 0.6 * (k / 11));

// ---- 2. Jingle Bells: the verse (bars 1-4) light, the chorus (bars 5-20) full, the tag ----
const jb = buildEvents(JB);
const tag = jb.filter((e) => Math.floor(e.t / 4) >= JB.melody.length - TAG).map((e) => ({ ...e, t: e.t + TAG * 4 }));
for (const e of [...jb, ...tag]) {
  const bar = Math.floor(e.t / 4);
  const verse = bar < 4;
  play(e, JB_START + e.t * JB_BEAT, JB_BEAT, verse ? { lead: 1, harp: 0.8, bass: 0.6, sleigh: 0.8 } : { lead: 1.1, harp: 1, bass: 1, sleigh: 1.2 });
  // in the chorus the sleigh bells also shake on the off-beats
  if (!verse && e.voice === "sleigh") sleigh(JB_START + (e.t + 0.5) * JB_BEAT, 0.35);
}
// the last chord rings under the choir's first steps, then fades out (below)
pad(60, JB_END, 1.0, 1.6);
pad(64, JB_END, 0.8, 1.6);
bell(84, JB_END + 0.05, 0.6, 2, 0);
bass(36, JB_END, 0.9);

// ---- 3. The end card: a glockenspiel run goes up, the last chord, the bells shake ----
const run = [60, 64, 67, 72, 76, 79, 84, 88];
run.forEach((m, k) => bell(m, TAG_AT + 0.08 + k * 0.07, 0.55, 0.6, -0.4 + k * 0.1));
bell(84, TAG_AT + 0.75, 0.8, 3, 0);
pad(60, TAG_AT, 1.2, 3.2);
pad(64, TAG_AT, 1.0, 3.2);
pad(67, TAG_AT, 1.0, 3.2);
bass(36, TAG_AT, 1);
for (let k = 0; k < 10; k++) sleigh(TAG_AT + 0.05 + k * 0.06, 0.9 - k * 0.07);
for (let k = 0; k < 6; k++) sleigh(TAG_AT + 1.6 + k * 0.45, 0.35 - k * 0.04);

// ---- reverb: a small Schroeder room on the send, mixed in ----
function reverb(input, delaysMs, seedOff) {
  const out = new Float32Array(N);
  for (const d of delaysMs) {
    const D = Math.round((d + seedOff) * SR / 1000);
    const buf = new Float32Array(D);
    let p = 0, lp = 0;
    for (let n = 0; n < N; n++) {
      const y = buf[p];
      lp = y * 0.7 + lp * 0.3; // damping
      buf[p] = input[n] + lp * 0.78;
      out[n] += y / delaysMs.length;
      p = (p + 1) % D;
    }
  }
  for (const d of [5.0, 1.7]) {
    const D = Math.round((d + seedOff * 0.1) * SR / 1000);
    const buf = new Float32Array(D);
    let p = 0;
    for (let n = 0; n < N; n++) {
      const b = buf[p];
      const y = -0.5 * out[n] + b;
      buf[p] = out[n] + 0.5 * y;
      out[n] = y;
      p = (p + 1) % D;
    }
  }
  return out;
}
const rl = reverb(RV, [29.7, 37.1, 41.1, 43.7], 0);
const rr = reverb(RV, [29.7, 37.1, 41.1, 43.7], 1.3);
for (let n = 0; n < N; n++) {
  L[n] += rl[n] * 0.35;
  R[n] += rr[n] * 0.35;
}

// ---- the music stops for the choir: a fade from the last chord to silence before it ----
{
  const f0 = Math.round((JB_END + 1.0) * SR), f1 = Math.round((JB_END + 2.6) * SR), t0 = Math.round(TAG_AT * SR) - 1;
  for (let n = f0; n < Math.min(N, t0); n++) {
    const g = n >= f1 ? 0 : Math.cos(((n - f0) / (f1 - f0)) * Math.PI / 2) ** 2;
    L[n] *= g;
    R[n] *= g;
  }
}

// ---- fade the tail to silence at END ----
const fadeFrom = Math.round((END - 1.2) * SR);
for (let n = fadeFrom; n < N; n++) {
  const g = Math.cos(((n - fadeFrom) / (N - fadeFrom)) * Math.PI / 2) ** 2;
  L[n] *= g;
  R[n] *= g;
}

// ---- loudness (ITU-R BS.1770-4: K-weighting, 400 ms blocks, absolute and relative gates) ----
function biquad(x, [b0, b1, b2, a1, a2]) {
  const y = new Float32Array(x.length);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let n = 0; n < x.length; n++) {
    const v = b0 * x[n] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1; x1 = x[n]; y2 = y1; y1 = v; y[n] = v;
  }
  return y;
}
function kWeight(x) {
  // the standard's coefficients, recomputed for 48 kHz (they are given for 48 kHz)
  const shelf = [1.53512485958697, -2.69169618940638, 1.19839281085285, -1.69065929318241, 0.73248077421585];
  const hp = [1.0, -2.0, 1.0, -1.99004745483398, 0.99007225036621];
  return biquad(biquad(x, shelf), hp);
}
function lufs(l, r) {
  const kl = kWeight(l), kr = kWeight(r);
  const blk = Math.round(0.4 * SR), hop = Math.round(0.1 * SR);
  const z = [];
  for (let s = 0; s + blk <= l.length; s += hop) {
    let a = 0;
    for (let n = s; n < s + blk; n++) a += kl[n] * kl[n] + kr[n] * kr[n];
    z.push(a / blk);
  }
  const L_ = (m) => -0.691 + 10 * Math.log10(m);
  const abs = z.filter((m) => L_(m) > -70);
  const mean = (a) => a.reduce((s, v) => s + v, 0) / a.length;
  const rel = L_(mean(abs)) - 10;
  return L_(mean(abs.filter((m) => L_(m) > rel)));
}
// true peak, estimated on 4x oversampled audio (windowed-sinc interpolation)
function truePeak(x) {
  let peak = 0;
  const taps = 12;
  for (let n = 0; n < x.length; n++) {
    peak = Math.max(peak, Math.abs(x[n]));
    if (Math.abs(x[n]) < peak * 0.5) continue;
    for (let q = 1; q < 4; q++) {
      const fr = q / 4;
      let s = 0;
      for (let k = -taps + 1; k <= taps; k++) {
        const i = n + k;
        if (i < 0 || i >= x.length) continue;
        const d = fr - k;
        const w = 0.5 + 0.5 * Math.cos(Math.PI * d / taps);
        s += x[i] * (Math.sin(Math.PI * d) / (Math.PI * d)) * w;
      }
      peak = Math.max(peak, Math.abs(s));
    }
  }
  return peak;
}

// A gentle look-ahead limiter on the bus, like the game's own compressor on its music: the few
// bell attacks above the ceiling come down, the rest is untouched. Gain, limit, measure, twice.
const CEIL = 10 ** (-2 / 20);
let reduced = 0, minGain = 1;
function limit() {
  reduced = 0;
  const look = Math.round(0.005 * SR), rel = Math.exp(-1 / (0.12 * SR));
  const need = new Float32Array(N);
  for (let n = 0; n < N; n++) need[n] = Math.min(1, CEIL / Math.max(1e-9, Math.abs(L[n]), Math.abs(R[n])));
  // the gain reaches each peak's need `look` samples before it and recovers slowly after
  let g = 1;
  const gains = new Float32Array(N);
  for (let n = N - 1; n >= 0; n--) gains[n] = need[n];
  for (let n = 0; n < N; n++) {
    let m = 1;
    for (let k = 0; k <= look && n + k < N; k += 8) m = Math.min(m, gains[n + k]);
    g = m < g ? m : m - (m - g) * rel;
    if (g < 0.891) reduced++;
    minGain = Math.min(minGain, g);
    L[n] *= g;
    R[n] *= g;
  }
}
const before = lufs(L, R);
let gain = 10 ** ((TARGET_LUFS - before) / 20);
for (let pass = 0; pass < 3; pass++) {
  for (let n = 0; n < N; n++) {
    L[n] *= gain;
    R[n] *= gain;
  }
  limit();
  gain = 10 ** ((TARGET_LUFS - lufs(L, R)) / 20);
}
const loud = lufs(L, R);
const tp = 20 * Math.log10(Math.max(truePeak(L), truePeak(R)));
const pk = 20 * Math.log10(Math.max(...[L, R].map((c) => c.reduce((m, v) => Math.max(m, Math.abs(v)), 0))));
if (tp > -1) throw new Error(`true peak ${tp.toFixed(2)} dBTP above -1: lower the mix`);

// ---- write the WAV (16-bit PCM, TPDF dither) ----
const out = Buffer.alloc(44 + N * 4);
out.write("RIFF", 0); out.writeUInt32LE(36 + N * 4, 4); out.write("WAVE", 8);
out.write("fmt ", 12); out.writeUInt32LE(16, 16); out.writeUInt16LE(1, 20); out.writeUInt16LE(2, 22);
out.writeUInt32LE(SR, 24); out.writeUInt32LE(SR * 4, 28); out.writeUInt16LE(4, 32); out.writeUInt16LE(16, 34);
out.write("data", 36); out.writeUInt32LE(N * 4, 40);
const q = (v) => Math.max(-32768, Math.min(32767, Math.round(v * 32767 + (rnd() + rnd()) * 0.5)));
for (let n = 0; n < N; n++) {
  out.writeInt16LE(q(L[n]), 44 + n * 4);
  out.writeInt16LE(q(R[n]), 46 + n * 4);
}
const file = new URL("../media/music.wav", import.meta.url);
writeFileSync(file, out);
console.log(`media/music.wav: ${END} s, ${loud.toFixed(1)} LUFS integrated, sample peak ${pk.toFixed(1)} dBFS, true peak ~${tp.toFixed(1)} dBTP`);
console.log(`limiter (last pass): at most ${(-20 * Math.log10(minGain)).toFixed(1)} dB, more than 1 dB during ${((100 * reduced) / N).toFixed(1)} % of the time`);
console.log(`cues: Jingle Bells at ${JB_START.toFixed(4)} s, bar ${BAR.toFixed(4)} s, last chord at ${JB_END.toFixed(4)} s, tag at ${TAG_AT} s, end ${END} s`);
writeFileSync(new URL("./music.json", import.meta.url), JSON.stringify({ jbStart: JB_START, bar: BAR, jbEnd: JB_END, tagAt: TAG_AT, end: END, lufs: +loud.toFixed(2), truePeak: +tp.toFixed(2) }) + "\n");
