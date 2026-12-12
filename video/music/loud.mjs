// Loudness (ITU-R BS.1770-4: K-weighting at 48 kHz, 400 ms blocks, absolute and relative gates)
// and a true-peak estimate (4x oversampling), for music/mix.mjs.
function biquad(x, [b0, b1, b2, a1, a2]) {
  const y = new Float32Array(x.length);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let n = 0; n < x.length; n++) {
    const v = b0 * x[n] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1; x1 = x[n]; y2 = y1; y1 = v; y[n] = v;
  }
  return y;
}
const SHELF = [1.53512485958697, -2.69169618940638, 1.19839281085285, -1.69065929318241, 0.73248077421585];
const HP = [1.0, -2.0, 1.0, -1.99004745483398, 0.99007225036621];
const kWeight = (x) => biquad(biquad(x, SHELF), HP);

/** Integrated loudness of a stereo signal at 48 kHz, in LUFS (-Infinity when silent). */
export function lufs(l, r, sr = 48000) {
  if (sr !== 48000) throw new Error("lufs: 48 kHz only");
  const kl = kWeight(l), kr = kWeight(r);
  const blk = Math.round(0.4 * sr), hop = Math.round(0.1 * sr);
  const z = [];
  for (let s = 0; s + blk <= l.length; s += hop) {
    let a = 0;
    for (let n = s; n < s + blk; n++) a += kl[n] * kl[n] + kr[n] * kr[n];
    z.push(a / blk);
  }
  const L_ = (m) => -0.691 + 10 * Math.log10(m);
  const abs = z.filter((m) => L_(m) > -70);
  if (!abs.length) return -Infinity;
  const mean = (a) => a.reduce((s, v) => s + v, 0) / a.length;
  const rel = L_(mean(abs)) - 10;
  return L_(mean(abs.filter((m) => L_(m) > rel)));
}

/** The highest sample, estimated between samples too (4x, windowed sinc). */
export function truePeak(x) {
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
        s += x[i] * (Math.sin(Math.PI * d) / (Math.PI * d)) * (0.5 + 0.5 * Math.cos((Math.PI * d) / taps));
      }
      peak = Math.max(peak, Math.abs(s));
    }
  }
  return peak;
}
