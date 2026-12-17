import { BASE } from './base.js';
// The game content: the language-free data of content/*.json, completed by one language pack,
// content/<lang>/ (see docs/specs/contract.md, route C, and docs/specs/traduction.md).

/** The JSON files of a language pack (the persona's instructions.txt and greeting.txt: server/lang.js, or web/robot-rpc.js inside the app). */
export const PACK_JSON = ["pack", "lines", "guide"];
const DATA_JSON = ["picks", "scenes", "toys", "lines", "settings", "emotions"];

/**
 * `data` and `pack`: the files as they are on disk, by name without `.json`. Returns the content of
 * the engine (contract, route E): `{ picks, scenes, toys, lines, settings, emotions, numbers, modes,
 * carols, toyNames }`, plus `go`, `toyWords` and `gearWords` (what a child may say by voice for Go, for each
 * toy part and for each gear size of the machine),
 * `screen`, the texts of the factory on screen, and `guide`, what the game tells the conversation model.
 */
export function mergeContent(data, pack) {
  const texts = pack.pack ?? {};
  return {
    picks: data.picks.map((p) => ({ ...p, ...(texts.picks?.[p.id] ?? {}) })),
    scenes: data.scenes,
    toys: data.toys,
    lines: Object.fromEntries(Object.entries(data.lines).map(([category, line]) => [category, { ...line, variants: pack.lines?.[category] ?? [] }])),
    offlineLines: Object.fromEntries(Object.keys(data.lines).map((category) => {
      const entry = pack.offline?.[category] ?? pack.lines?.[category];
      return [category, typeof entry === 'string' ? [entry] : Array.isArray(entry) ? entry : []];
    })),
    settings: data.settings,
    emotions: data.emotions.moves,
    numbers: texts.numbers ?? [],
    modes: texts.modes ?? {},
    carols: texts.carols ?? {},
    toyNames: texts.toyNames ?? {},
    go: texts.go ?? [],
    toyWords: texts.toyWords ?? {},
    gearWords: texts.gearWords ?? {},
    screen: texts.screen ?? {},
    guide: pack.guide ?? {},
  };
}

async function loadJson(path, { optional = false } = {}) {
  const res = await fetch(`${BASE}content/${path}.json`);
  if (optional && res.status === 404) return null;
  if (!res.ok) throw new Error(`content/${path}.json: HTTP ${res.status}`);
  return res.json();
}

/** Loads the data and the pack of `lang` from the server. */
export async function loadContent(lang) {
  const load = async (names, dir = "") =>
    Object.fromEntries(await Promise.all(names.map(async (name) => [name, await loadJson(`${dir}${name}`)])));
  const [data, pack, offline] = await Promise.all([
    load(DATA_JSON), load(PACK_JSON, `${lang}/`), loadJson(`${lang}/offline`, { optional: true }),
  ]);
  return mergeContent(data, { ...pack, offline });
}

/**
 * Each language of `langs` named in its own language (`name` of its pack.json), for the settings
 * screen: [{ code, name }]. A pack that does not load is named by its code.
 */
export async function loadLanguageNames(langs) {
  return Promise.all(langs.map(async (code) => {
    try {
      const pack = await loadJson(`${code}/pack`);
      return { code, name: typeof pack.name === "string" && pack.name.trim() ? pack.name : code.toUpperCase() };
    } catch {
      return { code, name: code.toUpperCase() };
    }
  }));
}
