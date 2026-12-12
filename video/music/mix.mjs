// The promo's soundtrack, mixed offline to one WAV file (nothing is played): node music/mix.mjs
//
// - media/music.wav (music/render.mjs, run with the cut's TAG_AT and END: see below);
// - the duck choir, the game's own voices recorded by the capture next to the choir shot
//   (footage/en/choir-choir.wav and .json), laid so that its beats fall on the filmed beaks;
//   it sings alone, then goes down under Reachy's last line and out;
// - Reachy's lines (voice/out/<id>.wav, voice/render.py) at their cues (cut.mjs), the music
//   ducked under them.
// Output: media/soundtrack.wav, 48 kHz stereo 16-bit, -16 LUFS integrated (BS.1770, gated), true
// peak under -1.5 dBTP. Prints the loudness of the whole and of each part.
import { readFileSync, writeFileSync } from "node:fs";
import { VOICE, CHOIR_AT, CHOIR_SOUND, CARD_AT, END } from "../cut.mjs";
import { lufs, truePeak } from "./loud.mjs";

const SR = 48000;
const root = new URL("../", import.meta.url).pathname;
const N = Math.ceil(END * SR);

function readWav(file) {
  const b = readFileSync(file);
  let p = 12, fmt = null, data = null;
  while (p < b.length) {
    const id = b.toString("ascii", p, p + 4), len = b.readUInt32LE(p + 4);
    if (id === "fmt ") fmt = { ch: b.readUInt16LE(p + 10), sr: b.readUInt32LE(p + 12), bits: b.readUInt16LE(p + 22) };
    if (id === "data") data = [p + 8, len];
    p += 8 + len + (len & 1);
  }
  if (!fmt || fmt.bits !== 16) throw new Error(`${file}: 16-bit PCM WAV expected`);
  const n = data[1] / 2 / fmt.ch, chans = [...Array(fmt.ch)].map(() => new Float32Array(n));
  for (let i = 0; i < n; i++) for (let c = 0; c < fmt.ch; c++) chans[c][i] = b.readInt16LE(data[0] + (i * fmt.ch + c) * 2) / 32768;
  return { sr: fmt.sr, chans };
}
// to 48 kHz, by windowed-sinc interpolation (the voices and the choir are at 24 kHz)
function resample(x, from) {
  if (from === SR) return x;
  const r = SR / from, n = Math.floor(x.length * r), y = new Float32Array(n), taps = 16;
  for (let i = 0; i < n; i++) {
    const t = i / r, i0 = Math.floor(t);
    let s = 0;
    for (let k = i0 - taps + 1; k <= i0 + taps; k++) {
      if (k < 0 || k >= x.length) continue;
      const d = t - k;
      const w = 0.5 + 0.5 * Math.cos((Math.PI * d) / taps);
      s += x[k] * (d === 0 ? 1 : Math.sin(Math.PI * d) / (Math.PI * d)) * w;
    }
    y[i] = s;
  }
  return y;
}
const db = (x) => 10 ** (x / 20);

// ---- the music ----
const music = readWav(`${root}media/music.wav`);
if (music.sr !== SR) throw new Error("music.wav is 48 kHz");
const mL = new Float32Array(N), mR = new Float32Array(N);
mL.set(music.chans[0].subarray(0, N));
mR.set(music.chans[1].subarray(0, N));

// ---- the voice: every line at its cue, a little louder than the music ----
const vo = new Float32Array(N);
for (const v of VOICE) {
  const w = readWav(`${root}voice/out/${v.id}.wav`);
  const x = resample(w.chans[0], w.sr);
  // each line levelled to the same loudness first, so no take sits quieter than the others
  const g = db(-16 - lufs(x, x, SR));
  for (let i = 0; i < x.length; i++) x[i] *= g;
  const i0 = Math.round(v.at * SR);
  for (let i = 0; i < x.length && i0 + i < N; i++) vo[i0 + i] += x[i];
}
// the voice to -16.5 LUFS on its own (counting only where it speaks), then the music ducked by
// 8 dB under it, with a short attack and a slow release
const vLoud = lufs(vo, vo, SR);
const vGain = db(-16.5 - vLoud);
for (let i = 0; i < N; i++) vo[i] *= vGain;
const duck = new Float32Array(N);
{
  const att = Math.exp(-1 / (0.06 * SR)), rel = Math.exp(-1 / (0.35 * SR)), win = Math.round(0.02 * SR);
  let env = 0, acc = 0;
  for (let i = 0; i < N; i++) {
    acc += vo[i] * vo[i] - (i >= win ? vo[i - win] * vo[i - win] : 0);
    const on = Math.sqrt(Math.max(0, acc) / win) > 0.01 ? 1 : 0;
    env = on > env ? on + (env - on) * att : on + (env - on) * rel;
    duck[i] = env;
  }
}
for (let i = 0; i < N; i++) {
  const g = 1 - (1 - db(-8)) * duck[i];
  mL[i] *= g;
  mR[i] *= g;
}

// ---- the choir: sample 0 is its first beat; its pieces laid as the film is cut (cut.mjs) ----
const ch = readWav(`${root}footage/en/choir-choir.wav`);
const cx = resample(ch.chans[0], ch.sr);
const cL = new Float32Array(N), cR = new Float32Array(N);
const XF = Math.round(0.03 * SR); // a short crossfade at each splice
for (const [g0, g1, c0] of CHOIR_SOUND) {
  const j0 = Math.round(g0 * SR), j1 = Math.min(N, Math.round(g1 * SR) + XF);
  for (let j = j0 - XF; j < j1; j++) {
    const i = Math.round((c0 + (j - j0) / SR) * SR);
    if (j < 0 || i < 0 || i >= cx.length) continue;
    const g = j / SR;
    const xf = Math.min(1, (j - (j0 - XF)) / XF, j1 < N ? (j1 - j) / XF : 1);
    // full while it sings alone; down 9 dB under his last line, then out
    const k = g < CARD_AT + 0.3 ? 1 : g < CARD_AT + 0.8 ? 1 - (1 - db(-9)) * ((g - CARD_AT - 0.3) / 0.5) : db(-9) * Math.max(0, 1 - (g - CARD_AT - 0.8) / 2.2);
    cL[j] += cx[i] * k * xf * 0.98;
    cR[j] += cx[i] * k * xf;
  }
}
// the choir as loud as the music (-16 LUFS where it sings alone)
const span = [Math.round(CHOIR_AT * SR), Math.round(CARD_AT * SR)];
const cLoud = lufs(cL.subarray(...span), cR.subarray(...span), SR);
const cGain = db(-16 - cLoud);

// ---- the mix, its loudness, a gentle limiter ----
const L = new Float32Array(N), R = new Float32Array(N);
for (let i = 0; i < N; i++) {
  L[i] = mL[i] + vo[i] + cL[i] * cGain;
  R[i] = mR[i] + vo[i] + cR[i] * cGain;
}
const CEIL = db(-2);
function limit() {
  const look = Math.round(0.005 * SR), rel = Math.exp(-1 / (0.12 * SR));
  const need = new Float32Array(N);
  for (let n = 0; n < N; n++) need[n] = Math.min(1, CEIL / Math.max(1e-9, Math.abs(L[n]), Math.abs(R[n])));
  let g = 1, most = 1;
  for (let n = 0; n < N; n++) {
    let m = 1;
    for (let k = 0; k <= look && n + k < N; k += 4) m = Math.min(m, need[n + k]);
    g = m < g ? m : m - (m - g) * rel;
    most = Math.min(most, g);
    L[n] *= g;
    R[n] *= g;
  }
  return most;
}
let most = 1;
for (let pass = 0; pass < 3; pass++) {
  const gain = db(-16 - lufs(L, R, SR));
  for (let n = 0; n < N; n++) {
    L[n] *= gain;
    R[n] *= gain;
  }
  most = limit();
}
// a short fade out at the very end
for (let n = Math.round((END - 0.6) * SR); n < N; n++) {
  const k = Math.max(0, (N - n) / (0.6 * SR));
  L[n] *= k;
  R[n] *= k;
}
const tp = 20 * Math.log10(Math.max(truePeak(L), truePeak(R)));
if (tp > -1.5) throw new Error(`true peak ${tp.toFixed(2)} dBTP above -1.5`);

const out = Buffer.alloc(44 + N * 4);
out.write("RIFF", 0); out.writeUInt32LE(36 + N * 4, 4); out.write("WAVE", 8);
out.write("fmt ", 12); out.writeUInt32LE(16, 16); out.writeUInt16LE(1, 20); out.writeUInt16LE(2, 22);
out.writeUInt32LE(SR, 24); out.writeUInt32LE(SR * 4, 28); out.writeUInt16LE(4, 32); out.writeUInt16LE(16, 34);
out.write("data", 36); out.writeUInt32LE(N * 4, 40);
let seed = 7;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296) * 2 - 1;
const q = (v) => Math.max(-32768, Math.min(32767, Math.round(v * 32767 + (rnd() + rnd()) * 0.5)));
for (let n = 0; n < N; n++) {
  out.writeInt16LE(q(L[n]), 44 + n * 4);
  out.writeInt16LE(q(R[n]), 46 + n * 4);
}
writeFileSync(`${root}media/soundtrack.wav`, out);

const part = (a, b) => lufs(L.subarray(Math.round(a * SR), Math.round(b * SR)), R.subarray(Math.round(a * SR), Math.round(b * SR)), SR);
console.log(`media/soundtrack.wav: ${END.toFixed(2)} s, ${lufs(L, R, SR).toFixed(1)} LUFS integrated, true peak ~${tp.toFixed(1)} dBTP, limiter at most ${(-20 * Math.log10(most)).toFixed(1)} dB`);
console.log(`voice alone ${vLoud.toFixed(1)} LUFS before gain; choir alone ${cLoud.toFixed(1)} LUFS before gain (${(20 * Math.log10(cGain)).toFixed(1)} dB)`);
console.log(`parts: opening ${part(0, 5.4).toFixed(1)}, game ${part(5.4, 45).toFixed(1)}, choir ${part(CHOIR_AT, CARD_AT).toFixed(1)}, end card ${part(CARD_AT, END).toFixed(1)} LUFS`);
for (const v of VOICE) {
  const w = readWav(`${root}voice/out/${v.id}.wav`);
  const d = w.chans[0].length / w.sr;
  const vs = lufs(vo.subarray(Math.round(v.at * SR), Math.round((v.at + d) * SR)), vo.subarray(Math.round(v.at * SR), Math.round((v.at + d) * SR)), SR);
  const ms = lufs(mL.subarray(Math.round(v.at * SR), Math.round((v.at + d) * SR)), mR.subarray(Math.round(v.at * SR), Math.round((v.at + d) * SR)), SR);
  console.log(`  ${v.id.padEnd(8)} at ${v.at.toFixed(2)} s: voice ${vs.toFixed(1)}, music under it ${Number.isFinite(ms) ? ms.toFixed(1) : "silent"} (before the final gain)`);
}
