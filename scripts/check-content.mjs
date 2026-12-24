// Checks the game content against the contract (docs/specs/contract.md, route C): the
// language-free data of content/*.json once, then every language directory found (content/fr...),
// or only the ones named.
// Usage: node scripts/check-content.mjs [langue...]
//        node scripts/check-content.mjs --write-langs   (writes content/langs.json, then checks)
// Exits 1 with one line per problem, or prints OK and exits 0.
// The translators' guide: docs/specs/traduction.md. The writing rules: docs/specs/personnalite.md.

import { readFileSync, readdirSync, existsSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { toyName, partName } from '../web/engine/words.js';
import { pickOf, shownNames, withShown, plainWords } from '../web/voice-play.js';
import { GEAR_SIZES } from '../web/engine/machine.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
export const CONTENT_DIR = join(root, 'content');

/** Every file of a language pack, in content/<langue>/. */
export const PACK_FILES = ['pack.json', 'lines.json', 'guide.json', 'instructions.txt', 'greeting.txt'];

// Lines said often: they need more variants, so that they do not sound repeated.
export const FREQUENT = ['mail_good', 'mail_bad', 'machine_good', 'sleigh_where', 'sleigh_side', 'sleigh_fit', 'sleigh_row', 'flight_star', 'wrap_perfect', 'idle', 'turn'];
const MIN_VARIANTS = 3;
const MIN_FREQUENT = 5;
// The placeholders every variant of a category must keep, and every placeholder the engine fills.
export const PLACEHOLDERS = {
  turn: ['{numero}'],
  machine_toy: ['{jouet}'],
  flight_done: ['{nombre}'],
  flight_stars: ['{nombre}'],
  choir_intro: ['{chant}'],
};
const KNOWN_PLACEHOLDERS = ['{numero}', '{prenom}', '{jouet}', '{piece}', '{nombre}', '{chant}'];
// Only one line asks a question: the microphone opens for the child's answer.
const QUESTIONS = []; // lines that must ask (the game listens for the answer): none now
const MAX_WORDS = 14;

// Words of guide.json « voicePlay » that the app and the game read as they are: the tools of the
// Reachy Mini app, the page's refusals, the marker of the game's messages.
export const MARKER = '[USINE]';
export const VOICE_PLAY_WORDS = ['game_pick', 'game_go', 'game_menu', 'not_now', 'unknown', MARKER];
// Where guide.json « voicePlay » takes « voicePlayRules »: the sentence that limits its precedence.
export const VOICE_PLAY_RULES = '{regles}';
// The texts the page builds around a line: required in every pack.
export const PAGE_TEXTS = ['turnByName', 'turnOf', 'voiceRound', 'voiceGo', 'voicePick', 'voiceShown', 'voiceCarol'];
// What the guide asks the children to say by voice must pass the robot's voice detector, which
// misses very short words (« oui », « go », « rouge » alone): a phrase of two syllables at least,
// and a launch word for Go of three at least (docs/specs/contract.md, "Voice").
export const MIN_ASKED = { syllables: 2, letters: 6 };
export const MIN_GO = { syllables: 3, letters: 8 };
/**
 * Syllables, roughly: the groups of vowels of each word, accents removed, a final « e » or « es »
 * after a consonant not counted when the word has another vowel (« gauche » → 1, « à gauche » → 2,
 * « au milieu » → 3, « go » → 1).
 */
export const syllables = (text) =>
  (String(text).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().match(/\p{L}+/gu) ?? [])
    .map((word) => {
      const groups = word.match(/[aeiouy]+/g) ?? [];
      return groups.length > 1 && /[^aeiouy]es?$/.test(word) ? groups.length - 1 : groups.length;
    })
    .reduce((a, b) => a + b, 0);
const letterCount = (text) => String(text).replace(/[^\p{L}]/gu, '').length;
const longEnough = (text, min) => syllables(text) >= min.syllables && letterCount(text) >= min.letters;
// A pick key is one lowercase letter (so never the space bar, a digit, Entrée or Échap), and
// never `p`, held down to open the microphone. The settings open with Tab, in every language.
const RESERVED_KEYS = ['p'];
// Texts of the screen required in every pack: the game, the decor, the settings screen
// (web/settings-screen.js). The other keys of the French screen are required by the reference.
export const SCREEN_TEXTS = [
  'title', 'go', 'space', 'player', 'finale', 'music',
  'decorHub', 'decorSacks', 'decorModels', 'decorMail', 'calendarDays', 'calendarTonight', 'calendarChristmas',
  'settings', 'language', 'players', 'playersNames', 'playersNote', 'playersForget', 'play', 'playAuto',
  'playAutoHint', 'playVoice', 'playVoiceHint', 'playKeys', 'playKeysHint', 'playNoVoice', 'screenSide',
  'screenLeft', 'screenRight', 'safeShell', 'cancel', 'ok',
];

// Rules for any sentence Reachy says aloud, in every language. `where` names the place in the report.
// `counted`: the text whose words are counted (placeholders replaced by their longest value).
function checkSpeech(problem, text, where, { maxWords = null, question = false, counted = text } = {}) {
  if (typeof text !== 'string' || text.trim() === '') {
    problem(`${where}: texte vide ou non textuel`);
    return;
  }
  const words = text.trim().split(/\s+/);
  // French puts a space before « : », « ! » and « ? »: a sign alone is not a word.
  const count = String(counted).trim().split(/\s+/).filter((w) => /[\p{L}\p{N}{]/u.test(w)).length;
  if (maxWords !== null && count > maxWords) {
    problem(`${where}: ${count} mots, maximum ${maxWords} (« ${counted} »)`);
  }
  if (/\d/.test(text)) problem(`${where}: chiffre dans le texte, écrire le nombre en lettres (« ${text} »)`);
  if (/[()[\]]/.test(text)) problem(`${where}: parenthèse ou crochet interdit (« ${text} »)`);
  if (/…|\.\.\./.test(text)) problem(`${where}: points de suspension interdits (« ${text} »)`);
  if (/\p{Extended_Pictographic}/u.test(text)) problem(`${where}: émoji interdit (« ${text} »)`);
  if ((text.match(/!/g) ?? []).length > 1) problem(`${where}: un seul point d'exclamation au plus (« ${text} »)`);
  if (!question && /[?¿]/.test(text)) problem(`${where}: question interdite, personne ne peut répondre (« ${text} »)`);
  for (const word of words) {
    const letters = word.replace(/\{\w+\}/g, '').replace(/[^\p{L}]/gu, '');
    if (letters.length >= 2 && letters === letters.toUpperCase() && letters !== letters.toLowerCase()) {
      problem(`${where}: mot en capitales « ${word} » (« ${text} »)`);
    }
  }
}

const isText = (value) => typeof value === 'string' && value.trim() !== '';
const placeholdersOf = (text) => [...String(text).matchAll(/\{(\w+)\}/g)].map((m) => m[0]).sort().join(' ');
const plain = (text) => String(text).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const wordCount = (text) => String(text).trim().split(/\s+/).filter(Boolean).length;

function readJson(path, problem, label) {
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch (error) {
    problem(`${label}: fichier illisible (${error.message})`);
    return null;
  }
}

/** The data files of content/, the same for every language. */
export function loadData(contentDir = CONTENT_DIR, problem = () => {}) {
  const load = (name) => readJson(join(contentDir, name), problem, `content/${name}`);
  return {
    picks: load('picks.json'),
    scenes: load('scenes.json'),
    toys: load('toys.json'),
    lines: load('lines.json'),
    emotions: load('emotions.json'),
  };
}

/** The games of the menu: the whole story, then every scene shown in the menu (content/scenes.json). */
export const modeIds = (data) => ['story', ...(data.scenes ?? []).filter((s) => s.menu).map((s) => s.id)];
/** The carols of the concert (`carols` of a scene, the choir), named by each pack's `carols`. */
export const carolIds = (data) => [...new Set((data.scenes ?? []).flatMap((s) => (Array.isArray(s.carols) ? s.carols : [])))];

/** The language directories of content/: every directory, complete or not. */
export function listLanguageDirs(contentDir = CONTENT_DIR) {
  return readdirSync(contentDir, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort();
}

// The list of languages ------------------------------------------------------------
/** The complete packs: two-letter directories with a pack.json, as the server lists them (server/lang.js). */
export function packLanguages(contentDir = CONTENT_DIR) {
  return listLanguageDirs(contentDir).filter((name) => /^[a-z]{2}$/.test(name) && existsSync(join(contentDir, name, 'pack.json')));
}

/** content/langs.json, the packs as the page sees them without a server (inside the Reachy Mini app). */
export function checkLangsList(contentDir = CONTENT_DIR) {
  const expected = JSON.stringify(packLanguages(contentDir));
  let found = null;
  try {
    found = JSON.stringify(JSON.parse(readFileSync(join(contentDir, 'langs.json'), 'utf8')));
  } catch {
    // missing or not JSON: reported below
  }
  return found === expected
    ? []
    : [`content/langs.json doit valoir ${expected} (node scripts/check-content.mjs --write-langs)`];
}

export function writeLangsList(contentDir = CONTENT_DIR) {
  writeFileSync(join(contentDir, 'langs.json'), `${JSON.stringify(packLanguages(contentDir))}\n`);
}

// Data ------------------------------------------------------------------------------
/** Problems of the language-free data: picks, toys, the emotion of each category of lines. */
export function checkData(data) {
  const problems = [];
  const problem = (message) => problems.push(message);
  const pickIds = (data.picks ?? []).map((p) => p.id);
  for (const pick of data.picks ?? []) {
    if (typeof pick.color !== 'string' || typeof pick.seal !== 'string') problem(`pick « ${pick.id} »: couleur ou sceau manquant`);
  }
  const slots = data.toys?.slots;
  if (!Array.isArray(slots) || slots.length !== 3) problem('content/toys.json: « slots » doit donner les trois emplacements (tête, corps, pieds)');
  else {
    const partIds = new Set();
    for (const slot of slots) {
      for (const id of pickIds) {
        const part = data.toys.parts?.[slot]?.[id];
        if (!isText(part)) problem(`content/toys.json: pièce « parts.${slot}.${id} » manquante`);
        else if (partIds.has(part)) problem(`content/toys.json: pièce « ${part} » en double`);
        else partIds.add(part);
      }
    }
  }
  const emotions = new Set(data.emotions?.moves ?? []);
  for (const [category, entry] of Object.entries(data.lines ?? {})) {
    const emotion = entry?.emotion ?? null;
    if (emotion !== null && !emotions.has(emotion)) problem(`catégorie « ${category} »: émotion « ${emotion} » absente de content/emotions.json`);
  }
  return problems;
}

// One language ---------------------------------------------------------------------
/**
 * Problems of one language directory, `dir` (content/<langue>/). `reference`: the French
 * pack.json and guide.json, whose keys and placeholders every other pack must keep.
 */
export function checkLanguage(dir, data, reference = null) {
  const problems = [];
  const label = relative(root, dir) || dir;
  const problem = (message) => problems.push(message);
  const missing = PACK_FILES.filter((name) => !existsSync(join(dir, name)));
  for (const name of missing) problem(`fichier manquant : ${label}/${name} (à copier depuis content/fr/${name}, puis à traduire)`);
  const load = (name) => (missing.includes(name) ? null : readJson(join(dir, name), problem, `${label}/${name}`));
  const text = (name) => (missing.includes(name) ? null : readFileSync(join(dir, name), 'utf8'));
  const pickIds = (data.picks ?? []).map((p) => p.id);
  const slots = data.toys?.slots ?? [];
  const modes = modeIds(data);

  // Keys and placeholders of a pack object against the French one.
  function sameShape(file, value, ref, path = '') {
    for (const [key, refValue] of Object.entries(ref ?? {})) {
      const where = `${file}: « ${path}${key} »`;
      if (!value || !(key in value)) problem(`${where} manquant`);
      else if (typeof refValue === 'string') {
        if (!isText(value[key])) problem(`${where}: texte vide`);
        else if (placeholdersOf(value[key]) !== placeholdersOf(refValue)) {
          problem(`${where}: il faut garder les placeholders du français (${placeholdersOf(refValue) || 'aucun'})`);
        }
      } else if (refValue && typeof refValue === 'object' && !Array.isArray(refValue)) {
        sameShape(file, value[key], refValue, `${path}${key}.`);
      }
    }
    for (const key of Object.keys(value ?? {})) if (ref && !(key in ref)) problem(`${file}: « ${path}${key} » inconnu`);
  }

  // pack.json: language, picks, go words, games, toy names, number words, screen texts
  const pack = load('pack.json');
  let longestToy = '';
  let longestPiece = '';
  let longestCarol = '';
  if (pack) {
    const file = `${label}/pack.json`;
    if (!isText(pack.name)) problem(`${file}: « name » (nom de la langue, écrit dans la langue elle-même) manquant`);

    const keys = new Map();
    const said = new Map(); // a word a child may say → the pick it names
    for (const id of pickIds) {
      const p = pack.picks?.[id];
      const where = `${file}: pick « ${id} »`;
      if (!p) {
        problem(`${where} manquant`);
        continue;
      }
      if (!isText(p.label)) problem(`${where}: « label » (nom à l'écran) manquant`);
      checkSpeech(problem, p.spoken, `${where} (spoken)`);
      // The words a child may say for this pick in voice play, besides its colour: its seal, its place.
      if (!Array.isArray(p.words) || !p.words.length || !p.words.every(isText)) {
        problem(`${where}: « words » doit donner les mots dits à la voix pour cette couleur : son symbole, sa place (gauche, milieu, droite)`);
      } else {
        for (const word of [p.spoken, p.label, ...p.words].filter(isText).map(plain)) {
          if (said.has(word) && said.get(word) !== id) problem(`${where}: le mot « ${word} » désigne déjà « ${said.get(word)} »`);
          else said.set(word, id);
        }
      }
      // The phrase the guide asks for, by voice, for this pick: its place, long enough to be heard.
      if (!isText(p.say)) problem(`${where}: « say » (la petite phrase demandée à la voix : sa place, « à gauche ») manquant`);
      else if (!longEnough(p.say, MIN_ASKED)) problem(`${where}: « say » « ${p.say} » trop court pour le micro du robot (${MIN_ASKED.syllables} syllabes et ${MIN_ASKED.letters} lettres au moins)`);
      const key = String(p.key ?? '');
      if (!/^\p{Ll}$/u.test(key)) problem(`${where}: la touche doit être une seule lettre minuscule (« ${key} »)`);
      else if (RESERVED_KEYS.includes(key)) problem(`${where}: la touche « ${key} » est réservée (micro)`);
      else if (keys.has(key)) problem(`${where}: la touche « ${key} » est déjà celle de « ${keys.get(key)} »`);
      else if (isText(p.label) && !plain(p.label).includes(plain(key))) problem(`${where}: la touche « ${key} » n'est pas une lettre de « ${p.label} »`);
      if (/^\p{Ll}$/u.test(key) && !keys.has(key)) keys.set(key, id);
    }
    for (const id of Object.keys(pack.picks ?? {})) if (!pickIds.includes(id)) problem(`${file}: pick « ${id} » inconnu (l'id ne doit pas changer)`);

    // Every « say » names its own pick, with the words of the pack.
    const packPicks = pickIds.map((id) => ({ id, ...(pack.picks?.[id] ?? {}) }));
    for (const p of packPicks) {
      if (isText(p.say) && pickOf(p.say, packPicks) !== p.id) problem(`${file}: pick « ${p.id} »: « say » « ${p.say} » ne désigne pas cette couleur (ajouter le mot de sa place à « words »)`);
    }

    if (!Array.isArray(pack.go) || !pack.go.length || !pack.go.every(isText)) {
      problem(`${file}: « go » doit donner les mots qui disent Go à la voix`);
    } else if (!longEnough(pack.go[0], MIN_GO)) {
      problem(`${file}: « go » commence par le mot magique demandé à la voix, long et amusant ; « ${pack.go[0]} » est trop court (${MIN_GO.syllables} syllabes et ${MIN_GO.letters} lettres au moins)`);
    }

    // toyWords: what a child may say for each part the machine shows (« le nounours », « ours »…). The
    // first is the name the guide uses. Each one must find its part among the three shown, and only it.
    const toyWords = pack.toyWords ?? {};
    const partIds = slots.flatMap((slot) => pickIds.map((id) => data.toys?.parts?.[slot]?.[id])).filter(isText);
    for (const part of partIds) {
      const words = toyWords[part];
      if (!Array.isArray(words) || !words.length || !words.every(isText)) problem(`${file}: « toyWords.${part} » doit donner les noms qu'un enfant peut dire pour cette pièce`);
      else if (!longEnough(words[0], MIN_ASKED)) problem(`${file}: « toyWords.${part} »: le premier nom, « ${words[0]} », est trop court pour le micro du robot`);
    }
    for (const part of Object.keys(toyWords)) if (!partIds.includes(part)) problem(`${file}: « toyWords.${part} » inconnu (content/toys.json)`);
    for (const slot of slots) {
      const shown = data.toys?.parts?.[slot] ?? {};
      const offered = withShown(packPicks, shownNames(shown, toyWords));
      for (const [id, part] of Object.entries(shown)) {
        for (const word of Array.isArray(toyWords[part]) ? toyWords[part].filter(isText) : []) {
          if (said.has(plain(word))) problem(`${file}: « toyWords.${part} »: « ${word} » est déjà un mot de la couleur « ${said.get(plain(word))} »`);
          else if (pickOf(word, offered) !== id) problem(`${file}: « toyWords.${part} »: « ${word} » ne trouve pas cette pièce parmi les trois de « ${slot} » (nom en double ?)`);
        }
      }
    }
    // gearWords: what a child may say for each gear size the machine shows (« le grand », « gros »…),
    // the first is the name the guide uses. The three are shown together, in any order.
    const gearWords = pack.gearWords ?? {};
    for (const size of GEAR_SIZES) {
      const words = gearWords[size];
      if (!Array.isArray(words) || !words.length || !words.every(isText)) problem(`${file}: « gearWords.${size} » doit donner les noms qu'un enfant peut dire pour cette taille d'engrenage`);
      else if (!longEnough(words[0], MIN_ASKED)) problem(`${file}: « gearWords.${size} »: le premier nom, « ${words[0]} », est trop court pour le micro du robot`);
    }
    for (const size of Object.keys(gearWords)) if (!GEAR_SIZES.includes(size)) problem(`${file}: « gearWords.${size} » inconnu (${GEAR_SIZES.join(', ')})`);
    {
      const shown = Object.fromEntries(pickIds.map((id, i) => [id, GEAR_SIZES[i]]));
      const offered = withShown(packPicks, shownNames(shown, gearWords));
      for (const [id, size] of Object.entries(shown)) {
        for (const word of Array.isArray(gearWords[size]) ? gearWords[size].filter(isText) : []) {
          if (said.has(plain(word))) problem(`${file}: « gearWords.${size} »: « ${word} » est déjà un mot de la couleur « ${said.get(plain(word))} »`);
          else if (pickOf(word, offered) !== id) problem(`${file}: « gearWords.${size} »: « ${word} » ne trouve pas cette taille parmi les trois (nom en double ?)`);
        }
      }
    }
    for (const id of modes) {
      const mode = pack.modes?.[id];
      if (!isText(mode?.label) || (id !== 'story' && !isText(mode?.hint))) problem(`${file}: jeu « modes.${id} » sans « label » ou sans « hint »`);
    }
    for (const id of Object.keys(pack.modes ?? {})) if (!modes.includes(id)) problem(`${file}: jeu « modes.${id} » inconnu`);
    // carols: the name of each carol of the concert, on its card and in Reachy's line ({chant})
    const carols = carolIds(data);
    for (const id of carols) {
      const name = pack.carols?.[id]?.label;
      if (!isText(name)) problem(`${file}: chant « carols.${id} » sans « label »`);
      else {
        checkSpeech(problem, name, `${file}: chant « carols.${id} »`);
        if (wordCount(name) > wordCount(longestCarol)) longestCarol = name;
      }
    }
    for (const id of Object.keys(pack.carols ?? {})) if (!carols.includes(id)) problem(`${file}: chant « carols.${id} » inconnu`);
    // words: the other names a child may say for a carol by voice (« Vive le vent »); each finds its carol
    for (const id of carols) {
      const words = pack.carols?.[id]?.words;
      if (words === undefined) continue;
      if (!Array.isArray(words) || !words.every(isText)) problem(`${file}: chant « carols.${id}.words » doit être une liste de noms`);
    }
    // a name (id, label or other name, said plainly) belongs to one carol only, whichever order they come in
    const owner = new Map();
    for (const id of carols) {
      const carol = pack.carols?.[id];
      const names = [id, carol?.label, ...(Array.isArray(carol?.words) ? carol.words : [])];
      for (const name of names) {
        const plain = isText(name) ? plainWords(name) : '';
        if (!plain) continue;
        const first = owner.get(plain);
        if (first === undefined) owner.set(plain, id);
        else if (first !== id) problem(`${file}: chant « carols.${id} »: « ${name} » est déjà le nom du chant « ${first} » (nom en double)`);
      }
    }

    // Toy names: the words of each part, and the templates that compose a toy (27 names) and a wish.
    const names = pack.toyNames ?? {};
    const partsOk = slots.length > 0 && slots.every((slot) => pickIds.every((id) => isText(names.parts?.[slot]?.[id])));
    for (const slot of slots) {
      for (const id of pickIds) {
        const word = names.parts?.[slot]?.[id];
        if (!isText(word)) problem(`${file}: pièce « toyNames.parts.${slot}.${id} » manquante`);
        else checkSpeech(problem, word, `${file}: pièce « toyNames.parts.${slot}.${id} »`);
      }
    }
    for (const key of Object.keys(names)) if (!['toy', 'wish', 'parts'].includes(key)) problem(`${file}: « toyNames.${key} » inconnu`);
    for (const key of Object.keys(names.parts ?? {})) if (!slots.includes(key)) problem(`${file}: « toyNames.parts.${key} » inconnu`);
    const templateOk = (template, where, allowed) => {
      if (!isText(template)) {
        problem(`${where} manquant`);
        return false;
      }
      for (const [found, key] of template.matchAll(/\{(\w+)\}/g)) {
        if (!allowed.includes(key)) problem(`${where}: placeholder « ${found} » inconnu (${allowed.map((k) => `{${k}}`).join(', ')})`);
      }
      return true;
    };
    const toyTemplate = (head) => (names.toy && typeof names.toy === 'object' ? names.toy[head] : names.toy);
    const toyTemplatesOk = names.toy && typeof names.toy === 'object'
      ? pickIds.map((id) => templateOk(names.toy[id], `${file}: « toyNames.toy.${id} »`, slots)).every(Boolean)
      : templateOk(names.toy, `${file}: « toyNames.toy »`, slots);
    const wishOk = slots.map((slot) => templateOk(names.wish?.[slot], `${file}: « toyNames.wish.${slot} »`, [slot])).every(Boolean);
    if (partsOk && toyTemplatesOk) {
      const combos = slots.reduce((all, slot) => all.flatMap((toy) => pickIds.map((id) => ({ ...toy, [slot]: id }))), [{}]);
      for (const toy of combos) {
        const name = toyName(toy, names);
        checkSpeech(problem, name, `${file}: jouet « ${slots.map((slot) => toy[slot]).join(' ')} » (${toyTemplate(toy.head)})`);
        if (wordCount(name) > wordCount(longestToy)) longestToy = name;
      }
    }
    if (partsOk && wishOk) {
      for (const slot of slots) {
        for (const id of pickIds) {
          const piece = partName(slot, id, names);
          if (wordCount(piece) > wordCount(longestPiece)) longestPiece = piece;
        }
      }
    }

    if (!Array.isArray(pack.numbers) || pack.numbers.length < 21) {
      problem(`${file}: « numbers » doit donner les nombres en lettres, de zéro à vingt au moins`);
    } else {
      pack.numbers.forEach((word, n) => {
        if (!isText(word) || /\d/.test(word)) problem(`${file}: le nombre ${n} doit être écrit en lettres (« ${word} »)`);
      });
    }

    if (!pack.screen || typeof pack.screen !== 'object') problem(`${file}: « screen » (textes à l'écran) manquant`);
    else {
      if (reference?.pack) sameShape(file, pack.screen, reference.pack.screen, 'screen.');
      for (const [key, value] of Object.entries(pack.screen)) if (!isText(value)) problem(`${file}: « screen.${key} » vide`);
      for (const key of SCREEN_TEXTS) {
        if (!(key in pack.screen)) problem(`${file}: « screen.${key} » manquant`);
      }
    }
  }

  // lines.json: the variants of each category
  const lines = load('lines.json');
  if (lines) {
    const file = `${label}/lines.json`;
    const categories = Object.keys(data.lines ?? {});
    for (const category of categories) {
      const where = `${file}: catégorie « ${category} »`;
      const variants = lines[category];
      if (!(category in lines)) {
        problem(`${where} manquante`);
        continue;
      }
      if (!Array.isArray(variants)) {
        problem(`${where}: doit être une liste de variantes`);
        continue;
      }
      const minimum = FREQUENT.includes(category) ? MIN_FREQUENT : MIN_VARIANTS;
      if (variants.length < minimum) problem(`${where}: ${variants.length} variantes, il en faut ${minimum}`);
      const question = QUESTIONS.includes(category);
      variants.forEach((variant, i) => {
        const itemWhere = `${where} variante ${i + 1}`;
        // Words counted as spoken: {jouet} is the longest toy name of the pack, {piece} its longest
        // wish, {chant} its longest carol name.
        const counted = String(variant).replaceAll('{jouet}', longestToy || '{jouet}').replaceAll('{piece}', longestPiece || '{piece}')
          .replaceAll('{chant}', longestCarol || '{chant}');
        checkSpeech(problem, variant, itemWhere, { maxWords: MAX_WORDS, question, counted });
        if (question && !/\?\s*$/.test(String(variant))) problem(`${itemWhere}: la réplique doit finir par une question`);
        for (const placeholder of PLACEHOLDERS[category] ?? []) {
          if (!String(variant).includes(placeholder)) problem(`${itemWhere}: placeholder « ${placeholder} » manquant`);
        }
        for (const [found] of String(variant).matchAll(/\{\w+\}/g)) {
          if (!KNOWN_PLACEHOLDERS.includes(found)) problem(`${itemWhere}: placeholder « ${found} » inconnu`);
        }
      });
    }
    for (const category of Object.keys(lines)) if (!categories.includes(category)) problem(`${file}: catégorie « ${category} » inconnue`);
  }

  // Optional static variants replace only lines that otherwise need runtime values.
  const offlinePath = join(dir, 'offline.json');
  if (existsSync(offlinePath)) {
    const file = `${label}/offline.json`;
    const offline = readJson(offlinePath, problem, file);
    if (!offline || typeof offline !== 'object' || Array.isArray(offline)) {
      problem(`${file}: doit être un objet de catégories`);
    } else {
      for (const [category, variants] of Object.entries(offline)) {
        const where = `${file}: catégorie « ${category} »`;
        if (!Object.hasOwn(lines ?? {}, category)) problem(`${where} inconnue`);
        else if (!placeholdersOf(lines[category])) problem(`${where}: aucune variable à remplacer dans lines.json`);
        if (!Array.isArray(variants) || variants.length < MIN_VARIANTS || variants.length > 6) {
          problem(`${where}: il faut une liste de ${MIN_VARIANTS} à 6 variantes`);
        }
        if (!Array.isArray(variants)) continue;
        variants.forEach((variant, i) => {
          const itemWhere = `${where} variante ${i + 1}`;
          checkSpeech(problem, variant, itemWhere, { maxWords: MAX_WORDS });
          if (/[{}]/.test(String(variant))) problem(`${itemWhere}: placeholder interdit`);
        });
      }
    }
  }

  // guide.json: what the game tells the conversation model
  const guide = load('guide.json');
  if (guide) {
    const file = `${label}/guide.json`;
    const { situations, ...rest } = guide;
    if (reference?.guide) {
      const { situations: _, ...refRest } = reference.guide;
      sameShape(file, rest, refRest);
    }
    // Voice play: the paragraph added to the persona keeps the tools' names, the refusals and the
    // marker as they are.
    if (!isText(guide.voicePlay)) problem(`${file}: « voicePlay » (paragraphe du jeu à la voix) manquant`);
    else {
      for (const word of VOICE_PLAY_WORDS) {
        if (!guide.voicePlay.includes(word)) problem(`${file}: « voicePlay » doit garder « ${word} » tel quel`);
      }
      // The rules of the persona still apply in voice play, the safety ones first: that sentence is
      // its own field, `voicePlayRules`, put in place of {regles} before the first bullet (web/persona.js).
      const at = guide.voicePlay.indexOf(VOICE_PLAY_RULES);
      const bullet = guide.voicePlay.indexOf('\n-');
      if (at === -1 || guide.voicePlay.indexOf(VOICE_PLAY_RULES, at + 1) !== -1 || (bullet !== -1 && at > bullet)) {
        problem(`${file}: « voicePlay » doit contenir ${VOICE_PLAY_RULES} une seule fois, avant la première ligne « - »`);
      }
    }
    if (!isText(guide.voicePlayRules)) {
      problem(`${file}: « voicePlayRules » (seule la règle des questions change, toutes les autres s'appliquent, la sécurité d'abord) manquant`);
    }
    for (const key of PAGE_TEXTS) if (!isText(guide.page?.[key])) problem(`${file}: « page.${key} » manquant`);
    // Voice play: the guide is told the phrases to ask for, as the pack writes them.
    if (pack && isText(guide.voicePlay) && Array.isArray(pack.go) && isText(pack.go[0]) && !plain(guide.voicePlay).includes(plain(pack.go[0]))) {
      problem(`${file}: « voicePlay » doit demander le mot magique « ${pack.go[0]} » (pack.json, premier mot de « go »)`);
    }
    if (isText(guide.page?.voiceGo) && !guide.page.voiceGo.includes('{go}')) problem(`${file}: « page.voiceGo » doit contenir {go}`);
    if (isText(guide.page?.voicePick)) {
      for (const id of pickIds) {
        const say = pack?.picks?.[id]?.say;
        if (isText(say) && !plain(guide.page.voicePick).includes(plain(say))) problem(`${file}: « page.voicePick » doit demander « ${say} » (pack.json, « say » de « ${id} »)`);
      }
    }
    if (isText(guide.page?.voiceCarol) && !guide.page.voiceCarol.includes('{chants}')) problem(`${file}: « page.voiceCarol » doit contenir {chants}`);
    if (isText(guide.page?.voiceShown) && placeholdersOf(guide.page.voiceShown) !== placeholdersOf(pickIds.map((id) => `{${id}}`).join(' '))) {
      problem(`${file}: « page.voiceShown » doit contenir ${pickIds.map((id) => `{${id}}`).join(' ')}`);
    }
    const needed = Object.keys(data.lines ?? {});
    if (!situations || typeof situations !== 'object') problem(`${file}: « situations » manquant`);
    else {
      for (const category of needed) if (!isText(situations[category])) problem(`${file}: situation « ${category} » manquante`);
      for (const category of Object.keys(situations)) if (!needed.includes(category)) problem(`${file}: situation « ${category} » inconnue`);
    }
  }

  // The persona keeps the marker, the words of « À annoncer » and « Idée » as guide.json writes
  // them, and its rule about numbered players (replaced when first names are known).
  const instructions = text('instructions.txt');
  if (instructions !== null) {
    const file = `${label}/instructions.txt`;
    if (!instructions.includes(MARKER)) problem(`${file}: le marqueur ${MARKER} doit rester tel quel`);
    for (const key of ['announce', 'idea']) {
      const word = String(guide?.[key] ?? '').split('{')[0].replace(/[\s:]+$/, '');
      if (word && !instructions.includes(word)) problem(`${file}: ne cite pas « ${word} » (guide.json, « ${key} »)`);
    }
    if (isText(guide?.numberedRule) && !`\n${instructions}`.includes(`\n${guide.numberedRule}`)) {
      problem(`${file}: aucune ligne ne commence par « ${guide.numberedRule} » (guide.json, « numberedRule »)`);
    }
  }
  const greeting = text('greeting.txt');
  if (greeting !== null && !greeting.trim()) problem(`${label}/greeting.txt: vide`);
  return problems;
}

/** The French pack.json and guide.json, the reference of every other language. */
export function loadReference(contentDir = CONTENT_DIR) {
  const fr = join(contentDir, 'fr');
  return { pack: readJson(join(fr, 'pack.json'), () => {}, ''), guide: readJson(join(fr, 'guide.json'), () => {}, '') };
}

// Command line ----------------------------------------------------------------------
function main(args) {
  const write = args.includes('--write-langs');
  const asked = args.filter((arg) => !arg.startsWith('--'));
  let failed = 0;
  const report = (title, problems) => {
    if (!problems.length) return console.log(`${title} : OK`);
    failed += problems.length;
    console.error(`${title} : ${problems.length} problème(s)`);
    for (const message of problems) console.error(`- ${message}`);
  };
  const loadProblems = [];
  const data = loadData(CONTENT_DIR, (message) => loadProblems.push(message));
  report(
    `content/, données : ${data.picks?.length ?? 0} couleurs, ${(data.toys?.slots ?? []).length} emplacements de jouet, ` +
      `${Object.keys(data.lines ?? {}).length} catégories de répliques`,
    [...loadProblems, ...checkData(data)],
  );
  if (write) writeLangsList();
  report('content/langs.json', checkLangsList());
  const reference = loadReference();
  for (const lang of asked.length ? asked : listLanguageDirs()) {
    const dir = join(CONTENT_DIR, lang);
    if (!existsSync(dir)) report(`content/${lang}`, [`dossier absent : content/${lang}`]);
    else report(`content/${lang}`, checkLanguage(dir, data, lang === 'fr' ? null : reference));
  }
  if (failed) {
    console.error(`${failed} problème(s).`);
    process.exit(1);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main(process.argv.slice(2));
