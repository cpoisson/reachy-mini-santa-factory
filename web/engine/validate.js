// Content validation. Pure functions, no I/O.
//
// `content` is what the engine receives (docs/specs/contract.md, route E): the files of content/
// completed by the language pack: { picks, scenes, toys, lines, settings, emotions, numbers, modes,
// toyNames }. A category with no line is not a problem: the engine says nothing for it.

/** Scenes the engine plays, with the numbers each one needs in Story and solo. */
const NEEDS = {
  mail: ["letters"],
  machine: ["toys"],
  wrap: ["rounds"],
  sleigh: ["presents"],
  flight: ["houses"],
};
export const SCENE_IDS = ["outside", "mail", "machine", "wrap", "sleigh", "flight", "finale"];
const PLACEHOLDERS = new Set(["numero", "jouet", "nombre", "record", "prenom"]);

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
          if (!Number.isInteger(v) || v < (sc.id === "wrap" && mode === "solo" ? 0 : 1)) add(`scenes.${sc.id}.${mode}.${key}: must be a whole number, got ${JSON.stringify(v)}`);
        }
      }
    }
    for (const id of SCENE_IDS) if (!sceneIds.has(id)) add(`scenes: missing "${id}"`);
    if (sceneIds.has("flight")) {
      const f = c.scenes.find((x) => x.id === "flight");
      for (const key of ["taps", "leakMs", "windowMs"]) if (!(f[key] > 0)) add(`scenes.flight.${key}: must be a positive number`);
    }
    if (sceneIds.has("wrap")) {
      const w = c.scenes.find((x) => x.id === "wrap");
      if (!(w.start >= 1)) add("scenes.wrap.start: must be at least 1");
      if (!(w.max >= w.start)) add("scenes.wrap.max: must be at least start");
    }
    if (sceneIds.has("sleigh") && !(c.scenes.find((x) => x.id === "sleigh").tiltMax >= 3)) {
      add("scenes.sleigh.tiltMax: must be at least 3, or a present of size 3 could never be loaded");
    }
    for (const sc of c.scenes) {
      if (sc.menu && typeof c.modes?.[sc.id]?.label !== "string") add(`modes.${sc.id}: missing label`);
    }
    if (typeof c.modes?.story?.label !== "string") add("modes.story: missing label");
  }

  // toys
  if (!Array.isArray(c.toys)) add("toys: missing list");
  else {
    const toyIds = new Set();
    let plain = 0;
    let funny = 0;
    for (const [i, t] of c.toys.entries()) {
      if (!t || typeof t.id !== "string") { add(`toys[${i}]: missing id`); continue; }
      if (toyIds.has(t.id)) add(`toys[${i}]: duplicate toy id "${t.id}"`);
      toyIds.add(t.id);
      if (typeof c.toyNames?.[t.id] !== "string") add(`toyNames.${t.id}: missing name`);
      if (t.funny) { funny++; continue; }
      plain++;
      if (!Array.isArray(t.steps) || t.steps.length === 0) add(`toys.${t.id}: no steps`);
      else if (pickIds.size === 3) for (const id of t.steps) if (!pickIds.has(id)) add(`toys.${t.id}: unknown pick "${id}" in steps`);
    }
    if (plain === 0) add("toys: no toy to build (the machine game would be empty)");
    if (funny === 0) add("toys: no funny toy (the duck's gag would have no toy)");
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
