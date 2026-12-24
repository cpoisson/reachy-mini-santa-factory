// The page inside the Reachy Mini app: web/robot-rpc.js and web/robot-mode.js against a fake /rpc.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { categories, fr, instructions, greeting } from "./fixtures/guide.js";
import { fakeApp } from "./fake-app.js";
import { createRpc } from "../web/guide-core.js";
import { createRobotRpc, chooseScreenSide } from "../web/robot-rpc.js";
import { chooseRobot } from "../web/robot-mode.js";
import * as apiRobot from "../web/robot-client.js";

const quiet = { info() {}, warn() {} };
const fast = {
  startWithinMs: 150, silenceMs: 40, maxMs: 1000, tickMs: 5,   statusEveryMs: 5, restartGraceMs: 5, retryMs: 10, appWithinMs: 200, offlinePlayMs: 120,
};
const pause = (ms) => new Promise((r) => setTimeout(r, ms));

// The page's files, as the app serves them under /content/.
async function contentFetch(path) {
  if (path === "/api/config") return { ok: false, status: 404, json: async () => ({ detail: "Not Found" }) };
  const file = new URL(`./fixtures${path}`, import.meta.url); // /content/... is the fixture pack
  try {
    const body = readFileSync(file, "utf8");
    return { ok: true, status: 200, text: async () => body, json: async () => JSON.parse(body) };
  } catch {
    return { ok: false, status: 404, text: async () => "", json: async () => ({}) };
  }
}

function setup(options = {}) {
  const app = fakeApp(options);
  const WebSocketImpl = options.drop ? class extends app.WebSocket {
    send(raw) {
      const message = JSON.parse(raw);
      if (message.method === options.drop) app.calls.push([message.method, message.params]); // no reply
      else super.send(raw);
    }
  } : app.WebSocket;
  const rpc = createRpc({ url: "ws://reachy-mini.local:7860/rpc", WebSocketImpl, log: quiet, retryMs: 5 });
  const robot = createRobotRpc({
    rpc, app: options.config ?? { app: "santa_factory", language: "fr" }, langs: ["de", "en", "es", "fr", "pt"],
    screenSide: options.screenSide ?? "left", fetchImpl: contentFetch, log: quiet, timings: fast,
  });
  return { app, rpc, robot };
}

async function started(options) {
  const s = setup(options);
  assert.deepEqual(await s.robot.start({ lang: "fr", players: [], texts: fr, categories, voicePlay: Boolean(options?.config?.voice) }), { ok: true });
  s.app.calls.length = 0;
  return s;
}

const without = (methods, ...dropped) => methods.filter((m) => !dropped.includes(m));

test("start: persona without reconnecting, then the language (one reconnection), then the microphone off", async () => {
  const { app, robot } = setup();
  const states = [];
  robot.onStatus((state) => states.push(state));
  assert.equal((await robot.getConfig()).robot, "mock");
  await robot.start({ lang: "fr", players: [], texts: fr, categories });
  assert.deepEqual(without(app.methods(), "conversation.status"), ["game.persona", "language.set", "conversation.mic"]);
  const [, persona] = app.calls.find(([m]) => m === "game.persona");
  assert.equal(persona.restart, false);
  assert.equal(persona.greet, false, "the page says the first line, the app does not greet over it");
  assert.equal(persona.instructions, instructions);
  assert.equal(persona.greeting, greeting.trim());
  assert.deepEqual(app.calls.find(([m]) => m === "language.set")[1], { language: "fr", scope: "profile" });
  assert.deepEqual(app.calls.at(-1), ["conversation.mic", { muted: true }]);
  assert.deepEqual(states, ["live"]);
  assert.deepEqual(await robot.getConfig(), { robot: "live", voice: "guide", lang: "fr", langs: ["de", "en", "es", "fr", "pt"], screenSide: "left" });
});

test("start: the players' names go into the persona, and only there", async () => {
  const { app, robot } = setup();
  await robot.start({ lang: "fr", players: ["Alpha", "Bravo"], texts: fr, categories });
  const sent = app.calls.filter(([, p]) => JSON.stringify(p ?? {}).includes("Alpha")).map(([m]) => m);
  assert.deepEqual(sent, ["game.persona"]);
  assert.match(app.calls.find(([m]) => m === "game.persona")[1].instructions, /s'appellent : Alpha, Bravo\./);

  const unnamed = setup();
  await unnamed.robot.start({ lang: "fr", players: ["Alpha", ""], texts: fr, categories });
  assert.doesNotMatch(unnamed.app.calls.find(([m]) => m === "game.persona")[1].instructions, /Alpha/);
});

test("start waits for an app still starting, the indicator saying mock meanwhile", async () => {
  let checks = 0;
  const { robot } = setup({ handlers: { "conversation.status": () => ({ backend_connected: ++checks > 4 }) } });
  const states = [];
  robot.onStatus((state) => states.push(state));
  const starting = robot.start({ lang: "fr", players: [], texts: fr, categories });
  await pause(10);
  assert.equal((await robot.getConfig()).robot, "mock");
  await robot.say("Bonjour.", { category: "welcome" }); // not ready: the line waits for him
  await starting;
  assert.ok(checks > 4);
  assert.deepEqual(states, ["live"]);
});

test("a line asked while the language change reconnects the app is said once he is ready, not lost", async () => {
  let connected = true;
  const { app, robot } = setup({ handlers: {
    "conversation.status": () => ({ backend_connected: connected }),
    "language.set": (p) => {
      connected = false; // the old session goes away, the new one comes a little later
      setTimeout(() => { connected = true; }, 60);
      return { language: p.language };
    },
  } });
  const starting = robot.start({ lang: "fr", players: [], texts: fr, categories });
  const saying = robot.say("Bonjour.", { category: "welcome" });
  await starting;
  await saying;
  const methods = without(app.methods(), "conversation.status");
  assert.deepEqual(methods, ["game.persona", "language.set", "conversation.mic", "conversation.say"]);
});

test("a line waiting for him is dropped by stop() or by a newer line, never said late", async () => {
  let connected = false;
  const { app, robot } = setup({ handlers: { "conversation.status": () => ({ backend_connected: connected }) } });
  const starting = robot.start({ lang: "fr", players: [], texts: fr, categories });
  const older = robot.say("Un.", { category: "welcome" });
  const newer = robot.say("Deux.", { category: "welcome" });
  assert.equal((await older).durationMs, 0);
  await robot.stop();
  assert.equal((await newer).durationMs, 0);
  connected = true;
  await starting;
  await pause(20);
  assert.equal(app.methods().includes("conversation.say"), false);
});

test("a line waits for him at most readyWaitMs, then passes in silence as before", async () => {
  let connected = false;
  const app = fakeApp({ handlers: { "conversation.status": () => ({ backend_connected: connected }) } });
  const rpc = createRpc({ url: "ws://reachy-mini.local:7860/rpc", WebSocketImpl: app.WebSocket, log: quiet, retryMs: 5 });
  const robot = createRobotRpc({ rpc, app: { app: "santa_factory", language: "fr" }, langs: ["fr"], fetchImpl: contentFetch, log: quiet,
    timings: { ...fast, readyWaitMs: 40, appWithinMs: 100000 } });
  const starting = robot.start({ lang: "fr", players: [], texts: fr, categories });
  const began = performance.now();
  const answer = await robot.say("Bonjour.", { category: "welcome" });
  assert.ok(performance.now() - began >= 35);
  assert.equal(answer.robot, "mock");
  assert.ok(answer.durationMs > 0, "the time the line would take");
  connected = true;
  await starting;
});

test("the app restarted: once the connection is back, the persona is applied again", async () => {
  const { app } = await started();
  app.sockets[0].close();
  await pause(80);
  assert.equal(app.sockets.length, 2, "reconnected");
  assert.deepEqual(without(app.methods(), "conversation.status"), ["game.config", "game.persona", "language.set", "conversation.mic"]);
});

test("say resolves at the end of his speech", async () => {
  const { app, robot } = await started();
  let done = false;
  const saying = robot.say("Bravo !", { category: "mail_good" }).then(() => (done = true));
  const speak = setInterval(() => app.notify("conversation.level", { role: "assistant", rms: 1 }), 10);
  await pause(120);
  assert.equal(done, false, "still speaking");
  app.notify("conversation.transcript", { role: "assistant", final: true, text: "Pas mal." });
  clearInterval(speak);
  await saying;
  assert.match(app.calls.find(([m]) => m === "conversation.say")[1].text, /^\[USINE\] .*Idée : Bravo !$/);
});

test("a gesture goes through game.emote before the line, never as a message to the model", async () => {
  const { app, robot } = await started();
  setTimeout(() => {
    app.notify("conversation.level", { role: "assistant" });
    app.notify("conversation.transcript", { role: "assistant", final: true, text: "Boum." });
  }, 20);
  await robot.say("Boum.", { category: "wrap_oops", gesture: "oops1" });
  assert.deepEqual(app.calls.filter(([m]) => m.startsWith("game.") || m === "conversation.say").map(([m, p]) => [m, p.move ?? p.text]), [
    ["game.emote", "oops1"],
    ["conversation.say", "[USINE] " + fr.situations.wrap_oops + " Idée : Boum."],
  ]);
  // A frequent line has no gesture.
  app.calls.length = 0;
  await robot.say("Oui.", { category: "mail_good", gesture: "yes1" });
  assert.equal(app.methods().includes("game.emote"), false);
});

test("emote and look call the game methods with the right parameters, even while he speaks", async () => {
  const { app, robot } = await started({ screenSide: "right" });
  const saying = robot.say("Hum.", { category: "idle" });
  assert.deepEqual(await robot.emote("thoughtful1"), { ok: true, robot: "live" });
  assert.deepEqual(await robot.look("screen"), { ok: true });
  assert.deepEqual(await robot.look("nowhere"), { ok: false });
  await saying;
  assert.deepEqual(app.calls.find(([m]) => m === "game.emote")[1], { move: "thoughtful1" });
  assert.deepEqual(app.calls.filter(([m]) => m === "game.look").map(([, p]) => p), [{ where: "screen", screen_side: "right" }]);
  assert.equal(app.calls.filter(([m]) => m === "conversation.say").length, 1, "only the line goes to the model");
});

test("listen opens the microphone and closes it when the child has finished", async () => {
  const { app, robot } = await started({});
  const mic = () => app.calls.filter(([m]) => m === "conversation.mic").map(([, p]) => p.muted);
  const listening = robot.listen({ timeoutMs: 300 });
  await pause(30);
  assert.deepEqual(mic(), [false]);
  app.notify("conversation.activity", { reason: "user_speech_started" });
  await pause(20);
  app.notify("conversation.activity", { reason: "user_speech_stopped" });
  await pause(30);
  assert.deepEqual(mic(), [false, true]);
  app.notify("conversation.level", { role: "assistant", rms: 1 });
  app.notify("conversation.transcript", { role: "assistant", final: true, text: "Une chaussette." });
  assert.deepEqual(await listening, { heard: true, robot: "live", voice: "guide", transcript: "Une chaussette." });
});

test("stop interrupts him, clears the moves, and ends a line being waited for", async () => {
  const { app, robot } = await started();
  const saying = robot.say("Une très longue phrase.", { category: "idle" });
  await pause(20);
  await robot.stop();
  await saying;
  assert.ok(app.methods().includes("conversation.interrupt"));
  assert.ok(app.methods().includes("game.stop"));

  // Not ready yet: the line is only waited for, and stop ends the wait.
  const { robot: early } = setup();
  const t0 = Date.now();
  const waiting = early.say("Une phrase qui prendrait plusieurs secondes à dire.", { category: "idle" });
  await pause(10);
  await early.stop();
  await waiting;
  assert.ok(Date.now() - t0 < 500);
});

test("the screen side comes from ?screen= for this session, then from the settings of this browser", () => {
  const store = new Map();
  const storage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k) };
  assert.equal(chooseScreenSide("", storage), "left");
  assert.equal(chooseScreenSide("?screen=right", storage), "right");
  assert.equal(chooseScreenSide("", storage), "left", "the address is not remembered");
  store.set("santa-factory:settings", JSON.stringify({ version: 1, screen: "right" }));
  assert.equal(chooseScreenSide("", storage), "right");
  assert.equal(chooseScreenSide("?screen=left", storage), "left");
  assert.equal(chooseScreenSide("?screen=up", storage), "right");
  assert.equal(chooseScreenSide("?screen=right", null), "right");
  // The key of before is moved into the settings.
  store.clear();
  store.set("santa-factory:screen", "right");
  assert.equal(chooseScreenSide("", storage), "right");
  assert.equal(store.has("santa-factory:screen"), false);
});

// ---- which client: web/robot-mode.js ----------------------------------------------------------
const location = { host: "reachy-mini.local:7860", protocol: "http:", search: "" };

test("mode: the Node server answers /api/config, the page keeps /api and opens no WebSocket", async () => {
  const app = fakeApp();
  const fetchImpl = async (path) => ({ ok: path === "/api/config", json: async () => ({ robot: "live", voice: "guide" }) });
  const robot = await chooseRobot({ fetchImpl, WebSocketImpl: app.WebSocket, location, log: quiet });
  assert.equal(robot, apiRobot);
  assert.equal(app.sockets.length, 0);
  assert.equal(robot.useOfflineSpeech, undefined);
});

test("mode: no /api and no /rpc, the page falls back to /api without retrying forever", async () => {
  const app = fakeApp({ reachable: false });
  const robot = await chooseRobot({ fetchImpl: contentFetch, WebSocketImpl: app.WebSocket, location, log: quiet, tries: 2, timeoutMs: 100 });
  assert.equal(robot, apiRobot);
  const tries = app.sockets.length;
  await pause(1700);
  assert.equal(app.sockets.length, tries, "the WebSocket is not tried again");
});

test("mode: the app opens /rpc but is not ready yet: the page keeps asking, it never falls back", async () => {
  let refusals = 4; // more than `tries`
  const app = fakeApp({ handlers: { "game.config": () => {
    if (refusals-- > 0) throw new Error("not ready");
    return { app: "santa_factory", languages: ["fr"], language: "fr", persona: "profile" };
  } } });
  const robot = await chooseRobot({ fetchImpl: contentFetch, WebSocketImpl: app.WebSocket, location, log: quiet, tries: 2, timeoutMs: 100 });
  assert.notEqual(robot, apiRobot);
  assert.equal(app.methods().filter((m) => m === "game.config").length, 5);
});

test("mode: another app on /rpc is not driven", async () => {
  const app = fakeApp({ handlers: { "game.config": () => ({ app: "something_else" }) } });
  assert.equal(await chooseRobot({ fetchImpl: contentFetch, WebSocketImpl: app.WebSocket, location, log: quiet }), apiRobot);
});

test("mode: inside the Reachy Mini app, the page drives the robot over /rpc", async () => {
  const app = fakeApp({ handlers: { "game.config": () => ({ app: "santa_factory", languages: ["fr", "en"], language: "en", persona: "profile" }) } });
  const robot = await chooseRobot({ fetchImpl: contentFetch, WebSocketImpl: app.WebSocket, location: { ...location, search: "?screen=right" }, storage: null, log: quiet, timings: fast });
  assert.notEqual(robot, apiRobot);
  assert.equal(app.sockets[0].url, "ws://reachy-mini.local:7860/rpc");
  assert.deepEqual(await robot.getConfig(), { robot: "mock", voice: "guide", lang: "en", langs: ["en", "fr"], screenSide: "right" });
  await robot.look("screen");
  await pause(10);
  assert.deepEqual(app.calls.find(([m]) => m === "game.look")[1], { where: "screen", screen_side: "right" });
  await robot.look("screen", "left");
  await pause(10);
  assert.deepEqual(app.calls.filter(([m]) => m === "game.look").at(-1)[1], { where: "screen", screen_side: "left" });
});

test("leaving the page mutes the microphone: conversation.mic inside the app, /api/mic with the Node server", async () => {
  const { app, robot } = await started();
  assert.equal(robot.muteOnLeave(), true);
  await pause(20);
  assert.deepEqual(app.calls.at(-1), ["conversation.mic", { muted: true }]);
  assert.equal(app.methods().includes("game.voice"), false, "voice play was not on: left alone");

  // A page that turned voice play on turns it off too, once.
  const voice = await started({ config: VOICE_APP });
  assert.equal(voice.robot.muteOnLeave(), true);
  voice.robot.muteOnLeave();
  await pause(20);
  assert.deepEqual(voice.app.calls.filter(([m]) => m !== "conversation.status"), [
    ["conversation.mic", { muted: true }], ["game.voice", { enabled: false }], ["conversation.mic", { muted: true }],
  ]);

  const { rpc, robot: away } = setup({ reachable: false });
  rpc.close();
  assert.equal(away.muteOnLeave(), false);

  const beacons = [];
  const nav = { sendBeacon: (url, blob) => (beacons.push([url, blob]), true) };
  assert.equal(apiRobot.muteOnLeave({ nav, fetchImpl: () => assert.fail("no fetch when the beacon is sent") }), true);
  assert.equal(beacons[0][0], "/api/mic");
  assert.deepEqual(JSON.parse(await beacons[0][1].text()), { on: false });

  const fetched = [];
  const fetchImpl = (url, init) => (fetched.push([url, init]), Promise.resolve({ ok: true }));
  assert.equal(apiRobot.muteOnLeave({ nav: { sendBeacon: () => false }, fetchImpl }), true);
  assert.equal(fetched[0][0], "/api/mic");
  assert.equal(fetched[0][1].keepalive, true);
  assert.deepEqual(JSON.parse(fetched[0][1].body), { on: false });
});

// ---- voice play: game.voice, game.action ---------------------------------------------------------
const VOICE_APP = { app: "santa_factory", language: "fr", persona: "profile", voice: { enabled: false, max_open_seconds: 30 } };
const results = (app) => app.calls.filter(([m]) => m === "game.action_result").map(([, p]) => p);

test("voice play: the paragraph in the persona, game.voice on before language.set; keys turn it off", async () => {
  const { app, robot } = setup({ config: VOICE_APP });
  assert.equal(robot.canPlayByVoice, true);
  await robot.start({ lang: "fr", players: [], texts: fr, categories, voicePlay: true });
  assert.deepEqual(without(app.methods(), "conversation.status"), ["game.persona", "game.voice", "language.set", "conversation.mic"]);
  assert.deepEqual(app.calls.find(([m]) => m === "game.voice")[1], { enabled: true, max_open_seconds: 120 });
  const persona = app.calls.find(([m]) => m === "game.persona")[1].instructions;
  const base = instructions;
  assert.ok(persona.startsWith(base.trimEnd()));
  const paragraph = fr.voicePlay.replace("{regles}", fr.voicePlayRules);
  assert.ok(persona.trimEnd().endsWith(paragraph), "the paragraph comes last, after the base rules");
  // It lifts the « no questions » rule only: every other rule, the safety ones first, still applies.
  assert.ok(!persona.includes("{regles}"));
  assert.ok(persona.indexOf(fr.voicePlayRules) < persona.indexOf("\n- ", persona.indexOf("JOUER À LA VOIX")), "said before the bullets");
  assert.match(fr.voicePlayRules, /Toutes les autres règles plus haut s'appliquent toujours, d'abord celles qui protègent les enfants/);
  assert.doesNotMatch(persona, /passe avant les règles plus haut/);

  const solo = setup({ config: VOICE_APP });
  await solo.robot.start({ lang: "fr", players: [], texts: fr, categories, solo: true, voicePlay: true });
  const soloPersona = solo.app.calls.find(([m]) => m === "game.persona")[1].instructions;
  assert.ok(soloPersona.includes(fr.soloRule) && soloPersona.trimEnd().endsWith(paragraph), "a child alone, by voice: both rules");
  assert.match(fr.soloRule, /Tu ne connais pas son prénom et tu ne le lui demandes jamais/, "a lone child's name is never asked");

  const keys = setup({ config: VOICE_APP });
  await keys.robot.start({ lang: "fr", players: [], texts: fr, categories, voicePlay: false });
  assert.deepEqual(keys.app.calls.find(([m]) => m === "game.voice")[1], { enabled: false });
  assert.equal(keys.app.calls.find(([m]) => m === "game.persona")[1].instructions, base, "no paragraph with keys");
});

test("voice play: an app without it (no voice in game.config) is never asked, and voice play is off", async () => {
  const { app, robot } = setup();
  assert.equal(robot.canPlayByVoice, false);
  await robot.start({ lang: "fr", players: [], texts: fr, categories, voicePlay: true });
  assert.equal(app.methods().includes("game.voice"), false);
  assert.doesNotMatch(app.calls.find(([m]) => m === "game.persona")[1].instructions, /game_pick/);
});

test("voice play: each game.action gets the page's verdict at once, ok or the refusal", async () => {
  const { app, robot } = setup({ config: VOICE_APP });
  const seen = [];
  robot.onAction((action) => (seen.push(action), action.type === "pick" ? "ok" : "not_now"));
  await robot.start({ lang: "fr", players: [], texts: fr, categories, voicePlay: true });
  // pick, go and mode reach the page as received; the call is answered under `call_id`...
  app.notify("game.action", { call_id: "a1", type: "pick", id: "red" });
  app.notify("game.action", { call_id: "a2", type: "go" });
  app.notify("game.action", { call_id: "a3", type: "mode", id: "wrap" });
  await pause(20);
  assert.deepEqual(seen, [
    { call_id: "a1", type: "pick", id: "red" }, { call_id: "a2", type: "go" }, { call_id: "a3", type: "mode", id: "wrap" },
  ]);
  assert.deepEqual(results(app), [{ id: "a1", ok: true }, { id: "a2", ok: false, reason: "not_now" }, { id: "a3", ok: false, reason: "not_now" }]);
  // ...or under `id` when the app sends no `call_id`.
  app.notify("game.action", { id: "a4", type: "go" });
  await pause(20);
  assert.deepEqual(results(app).at(-1), { id: "a4", ok: false, reason: "not_now" });
  // A failing handler, or an odd answer, is still a refusal with a token.
  robot.onAction(() => {
    throw new Error("boom");
  });
  app.notify("game.action", { call_id: "a5", type: "go" });
  await pause(20);
  assert.deepEqual(results(app).at(-1), { id: "a5", ok: false, reason: "error" });
});

test("voice play: a page that is not waiting for a child answers nothing at all", async () => {
  const { app, robot } = setup({ config: VOICE_APP });
  let waiting = false;
  robot.onAction(() => (waiting ? "ok" : null));
  await robot.start({ lang: "fr", players: [], texts: fr, categories, voicePlay: true });
  app.notify("game.action", { call_id: "i1", type: "pick", id: "red" });
  await pause(20);
  assert.deepEqual(results(app), [], "silent: the page being played answers instead");
  waiting = true;
  app.notify("game.action", { call_id: "i2", type: "pick", id: "red" });
  await pause(20);
  assert.deepEqual(results(app), [{ id: "i2", ok: true }]);
});

test("voice play: a page that did not turn it on ignores game.action (another page, keys)", async () => {
  const { app, robot } = setup({ config: VOICE_APP });
  let called = 0;
  robot.onAction(() => (called++, "ok"));
  await robot.start({ lang: "fr", players: [], texts: fr, categories, voicePlay: false });
  app.notify("game.action", { call_id: "b1", type: "go" });
  await pause(20);
  assert.equal(called, 0);
  assert.deepEqual(results(app), []);
  // Nor before the page's own start has turned it on.
  const early = setup({ config: VOICE_APP });
  early.robot.onAction(() => (called++, "ok"));
  await early.rpc.open();
  early.app.notify("game.action", { call_id: "b2", type: "go" });
  await pause(20);
  assert.equal(called, 0);
  assert.deepEqual(results(early.app), []);
});

test("voice play: after the app restarted, the persona and game.voice are applied again", async () => {
  const { app } = await started({ config: VOICE_APP });
  app.calls.length = 0;
  app.sockets[0].close();
  await pause(80);
  assert.deepEqual(without(app.methods(), "conversation.status"), ["game.config", "game.persona", "game.voice", "language.set", "conversation.mic"]);
});

test("voice play: when only voice play was lost, game.voice alone is sent again", async () => {
  let config = { ...VOICE_APP, persona: "custom", voice: { enabled: true, max_open_seconds: 120 } };
  const s = setup({ config: VOICE_APP, handlers: { "game.config": () => config } });
  await s.robot.start({ lang: "fr", players: [], texts: fr, categories, voicePlay: true });
  s.app.calls.length = 0;
  s.app.sockets[0].close(); // the state survived: nothing to do
  await pause(80);
  assert.deepEqual(s.app.methods(), ["game.config"]);
  config = { ...config, voice: { enabled: false, max_open_seconds: 30 } };
  s.app.calls.length = 0;
  s.app.sockets.at(-1).close();
  await pause(80);
  assert.deepEqual(s.app.calls, [["game.config", {}], ["game.voice", { enabled: true, max_open_seconds: 120 }]]);
  // and the page still obeys
  s.robot.onAction(() => "ok");
  s.app.notify("game.action", { call_id: "c1", type: "go" });
  await pause(20);
  assert.deepEqual(results(s.app), [{ id: "c1", ok: true }]);
});

test("voice play: what the machine shows goes to the app by name (game.options); keys send nothing", async () => {
  const { app, robot } = setup({ config: VOICE_APP });
  await robot.start({ lang: "fr", players: [], texts: fr, categories, voicePlay: true });
  app.calls.length = 0;
  const names = { red: ["le nounours", "ours"], green: ["le lapin"], yellow: ["le dragon", "dino"] };
  assert.deepEqual(await robot.setShown(names), { ok: true });
  assert.deepEqual(await robot.setShown(null), { ok: true });
  assert.deepEqual(app.calls, [["game.options", { options: names }], ["game.options", { options: null }]]);
  // An app without game.options: the page goes on (it resolves the names itself).
  const old = setup({ config: VOICE_APP, handlers: { "game.options": undefined } });
  await old.robot.start({ lang: "fr", players: [], texts: fr, categories, voicePlay: true });
  assert.deepEqual(await old.robot.setShown(names), { ok: false });
  const keys = setup({ config: VOICE_APP });
  await keys.robot.start({ lang: "fr", players: [], texts: fr, categories, voicePlay: false });
  assert.deepEqual(await keys.robot.setShown(names), { ok: false });
  assert.equal(keys.app.methods().includes("game.options"), false);
});

const OFFLINE_APP = { ...VOICE_APP, offlineVoices: { languages: ["en", "fr", "xx"], version: "full-v1", schemaVersion: 2 } };
const READY_PACK = { supported: true, ready: true, version: "full-v1", bytes: 7 };
const EMPTY_PACK = { supported: true, ready: false, version: null, bytes: 0 };

test("offline discovery works when the pack list falls back to FR and never downloads automatically", async () => {
  const app = fakeApp({ handlers: { "game.config": () => ({ ...OFFLINE_APP, language: "en" }) } });
  const unavailableContent = async () => ({ ok: false, status: 404 });
  const robot = await chooseRobot({ fetchImpl: unavailableContent, WebSocketImpl: app.WebSocket, location, log: quiet });
  assert.deepEqual(await robot.getConfig(), {
    robot: "mock", voice: "guide", lang: "fr", langs: ["fr"], screenSide: "left", offlineVoices: { ...OFFLINE_APP.offlineVoices, languages: ["fr"] },
  });
  assert.deepEqual(app.calls, [["game.config", {}]]);
  assert.equal(robot.useOfflineSpeech("en"), false);
  assert.equal(robot.useOfflineSpeech("fr"), true);
});

test("SafeShell is read, then turned off, in the app", async () => {
  let enabled = true;
  const { app, robot, rpc } = setup({ handlers: {
    "game.safeshell": (params) => ({ enabled: (enabled = params.enabled ?? enabled), available: true }),
  } });
  await rpc.open();
  assert.deepEqual(await robot.safeShell(), { enabled: true, available: true });
  assert.deepEqual(await robot.safeShell(false), { enabled: false, available: true });
  assert.deepEqual(app.calls.filter(([method]) => method === "game.safeshell").map(([, params]) => params), [{}, { enabled: false }]);
});

test("offline settings use local status and download is explicit and retryable", async () => {
  let installs = 0;
  const { app, robot, rpc } = setup({ config: OFFLINE_APP, handlers: {
    "game.offline.status": () => installs > 1 ? READY_PACK : EMPTY_PACK,
    "game.offline.download": () => {
      if (++installs === 1) throw new Error("download failed");
      return READY_PACK;
    },
  } });
  await rpc.open();
  assert.deepEqual(await robot.offlineStatus("fr"), EMPTY_PACK);
  assert.equal(installs, 0);
  await assert.rejects(robot.offlineDownload("fr"), /download failed/);
  assert.deepEqual(await robot.offlineStatus("fr"), EMPTY_PACK);
  assert.deepEqual(await robot.offlineDownload("fr"), READY_PACK);
  assert.deepEqual(await robot.offlineStatus("fr"), READY_PACK);
  assert.deepEqual(app.calls.map(([, p]) => p), Array(5).fill({ lang: "fr" }));
  await robot.start({ lang: "fr", texts: fr, categories });
  assert.ok(app.methods().includes("game.persona"), "installing the pack does not opt in");
});

test("offline selected before the first opening asks for the speaker once the connection opens", async () => {
  const { app, robot, rpc } = setup({ config: OFFLINE_APP });
  assert.equal(robot.useOfflineSpeech("fr"), true); // closed start: the request fails while disconnected
  assert.deepEqual(app.calls, []);
  await rpc.open();
  await pause(20);
  assert.deepEqual(app.calls, [["game.offline.use", { lang: "fr" }]]);
});

test("offline routes an exact variant, does not use conversation, and can cancel on pagehide", async () => {
  const { app, robot, rpc } = setup({ config: OFFLINE_APP, handlers: {
    "game.offline.play": () => ({ played: true, durationMs: 3000 }),
    "game.offline.stop": () => ({ ok: true }),
  } });
  await rpc.open();
  assert.deepEqual((await robot.getConfig()).offlineVoices.languages, ["en", "fr"]);
  assert.equal(robot.useOfflineSpeech("en"), true);
  assert.deepEqual(await robot.start({ lang: "en", players: ["Alpha"], texts: fr, voicePlay: true }), { ok: false });
  assert.deepEqual(await robot.listen(), { heard: false });
  assert.deepEqual(await robot.mic(true), { ok: false });
  assert.deepEqual(await robot.setShown({ red: ["a toy"] }), { ok: false });
  robot.onSpeech(() => assert.fail("no offline voice input"));
  app.notify("conversation.activity", { reason: "user_speech_started" });
  const saying = robot.say("A caption with a name", { category: "welcome", variant: 2, detail: "local only" });
  await pause(20);
  assert.equal(robot.muteOnLeave(), true);
  assert.deepEqual(await saying, { played: false, durationMs: 0 });
  await pause(10);
  assert.deepEqual(app.calls, [["game.offline.use", { lang: "en" }], ["game.offline.play", { lang: "en", category: "welcome", variant: 2 }], ["game.offline.stop", { lang: "en" }], ["game.stop", {}]]);
});

for (const leave of [false, true]) {
  for (const speech of [false, true]) {
    test(`offline ${leave ? "page leave" : "stop"} cancels motion ${speech ? "with speech" : "without speech"}`, async () => {
      let moving = false;
      let playing = false;
      const { app, robot, rpc } = setup({ config: OFFLINE_APP, handlers: {
        "game.emote": () => (moving = true, { ok: true }),
        "game.stop": () => (moving = false, { ok: true }),
        "game.offline.play": () => (playing = true, { played: true, durationMs: 3000 }),
        "game.offline.stop": () => (playing = false, { ok: true }),
      } });
      await rpc.open();
      robot.useOfflineSpeech("fr");
      await robot.emote("happy");
      const saying = speech ? robot.say("A caption", { category: "welcome", variant: 0 }) : null;
      await pause(20);
      assert.equal(moving, true);
      assert.equal(playing, speech);
      if (leave) assert.equal(robot.muteOnLeave(), true);
      else await robot.stop();
      if (speech) assert.deepEqual(await saying, { played: false, durationMs: 0 });
      await pause(10);
      assert.equal(moving, false);
      assert.equal(playing, false);
      assert.deepEqual(app.calls, [
        ["game.offline.use", { lang: "fr" }],
        ["game.emote", { move: "happy" }],
        ...(speech ? [["game.offline.play", { lang: "fr", category: "welcome", variant: 0 }], ["game.offline.stop", { lang: "fr" }]] : []),
        ["game.stop", {}],
      ]);
    });
  }
}

test("offline speech with a valid duration waits for playback and does not send an interrupt", async () => {
  const clip = { played: true, durationMs: 480 };
  const { app, robot, rpc } = setup({ config: OFFLINE_APP, handlers: { "game.offline.play": () => clip } });
  await rpc.open();
  robot.useOfflineSpeech("fr");
  const began = performance.now();
  assert.deepEqual(await robot.say("Hi", { category: "welcome", variant: 0 }), clip);
  assert.ok(performance.now() - began >= clip.durationMs - 5);
  assert.deepEqual(app.calls, [["game.offline.use", { lang: "fr" }], ["game.offline.play", { lang: "fr", category: "welcome", variant: 0 }]]);
});

test("offline cancels even with a play request in flight; missing, removed, or timed-out RPC stays silent", async () => {
  const stopped = { "game.offline.stop": () => ({ ok: true }) };
  const stalled = setup({ config: OFFLINE_APP, drop: "game.offline.play", handlers: stopped });
  await stalled.rpc.open();
  stalled.robot.useOfflineSpeech("fr");
  const pending = stalled.robot.say("A caption", { category: "welcome", variant: 0 });
  await pause(10); // the play request is sent once the conversation is suspended
  await stalled.robot.stop();
  assert.deepEqual(await pending, { played: false, durationMs: 0 });
  assert.deepEqual(stalled.app.methods(), ["game.offline.use", "game.offline.play", "game.offline.stop", "game.stop"]);

  const fallbacks = [
    setup({ config: OFFLINE_APP, handlers: { ...stopped, "game.offline.play": () => ({ played: false, durationMs: 0 }) } }),
    setup({ config: OFFLINE_APP, handlers: stopped }), // missing RPC method
    stalled,
  ];
  await Promise.all(fallbacks.map(async ({ robot, rpc, app }, i) => {
    await rpc.open();
    robot.useOfflineSpeech("fr");
    await pause(10); // game.offline.use answered
    app.calls.length = 0;
    assert.deepEqual(await robot.say("", { category: "door_ask", variant: 0 }), { played: false, durationMs: 0 });
    assert.deepEqual(app.methods(), i === 0 ? ["game.offline.play"] : ["game.offline.play", "game.offline.stop"]);
  }));
  stalled.rpc.close();
  assert.deepEqual(await stalled.robot.say("", { category: "welcome", variant: 0 }), { played: false, durationMs: 0 });
  assert.deepEqual(stalled.app.methods(), ["game.offline.play", "game.offline.stop"], "no late playback on a disconnected socket");
});

test("offline speech suspends the conversation before the first clip, and again when the app comes back", async () => {
  const order = [];
  let suspended;
  const { app, robot, rpc } = setup({ config: OFFLINE_APP, handlers: {
    "game.offline.use": () => new Promise((resolve) => { suspended = () => { order.push("suspended"); resolve({ ok: true }); }; }),
    "game.offline.play": () => (order.push("play"), { played: true, durationMs: 10 }),
  } });
  await rpc.open();
  robot.useOfflineSpeech("fr");
  const saying = robot.say("Bonjour", { category: "title", variant: 5 });
  await pause(20);
  assert.deepEqual(app.methods(), ["game.offline.use"], "no clip before the conversation is suspended");
  suspended();
  await saying;
  assert.deepEqual(order, ["suspended", "play"]);
  app.calls.length = 0;
  for (const socket of app.sockets) socket.close(); // the app restarted: its conversation starts again
  await pause(30);
  assert.deepEqual(app.calls.filter(([m]) => m.startsWith("game.offline")), [["game.offline.use", { lang: "fr" }]]);
});

test("offline speech with an app that cannot suspend its conversation still plays the clip", async () => {
  const { app, robot, rpc } = setup({ config: OFFLINE_APP, handlers: {
    "game.offline.use": () => { throw Object.assign(new Error("Method not found"), { code: -32601 }); },
    "game.offline.play": () => ({ played: true, durationMs: 10 }),
  } });
  await rpc.open();
  robot.useOfflineSpeech("fr");
  assert.deepEqual(await robot.say("Bonjour", { category: "title", variant: 0 }), { played: true, durationMs: 10 });
  assert.deepEqual(app.methods(), ["game.offline.use", "game.offline.play"]);
});

test("offline respects mute; an older app ignores the persisted opt-in", async () => {
  const muted = setup({ config: OFFLINE_APP });
  await muted.rpc.open();
  muted.robot.useOfflineSpeech("fr", { muted: true });
  const saying = muted.robot.say("A caption", { category: "welcome", variant: 0 });
  await muted.robot.stop();
  await saying;
  assert.deepEqual(muted.app.calls, [["game.offline.use", { lang: "fr" }], ["game.stop", {}]]);

  const old = setup({ config: { ...VOICE_APP, offlineVoices: { languages: ["fr"], version: "pilot-v4" } } });
  const persisted = { lang: "fr", offlineVoiceLang: "fr" };
  if (persisted.lang === persisted.offlineVoiceLang) assert.equal(old.robot.useOfflineSpeech?.(persisted.lang), undefined);
  assert.equal((await old.robot.getConfig()).offlineVoices, undefined);
  await old.robot.start({ lang: "fr", texts: fr, categories });
  assert.deepEqual(without(old.app.methods(), "conversation.status"), ["game.persona", "game.voice", "language.set", "conversation.mic"]);
});

test("a child starting to speak is told to the page (the wait starts its silence again)", async () => {
  const { app, robot } = await started({ config: VOICE_APP });
  let heard = 0;
  robot.onSpeech(() => heard++);
  app.notify("conversation.activity", { reason: "user_speech_started" });
  app.notify("conversation.activity", { reason: "user_speech_stopped" });
  app.notify("conversation.activity", { reason: "tool_result_ready" });
  await pause(20);
  assert.equal(heard, 1);
});
