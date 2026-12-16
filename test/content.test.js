import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { loadContent, mergeContent, PACK_JSON } from "../web/content.js";
import { createContext } from "../web/engine/context.js";

const load = (path) => JSON.parse(readFileSync(new URL(`../content/${path}.json`, import.meta.url), "utf8"));
const data = Object.fromEntries(["picks", "scenes", "toys", "lines", "settings", "emotions"].map((n) => [n, load(n)]));
const pack = Object.fromEntries(PACK_JSON.map((n) => [n, load(`fr/${n}`)]));

test("the data and the French pack make the content of the engine", () => {
  const content = mergeContent(data, pack);
  for (const key of ["picks", "scenes", "toys", "lines", "settings", "emotions", "numbers", "modes", "toyNames", "screen"]) {
    assert.ok(key in content, key);
  }
  assert.deepEqual(content.picks[0], { id: "red", color: "#e5343a", seal: "heart", arrow: "ArrowLeft", key: "r", label: "Rouge", spoken: "rouge", say: "à gauche", words: ["cœur", "gauche"] });
  assert.deepEqual(content.picks.map((p) => p.key), ["r", "v", "j"]);
  assert.equal(content.scenes, data.scenes);
  assert.equal(content.toys, data.toys);
  assert.deepEqual(Object.keys(content.lines), Object.keys(data.lines));
  for (const [category, line] of Object.entries(content.lines)) {
    assert.equal(line.emotion, data.lines[category].emotion, category);
    assert.ok(line.variants.length >= 3, category);
  }
  assert.equal(content.lines.welcome.emotion, "welcoming1");
  assert.equal(content.emotions, data.emotions.moves);
  assert.equal(content.numbers[3], "trois");
  assert.deepEqual(Object.keys(content.modes), ["story", "mail", "machine", "wrap", "sleigh", "flight", "choir"]);
  assert.equal(content.modes.mail.label, "Le courrier");
  for (const slot of data.toys.slots) {
    for (const pick of content.picks) assert.ok(content.toyNames.parts[slot][pick.id], `${slot}.${pick.id}`);
  }
  assert.equal(content.toyNames.parts.head.red, "un ours");
  assert.equal(content.go[0], "abracadabra", "the magic word asked by voice for Go");
  assert.ok(content.toyWords.bear.includes("nounours"));
  assert.equal(content.screen.title, "La Fabrique à jouets du Père Noël");
  assert.equal(content.screen.finale, "Joyeux Noël");
  assert.ok(content.guide.situations.arrival);
});

test("optional offline file selects a static caption and its matching variant index", async (t) => {
  const overrides = { turn: ["Ready for a turn.", "The workshop is yours.", "Time to shine."] };
  const lines = { ...pack.lines, turn: ["Player {numero}."], welcome: "Welcome." };
  let offlineFile = null;
  t.mock.method(globalThis, "fetch", async (url) => {
    const path = url.split("/content/")[1].replace(/\.json$/, "");
    const body = path === "en/offline" ? offlineFile : path === "en/lines" ? lines
      : path === "en/pack" ? { ...pack.pack, numbers: ["zero", "one"] }
      : path.startsWith("en/") ? pack[path.slice(3)] : data[path];
    return { ok: body != null, status: body == null ? 404 : 200, json: async () => body };
  });
  assert.equal((await loadContent("en")).offlineLines.turn[0], "Player {numero}.");
  offlineFile = overrides;
  const content = await loadContent("en");
  assert.deepEqual(content.lines.turn.variants, ["Player {numero}."]);

  const said = [];
  const io = { random: () => 0, say: (text, meta) => said.push({ text, ...meta }) };
  const offline = createContext({ ...io, offlineSpeech: true }, content);
  const connected = createContext(io, content);
  try {
    await offline.say("turn", { numero: 1 });
    await offline.say("turn", { numero: 1 });
    assert.equal(offline.chatter("welcome"), true);
    await offline.hush();
    await connected.say("turn", { numero: 1 });
    assert.deepEqual(said, [
      { category: "turn", variant: 0, text: overrides.turn[0] },
      { category: "turn", variant: 1, text: overrides.turn[1] },
      { category: "welcome", variant: 0, text: "Welcome." },
      { category: "turn", text: "Player one." },
    ]);
  } finally {
    offline.dispose();
    connected.dispose();
  }
});

test("a pack without texts still gives every key, with empty values", () => {
  const content = mergeContent(data, {});
  assert.deepEqual(content.picks[1], data.picks[1]);
  assert.deepEqual(content.lines.turn, { emotion: null, info: true, variants: [] });
  assert.deepEqual(content.toyNames, {});
  assert.deepEqual(content.screen, {});
});
