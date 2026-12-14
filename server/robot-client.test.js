import { test, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";

const realFetch = globalThis.fetch;
let answer;
let audios;
let bodies;

beforeEach(() => {
  audios = [];
  bodies = [];
  globalThis.fetch = async (url, init) => {
    if (init?.body) bodies.push(JSON.parse(init.body));
    if (answer === "down") throw new Error("offline");
    return { ok: true, json: async () => (url === "/api/config" ? { robot: "live" } : answer) };
  };
  globalThis.Audio = class {
    constructor(url) {
      this.url = url;
      this.handlers = {};
      audios.push(this);
    }
    addEventListener(name, fn) {
      this.handlers[name] = fn;
    }
    play() {
      return Promise.resolve();
    }
    pause() {
      this.paused = true;
    }
  };
});
afterEach(() => {
  globalThis.fetch = realFetch;
  delete globalThis.Audio;
});

const load = () => import("../web/robot-client.js");

test("live: say resolves after durationMs", async () => {
  const { say } = await load();
  answer = { durationMs: 80, robot: "live", audioUrl: "/voices/x.wav" };
  const t = Date.now();
  await say("Bonjour");
  assert.ok(Date.now() - t >= 70);
  assert.equal(audios.length, 0);
});

test("mock: say plays audioUrl and resolves when it ends", async () => {
  const { say } = await load();
  answer = { durationMs: 60_000, robot: "mock", audioUrl: "/voices/x.wav" };
  const p = say("Bonjour");
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(audios[0].url, "/voices/x.wav");
  audios[0].handlers.ended();
  await p;
});

test("mock, no recording: say plays nothing and resolves after durationMs", async () => {
  const { say } = await load();
  answer = { durationMs: 80, robot: "mock", audioUrl: null };
  const t = Date.now();
  await say("Bonjour");
  assert.ok(Date.now() - t >= 70);
  assert.equal(audios.length, 0);
});

test("stop resolves a pending say", async () => {
  const { say, stop } = await load();
  answer = { durationMs: 60_000, robot: "live" };
  const p = say("Bonjour");
  await new Promise((r) => setTimeout(r, 20));
  await stop();
  await p;
});

test("server down: say still resolves, config says mock", async () => {
  const { say, getConfig, emote, prewarm } = await load();
  answer = "down";
  await say("Un"); // ~565 ms
  assert.deepEqual(await getConfig(), { robot: "mock" });
  await emote("laughing1");
  assert.equal((await prewarm(["a"])).ok, false);
});

test("say sends the caller's meta as it is, and nothing looked up from the text", async () => {
  const { say } = await load();
  answer = { durationMs: 5, robot: "live" };
  await say("Bravo !", { category: "mail_good", detail: "Trois sceaux", gesture: "yes1", other: "dropped" });
  await say("Bonjour");
  assert.deepEqual(bodies.map((b) => ({ ...b })), [
    { text: "Bravo !", category: "mail_good", detail: "Trois sceaux", gesture: "yes1" },
    { text: "Bonjour" },
  ]);
});
