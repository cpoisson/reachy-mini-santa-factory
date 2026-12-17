import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createApp } from "./app.js";
import { createBridge } from "./bridge.js";
import { createRobot } from "./robot.js";
import { createVoices, hashText } from "./voices.js";
import { makeWav, silent, startFakeRobot } from "./fixtures.js";

let dir;
before(async () => {
  dir = await mkdtemp(join(tmpdir(), "app-"));
  await mkdir(join(dir, "web"));
  await mkdir(join(dir, "content"));
  await writeFile(join(dir, "web", "index.html"), "<h1>x</h1>");
  await writeFile(join(dir, "web", "m.js"), "export {}");
  await writeFile(join(dir, "content", "emotions.json"), JSON.stringify({ moves: ["laughing1", "curious1"] }));
  await writeFile(join(dir, "content", "toys.json"), "{}");
});

// A temporary voices/ with a generated 500 ms WAV for each text: never a real sound file.
async function recordings(texts) {
  const voicesDir = await mkdtemp(join(dir, "voices-"));
  for (const text of texts) await writeFile(join(voicesDir, `${hashText(text)}.wav`), makeWav(500));
  return voicesDir;
}

// Boots the whole server against a fake robot (or none) and returns a tiny client.
// `recorded`: the texts that have a recording.
async function boot({ robotUrl, mode = "live", language, recorded = [] } = {}) {
  const robot = createRobot({ baseUrl: robotUrl ?? "http://127.0.0.1:1", timeoutMs: 300 });
  const voices = createVoices({ voicesDir: await recordings(recorded) });
  const bridge = createBridge({ robot, voices, mode, log: silent, probeEveryMs: 60_000 });
  const server = createApp({ bridge, voices, webDir: join(dir, "web"), contentDir: join(dir, "content"), language, log: silent });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const base = `http://127.0.0.1:${server.address().port}`;
  return {
    bridge,
    get: (p) => fetch(base + p),
    post: async (p, body) => {
      const res = await fetch(base + p, { method: "POST", body: typeof body === "string" || body === undefined ? body : JSON.stringify(body) });
      return { status: res.status, json: await res.json() };
    },
    close: () => new Promise((r) => (server.closeAllConnections(), server.close(r))),
  };
}

test("mock mode: config, say returns the recording's audioUrl, served at /voices/", async () => {
  const app = await boot({ mode: "mock", recorded: ["Bonjour"] });
  try {
    const cfg = await (await app.get("/api/config")).json();
    assert.deepEqual(cfg, { robot: "mock", voice: "recorded" });
    const { json } = await app.post("/api/say", { text: "Bonjour" });
    assert.equal(json.durationMs, 500);
    assert.equal(json.robot, "mock");
    assert.equal(json.audioUrl, `/voices/${hashText("Bonjour")}.wav`);
    const wav = await app.get(json.audioUrl);
    assert.equal(wav.status, 200);
    assert.equal(wav.headers.get("content-type"), "audio/wav");
    assert.equal((await wav.arrayBuffer()).byteLength, 16044);
    assert.deepEqual((await app.post("/api/emote", { move: "laughing1" })).json, { ok: true });
    assert.deepEqual((await app.post("/api/stop")).json, { ok: true });
    assert.deepEqual((await app.post("/api/prewarm", { texts: ["a", "Bonjour", "a"] })).json, { ok: true, count: 1 });
    assert.equal((await app.get(`/voices/${hashText("a")}.wav`)).status, 404);
  } finally {
    await app.close();
  }
});

test("no recording: silent, a guessed duration, nothing served", async () => {
  const app = await boot({ mode: "mock" });
  try {
    const { json } = await app.post("/api/say", { text: "Bonjour" });
    assert.deepEqual(json, { durationMs: 500 + "Bonjour".length * 65, audioUrl: null, robot: "mock" });
    const long = await app.post("/api/say", { text: "x".repeat(500) });
    assert.equal(long.json.durationMs, 8000);
    assert.equal((await app.get(`/voices/${hashText("Bonjour")}.wav`)).status, 404);
    assert.equal((await app.get("/tts/x.wav")).status, 404);
  } finally {
    await app.close();
  }
});

test("validation: bad text, unknown move, bad JSON, unknown route", async () => {
  const app = await boot({ mode: "mock" });
  try {
    assert.equal((await app.post("/api/say", { text: "" })).status, 400);
    assert.equal((await app.post("/api/say", {})).status, 400);
    assert.equal((await app.post("/api/emote", { move: "nope" })).status, 400);
    assert.equal((await app.post("/api/emote", {})).status, 400);
    assert.equal((await app.post("/api/prewarm", { texts: "x" })).status, 400);
    assert.equal((await app.post("/api/zzz", {})).status, 404);
    assert.equal((await app.post("/api/say", "{oops")).status, 400);
  } finally {
    await app.close();
  }
});

test("static files: MIME types, no-store, content/, traversal refused", async () => {
  const app = await boot({ mode: "mock" });
  try {
    const html = await app.get("/");
    assert.match(html.headers.get("content-type"), /text\/html/);
    assert.equal(html.headers.get("cache-control"), "no-store");
    assert.match((await app.get("/m.js")).headers.get("content-type"), /text\/javascript/);
    const json = await app.get("/content/toys.json");
    assert.match(json.headers.get("content-type"), /application\/json/);
    assert.equal((await app.get("/nope.js")).status, 404);
    assert.equal((await app.get("/content/..%2f..%2fpackage.json")).status, 404);
  } finally {
    await app.close();
  }
});

test("live mode: startup enables motors, wakes up, wobbling on", async () => {
  const fake = await startFakeRobot({ motors: "disabled" });
  const app = await boot({ robotUrl: fake.url });
  try {
    await app.bridge.start();
    await new Promise((r) => setTimeout(r, 50));
    assert.equal(app.bridge.robotState, "live");
    assert.equal(fake.state.motors, "enabled");
    assert.ok(fake.calls.includes("POST /api/move/play/wake_up"));
    assert.ok(fake.calls.includes("POST /api/media/wobbling/enable"));
    assert.ok(fake.calls.includes("GET /api/apps/current-app-status"));
    assert.deepEqual((await (await app.get("/api/config")).json()), { robot: "live", voice: "recorded" });
  } finally {
    await app.close();
    await fake.close();
  }
});

test("live mode: say uploads once, then only plays", async () => {
  const fake = await startFakeRobot();
  const app = await boot({ robotUrl: fake.url, recorded: ["Bonjour"] });
  try {
    const first = await app.post("/api/say", { text: "Bonjour" });
    assert.equal(first.json.robot, "live");
    assert.equal(first.json.durationMs, 500);
    const second = await app.post("/api/say", { text: "Bonjour" });
    assert.equal(second.json.robot, "live");
    const uploads = fake.calls.filter((c) => c.includes("sounds/upload"));
    const plays = fake.calls.filter((c) => c.includes("play_sound"));
    assert.equal(uploads.length, 1);
    assert.equal(plays.length, 2);
    assert.equal(fake.calls.filter((c) => c === "GET /api/media/sounds").length, 1);
    assert.equal(first.json.audioUrl, `/voices/${hashText("Bonjour")}.wav`);
  } finally {
    await app.close();
    await fake.close();
  }
});

test("live mode, no recording: the robot is left alone, the line takes a guessed duration", async () => {
  const fake = await startFakeRobot();
  const app = await boot({ robotUrl: fake.url });
  try {
    const out = await app.post("/api/say", { text: "Bonjour" });
    assert.deepEqual(out.json, { durationMs: 500 + "Bonjour".length * 65, audioUrl: null, robot: "live" });
    assert.deepEqual((await app.post("/api/prewarm", { texts: ["Bonjour", "Salut"] })).json, { ok: true, count: 0 });
    assert.equal(fake.calls.filter((c) => c.includes("sounds/upload") || c.includes("play_sound")).length, 0);
  } finally {
    await app.close();
    await fake.close();
  }
});

test("live mode: a sound lost by the robot is uploaded again", async () => {
  const fake = await startFakeRobot();
  const app = await boot({ robotUrl: fake.url, recorded: ["Bonjour"] });
  try {
    await app.post("/api/say", { text: "Bonjour" });
    fake.state.sounds.clear(); // robot rebooted
    const again = await app.post("/api/say", { text: "Bonjour" });
    assert.equal(again.json.robot, "live");
    assert.equal(fake.calls.filter((c) => c.includes("sounds/upload")).length, 2);
  } finally {
    await app.close();
    await fake.close();
  }
});

test("live mode: emote replaces a running move; stop silences everything", async () => {
  const fake = await startFakeRobot();
  const app = await boot({ robotUrl: fake.url });
  try {
    fake.state.running = [{ uuid: "old" }];
    assert.deepEqual((await app.post("/api/emote", { move: "laughing1" })).json, { ok: true });
    await new Promise((r) => setTimeout(r, 100));
    const stopAt = fake.calls.indexOf("POST /api/move/stop");
    const playAt = fake.calls.findIndex((c) => c.includes("recorded-move-dataset/pollen-robotics/reachy-mini-emotions-library/laughing1"));
    assert.ok(stopAt >= 0 && playAt > stopAt, fake.calls.join("\n"));
    assert.deepEqual((await app.post("/api/stop")).json, { ok: true });
    assert.ok(fake.calls.includes("POST /api/media/stop_sound"));
    assert.deepEqual(fake.state.running, []);
  } finally {
    await app.close();
    await fake.close();
  }
});

test("emote answers at once even when the robot is slow", async () => {
  const fake = await startFakeRobot({ moveDelayMs: 400 });
  const app = await boot({ robotUrl: fake.url });
  try {
    const t = Date.now();
    await app.post("/api/emote", { move: "curious1" });
    assert.ok(Date.now() - t < 200);
  } finally {
    await app.close();
    await fake.close();
  }
});

test("live mode: prewarm uploads the recordings to the robot without playing", async () => {
  const fake = await startFakeRobot();
  const app = await boot({ robotUrl: fake.url, recorded: ["un", "deux", "trois"] });
  try {
    const out = await app.post("/api/prewarm", { texts: ["un", "deux", "trois", "quatre"] });
    assert.deepEqual(out.json, { ok: true, count: 3 });
    assert.equal(fake.state.sounds.size, 3);
    assert.equal(fake.calls.filter((c) => c.includes("play_sound")).length, 0);
    await app.post("/api/say", { text: "un" });
    assert.equal(fake.calls.filter((c) => c.includes("sounds/upload")).length, 3);
  } finally {
    await app.close();
    await fake.close();
  }
});

test("unreachable robot: falls back to mock, never fails", async () => {
  const app = await boot({ robotUrl: "http://127.0.0.1:1", recorded: ["Bonjour"] });
  try {
    await app.bridge.start();
    assert.equal(app.bridge.robotState, "mock");
    const out = await app.post("/api/say", { text: "Bonjour" });
    assert.equal(out.status, 200);
    assert.equal(out.json.robot, "mock");
    assert.ok(out.json.audioUrl);
    assert.deepEqual((await app.post("/api/emote", { move: "laughing1" })).json, { ok: true });
    assert.deepEqual((await app.get("/api/config").then((r) => r.json())), { robot: "mock", voice: "recorded" });
  } finally {
    await app.close();
  }
});

test("robot dying mid-game: the call falls back, the next ones are mock", async () => {
  const fake = await startFakeRobot();
  const app = await boot({ robotUrl: fake.url, recorded: ["un", "deux"] });
  try {
    assert.equal((await app.post("/api/say", { text: "un" })).json.robot, "live");
    await fake.close();
    const out = await app.post("/api/say", { text: "deux" });
    assert.equal(out.json.robot, "mock");
    assert.equal((await app.get("/api/config").then((r) => r.json())).robot, "mock");
  } finally {
    await app.close();
  }
});

test("shutdown puts the robot to sleep", async () => {
  const fake = await startFakeRobot();
  const app = await boot({ robotUrl: fake.url });
  try {
    await app.bridge.start();
    await app.bridge.shutdown();
    assert.ok(fake.calls.includes("POST /api/move/play/goto_sleep"));
    assert.ok(fake.calls.includes("POST /api/media/wobbling/disable"));
  } finally {
    await app.close();
    await fake.close();
  }
});

test("language: config reports it, POST /api/lang switches to a pack found, refuses another", async () => {
  const switched = [];
  const language = { current: "fr", available: ["en", "fr"], async set(lang) { switched.push(lang); this.current = lang; } };
  const app = await boot({ mode: "mock", language });
  try {
    assert.deepEqual(await (await app.get("/api/config")).json(), { robot: "mock", voice: "recorded", lang: "fr", langs: ["en", "fr"] });
    assert.deepEqual(await app.post("/api/lang", { lang: "en" }), { status: 200, json: { lang: "en" } });
    assert.equal((await app.post("/api/lang", { lang: "xx" })).status, 400);
    assert.equal((await app.post("/api/lang", {})).status, 400);
    assert.deepEqual(switched, ["en"]);
  } finally {
    await app.close();
  }
});

test("head turn: the page's screen side goes with it, the server's SCREEN_SIDE otherwise; config tells it", async () => {
  const looks = [];
  const bridge = {
    robotState: "live",
    voice: "guide",
    screenSide: "right",
    look: (where, side) => (looks.push([where, side]), { ok: true }),
  };
  const server = createApp({ bridge, webDir: join(dir, "web"), contentDir: join(dir, "content"), log: silent });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const post = (body) => fetch(`${base}/api/look`, { method: "POST", body: JSON.stringify(body) }).then((r) => r.json());
  try {
    assert.deepEqual(await (await fetch(`${base}/api/config`)).json(), { robot: "live", voice: "guide", screenSide: "right" });
    await post({ where: "screen", screenSide: "left" });
    await post({ where: "away" });
    await post({ where: "front", screenSide: "up" });
    assert.deepEqual(await post({ where: "nowhere", screenSide: "left" }), { ok: false });
    assert.deepEqual(looks, [["screen", "left"], ["away", undefined], ["front", undefined]]);
  } finally {
    await new Promise((r) => (server.closeAllConnections(), server.close(r)));
  }
});

test("say: the category, detail and gesture of the page reach the bridge; an unknown move is dropped", async () => {
  const said = [];
  const bridge = { robotState: "mock", say: async (text, meta) => (said.push([text, meta]), { durationMs: 0 }) };
  const server = createApp({ bridge, webDir: join(dir, "web"), contentDir: join(dir, "content"), log: silent });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const post = (body) => fetch(`http://127.0.0.1:${server.address().port}/api/say`, { method: "POST", body: JSON.stringify(body) });
  try {
    await post({ text: "Bravo !", category: "mail_good", detail: "Trois sceaux", gesture: "laughing1" });
    await post({ text: "Hum.", category: 3, gesture: "toc-toc-toc" });
    assert.deepEqual(said, [
      ["Bravo !", { category: "mail_good", detail: "Trois sceaux", gesture: "laughing1" }],
      ["Hum.", { category: undefined, detail: undefined, gesture: undefined }],
    ]);
  } finally {
    server.closeAllConnections();
    await new Promise((r) => server.close(r));
  }
});

test("recorded voice with injected audio: a recorded WAV is served and timed, the speaker never runs", async () => {
  const voicesDir = join(dir, "voices-injected");
  await mkdir(voicesDir);
  await writeFile(join(voicesDir, `${hashText("Ho ho ho")}.wav`), makeWav(1200)); // generated here, never a sound file
  const voices = createVoices({ voicesDir });
  const bridge = createBridge({ robot: createRobot({ baseUrl: "http://127.0.0.1:1", timeoutMs: 100 }), voices, mode: "mock", log: silent });
  const server = createApp({ bridge, voices, webDir: join(dir, "web"), contentDir: join(dir, "content"), log: silent });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    const res = await fetch(`${base}/api/say`, { method: "POST", body: JSON.stringify({ text: "Ho ho ho" }) });
    const out = await res.json();
    assert.equal(out.robot, "mock");
    assert.equal(out.durationMs, 1200);
    const wav = await fetch(base + out.audioUrl);
    assert.equal((await wav.arrayBuffer()).byteLength, makeWav(1200).length);
  } finally {
    server.closeAllConnections();
    await new Promise((r) => server.close(r));
  }
});
