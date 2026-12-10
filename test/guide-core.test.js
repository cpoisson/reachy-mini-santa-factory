import { test } from "node:test";
import assert from "node:assert/strict";
import { composeEvent, composeGesture, composeLook, createRpc, gestureCategories, gestureMove, infoCategories } from "../web/guide-core.js";
import { categories, fr } from "./fixtures/guide.js";

test("the category sets come from lines.json: info and gesture flags", () => {
  assert.deepEqual([...infoCategories(categories)].sort(), ["mail_intro", "menu", "turn"]);
  assert.deepEqual([...gestureCategories(categories)].sort(), ["door_open", "takeoff", "welcome", "wrap_oops"]);
  assert.equal(infoCategories(null).size, 0);
  assert.equal(gestureMove({ move: "yes1", category: "mail_good" }, categories), null, "a frequent line has no gesture");
  assert.equal(gestureMove({ move: "yes1", category: "mail_good", alone: true }, categories), "yes1");
  assert.equal(gestureMove({ move: "oops1", category: "wrap_oops" }, categories), "oops1");
  assert.equal(gestureMove({ move: "oops1", category: "unknown_one" }, categories), null);
  assert.equal(gestureMove({ move: "oops1", category: "toString" }, categories), null, "not an inherited property");
});

test("composeEvent: info lines are announced, flavour lines are ideas", () => {
  assert.equal(
    composeEvent({ text: "Assistant numéro trois, à toi !", category: "turn" }, fr, categories),
    "[USINE] C'est au tour d'un autre assistant de jouer. À annoncer : Assistant numéro trois, à toi !",
  );
  assert.equal(composeEvent({ text: "Bravo !", category: "mail_good" }, fr, categories), "[USINE] La lettre est dans le bon sac. Idée : Bravo !");
  assert.equal(
    composeEvent({ text: "Trions !", category: "mail_intro", detail: "Trois sceaux : cœur, sapin, étoile. " }, fr, categories),
    "[USINE] Début du tri du courrier. Trois sceaux : cœur, sapin, étoile. À annoncer : Trions !",
  );
  // No category, an unknown one, or no categories at all: announced as it is.
  assert.equal(composeEvent({ text: "Autre chose." }, fr, categories), "[USINE] À annoncer : Autre chose.");
  assert.equal(composeEvent({ text: "Autre chose.", category: "nope" }, fr), "[USINE] À annoncer : Autre chose.");
  // A category without a situation text is announced too; with one and no flag, it is an idea.
  assert.equal(composeEvent({ text: "Hum.", category: "idle" }, fr, categories), "[USINE] À annoncer : Hum.");
  assert.equal(composeEvent({ text: "Hum.", category: "menu" }, fr, categories), "[USINE] Le menu des ateliers s'affiche. À annoncer : Hum.");
  assert.equal(composeEvent({ text: "Hum.", category: "mail_good" }, fr, {}), "[USINE] La lettre est dans le bon sac. Idée : Hum.");
});

test("composeGesture: a move of the game becomes a tool order, strong moments only", () => {
  assert.match(composeGesture({ move: "oops1", category: "wrap_oops" }, fr, categories), /^\[USINE\] Silence.*play_emotion.*« embarrassed »/);
  assert.match(composeGesture({ move: "dance1", category: "takeoff" }, fr, categories), /appelle l'outil dance\.$/);
  assert.match(composeGesture({ move: "serenity1", category: "welcome" }, fr, categories), /« relief »/);
  assert.match(composeGesture({ move: "inquiring1", category: "welcome" }, fr, categories), /« attentive »/);
  assert.equal(composeGesture({ move: "yes1", category: "mail_good" }, fr, categories), null); // frequent line: no gesture
  assert.match(composeGesture({ move: "yes1", alone: true }, fr, categories), /« yes »/);
  assert.equal(composeGesture({ move: "toc-toc-toc", category: "welcome" }, fr, categories), null); // no fitting tool
  assert.equal(composeGesture({ category: "welcome" }, fr, categories), null);
});

test("composeLook: towards the screen, away from it, back to the children", () => {
  assert.match(composeLook({ where: "screen" }, fr), /Ne dis rien.*move_head.*« left »/);
  assert.match(composeLook({ where: "away" }, fr), /« right »/);
  assert.match(composeLook({ where: "front" }, fr), /« front »/);
  assert.match(composeLook({ where: "screen", screenSide: "right" }, fr), /« right »/);
  assert.match(composeLook({ where: "away", screenSide: "right" }, fr), /« left »/);
  assert.equal(composeLook({ where: "up" }, fr), null);
});

test("createRpc: calls get their answer, notifications reach listeners, close stops coming back", async () => {
  const { fakeApp } = await import("./fake-app.js");
  const app = fakeApp();
  const rpc = createRpc({ url: "ws://robot/rpc", WebSocketImpl: app.WebSocket, retryMs: 5 });
  assert.deepEqual(await rpc.call("conversation.mic", { muted: true }), { muted: true });
  await assert.rejects(rpc.call("nothing.here"), /Method not found/);
  const heard = [];
  rpc.on("conversation.level", (p) => heard.push(p.rms));
  app.notify("conversation.level", { role: "assistant", rms: 0.5 });
  assert.deepEqual(heard, [0.5]);
  rpc.close();
  await new Promise((r) => setTimeout(r, 30));
  assert.equal(app.sockets.length, 1, "no reconnection once closed");

  // Nobody answers: the call fails, and a closed client does not try again.
  const nobody = fakeApp({ reachable: false });
  const lost = createRpc({ url: "ws://robot/rpc", WebSocketImpl: nobody.WebSocket, retryMs: 5 });
  await assert.rejects(lost.call("game.config"), /cannot reach/);
  lost.close();
  const tries = nobody.sockets.length;
  await new Promise((r) => setTimeout(r, 30));
  assert.equal(nobody.sockets.length, tries);
});
