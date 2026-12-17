import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, cpSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { checkData, checkLangsList, checkLanguage, loadData, loadReference, packLanguages, syllables, CONTENT_DIR, PACK_FILES, FREQUENT } from "../scripts/check-content.mjs";

const data = loadData();
const reference = loadReference();
const fixture = new URL("./fixtures/lang-incomplete", import.meta.url).pathname;
const frLines = JSON.parse(readFileSync(join(CONTENT_DIR, "fr", "lines.json"), "utf8"));

// A copy of the French pack, changed by `change(files)`, checked against the French reference.
function broken(change) {
  const dir = mkdtempSync(join(tmpdir(), "pack-"));
  cpSync(join(CONTENT_DIR, "fr"), dir, { recursive: true });
  const files = Object.fromEntries(["pack", "lines", "guide"].map((n) => [n, JSON.parse(readFileSync(join(dir, `${n}.json`), "utf8"))]));
  change(files);
  for (const [name, value] of Object.entries(files)) writeFileSync(join(dir, `${name}.json`), JSON.stringify(value));
  return checkLanguage(dir, data, reference);
}
const has = (problems, re) => assert.ok(problems.some((p) => re.test(p)), `no problem matching ${re} in:\n${problems.join("\n")}`);

test("the data and the French pack pass the checks", () => {
  assert.deepEqual(checkData(data), []);
  assert.deepEqual(checkLanguage(`${CONTENT_DIR}/fr`, data), []);
  assert.deepEqual(checkLanguage(`${CONTENT_DIR}/fr`, data, reference), []); // French against itself
});

test("optional offline variants follow the static speech rules", () => {
  const turn = ["À toi de jouer.", "La fabrique compte sur toi.", "La piste est à toi."];
  assert.deepEqual(broken((files) => { files.offline = { turn }; }), []);
  const problems = broken((files) => {
    files.offline = {
      unknown: turn,
      welcome: turn,
      turn: ["Encore {numero}.", "Prêt pour 2 tours ?"],
    };
  });
  has(problems, /offline.json: catégorie « unknown » inconnue/);
  has(problems, /offline.json: catégorie « welcome »: aucune variable/);
  has(problems, /offline.json: catégorie « turn »: il faut une liste de 3 à 6/);
  has(problems, /offline.json: catégorie « turn » variante 1: placeholder interdit/);
  has(problems, /offline.json: catégorie « turn » variante 2: chiffre dans le texte/);
  has(problems, /offline.json: catégorie « turn » variante 2: question interdite/);
});

test("the French pack has every category, with enough variants", () => {
  for (const category of Object.keys(data.lines)) {
    assert.ok(frLines[category].length >= (FREQUENT.includes(category) ? 5 : 3), category);
  }
});

test("an incomplete language pack gets the list of what is missing or wrong", () => {
  const problems = checkLanguage(fixture, data, reference);
  const found = (re) => has(problems, re);
  // Files to copy from content/fr
  for (const name of ["guide.json", "instructions.txt", "greeting.txt"]) {
    found(new RegExp(`fichier manquant : test/fixtures/lang-incomplete/${name.replace(".", "\\.")}`));
  }
  assert.equal(problems.filter((p) => p.startsWith("fichier manquant")).length, PACK_FILES.length - 2);
  // Screen texts, games, toys, go words and numbers
  found(/pack\.json: « screen\.finale » manquant/);
  found(/« screen\.playersKey » inconnu/);
  found(/« screen\.playVoice » manquant/);
  found(/jeu « modes\.mail » sans « label »/);
  found(/pièce « toyNames\.parts\.head\.yellow » manquante/);
  found(/pièce « toyNames\.parts\.feet\.red » manquante/);
  found(/« toyNames\.parts\.hands » inconnu/);
  found(/« toyNames\.toy »: placeholder « \{colour\} » inconnu/);
  found(/« toyNames\.wish\.head » manquant/);
  found(/« go » doit donner les mots/);
  found(/« numbers » doit donner les nombres en lettres/);
  // Picks: missing, unknown, keys
  found(/pick « green » manquant/);
  found(/pick « blue » inconnu/);
  found(/pick « yellow »: la touche « r » est déjà celle de « red »/);
  // Lines: missing categories, then the rules of every language
  found(/catégorie « mail_good » manquante/);
  found(/catégorie « turn »: 1 variantes, il en faut 5/);
  found(/catégorie « welcome » variante 3: question interdite/);
  found(/catégorie « welcome » variante 4: chiffre dans le texte/);
  found(/catégorie « welcome » variante 5: un seul point d'exclamation/);
  found(/catégorie « machine_toy » variante 1: placeholder « \{jouet\} » manquant/);
  found(/catégorie « machine_toy » variante 1: placeholder « \{toy\} » inconnu/);
  found(/catégorie « machine_toy » variante 2: placeholder « \{jouet\} » manquant/);
});

test("lines: words are counted with the longest toy name, and no line asks", () => {
  // the longest French toy is six words ("un dragon à rayures à roulettes")
  has(broken((f) => { f.pack.toyNames.parts.head.red = "un ours (brun)"; }), /pièce « toyNames\.parts\.head\.red »: parenthèse/);
  has(broken((f) => { f.pack.toyNames.toy = { red: "{head} {body} {feet}", green: "{head} {body} {feet}" }; }), /« toyNames\.toy\.yellow » manquant/);
  has(broken((f) => { f.lines.machine_toy[0] = "Et voilà {jouet}, tout beau, tout neuf, tout brillant, tout doux."; }), /machine_toy » variante 1: 16 mots/);
  has(broken((f) => { f.lines.idle[0] = "Tu es là ?"; }), /idle » variante 1: question interdite/);
  has(broken((f) => { f.lines.bye[0] = "Au revoir, les LUTINS."; }), /mot en capitales « LUTINS. »/);
  has(broken((f) => { f.lines.bye[0] = "Au revoir (les lutins)."; }), /parenthèse ou crochet interdit/);
  has(broken((f) => { f.lines.bye[0] = "Au revoir, les lutins..."; }), /points de suspension interdits/);
});

test("content/langs.json lists the complete packs, for the page without a server", () => {
  assert.deepEqual(checkLangsList(), []);
  assert.deepEqual(packLanguages(), ["de", "en", "es", "fr", "pt"]);
  assert.equal(packLanguages().includes("lang-incomplete"), false);
});

test("guide.json: the voice-play paragraph keeps the tool names, the marker, and the page texts", () => {
  const guide = JSON.parse(readFileSync(join(CONTENT_DIR, "fr", "guide.json"), "utf8"));
  for (const word of ["game_pick", "game_go", "game_menu", "[USINE]"]) assert.ok(guide.voicePlay.includes(word), word);
  const problems = broken((f) => {
    f.guide.voicePlay = f.guide.voicePlay.replaceAll("game_pick", "game_choisir");
    delete f.guide.page.voiceRound;
    delete f.guide.situations.arrival;
    f.guide.situations.toy = "Un jouet.";
  });
  has(problems, /« voicePlay » doit garder « game_pick »/);
  has(problems, /« page\.voiceRound » manquant/);
  has(problems, /situation « arrival » manquante/);
  has(problems, /situation « toy » inconnue/);
});

test("guide.json: the voice-play paragraph says the other rules still apply (voicePlayRules, before the bullets)", () => {
  const guide = JSON.parse(readFileSync(join(CONTENT_DIR, "fr", "guide.json"), "utf8"));
  assert.equal(guide.voicePlay.split("\n-")[0].split("{regles}").length, 2, "{regles} once, before the first bullet");
  assert.ok(guide.voicePlayRules.length > 40);
  has(broken((f) => { f.guide.voicePlay = f.guide.voicePlay.replace("{regles}", "Cette partie passe avant les règles."); }), /« voicePlay » doit contenir \{regles\} une seule fois/);
  has(broken((f) => { f.guide.voicePlay = `${f.guide.voicePlay.replace("{regles}", "")}\n{regles}`; }), /avant la première ligne « - »/);
  has(broken((f) => { delete f.guide.voicePlayRules; }), /« voicePlayRules » \(seule la règle des questions change/);
});

test("by voice, what the guide asks the children to say is long enough for the robot to hear", () => {
  assert.deepEqual(["go", "oui", "rouge", "gauche", "à gauche", "au milieu", "ganz links", "der Hase", "abracadabra"].map(syllables), [1, 1, 1, 1, 2, 3, 2, 2, 5]);
  has(broken((f) => { f.pack.picks.red.say = "gauche"; }), /pick « red »: « say » « gauche » trop court/);
  has(broken((f) => { f.pack.picks.red.say = "tout à gauche"; f.pack.picks.red.words = ["cœur"]; }), /« say » « tout à gauche » ne désigne pas cette couleur/);
  has(broken((f) => { delete f.pack.picks.green.say; }), /pick « green »: « say » .* manquant/);
  has(broken((f) => { f.pack.go = ["go", "abracadabra"]; }), /« go » commence par le mot magique .* « go » est trop court/);
  has(broken((f) => { f.guide.voicePlay = f.guide.voicePlay.replaceAll("abracadabra", "sésame"); }), /« voicePlay » doit demander le mot magique « abracadabra »/);
  has(broken((f) => { f.guide.page.voicePick = "Jeu à la voix : à gauche ou à droite"; }), /« page\.voicePick » doit demander « au milieu »/);
  has(broken((f) => { f.guide.page.voiceShown = "Jeu à la voix : {red} à gauche"; }), /« page\.voiceShown » doit contenir \{red\} \{green\} \{yellow\}/);
  has(broken((f) => { f.guide.page.voiceGo = "Jeu à la voix : le mot magique"; }), /« page\.voiceGo » doit contenir \{go\}/);
  has(broken((f) => { f.guide.page.voiceCarol = "Jeu à la voix : les chansons"; }), /« page\.voiceCarol » doit contenir \{chants\}/);
  // carols: their other names (words) each find their own carol
  has(broken((f) => { f.pack.carols.les_anges.words.push("Vive le vent"); }), /« carols\.les_anges »: « Vive le vent » est déjà le nom du chant/);
  // an alias that is another carol's label: the label's owner comes later in the list
  has(broken((f) => { f.pack.carols.jingle_bells.words.push(f.pack.carols.les_anges.label); }), /« carols\.les_anges »: « .+ » est déjà le nom du chant « jingle_bells »/);
  has(broken((f) => { f.pack.carols.jingle_bells.words = "Vive le vent"; }), /« carols\.jingle_bells\.words » doit être une liste/);
  // toyWords: every part has its names; a name never points to two parts shown together, nor to a colour.
  has(broken((f) => { delete f.pack.toyWords.rabbit; }), /« toyWords\.rabbit » doit donner les noms/);
  has(broken((f) => { f.pack.toyWords.bear[0] = "ours"; }), /« toyWords\.bear »: le premier nom, « ours », est trop court/);
  has(broken((f) => { f.pack.toyWords.rabbit.push("nounours"); }), /« nounours » ne trouve pas cette pièce parmi les trois de « head »/);
  has(broken((f) => { f.pack.toyWords.rocket.push("étoile"); }), /« toyWords\.rocket »: « étoile » est déjà un mot de la couleur « yellow »/);
  has(broken((f) => { f.pack.toyWords.unicorn = ["la licorne"]; }), /« toyWords\.unicorn » inconnu/);
  // A name may come back in another slot: the parts of one slot only are shown together.
  assert.deepEqual(broken((f) => { f.pack.toyWords.wheels.push("le lapin à roulettes"); }), []);
  // gearWords: every gear size has its names, the first long enough; a name never points to two sizes nor to a colour.
  has(broken((f) => { delete f.pack.gearWords.medium; }), /« gearWords\.medium » doit donner les noms/);
  has(broken((f) => { f.pack.gearWords.big[0] = "gros"; }), /« gearWords\.big »: le premier nom, « gros », est trop court/);
  has(broken((f) => { f.pack.gearWords.small.push("grand"); }), /« gearWords\.small »: « grand » ne trouve pas cette taille/);
  has(broken((f) => { f.pack.gearWords.big.push("droite"); }), /« gearWords\.big »: « droite » est déjà un mot de la couleur « yellow »/);
  has(broken((f) => { f.pack.gearWords.huge = ["le géant"]; }), /« gearWords\.huge » inconnu/);
});

test("instructions.txt keeps the marker and the rule of numbered players", () => {
  const dir = mkdtempSync(join(tmpdir(), "persona-"));
  cpSync(join(CONTENT_DIR, "fr"), dir, { recursive: true });
  const instructions = readFileSync(join(dir, "instructions.txt"), "utf8");
  writeFileSync(join(dir, "instructions.txt"), instructions.replaceAll("[USINE]", "[ATELIER]").replace("- Les enfants sont tes lutins", "- Les enfants jouent"));
  const problems = checkLanguage(dir, data, reference);
  has(problems, /le marqueur \[USINE\] doit rester tel quel/);
  has(problems, /aucune ligne ne commence par « - Les enfants sont tes lutins »/);
});
