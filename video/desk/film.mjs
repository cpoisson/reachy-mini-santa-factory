// Films the desk scenes of the promo (cut.mjs: wake, push1, react, proud, watch, card) frame by
// frame in headless Chrome, muted, at 1920x1080 and 30 fps, into footage/en/desk-<name>.mp4:
//   node desk/film.mjs [name ...]          (from video/, after capture/shoot.mjs and voice/render.py)
// Each frame sets the camera, the room's lights, the TV's picture (a frame of the game's own
// footage, footage/en/<shot>.mp4) and Reachy's pose, then renders (desk.js, window.deskFrame).
// Reachy is animated here by hand: the model only has its joints (yaw_body, the antennas), the head
// is turned, nodded and tilted about its own middle. His antennas wiggle with the loudness of his
// line (voice/out/<id>.wav, read, never played), spring up when he is proud, droop at an incident.
import { createServer } from "node:http";
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync } from "node:fs";
import { extname, join, normalize } from "node:path";
import { openPage } from "../capture/cdp.mjs";
import { SCENES, TV, VOICE, FPS } from "../cut.mjs";

const here = new URL("./", import.meta.url).pathname;
const video = normalize(join(here, ".."));
const repo = normalize(join(here, "../.."));
const footage = `${video}/footage/en`;

// ---- the TV's frames: every frame of the shots the TV shows, as JPEG files ----
const tvShots = [...new Set(Object.values(TV).map((t) => t.shot))];
for (const s of tvShots) {
  const dir = `${here}frames/tv/${s}`;
  if (existsSync(dir) && readdirSync(dir).length) continue;
  mkdirSync(dir, { recursive: true });
  const r = spawnSync("ffmpeg", ["-v", "error", "-i", `${footage}/${s}.mp4`, "-q:v", "3", `${dir}/%05d.jpg`], { stdio: "inherit" });
  if (r.status) throw new Error(`ffmpeg on ${s}.mp4`);
}
const tvCount = Object.fromEntries(tvShots.map((s) => [s, readdirSync(`${here}frames/tv/${s}`).length]));
const tvUrl = (shot, sec) => {
  const i = Math.min(tvCount[shot], Math.max(1, Math.round(sec * FPS) + 1));
  return `/video/desk/frames/tv/${shot}/${String(i).padStart(5, "0")}.jpg`;
};

// ---- his voice's loudness, frame by frame (0..1 per line, smoothed) ----
function envelope(file) {
  const b = readFileSync(file);
  const sr = b.readUInt32LE(24), n = (b.length - 44) / 2, per = sr / FPS;
  const out = [];
  for (let f = 0; f * per < n; f++) {
    let a = 0;
    const i0 = Math.floor(f * per), i1 = Math.min(n, Math.floor((f + 1) * per));
    for (let i = i0; i < i1; i++) a += (b.readInt16LE(44 + i * 2) / 32768) ** 2;
    out.push(Math.sqrt(a / Math.max(1, i1 - i0)));
  }
  const max = Math.max(...out) || 1;
  let s = 0;
  return out.map((v) => (s += (v / max - s) * 0.45));
}
const voices = VOICE.filter((v) => existsSync(`${video}/voice/out/${v.id}.wav`)).map((v) => ({ ...v, env: envelope(`${video}/voice/out/${v.id}.wav`) }));
const speaking = (g) => {
  let e = 0;
  for (const v of voices) {
    const f = Math.round((g - v.at) * FPS);
    if (f >= 0 && f < v.env.length) e = Math.max(e, v.env[f]);
  }
  return e;
};

// ---- small motion helpers ----
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ramp = (t, a, b) => clamp((t - a) / (b - a));
const smooth = (t, a, b) => { const k = ramp(t, a, b); return k * k * (3 - 2 * k); };
const lerp = (a, b, k) => a + (b - a) * k;
const lerp3 = (a, b, k) => a.map((x, i) => lerp(x, b[i], k));
// a damped spring from 0 to 1 starting at `a` (overshoots, settles)
const spring = (t, a, freq = 2.4, damp = 4.5) => (t < a ? 0 : 1 - Math.exp(-damp * (t - a)) * Math.cos(2 * Math.PI * freq * (t - a)));

const WIDE = { pos: [-0.05, 0.34, 1.58], look: [0.0, 0.25, -0.25], fov: 34 };
const CLOSE = { pos: [-0.06, 0.32, 0.9], look: [-0.3, 0.14, 0.15], fov: 33 };
const SHOULDER = { pos: [-0.78, 0.44, 0.78], look: [0.22, 0.24, -0.38], fov: 34 };
let TVCAM = null; // the camera at the end of a push: the screen fills the frame (from DESK_INFO)
const cam = (c) => [...c.pos, ...c.look, c.fov];
const camMix = (a, b, k) => [...lerp3(a.pos, b.pos, k), ...lerp3(a.look, b.look, k), lerp(a.fov, b.fov, k)];

// his resting bearing: head up, antennas raised a little from the model's splay, the head risen
// a few millimetres out of the body; a proud, cheerful foreman, never sagging
const REST = { nod: -0.16, tilt: 0.06, ant: -0.1, lift: 0.004 };
// always alive: the antennas sway on their own, the head bobs and rocks a little
function idle(g, p) {
  const s = (f, ph = 0) => Math.sin(2 * Math.PI * f * g + ph);
  return {
    ...p,
    antL: (p.antL ?? REST.ant) + 0.06 * s(0.9) + 0.025 * s(2.3, 0.4),
    antR: (p.antR ?? REST.ant) + 0.06 * s(0.9, 1.7) + 0.025 * s(2.1, 2.9),
    tilt: (p.tilt ?? REST.tilt) + 0.025 * s(0.5, 0.8),
    nod: (p.nod ?? REST.nod) + 0.012 * s(0.7, 2.1),
    lift: p.lift ?? REST.lift,
  };
}
// his antennas and head while he speaks: the antennas wiggle with the voice, the head bobs a little
function talk(g, p) {
  const e = speaking(g);
  const w = 2 * Math.PI * 3.1 * g;
  p = idle(g, p);
  return { ...p, antL: p.antL + 0.16 * e * Math.sin(w), antR: p.antR + 0.16 * e * Math.sin(w + 2.2), nod: p.nod + 0.035 * e * Math.sin(2 * Math.PI * 1.9 * g) };
}
const LOOK_CAM = -0.2, LOOK_TV = 0.42; // the body's yaw: towards the camera, towards the TV

// the TV's picture at global second g, for a desk scene
function tvAt(name, g, scene) {
  const t = TV[name];
  if (!t) return null;
  if (t.still != null) return tvUrl(t.shot, t.still);
  if (t.from != null && g < t.from) return null;
  if (t.follow) {
    const next = SCENES.find((s) => s.name === t.follow);
    return tvUrl(t.shot, Math.max(0, next.src - (next.at - g)));
  }
  if (t.from != null && g < t.from) return null;
  return tvUrl(t.shot, t.src + (g - scene.at) - (t.from ?? 0));
}

// ---- the scenes: a frame's state from the global second g ----
const STATES = {
  wake(g, s) {
    const room = 0.07 + 0.93 * smooth(g, 0.35, 1.7);
    // he wakes with a start: the head pops up on a spring, the antennas spring up after it
    const up = clamp(spring(g, 0.95, 2.2, 5), 0, 1.25);
    const ant = lerp(0.95, REST.ant, clamp(spring(g, 1.1, 2.6, 5), -0.3, 1.35));
    let p = { yaw: lerp(LOOK_CAM + 0.15, LOOK_CAM, clamp(up)), nod: lerp(0.42, REST.nod, up), tilt: lerp(0.18, REST.tilt, clamp(up)), antL: ant, antR: ant, lift: REST.lift * clamp(up) };
    p = talk(g, p);
    p.yaw = lerp(p.yaw, LOOK_TV, smooth(g, s.end - 0.55, s.end));
    const c = camMix({ ...WIDE, pos: [WIDE.pos[0] - 0.02, WIDE.pos[1] + 0.02, WIDE.pos[2] + 0.12] }, WIDE, smooth(g, 0, s.end));
    return { cam: c, room, tv: tvAt("wake", g, s), tvGlow: smooth(g, 1.3, 1.6), reachy: p };
  },
  push1(g, s) {
    const k = smooth(g, s.at, s.end);
    return { cam: camMix(WIDE, TVCAM, k * k), room: 1, tv: tvAt("push1", g, s), reachy: talk(g, { yaw: LOOK_TV }) };
  },
  react(g, s) {
    const t = g - s.at;
    // the crash on the TV: the antennas droop, the head tilts; then an aside to the camera
    // a quick wince, then they spring back up, a little past their rest
    const droop = t < 0.8 ? smooth(t, 0.0, 0.2) : 1 - spring(t, 0.8, 2.4, 5);
    const turn = smooth(t, 0.4, 0.75);
    const ant = REST.ant + 0.8 * droop;
    const p = { yaw: lerp(LOOK_TV, LOOK_CAM, turn), nod: lerp(0.08, REST.nod, turn), tilt: REST.tilt + 0.14 * clamp(droop), antL: ant, antR: ant };
    const c = camMix(CLOSE, { ...CLOSE, pos: [CLOSE.pos[0] + 0.01, CLOSE.pos[1] - 0.01, CLOSE.pos[2] - 0.08] }, smooth(g, s.at, s.end));
    return { cam: c, room: 1, tv: tvAt("react", g, s), reachy: talk(g, p) };
  },
  proud(g, s) {
    const t = g - s.at;
    // proud: the antennas spring up straight, the head rises, a nod of approval
    const sp = spring(t, 0.1, 2.2, 4);
    const nod = Math.sin(clamp((t - 0.4) / 0.4) * Math.PI) * 0.14;
    const p = { yaw: lerp(LOOK_TV, LOOK_CAM, smooth(t, 0, 0.3)), nod: REST.nod - 0.04 + nod, tilt: 0.02, antL: REST.ant - 0.14 * sp, antR: REST.ant - 0.14 * sp, lift: REST.lift + 0.005 * smooth(t, 0.05, 0.3) };
    const c = camMix({ ...CLOSE, pos: [CLOSE.pos[0], CLOSE.pos[1] + 0.01, CLOSE.pos[2] - 0.04] }, { ...CLOSE, pos: [CLOSE.pos[0] - 0.02, CLOSE.pos[1] + 0.01, CLOSE.pos[2] - 0.12] }, smooth(g, s.at, s.end));
    return { cam: c, room: 1, tv: tvAt("proud", g, s), reachy: talk(g, p) };
  },
  watch(g, s) {
    const t = g - s.at, len = s.end - s.at, pushAt = len - 1.05;
    // over his shoulder: he turns to the TV, leans in, the antennas forward; then into the screen
    const p = { yaw: lerp(LOOK_CAM, LOOK_TV + 0.12, smooth(t, 0.1, 0.5)), nod: REST.nod + 0.06, tilt: 0.02, antL: REST.ant - 0.12 * spring(t, 0.5, 2.4, 5), antR: REST.ant - 0.12 * spring(t, 0.5, 2.4, 5) };
    const drift = { ...SHOULDER, pos: [SHOULDER.pos[0] + 0.05, SHOULDER.pos[1] - 0.01, SHOULDER.pos[2] - 0.06] };
    const c0 = camMix(SHOULDER, drift, smooth(t, 0, pushAt));
    const k = smooth(t, pushAt, len);
    return { cam: camMix({ pos: c0.slice(0, 3), look: c0.slice(3, 6), fov: c0[6] }, TVCAM, k * k), room: 1, tv: tvAt("watch", g, s), reachy: talk(g, p) };
  },
  card(g, s) {
    const t = g - s.at;
    // beside the TV, the choir still singing on it; he turns to us and his antennas dance
    const dance = smooth(t, 0.6, 1.0) * (1 - smooth(t, 3.8, 4.6));
    const w = 2 * Math.PI * 1.8 * t;
    const p = { yaw: lerp(LOOK_TV, LOOK_CAM, smooth(t, 0.1, 0.45)), nod: REST.nod, tilt: REST.tilt + 0.06 * Math.sin(w / 2) * dance, antL: REST.ant + 0.2 * dance * Math.sin(w), antR: REST.ant + 0.2 * dance * Math.sin(w + Math.PI) };
    const c = camMix({ ...WIDE, pos: [WIDE.pos[0] + 0.02, WIDE.pos[1], WIDE.pos[2] - 0.08] }, { ...WIDE, pos: [WIDE.pos[0] + 0.02, WIDE.pos[1] + 0.02, WIDE.pos[2] + 0.06] }, smooth(t, 0, s.end - s.at));
    return { cam: c, room: 1, tv: tvAt("card", g, s), reachy: talk(g, p) };
  },
};

// ---- serve the repository, film ----
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".png": "image/png", ".jpg": "image/jpeg", ".glb": "model/gltf-binary", ".json": "application/json" };
const server = createServer((req, res) => {
  const path = normalize(join(repo, decodeURIComponent(new URL(req.url, "http://x").pathname)));
  if (!path.startsWith(repo) || !existsSync(path)) return res.writeHead(404).end();
  res.writeHead(200, { "content-type": TYPES[extname(path)] ?? "application/octet-stream" }).end(readFileSync(path));
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const port = server.address().port;
const names = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const todo = SCENES.filter((s) => s.desk && (!names.length || names.includes(s.name)));
const page = await openPage({ port: Number(process.env.CDP_PORT) || 9335 });
try {
  await page.goto(`http://127.0.0.1:${port}/video/desk/index.html?shot=wide`);
  for (let i = 0; i < 100 && !(await page.eval("!!window.deskReady")); i++) await new Promise((r) => setTimeout(r, 100));
  const info = await page.eval("window.deskReady");
  // the push's end: on the screen's axis, at the distance where 97 % of its width fills the frame
  const { center: c, normal: n, w } = info.tv;
  const fov = 34, d = (w * 0.97) / 2 / (Math.tan((fov * Math.PI) / 360) * (16 / 9));
  TVCAM = { pos: c.map((x, i) => x + n[i] * d), look: c, fov };
  for (const s of todo) {
    const t0 = Date.now();
    const out = `${footage}/desk-${s.name}.mp4`;
    const ff = spawn("ffmpeg", ["-v", "error", "-y", "-f", "image2pipe", "-framerate", String(FPS), "-c:v", "mjpeg", "-i", "-",
      "-c:v", "libx264", "-preset", "slow", "-crf", "12", "-pix_fmt", "yuv420p", "-color_primaries", "bt709", "-color_trc", "bt709", "-colorspace", "bt709", out], { stdio: ["pipe", "inherit", "inherit"] });
    const done = new Promise((r) => ff.on("exit", r));
    const frames = Math.round((s.end - s.at) * FPS) + 1; // one more: the edit never runs short
    for (let i = 0; i < frames; i++) {
      const g = s.at + i / FPS;
      const st = { ...STATES[s.name](g, s), snow: g };
      await page.eval(`window.deskFrame(${JSON.stringify(st)})`);
      const r = await page.send("Page.captureScreenshot", { format: "jpeg", quality: 95 });
      if (!ff.stdin.write(Buffer.from(r.data, "base64"))) await new Promise((r2) => ff.stdin.once("drain", r2));
    }
    ff.stdin.end();
    await done;
    console.log(`desk-${s.name}: ${frames} frames in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  }
  if (page.logs.length) console.log("page warnings:\n" + [...new Set(page.logs)].slice(0, 20).join("\n"));
} finally {
  await page.close();
  server.close();
}
