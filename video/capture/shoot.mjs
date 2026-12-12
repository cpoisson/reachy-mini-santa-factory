// Films the shots of the promo from the running game (web/demo.html on the game's own server, muted,
// virtual clock): node capture/shoot.mjs [shot ...] [--lang en|fr] [--probe]
//
// Start the game first, from the repository root: ROBOT=mock PORT=4344 node server/index.js
// Each shot is a fresh page: the factory is put in a state (setup, not filmed), then the actions
// are played on the virtual clock and every frame is filmed at 30 fps into
// footage/<lang>/<shot>.mp4 (H.264, near lossless); the game's texts come from content/<lang>/
// (English by default). A shot with `speed: 2` is filmed at twice the game's pace. --probe writes
// a contact sheet instead (probe/<shot>.jpg: one frame every 0.25 s of film, four per row).
import { spawn } from "node:child_process";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { openPage } from "./cdp.mjs";
import { SHOTS } from "./shots.mjs";

const URL_ = process.env.GAME_URL ?? "http://localhost:4344/demo.html?mute=1";
const BOOT = readFileSync(new URL("./boot.js", import.meta.url), "utf8");
const FPS = 30;
const STEP = 1000 / FPS;
const root = new URL("../", import.meta.url).pathname;
const args = process.argv.slice(2);
const probe = args.includes("--probe");
const langAt = args.indexOf("--lang");
const lang = langAt >= 0 ? args[langAt + 1] : "en";
if (!/^[a-z]{2}$/.test(lang)) throw new Error("--lang takes a language of content/, like en or fr");
const names = args.filter((a, i) => !a.startsWith("--") && (langAt < 0 || i !== langAt + 1));
const todo = names.length ? SHOTS.filter((s) => names.includes(s.name)) : SHOTS;
if (!todo.length) throw new Error(`no shot named ${names.join(", ")}`);
mkdirSync(`${root}footage/${lang}`, { recursive: true });
mkdirSync(`${root}probe`, { recursive: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Runs [ms, js] steps on the virtual clock for `length` ms; calls onFrame after every frame.
// `speed` game milliseconds pass for each millisecond of film (step times are in game time).
async function play(page, steps, length, onFrame, speed = 1) {
  const queue = [...steps].sort((a, b) => a[0] - b[0]);
  const frames = Math.round(length / STEP / speed);
  for (let i = 0; i < frames; i++) {
    const t = i * STEP * speed;
    while (queue.length && queue[0][0] <= t + 1e-6) await page.eval(`void (${queue.shift()[1]})`);
    await page.advance(STEP * speed);
    if (onFrame) await onFrame(i);
  }
  for (const [, js] of queue) await page.eval(`void (${js})`);
}

const page = await openPage();
try {
  for (const shot of todo) {
    const t0 = Date.now();
    await page.goto(URL_);
    for (let i = 0; i < 100 && !(await page.eval("!!window.factory")); i++) await sleep(100);
    await page.eval(`window.__PROMO_LANG = "${lang}"`);
    await page.eval(BOOT);
    for (let i = 0; i < 100 && !(await page.eval("!!window.SHOT")); i++) await sleep(100);
    await sleep(800); // the models (GLB) load on the real clock
    await page.advance(300);
    await play(page, shot.setup ?? [], shot.setupMs ?? 0);
    const frames = Math.round(shot.ms / STEP / (shot.speed ?? 1));
    const filmMs0 = await page.eval("performance.now()");
    if (probe) {
      const dir = `${root}probe/${shot.name}`;
      rmSync(dir, { recursive: true, force: true });
      mkdirSync(dir, { recursive: true });
      let n = 0;
      await play(page, shot.actions ?? [], shot.ms, async (i) => {
        if ((i + 1) % 8 === 0) await page.shot(`${dir}/${String(n++).padStart(3, "0")}.jpg`, { format: "jpeg", quality: 70 });
      }, shot.speed);
      await run("ffmpeg", ["-v", "error", "-y", "-framerate", "1", "-i", `${dir}/%03d.jpg`, "-vf", "scale=480:-1,tile=4x" + Math.ceil(n / 4), "-frames:v", "1", `${root}probe/${shot.name}.jpg`]);
    } else {
      const out = `${root}footage/${lang}/${shot.name}.mp4`;
      const ff = spawn("ffmpeg", ["-v", "error", "-y", "-f", "image2pipe", "-framerate", String(FPS), "-c:v", "mjpeg", "-i", "-",
        "-c:v", "libx264", "-preset", "slow", "-crf", "12", "-pix_fmt", "yuv420p", "-color_primaries", "bt709", "-color_trc", "bt709", "-colorspace", "bt709", out], { stdio: ["pipe", "inherit", "inherit"] });
      const done = new Promise((r) => ff.on("exit", r));
      await play(page, shot.actions ?? [], shot.ms, async () => {
        const r = await page.send("Page.captureScreenshot", { format: "jpeg", quality: 96 });
        if (!ff.stdin.write(Buffer.from(r.data, "base64"))) await new Promise((r2) => ff.stdin.once("drain", r2));
      }, shot.speed);
      ff.stdin.end();
      await done;
      // a choir sang in the shot: its voices (never played) to footage/<lang>/<shot>-choir.wav,
      // and where its first beat falls in the film
      const c = await page.eval("window.__CHOIR ?? null");
      if (c && c.length) {
        const chunks = [];
        for (let i = 0; i < c.length; i += 200000) {
          chunks.push(Buffer.from(await page.eval(`(() => { const s = window.__CHOIR_SAMPLES.subarray(${i}, ${i + 200000}); const u = new Uint8Array(s.buffer, s.byteOffset, s.byteLength); let b = ""; for (let k = 0; k < u.length; k += 8192) b += String.fromCharCode(...u.subarray(k, k + 8192)); return btoa(b); })()`), "base64"));
        }
        const f32 = new Float32Array(Buffer.concat(chunks).buffer.slice(0));
        writeFileSync(`${root}footage/${lang}/${shot.name}-choir.wav`, wav16(f32, c.sampleRate));
        const firstBeatS = (c.firstBeatMs - filmMs0) / 1000 / (shot.speed ?? 1);
        writeFileSync(`${root}footage/${lang}/${shot.name}-choir.json`, JSON.stringify({ firstBeatS, sampleRate: c.sampleRate, seconds: c.length / c.sampleRate }) + "\n");
        console.log(`${shot.name}: choir voices saved, first beat at ${firstBeatS.toFixed(3)} s of film`);
      }
    }
    console.log(`${shot.name}: ${frames} frames in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  }
  if (page.logs.length) console.log("page warnings:\n" + [...new Set(page.logs)].slice(0, 20).join("\n"));
} finally {
  await page.close();
}

// mono 16-bit PCM WAV
function wav16(f32, sr) {
  const b = Buffer.alloc(44 + f32.length * 2);
  b.write("RIFF", 0); b.writeUInt32LE(36 + f32.length * 2, 4); b.write("WAVEfmt ", 8);
  b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(sr, 24);
  b.writeUInt32LE(sr * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write("data", 36); b.writeUInt32LE(f32.length * 2, 40);
  for (let i = 0; i < f32.length; i++) b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, f32[i])) * 32767), 44 + i * 2);
  return b;
}
function run(cmd, a) {
  return new Promise((resolve, reject) => spawn(cmd, a, { stdio: "inherit" }).on("exit", (c) => (c ? reject(new Error(`${cmd} ${c}`)) : resolve())));
}
