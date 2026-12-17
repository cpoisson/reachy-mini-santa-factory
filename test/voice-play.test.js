// Voice play on the page: web/voice-play.js (the input queue shared by keys and voice actions, the
// microphone policy), with the real engine on the fake io of test/engine/fixtures.js.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createInputQueue, actionToInput, pickOf, carolOf, createMicPolicy, MIC_REARM_MS, VOICE_MIC_OPEN_SECONDS, HOLD_MAX_MS, shownNames, withShown, voiceDetail } from "../web/voice-play.js";
import { runGame, IDLE_REMINDERS_BEFORE_TITLE } from "../web/engine/story.js";
import { makeContent, createFakeIo, play, bot, MODE_KEYS, ABORT, seeded } from "./engine/fixtures.js";

const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const T = { timeout: 10000 };

// waits on real time, so its limit is in milliseconds (a count of 2 ms pauses ran short under load)
async function until(check, what = "condition", limitMs = 4000) {
  const end = performance.now() + limitMs;
  while (performance.now() < end) {
    if (check()) return;
    await pause(2);
  }
  if (!check()) assert.fail(`timed out waiting for ${what}`);
}

// ---- the queue: one path for keys and voice actions ------------------------------------------
test("queue: a voice action is judged by the wait's verdict, and only an ok one is handed over", async () => {
  const q = createInputQueue();
  assert.equal(q.offer({ type: "go" }), "not_now", "nobody waits");
  const verdict = (x) => (x.type === "pick" ? (x.id === "red" ? "not_now" : "ok") : "not_now");
  const waiting = q.nextInput({ timeoutMs: 1000, verdict });
  assert.equal(q.waiting, true);
  assert.equal(q.offer({ type: "go" }), "not_now");
  assert.equal(q.offer({ type: "pick", id: "red" }), "not_now");
  assert.equal(q.offer(null), "unknown");
  assert.equal(q.waiting, true, "a refusal leaves the wait as it was");
  assert.equal(q.offer({ type: "pick", id: "blue" }), "ok");
  assert.deepEqual(await waiting, { type: "pick", id: "blue" });
  assert.equal(q.waiting, false);
});

test("queue: a wait without the voice (a scene with voice: false) keeps the microphone closed and refuses what is said", async () => {
  const seen = [];
  const q = createInputQueue({ onWaiting: (on) => seen.push(on) });
  const waiting = q.nextInput({ timeoutMs: 1000, verdict: () => "ok", voice: false });
  assert.equal(q.waiting, true);
  assert.deepEqual(seen, [], "no wait by voice: the microphone is not opened");
  assert.equal(q.offer({ type: "pick", id: "red" }), "not_now");
  assert.equal(q.offer({ type: "go" }), "not_now");
  assert.equal(q.waiting, true, "the wait goes on, for the keys");
  assert.equal(q.press({ type: "pull", power: 1 }), true);
  assert.deepEqual(await waiting, { type: "pull", power: 1 });
  // the next scene asks by voice again: the microphone follows
  const next = q.nextInput({ timeoutMs: 1000, verdict: () => "ok" });
  assert.deepEqual(seen, [true]);
  assert.equal(q.offer({ type: "go" }), "ok");
  assert.deepEqual(await next, { type: "go" });
  assert.deepEqual(seen, [true, false]);
});

test("queue: a key and a voice action never both act on the same wait", async () => {
  const q = createInputQueue();
  const first = q.nextInput({ timeoutMs: 1000, verdict: () => "ok" });
  assert.equal(q.press({ type: "go" }), true);
  assert.equal(q.offer({ type: "go" }), "not_now", "the key took the wait");
  assert.deepEqual(await first, { type: "go" });

  const second = q.nextInput({ timeoutMs: 1000, verdict: () => "ok" });
  assert.equal(q.offer({ type: "pick", id: "red" }), "ok");
  assert.equal(q.press({ type: "pick", id: "green" }), false, "the voice action took the wait: the key is dropped");
  assert.deepEqual(await second, { type: "pick", id: "red" });

  // Keys are handed over whatever the verdict says (the engine sorts them out).
  const third = q.nextInput({ timeoutMs: 1000, verdict: () => "not_now" });
  assert.equal(q.press({ type: "pick", id: "green" }), true);
  assert.deepEqual(await third, { type: "pick", id: "green" });
});

test("queue: Escape with nobody waiting is kept for the next wait; a silent wait ends with null", async () => {
  const seen = [];
  const q = createInputQueue({ onWaiting: (on) => seen.push(on) });
  assert.equal(q.press({ type: "menu" }), false);
  assert.deepEqual(await q.nextInput({ timeoutMs: 1000 }), { type: "menu" });
  assert.equal(await q.nextInput({ timeoutMs: 0 }), null);
  assert.equal(await q.nextInput({ timeoutMs: 10 }), null);
  assert.deepEqual(seen, [true, false], "the drain is not a wait; the silent one starts and ends");
});

test("queue: someone playing without an input restarts the silence and leaves one stir for the drain", async () => {
  const q = createInputQueue();
  assert.equal(q.press({ type: "pick", id: "red" }), false, "nobody waits: dropped");
  assert.deepEqual(await q.nextInput({ timeoutMs: 0 }), { type: "stir" });
  assert.equal(await q.nextInput({ timeoutMs: 0 }), null, "one stir, read once");
  // A refused voice action during a wait: the wait goes on, its silence starts again.
  const started = Date.now();
  const waiting = q.nextInput({ timeoutMs: 80, verdict: () => "not_now" });
  await pause(50);
  assert.equal(q.offer({ type: "pick", id: "red" }), "not_now");
  assert.equal(await waiting, null);
  assert.ok(Date.now() - started >= 120, "the silence was counted from the refusal");
  assert.deepEqual(await q.nextInput({ timeoutMs: 0 }), { type: "stir" });
  q.stir();
  assert.deepEqual(await q.nextInput({ timeoutMs: 0 }), { type: "stir" }, "p, another key, a click beside");
});

test("a game.action becomes the input its key gives; unknown picks and games are refused", () => {
  const ctx = { picks: ["red", "blue"], scenes: [{ id: "mail", menu: true }, { id: "outside", menu: false }] };
  assert.deepEqual(actionToInput({ type: "pick", id: "blue" }, ctx), { type: "pick", id: "blue" });
  assert.deepEqual(actionToInput({ type: "go" }, ctx), { type: "go" });
  assert.deepEqual(actionToInput({ type: "mode", id: "story" }, ctx), { type: "mode", id: "story" });
  assert.deepEqual(actionToInput({ type: "mode", id: "mail" }, ctx), { type: "mode", id: "mail" });
  assert.deepEqual(actionToInput({ type: "menu" }, ctx), { type: "menu" });
  for (const bad of [{ type: "pick", id: "pink" }, { type: "mode", id: "outside" }, { type: "mode", id: "cooking" }, { type: "dance" }, null]) {
    assert.equal(actionToInput(bad, ctx), null);
  }
  assert.equal(actionToInput({ type: "pick", id: "red" }), null, "no picks given: none offered");
  // a carol of the concert, by its id or its name, whole or in part
  const carols = { jingle_bells: { label: "Jingle Bells" }, deck_the_halls: { label: "Deck the Halls" }, les_anges: { label: "Les anges dans nos campagnes" } };
  const withCarols = { ...ctx, carols };
  assert.deepEqual(actionToInput({ type: "mode", id: "les_anges" }, withCarols), { type: "mode", id: "les_anges" });
  assert.deepEqual(actionToInput({ type: "mode", id: "jingle bells" }, withCarols), { type: "mode", id: "jingle_bells" });
  assert.deepEqual(actionToInput({ type: "mode", id: "Les anges" }, withCarols), { type: "mode", id: "les_anges" });
  for (const id of ["the", "Silent Night", "jingle_bells"]) {
    assert.equal(actionToInput({ type: "mode", id }, id === "jingle_bells" ? ctx : withCarols), null, id);
  }
  const q = createInputQueue();
  q.nextInput({ timeoutMs: 20, verdict: () => "ok" });
  assert.equal(q.offer(actionToInput({ type: "mode", id: "cooking" }, ctx)), "unknown");
});

// ---- a pick named by its colour, its seal or its place, in the five languages -----------------
// The picks of a language as the page has them (web/content.js): the neutral data with the pack's words.
const LANGS = JSON.parse(readFileSync(new URL("../content/langs.json", import.meta.url), "utf8"));
const picksOf = (lang) => {
  const pack = JSON.parse(readFileSync(new URL(`../content/${lang}/pack.json`, import.meta.url), "utf8"));
  return makeContent().picks.map((p) => ({ ...p, ...pack.picks[p.id] }));
};
// What a child says for each pick: left, middle and right first, then the colour and the seal.
const SAID = {
  fr: {
    red: ["gauche", "à gauche", "À gauche !", "celui de gauche", "le sac de gauche", "rouge", "le cœur", "coeur"],
    green: ["milieu", "au milieu", "le sac du milieu", "celui du milieu", "au centre", "vert", "le sapin"],
    yellow: ["droite", "à droite", "celui de droite", "le sac de droite", "jaune", "l'étoile"],
  },
  en: {
    red: ["left", "on the left", "the left one", "the left bag", "red", "the heart"],
    green: ["middle", "in the middle", "the middle one", "center", "the centre", "green", "the tree"],
    yellow: ["right", "on the right", "the right one", "the right bag", "yellow", "the star"],
  },
  de: {
    red: ["links", "der linke", "den linken Sack", "rot", "das Herz"],
    green: ["Mitte", "in der Mitte", "der mittlere", "den mittleren Sack", "grün", "die Tanne", "der Baum"],
    yellow: ["rechts", "der rechte", "den rechten Sack", "gelb", "der Stern"],
  },
  es: {
    red: ["izquierda", "a la izquierda", "el de la izquierda", "rojo", "el corazón"],
    green: ["medio", "en el medio", "el del medio", "el centro", "verde", "el árbol"],
    yellow: ["derecha", "a la derecha", "el de la derecha", "amarillo", "la estrella"],
  },
  pt: {
    red: ["esquerda", "à esquerda", "o da esquerda", "vermelho", "o coração"],
    green: ["meio", "no meio", "o do meio", "ao centro", "verde", "a árvore"],
    yellow: ["direita", "à direita", "o da direita", "amarelo", "a estrela"],
  },
};

test("every language of the game has its words for the three places", () => {
  assert.deepEqual([...LANGS].sort(), Object.keys(SAID).sort());
});

for (const lang of LANGS) {
  test(`${lang}: left, middle and right name red, green and yellow; colours and seals still do`, () => {
    const picks = picksOf(lang);
    for (const [id, phrases] of Object.entries(SAID[lang])) {
      for (const said of phrases) {
        assert.equal(pickOf(said, picks), id, `${lang} « ${said} »`);
        assert.deepEqual(actionToInput({ type: "pick", id: said }, { picks }), { type: "pick", id }, `${lang} « ${said} »`);
      }
      assert.equal(pickOf(id, picks), id, "the pick id itself");
    }
    for (const said of ["", "bleu", "blue", "blau", "azul", "sac", null, 3]) assert.equal(pickOf(said, picks), null, `${lang} « ${said} »`);
  });

  test(`${lang}: by voice, the mail game answered with places finds every letter, wherever the sacks went`, T, async () => {
    const content = makeContent({ settings: { playMode: "voice" } });
    content.picks = picksOf(lang);
    const place = { red: SAID[lang].red[1], green: SAID[lang].green[1], yellow: SAID[lang].yellow[1] };
    // The child names the place where the letter's sack stands now (the fake factory follows it through the swaps).
    const unheard = [];
    const byPlace = (sim, right) => {
      if (right?.type !== "pick") return undefined;
      const input = actionToInput({ type: "pick", id: place[right.id] }, { picks: content.picks });
      if (!input) unheard.push(place[right.id]);
      return input ?? ABORT;
    };
    // seeded(4): the letter's sack ends on each of the three places at least once
    const f = await play({ random: seeded(4), script: [bot({ menu: MODE_KEYS.mail, stopAfter: "mail_done", wrong: byPlace })] }, content);
    assert.deepEqual(unheard, [], "every place understood");
    const letters = content.scenes.find((s) => s.id === "mail").solo.letters;
    const done = f.log.findIndex((e) => e.name === "say" && e.args[1]?.category === "mail_done");
    const pass = (name) => f.log.slice(0, done).filter((e) => e.name === `factory.${name}`).map((e) => e.args);
    assert.equal(pass("mailShuffle").length, letters);
    assert.deepEqual(pass("mailOpen").map(([, found]) => found), Array(letters).fill(true), "every place said opened the right sack");
    for (const id of ["red", "green", "yellow"]) assert.ok(f.ios("input").some(([x]) => x.type === "pick" && x.id === id), `${id} was said`);
  });
}

test("several picks named: the first one said; the app's ids still work in any language", () => {
  const picks = picksOf("fr");
  assert.equal(pickOf("à gauche, non, à droite", picks), "red");
  assert.equal(pickOf("le sapin à droite", picks), "green");
  assert.equal(pickOf("yellow", picks), "yellow");
  assert.equal(pickOf("gauche", ["red", "green", "yellow"]), null, "with ids alone, only the ids");
});

// ---- the machine: a toy named by what it is ------------------------------------------------------
const TOYS = JSON.parse(readFileSync(new URL("../content/toys.json", import.meta.url), "utf8"));
const packOf = (lang) => JSON.parse(readFileSync(new URL(`../content/${lang}/pack.json`, import.meta.url), "utf8"));
// What a child says for a part the machine shows, in each language (besides the pack's first name).
const NAMED = {
  fr: { bear: ["nounours", "le nounours", "l'ours", "un ourson", "la peluche"], rabbit: ["lapin", "le lapin", "le petit lapinou"], dragon: ["le dragon", "le dino", "le dinosaure"],
    spots: ["les pois", "à pois"], stripes: ["les rayures", "rayé"], spring: ["le ressort"], wheels: ["les roulettes", "les roues"], rocket: ["la fusée"], flippers: ["les palmes"] },
  en: { bear: ["the teddy bear", "teddy", "the bear"], rabbit: ["the bunny", "the rabbit"], dragon: ["the dragon", "the dino", "a dinosaur"],
    spots: ["the spotty one", "dots"], stripes: ["stripes", "the stripy one"], spring: ["the spring", "springy"], wheels: ["wheels"], rocket: ["the rocket"], flippers: ["flippers"] },
  de: { bear: ["der Teddybär", "den Bären", "Teddy"], rabbit: ["der Hase", "das Häschen"], dragon: ["den Drachen", "der Dino"],
    spots: ["die Punkte", "gepunktet"], stripes: ["die Streifen"], spring: ["die Sprungfeder"], wheels: ["die Räder"], rocket: ["die Rakete"], flippers: ["die Flossen"] },
  es: { bear: ["el osito", "el oso"], rabbit: ["el conejo", "el conejito"], dragon: ["el dragón", "el dino"],
    spots: ["los lunares"], stripes: ["las rayas"], spring: ["el muelle"], wheels: ["las ruedas"], rocket: ["los cohetes", "el cohete"], flippers: ["las aletas"] },
  pt: { bear: ["o ursinho", "o urso"], rabbit: ["o coelho", "o coelhinho"], dragon: ["o dragão", "o dino"],
    spots: ["as bolinhas"], stripes: ["as riscas"], spring: ["a mola"], wheels: ["as rodas"], rocket: ["o foguete"], flippers: ["as barbatanas"] },
};

for (const lang of LANGS) {
  test(`${lang}: at the machine, a part named by what it is goes to its place; short forms and places still work`, () => {
    const picks = picksOf(lang);
    const { toyWords } = packOf(lang);
    for (const slot of TOYS.slots) {
      const shown = shownNames(TOYS.parts[slot], toyWords);
      for (const [id, part] of Object.entries(TOYS.parts[slot])) {
        for (const said of [...NAMED[lang][part], ...toyWords[part]]) {
          assert.deepEqual(actionToInput({ type: "pick", id: said }, { picks, shown }), { type: "pick", id }, `${lang} ${slot} « ${said} »`);
        }
      }
      // The places, the colours and the seals still name their pick while the machine shows its parts.
      for (const [id, phrases] of Object.entries(SAID[lang])) {
        for (const said of phrases) assert.equal(pickOf(said, withShown(picks, shown)), id, `${lang} ${slot} « ${said} »`);
      }
    }
    // A part that is not shown now names nothing: the rabbit while the machine shows the feet.
    const feet = shownNames(TOYS.parts.feet, toyWords);
    assert.equal(actionToInput({ type: "pick", id: NAMED[lang].rabbit[0] }, { picks, shown: feet }), null);
    assert.equal(actionToInput({ type: "pick", id: NAMED[lang].bear[0] }, { picks }), null, "nothing shown: no toy name");
  });
}

test("a name shown on two picks is ambiguous: no pick; another word said still counts", () => {
  const picks = picksOf("fr");
  const shown = { red: ["la peluche", "ours"], green: ["la peluche", "lapin"], yellow: ["dragon"] };
  assert.equal(actionToInput({ type: "pick", id: "la peluche" }, { picks, shown }), null);
  assert.equal(actionToInput({ type: "pick", id: "peluche" }, { picks, shown }), null);
  assert.deepEqual(actionToInput({ type: "pick", id: "la peluche lapin" }, { picks, shown }), { type: "pick", id: "green" });
  assert.deepEqual(actionToInput({ type: "pick", id: "la peluche à droite" }, { picks, shown }), { type: "pick", id: "yellow" });
  assert.equal(pickOf("vert", [{ id: "red", words: ["vert"] }, { id: "green", words: ["vert"] }]), null);
  assert.equal(shownNames(null, {}), null);
  assert.equal(shownNames({ red: "bear" }, {}), null, "no word for the part: nothing nameable");
});

// ---- the machine: a gear named by its size --------------------------------------------------------
// What a child says for a gear the machine shows, in each language (besides the pack's words).
const GEARS_SAID = {
  fr: { small: ["le tout petit", "la petite"], medium: ["le moyen", "la moyenne"], big: ["le gros", "le plus grand", "l'énorme"] },
  en: { small: ["the little one", "the tiny one"], medium: ["the medium one"], big: ["the biggest", "the large one"] },
  de: { small: ["das Kleine", "das kleinste"], medium: ["das mittelgroße"], big: ["das Große", "das größte"] },
  es: { small: ["el pequeño", "el chiquito"], medium: ["el mediano"], big: ["el grande", "el más grande"] },
  pt: { small: ["a pequena", "a pequenina"], medium: ["a média"], big: ["a grande", "a enorme"] },
};
const LAYOUTS = [{ red: "small", green: "medium", yellow: "big" }, { red: "big", green: "small", yellow: "medium" }];

for (const lang of LANGS) {
  test(`${lang}: at the machine, a gear named by its size goes to its place; the places still work`, () => {
    const picks = picksOf(lang);
    const { gearWords } = packOf(lang);
    for (const layout of LAYOUTS) {
      const shown = shownNames(layout, gearWords);
      for (const [id, size] of Object.entries(layout)) {
        for (const said of [...GEARS_SAID[lang][size], ...gearWords[size]]) {
          assert.deepEqual(actionToInput({ type: "pick", id: said }, { picks, shown }), { type: "pick", id }, `${lang} « ${said} »`);
        }
      }
      for (const [id, phrases] of Object.entries(SAID[lang])) {
        for (const said of phrases) assert.equal(pickOf(said, withShown(picks, shown)), id, `${lang} « ${said} »`);
      }
    }
    assert.equal(actionToInput({ type: "pick", id: gearWords.big[0] }, { picks }), null, "nothing shown: no gear name");
  });
}

test("by voice with the engine: the gear puzzle played by naming the sizes", T, async () => {
  const { gearWords } = packOf("fr");
  const content = makeContent({ settings: { playMode: "voice" } });
  content.picks = picksOf("fr");
  const said = [];
  const bySize = (sim, right) => {
    const offer = sim.state.offer;
    if (right?.type !== "pick" || !offer) return undefined;
    const word = gearWords[offer[right.id]][0];
    said.push(word);
    return actionToInput({ type: "pick", id: word }, { picks: content.picks, shown: shownNames(offer, gearWords) }) ?? ABORT;
  };
  const f = await play({ script: [bot({ menu: MODE_KEYS.machine, stopAfter: "machine_done", wrong: bySize })] }, content);
  assert.deepEqual([...new Set(said)].sort(), ["le grand", "le moyen", "le petit"], said.join(", "));
  const pegs = f.log.find((e) => e.name === "factory.machineGears").args[0];
  const offers = f.log.filter((e) => e.name === "factory.machineOffer" && e.args[1]).map((e) => e.args[1]);
  const fits = f.log.filter((e) => e.name === "factory.machineFit").map((e) => e.args);
  assert.equal(fits.length, 3);
  for (const [i, pick] of fits) assert.equal(offers[i][pick], pegs[i]);
});

test("by voice, the guide is told what to have the children say, in phrases long enough to be heard", () => {
  const guide = JSON.parse(readFileSync(new URL("../content/fr/guide.json", import.meta.url), "utf8"));
  const { go, toyWords, gearWords } = packOf("fr");
  const opts = { page: guide.page, go, toyWords };
  assert.match(voiceDetail("door_ask", opts), /« abracadabra »/);
  assert.match(voiceDetail("machine_go", opts), /abracadabra/);
  assert.match(voiceDetail("mail_find", opts), /« à gauche », « au milieu » ou « à droite »/);
  assert.equal(voiceDetail("mail_bad", opts), voiceDetail("mail_find", opts), "after a wrong sack, the child picks again");
  const words = { ...opts, toyWords: gearWords };
  assert.match(voiceDetail("machine_gear", { ...words, shown: { red: "big", green: "small", yellow: "medium" } }), /le grand à gauche, le petit au milieu, le moyen à droite/);
  assert.match(voiceDetail("machine_gear_big", { ...words, shown: { red: "small", green: "medium", yellow: "big" } }), /le petit à gauche, le moyen au milieu, le grand à droite/);
  assert.equal(voiceDetail("machine_gear", words), voiceDetail("mail_find", opts), "nothing shown known: the places");
  for (const category of ["mail_good", "machine_toy", "idle", "arrival", "turn"]) assert.equal(voiceDetail(category, opts), null, category);
  assert.equal(voiceDetail("door_ask", { ...opts, page: {} }), null, "a pack without the texts: nothing added");
});

// ---- a carol named on the concert's page (game_pick { name }: the app sends the child's words on) ----
const CAROL_IDS = makeContent().scenes.find((s) => s.id === "choir").carols;
const onCarolsOf = (lang) => ({ picks: picksOf(lang), scenes: makeContent().scenes, carols: packOf(lang).carols, onCarols: true });

for (const lang of LANGS) {
  test(`${lang}: on the page of carols, each carol by its name, its other names, or in a phrase`, () => {
    const ctx = onCarolsOf(lang);
    for (const id of CAROL_IDS) {
      const { label, words = [] } = ctx.carols[id];
      for (const said of [label, label.toUpperCase(), ...words, `${words[0] ?? label} !`]) {
        assert.deepEqual(actionToInput({ type: "pick", id: said }, ctx), { type: "mode", id }, `${lang} « ${said} »`);
        assert.deepEqual(actionToInput({ type: "mode", id: said }, ctx), { type: "mode", id }, `${lang} game_menu « ${said} »`);
      }
    }
    // the left and right picks still move the light; other words name nothing
    assert.deepEqual(actionToInput({ type: "pick", id: "red" }, ctx), { type: "pick", id: "red" });
    assert.deepEqual(actionToInput({ type: "pick", id: SAID[lang].yellow[1] }, ctx), { type: "pick", id: "yellow" });
    for (const said of ["Silent Night", "Petit papa Noël", "the", "o", "la"]) assert.equal(actionToInput({ type: "pick", id: said }, ctx), null, `${lang} « ${said} »`);
    // off the page of carols, a carol's name is no pick
    assert.equal(actionToInput({ type: "pick", id: ctx.carols.jingle_bells.label }, { ...ctx, onCarols: false }), null);
  });
}

test("fr: English titles said roughly, as French children say them, and the French names", () => {
  const ctx = onCarolsOf("fr");
  const said = {
    jingle_bells: ["jingle bells", "Jingle Bell", "jingueul bell", "dingle bells", "djingle bel", "vive le vent", "je veux Jingle Bells"],
    we_wish_you: ["we wish you a merry christmas", "merry christmas", "we wish you"],
    deck_the_halls: ["deck the halls", "deck ze hall", "fa la la"],
    o_tannenbaum: ["O Tannenbaum", "o tanenbaum", "mon beau sapin"],
    les_anges: ["les anges", "les anges dans nos campagne", "la chanson des anges", "gloria"],
  };
  for (const [id, phrases] of Object.entries(said)) {
    for (const words of phrases) assert.deepEqual(actionToInput({ type: "pick", id: words }, ctx), { type: "mode", id }, `« ${words} »`);
  }
  assert.equal(carolOf("jingueul bell", ctx.carols, { rough: false }), null, "a rough name only when asked for");
});

test("on the page of carols, a pick is only a pick: the middle is never a carol", () => {
  for (const lang of LANGS) {
    const ctx = onCarolsOf(lang);
    assert.deepEqual(actionToInput({ type: "pick", id: "green" }, ctx), { type: "pick", id: "green" }, lang);
    assert.deepEqual(actionToInput({ type: "pick", id: SAID[lang].green[0] }, ctx), { type: "pick", id: "green" }, lang);
  }
});

test("game_menu names the choir by its id and each carol by its name", () => {
  const ctx = { ...onCarolsOf("fr"), onCarols: false };
  assert.deepEqual(actionToInput({ type: "mode", id: "choir" }, ctx), { type: "mode", id: "choir" });
  assert.deepEqual(actionToInput({ type: "mode", id: "Mon beau sapin" }, { ...ctx, onCarols: true }), { type: "mode", id: "o_tannenbaum" });
});

test("by voice, the guide is told the names of the carols on the concert's page", () => {
  for (const lang of LANGS) {
    const guide = JSON.parse(readFileSync(new URL(`../content/${lang}/guide.json`, import.meta.url), "utf8"));
    const labels = CAROL_IDS.map((id) => packOf(lang).carols[id].label);
    const detail = voiceDetail("choir_choose", { page: guide.page, carols: labels });
    for (const label of labels) assert.ok(detail.includes(label), `${lang}: ${label}`);
    assert.match(detail, /game_menu/);
    assert.match(guide.situations.choir_choose, /game_menu/, `${lang}: a carol is named through game_menu`);
    assert.equal(voiceDetail("choir_choose", { page: guide.page }), null, "no carols, nothing added");
  }
});

// ---- the microphone ----------------------------------------------------------------------------
function fakeTimers() {
  let id = 0;
  const pending = new Map();
  return {
    setTimeout: (fn, ms) => (pending.set(++id, { fn, ms }), id),
    clearTimeout: (key) => pending.delete(key),
    fire() {
      const due = [...pending.entries()];
      pending.clear();
      for (const [, { fn }] of due) fn();
      return due.map(([, { ms }]) => ms);
    },
    get count() {
      return pending.size;
    },
  };
}

function micSetup({ voice = true } = {}) {
  const calls = [];
  const signs = [];
  const timers = fakeTimers();
  const mic = createMicPolicy({ mic: async (on) => calls.push(on), setListening: (on) => signs.push(on), voice, timers, log: { warn() {} } });
  return { mic, calls, signs, timers };
}

test("mic: quiet (the choir sings) closes it and ignores push-to-talk until it ends", async () => {
  const { mic, calls } = micSetup();
  mic.hold(true);
  mic.setQuiet(true);
  assert.equal(mic.open, false, "a held p is let go");
  mic.hold(true);
  mic.setWaiting(true);
  assert.equal(mic.open, false, "neither p nor a wait opens it");
  mic.setQuiet(false);
  assert.equal(mic.open, true, "the wait goes on once the carol is over");
  mic.hold(false);
  await mic.settled();
  assert.deepEqual(calls, [true, false, true]);
});

test("mic by voice: open while the engine waits, closed while the guide speaks, shown on the screen", async () => {
  const { mic, calls, signs } = micSetup();
  mic.setWaiting(true);
  await mic.settled();
  assert.deepEqual(calls, [true]);
  let release;
  const speech = mic.speaking(() => new Promise((r) => (release = r)));
  await mic.settled();
  assert.deepEqual(calls, [true, false], "closed for the guide's line");
  release("done");
  assert.equal(await speech, "done");
  await mic.settled();
  assert.deepEqual(calls, [true, false, true], "open again once the guide has finished, the wait going on");
  mic.setWaiting(false);
  await mic.settled();
  assert.deepEqual(calls, [true, false, true, false]);
  assert.deepEqual(signs, [true, false, true, false]);
  // A wait that starts while the guide speaks opens nothing until he is done.
  const quiet = micSetup();
  const line = quiet.mic.speaking(() => pause(10));
  quiet.mic.setWaiting(true);
  await quiet.mic.settled();
  assert.deepEqual(quiet.calls, []);
  await line;
  await quiet.mic.settled();
  assert.deepEqual(quiet.calls, [true]);
});

test("mic by voice: re-armed (muted, then opened) before the app's limit, only while open", async () => {
  assert.ok(MIC_REARM_MS < VOICE_MIC_OPEN_SECONDS * 1000);
  const { mic, calls, timers } = micSetup();
  mic.setWaiting(true);
  assert.deepEqual(timers.fire(), [MIC_REARM_MS]);
  assert.deepEqual(timers.fire(), [MIC_REARM_MS], "and again for a very long wait");
  await mic.settled();
  assert.deepEqual(calls, [true, false, true, false, true]);
  mic.setWaiting(false);
  assert.equal(timers.count, 0, "closed: nothing to re-arm");
});

test("mic: push-to-talk works in both ways of playing; with keys a wait opens nothing", async () => {
  const keys = micSetup({ voice: false });
  keys.mic.setWaiting(true);
  keys.mic.hold(true);
  keys.mic.hold(true);
  keys.mic.hold(false);
  await keys.mic.settled();
  assert.deepEqual(keys.calls, [true, false]);
  assert.deepEqual(keys.signs, [], "no sign with keys, as before");
  assert.equal(keys.timers.count, 0);

  const voice = micSetup();
  voice.mic.setWaiting(true);
  voice.mic.hold(true);
  voice.mic.hold(false);
  await voice.mic.settled();
  assert.deepEqual(voice.calls, [true], "releasing p during a wait leaves it open");
  voice.mic.setWaiting(false);
  voice.mic.hold(true);
  voice.mic.hold(false);
  await voice.mic.settled();
  assert.deepEqual(voice.calls, [true, false, true, false]);
});

test("mic: a hidden page closes it at once and never re-arms it; visible again, it opens per the rules", async () => {
  const { mic, calls, signs, timers } = micSetup();
  mic.setWaiting(true);
  mic.setHidden(true);
  assert.equal(mic.open, false);
  assert.equal(timers.count, 0, "nothing re-armed while hidden");
  mic.hold(true);
  assert.equal(mic.open, false, "not even p");
  mic.hold(false);
  mic.setHidden(false);
  assert.equal(mic.open, true, "the wait goes on: open again");
  await mic.settled();
  assert.deepEqual(calls, [true, false, true]);
  assert.deepEqual(signs, [true, false, true]);
  // Hidden with the microphone already closed by the policy: closed again anyway (a game's own listening).
  const idle = micSetup();
  idle.mic.setHidden(true);
  await idle.mic.settled();
  assert.deepEqual(idle.calls, [false]);
});

test("mic: p opens for HOLD_MAX_MS at most and is never re-armed; a held key repeating does not reopen it", async () => {
  assert.equal(HOLD_MAX_MS, 30000);
  const { mic, calls, timers } = micSetup({ voice: false });
  mic.hold(true);
  mic.hold(true);
  assert.deepEqual(timers.fire(), [HOLD_MAX_MS], "only the hold limit, no re-arm");
  assert.equal(mic.open, false);
  mic.hold(false);
  await mic.settled();
  assert.deepEqual(calls, [true, false]);
  const voice = micSetup();
  voice.mic.hold(true);
  assert.deepEqual(voice.timers.fire(), [HOLD_MAX_MS], "by voice too, outside a wait");
});

// ---- with the real engine ----------------------------------------------------------------------
// The engine on the fake io, its inputs through the page's queue, its lines through the mic policy.
function voiceGame({ title = false, idleMs = 300, voice = true, prepare = null } = {}) {
  const content = makeContent();
  content.settings.players = 1;
  content.settings.idleMs = idleMs;
  const fake = createFakeIo();
  const calls = [];
  const opened = []; // [on, ms] for each change of the microphone, in real time
  const mic = createMicPolicy({ mic: async (on) => calls.push(on), setListening: (on) => opened.push([on, performance.now()]), voice, log: { warn() {} } });
  // The title screen: the game waits there until the test lets it go.
  const titles = [];
  if (title) {
    fake.io.title = () => new Promise((resolve) => titles.push({ mic: mic.open, waiting: queue.waiting, back: resolve }));
  }
  const queue = createInputQueue({ onWaiting: (on) => mic.setWaiting(on) });
  const saidWithMic = [];
  const say = fake.io.say;
  fake.io.say = (text, meta) => mic.speaking(() => {
    saidWithMic.push([text.split(" ")[0], mic.open]);
    return say(text, meta);
  });
  fake.io.nextInput = queue.nextInput;
  prepare?.(content, fake);
  const game = runGame(fake.io, content);
  const act = async (action) => {
    await until(() => queue.waiting, `a wait before ${JSON.stringify(action)}`);
    return queue.offer(actionToInput(action, { picks: content.picks, scenes: content.scenes }));
  };
  const end = async () => {
    fake.controller.abort();
    await game;
  };
  return { fake, queue, mic, calls, opened, titles, saidWithMic, act, end, content };
}

test("by voice with the engine: the menu's verdicts, then a workshop chosen by voice", T, async () => {
  const g = voiceGame();
  assert.equal(await g.act({ type: "go" }), "not_now", "Go is no choice on the menu");
  assert.equal(await g.act({ type: "mode", id: "cooking" }), "unknown", "no such workshop");
  assert.equal(await g.act({ type: "mode", id: "mail" }), "ok");
  await until(() => g.fake.cats().includes("turn") || g.fake.cats().length > 2, "the workshop to start");
  await g.end();
  assert.deepEqual(g.saidWithMic.filter(([, open]) => open), [], "never open while the guide speaks");
  assert.ok(g.calls.filter((on) => on).length >= 2, "opened for the menu and for the workshop");
});

test("by voice with the engine: a key and a voice action at once act once; the mic closes on Escape", T, async () => {
  const g = voiceGame();
  assert.equal(await g.act({ type: "mode", id: "mail" }), "ok");
  await until(() => g.queue.waiting, "the first wait of the workshop");
  assert.equal(g.mic.open, true);
  g.queue.press({ type: "menu" });
  assert.equal(g.mic.open, false, "closed at once on Escape");
  await until(() => g.fake.calls("showMenu").filter(([m]) => m).length === 2, "the menu again");
  await g.end();
});

test("by voice with the engine: a carol named on its page; the microphone stays closed while the ducks sing, and the menu follows at once", T, async () => {
  let sung = null; // the carol lasts until the test ends it
  let carolPage = false;
  const g = voiceGame({
    prepare: (content, fake) => {
      content.carols = packOf("fr").carols;
      content.picks = picksOf("fr");
      const factory = fake.io.factory;
      fake.io.factory = Object.create(factory, {
        flock: { value: (step, piece) => { factory.flock(step, piece); return step === "choir" ? new Promise((r) => (sung = r)) : Promise.resolve(); } },
        showCarols: { value: (page) => { carolPage = Boolean(page); return factory.showCarols(page); } },
      });
    },
  });
  const say = (action) => g.queue.offer(actionToInput(action, { picks: g.content.picks, scenes: g.content.scenes, carols: g.content.carols, onCarols: carolPage }));
  try {
    assert.equal(await g.act({ type: "mode", id: "choir" }), "ok");
    await until(() => carolPage && g.queue.waiting && g.mic.open, "the page of carols, listening");
    assert.equal(say({ type: "pick", id: "vive le vent" }), "ok", "its French name picks Jingle Bells");
    await until(() => sung, "the choir singing");
    assert.deepEqual(g.fake.calls("flock"), [["gather", "jingle_bells"], ["choir", "jingle_bells"]]);
    const opened = g.calls.length;
    for (let i = 0; i < 5; i++) {
      await pause(60);
      assert.equal(g.mic.open, false, "closed while the ducks sing");
      assert.equal(say({ type: "pick", id: "red" }), "not_now", "no voice action meanwhile");
    }
    assert.deepEqual(g.calls.slice(opened).filter((on) => on), [], "never opened during the carol");
    assert.equal(g.opened.filter(([on]) => on).length, g.opened.filter(([on]) => !on).length, "no listening sign");
    const menus = () => g.fake.calls("showMenu").filter(([m]) => m).length;
    const end = performance.now();
    sung();
    await until(() => menus() === 2, "the menu after the carol");
    assert.ok(performance.now() - end < 300, `the menu ${Math.round(performance.now() - end)} ms after the bow`);
    await until(() => g.mic.open, "listening again on the menu");
  } finally {
    sung?.();
    await g.end();
  }
});

// ---- nobody plays: the overall guarantee -----------------------------------------------------------
// Seconds the microphone is open, in total, after the last input when nobody plays: one idleMs per
// idle reminder before the title screen (the lines are said with it closed).
const openAfter = (opened, from, until) => {
  let total = 0;
  let since = null;
  for (const [on, at] of opened) {
    if (on && since == null) since = Math.max(at, from);
    if (!on && since != null) {
      total += Math.max(0, at - since);
      since = null;
    }
  }
  if (since != null) total += until - since;
  return total;
};

test("nobody plays, by voice: open at most IDLE_REMINDERS_BEFORE_TITLE x idleMs after the last input, then the title", T, async () => {
  const idleMs = 300;
  const g = voiceGame({ title: true, idleMs });
  assert.equal(await g.act({ type: "mode", id: "mail" }), "ok");
  const last = performance.now();
  await until(() => g.titles.length === 1, "the title screen");
  const atTitle = performance.now();
  const cats = g.fake.cats();
  assert.deepEqual(cats.slice(-3), ["idle", "idle", "back_to_title"]);
  assert.deepEqual(g.saidWithMic.filter(([, open]) => open), [], "every line with the microphone closed");
  assert.equal(g.titles[0].mic, false, "closed on the title screen");
  assert.equal(g.titles[0].waiting, false, "nothing waits for a child there");
  const open = openAfter(g.opened, last, atTitle);
  assert.ok(open <= IDLE_REMINDERS_BEFORE_TITLE * idleMs + 60, `open ${Math.round(open)} ms after the last input`);
  assert.ok(open >= IDLE_REMINDERS_BEFORE_TITLE * idleMs - 60, "and it was open for every wait");
  // Nothing opens it while the title screen is up; the space bar brings back the menu, and listening.
  await pause(3 * idleMs);
  assert.equal(g.mic.open, false);
  assert.equal(g.fake.cats().at(-1), "back_to_title", "no reminder on the title screen");
  g.titles[0].back();
  await until(() => g.mic.open, "listening again on the menu");
  assert.equal(g.fake.cats().at(-1), "menu");
  await g.end();
});

test("nobody plays: a refused voice action counts as playing, and the keys go back to the title too", T, async () => {
  const idleMs = 200;
  const g = voiceGame({ title: true, idleMs });
  assert.equal(await g.act({ type: "mode", id: "mail" }), "ok");
  // the reminders of the mail game: the how-to (said once before, at the first letter), then idle
  const reminders = () => g.fake.cats().filter((c) => c === "idle" || c === "mail_find").length - 1;
  await until(() => reminders() === 1, "the first reminder");
  assert.equal(await g.act({ type: "pick", id: "pink" }), "unknown", "a child spoke");
  await until(() => g.titles.length === 1, "the title screen");
  assert.equal(reminders(), 1 + IDLE_REMINDERS_BEFORE_TITLE, "the whole count again after the refusal");
  await g.end();

  const keys = voiceGame({ title: true, idleMs, voice: false });
  await until(() => keys.queue.waiting, "the menu");
  keys.queue.press({ type: "mode", key: "2" });
  await until(() => keys.titles.length === 1, "the title screen, with keys");
  assert.deepEqual(keys.fake.cats().slice(-3), ["idle", "idle", "back_to_title"]);
  assert.deepEqual(keys.calls, [], "with keys the microphone never opened");
  await keys.end();
});
