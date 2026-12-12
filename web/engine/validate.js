// Content validation. Pure functions, no I/O.
//
// `content` is what the engine receives (docs/specs/contract.md, route E): the files of content/
// completed by the language pack: { picks, scenes, toys, lines, settings, emotions, numbers, modes,
// toyNames }. A category with no line is not a problem: the engine says nothing for it.

/** Scenes the engine plays, with the numbers each one needs in Story and solo. */
const NEEDS = {
  mail: ["letters"],
  machine: [],
  wrap: ["rounds"],
  sleigh: ["rows"],
  flight: ["houses"],
};
export const SCENE_IDS = ["outside", "mail", "machine", "wrap", "sleigh", "flight", "finale"];
const PLACEHOLDERS = new Set(["numero", "jouet", "piece", "nombre", "prenom", "chant"]);

/** Returns a list of human-readable problems (empty when the content is fine). */
export function validateContent(content, emotions) {
  const problems = [];
  const add = (msg) => problems.push(msg);
  const c = content ?? {};
  const moves = Array.isArray(emotions) ? emotions : emotions?.moves ?? (Array.isArray(c.emotions) ? c.emotions : c.emotions?.moves);

  // picks
  const pickIds = new Set();
  if (!Array.isArray(c.picks) || c.picks.length !== 3) add("picks: the three picks (red, green, yellow) are missing");
  else {
    for (const [i, p] of c.picks.entries()) {
      if (!p || typeof p.id !== "string") add(`picks[${i}]: missing id`);
      else pickIds.add(p.id);
    }
    for (const id of ["red", "green", "yellow"]) if (!pickIds.has(id)) add(`picks: missing "${id}"`);
  }

  // settings
  const s = { players: 1, idleMs: 20000, ...(c.settings ?? {}) };
  if (!Number.isInteger(s.players) || s.players < 1) add(`settings.players: must be a positive integer, got ${JSON.stringify(s.players)}`);
  if (typeof s.idleMs !== "number" || !(s.idleMs > 0)) add(`settings.idleMs: must be a positive number, got ${JSON.stringify(s.idleMs)}`);

  // numbers, modes
  if (!Array.isArray(c.numbers) || c.numbers.length < 21) add("numbers: the words for 0 to 20 at least are missing");

  // scenes
  const sceneIds = new Set();
  if (!Array.isArray(c.scenes)) add("scenes: missing list");
  else {
    for (const [i, sc] of c.scenes.entries()) {
      if (!sc || typeof sc.id !== "string") { add(`scenes[${i}]: missing id`); continue; }
      sceneIds.add(sc.id);
      for (const mode of ["story", "solo"]) {
        for (const key of NEEDS[sc.id] ?? []) {
          const v = sc[mode]?.[key];
          if (!Number.isInteger(v) || v < 1) add(`scenes.${sc.id}.${mode}.${key}: must be a whole number, got ${JSON.stringify(v)}`);
        }
      }
    }
    for (const id of SCENE_IDS) if (!sceneIds.has(id)) add(`scenes: missing "${id}"`);
    const scene = (id) => c.scenes.find((x) => x.id === id);
    const positive = (id, keys) => {
      const sc = scene(id);
      if (!sc) return;
      for (const part of [sc, sc.slow ?? {}]) {
        for (const key of keys) {
          if (key in part && !(part[key] > 0)) add(`scenes.${id}${part === sc ? "" : ".slow"}.${key}: must be a positive number`);
        }
      }
      for (const key of keys) if (!(key in sc)) add(`scenes.${id}.${key}: must be a positive number`);
    };
    const range = (id, key) => {
      const sc = scene(id);
      for (const part of sc ? [sc, sc.slow ?? {}] : []) {
        const v = part[key];
        if (v === undefined && part !== sc) continue;
        if (!Array.isArray(v) || v.length !== 2 || !v.every((x) => x > 0)) add(`scenes.${id}${part === sc ? "" : ".slow"}.${key}: must be [first, last], two positive numbers`);
      }
    };
    positive("flight", ["need", "etaMs", "houseEtaMs", "windowMs"]);
    const fl = scene("flight");
    if (fl && !(fl.need <= 1)) add("scenes.flight.need: must be at most 1 (the elastic fully stretched)");
    for (const sc of c.scenes) if ("voice" in sc && typeof sc.voice !== "boolean") add(`scenes.${sc.id}.voice: must be true or false`);
    for (const sc of c.scenes) if ("inStory" in sc && typeof sc.inStory !== "boolean") add(`scenes.${sc.id}.inStory: must be true or false`);
    // the concert's carols (choir): piece names of web/factory/choir-pieces.js (a carol the pack does
    // not name shows its id: check-content asks for every name)
    for (const sc of c.scenes) {
      if ("carols" in sc && (!Array.isArray(sc.carols) || !sc.carols.every((id) => typeof id === "string" && id))) add(`scenes.${sc.id}.carols: must be a list of piece names`);
    }
    range("flight", "rowMs");
    range("mail", "swaps");
    range("mail", "stepMs");
    // the bay of the sleigh must stay on screen
    for (const mode of ["story", "solo"]) {
      if (scene("sleigh")?.[mode]?.rows > 5) add(`scenes.sleigh.${mode}.rows: five rows at most`);
    }
    for (const sc of c.scenes) {
      if (sc.menu && typeof c.modes?.[sc.id]?.label !== "string") add(`modes.${sc.id}: missing label`);
    }
    if (typeof c.modes?.story?.label !== "string") add("modes.story: missing label");
  }

  // toys: three slots, a part for each pick in each; the pack names every part
  const toys = c.toys;
  if (!toys || !Array.isArray(toys.slots) || toys.slots.length === 0) add("toys.slots: missing list (head, body, feet)");
  else {
    for (const slot of toys.slots) {
      for (const id of pickIds) {
        if (typeof toys.parts?.[slot]?.[id] !== "string") add(`toys.parts.${slot}.${id}: missing part`);
        if (typeof c.toyNames?.parts?.[slot]?.[id] !== "string") add(`toyNames.parts.${slot}.${id}: missing name`);
      }
    }
  }

  // lines
  if (!c.lines || typeof c.lines !== "object" || Array.isArray(c.lines)) add("lines: missing object");
  else {
    for (const [cat, l] of Object.entries(c.lines)) {
      if (!l || typeof l !== "object" || !Array.isArray(l.variants)) { add(`lines.${cat}: must be { emotion, variants }`); continue; }
      if (l.emotion != null && (typeof l.emotion !== "string" || (moves && !moves.includes(l.emotion)))) {
        add(`lines.${cat}: unknown emotion ${JSON.stringify(l.emotion)}`);
      }
      l.variants.forEach((t, j) => {
        if (typeof t !== "string" || t.trim() === "") { add(`lines.${cat}.variants[${j}]: empty or non-text line`); return; }
        for (const m of t.matchAll(/\{(\w+)\}/g)) if (!PLACEHOLDERS.has(m[1])) add(`lines.${cat}.variants[${j}]: unknown placeholder {${m[1]}}`);
      });
    }
  }
  return problems;
}
