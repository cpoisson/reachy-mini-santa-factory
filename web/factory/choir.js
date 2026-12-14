// The duck choir of the finale (#81, #99): after the group picture, every Micro Duck gathers and
// sings a four-part carol (`settings.choirPiece`, web/factory/choir-pieces.js). Seated by voice
// (the lowest voices sing bass, chorale/voice.js), in four sections from left to right: soprano,
// alto, tenor, bass; the small ones in front. One duck (Micro Duck when he is there) steps out to
// the middle, a short step ahead of the front row; after a short breath he sings the first phrase,
// a few ducks adding soft harmonies (chorale/introductions.js). Then the whole choir answers with
// the same phrase over a small instrumental backing (chorale/accompaniment.js), each beak and head
// following its own part's notes and acting its section and character (performance.js); a
// staggered bow. The voices (Pollen's duck chorale, ported) come from the screen's speakers.

import { conduct } from "./performance.js";
import { arrangeIntro } from "./chorale/introductions.js";
import { renderAccompaniment } from "./chorale/accompaniment.js";
import { parseMidi, PARTS } from "./chorale/midi.js";
import { seat, singer, hash, lineCursor, renderAsync, duration, slew, TAU } from "./chorale/voice.js";
import { CHOIR_PIECES, choirPiece, soloOf } from "./choir-pieces.js";

export { soloOf };

const SAMPLE_RATE = 24000;
// where the sections stand (the stage's frame), left to right as the children see them
const SECTION_X = { soprano: -4.7, alto: -1.6, tenor: 1.6, bass: 4.8 };
const FRONT_Z = 7.6, BACK_Z = 5.9, SPACING = 1.5;
const SOLO_SPOT = [0, FRONT_Z + 0.6]; // where the soloist sings: in the middle, a short step ahead of the front row

/** Who sings the solo: Micro Duck when he stands in the choir, else the smallest soprano. */
export function soloistOf(ducks, parts) {
  const micro = ducks.findIndex((f) => f.id === "micro");
  if (micro >= 0) return micro;
  let best = -1;
  ducks.forEach((f, i) => {
    if (parts[i] === "soprano" && (best < 0 || f.size < ducks[best].size)) best = i;
  });
  return best;
}

/**
 * What each duck sings, in order: the soloist the solo then its own part, the others their part
 * from the tutti on. Without a solo, everybody's part from the start.
 */
export function linesOf(score, parts, soloist) {
  const solo = soloOf(score);
  return parts.map((part, i) => {
    const own = score.notes.filter((n) => n.part === part && (!solo || n.start >= solo.tutti));
    return solo && i === soloist ? [...solo.notes, ...own] : own;
  });
}

const silentClock = (lead) => {
  const t0 = performance.now() / 1000 + lead;
  return { time: () => performance.now() / 1000 - t0, stop() {} };
};

const pieces = new Map();
/** The score of a carol, by its name (`settings.choirPiece`; fetched and parsed once). */
export function loadPiece(name) {
  const id = choirPiece(name);
  if (name && id !== name) console.warn(`[factory] choir: no piece "${name}", singing "${id}"`);
  if (!pieces.has(id)) {
    const url = new URL(`../assets/${CHOIR_PIECES[id]}`, import.meta.url);
    const p = fetch(url)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(`${url}: ${r.status}`))))
      .then(parseMidi)
      .catch((e) => {
        pieces.delete(id);
        throw e;
      });
    pieces.set(id, p);
  }
  return pieces.get(id);
}

/** Where each duck stands, from its part and its size: { id: [x, z] }. */
export function choirSpots(ducks, parts) {
  const spots = {};
  for (const part of PARTS) {
    const here = ducks.filter((d, i) => parts[i] === part).sort((a, b) => a.size - b.size);
    const front = here.slice(0, Math.ceil(here.length / 2)), back = here.slice(front.length);
    const row = (list, z, shift) => list.forEach((d, k) => (spots[d.id] = [SECTION_X[part] + (k - (list.length - 1) / 2) * SPACING + shift, z]));
    row(front, FRONT_Z, 0);
    row(back, BACK_Z, back.length < front.length ? 0 : SPACING / 2);
  }
  return spots;
}

/**
 * env.choirPiece: the carol to sing (`settings.choirPiece`, web/factory/choir-pieces.js), unless
 * gather and sing are given another (`piece`: the concert's, picked on the menu).
 * env.reducedMotion: a MediaQueryList whose matches value reduces performance motion.
 * `cue` (null when nobody sings): { seconds, beat, beatS, tutti, end, piece, featured, reduced, dt }.
 * deps (from finale.js): { ducks() → the ducks on stage [{ id, spec, duck, g, size }], go(task, f, x,
 * z, opts), camTo(view, ms), view (the camera on the choir), music(fn) }.
 */
export function createChoir(env, deps) {
  let prepared = null;
  let cue = null; // Shared by the camera, lighting and performers; always on the audio clock.

  const seating = () => {
    const ducks = deps.ducks();
    const parts = seat(ducks.map((f) => f.spec.voice ?? 1));
    return { ducks, parts, soloist: soloistOf(ducks, parts) };
  };
  /** The score and the rendered voices for these ducks (rendered once per cast, in the background). */
  function prepare(piece = env.choirPiece) {
    const { ducks, parts, soloist } = seating();
    // Mute and a cappella are live mix controls, not different renders.
    const key = ducks.map((f, i) => `${f.id}:${parts[i]}`).join(",") + `/${soloist}@${piece ?? ""}`;
    if (prepared?.key === key) return prepared.promise;
    const promise = loadPiece(piece).then(async (score) => {
      const tuttiBeat = soloOf(score)?.tutti ?? 0;
      const tutti = tuttiBeat * 60 / score.bpm;
      const lines = linesOf(score, parts, soloist);
      const featuredAt = arrangeIntro(choirPiece(piece), lines, ducks.map((f) => f.id), tuttiBeat);
      const spots = choirSpots(ducks, parts);
      // the opening in stereo: the soloist louder, in the middle where he steps out; the others
      // a little to their side
      const singers = ducks.map((f, i) => ({
        ...singer(hash(f.id), parts[i], i), notes: lines[i],
        pan: i === soloist ? 0 : Math.tanh(spots[f.id][0] / 3) * 0.18,
        soloGain: i === soloist ? 2.25 : 1.45,
      }));
      const samples = await renderAsync(score, singers, { sr: SAMPLE_RATE, introS: featuredAt ? tutti : 0 });
      const length = Array.isArray(samples) ? samples[0].length : samples.length;
      const backing = renderAccompaniment(score, choirPiece(piece), SAMPLE_RATE, length, tutti);
      return { score, samples, backing, tutti, lines, featuredAt };
    });
    promise.catch((e) => {
      console.warn("[factory] choir:", e);
      if (prepared?.promise === promise) prepared = null;
    });
    prepared = { key, promise };
    return promise;
  }

  // Everyone to their place, facing the children.
  async function gather(task, piece = env.choirPiece) {
    prepare(piece);
    const { ducks, parts } = seating();
    const spots = choirSpots(ducks, parts);
    deps.camTo(deps.view, 1400);
    await Promise.all(ducks.map((f) => deps.go(task, f, ...spots[f.id], { speed: 7, motion: f.spec.skates ? "skate" : "walk" })));
  }

  // The carol: the soloist steps out, a breath, the opening phrase, then every beak on its own part.
  async function sing(task, piece = env.choirPiece) {
    const { ducks, parts, soloist } = seating();
    const spots = choirSpots(ducks, parts);
    const placed = ducks.every((f) => Math.hypot(f.g.position.x - spots[f.id][0], f.g.position.z - spots[f.id][1]) < 0.3);
    if (!placed) await gather(task, piece);
    let ready = null;
    try {
      ready = await prepare(piece);
    } catch {
      return; // no piece: nobody sings, nothing breaks
    }
    task.check();
    const { score, samples, backing, tutti, lines, featuredAt } = ready;
    const beatS = 60 / score.bpm, end = duration(score);
    const solo = soloOf(score), star = solo ? ducks[soloist] : null;
    deps.music((m) => m?.play?.(null, { fadeMs: 900 }));
    // the soloist steps forward
    if (star) await deps.go(task, star, ...SOLO_SPOT, { speed: 3.5, motion: star.spec.skates ? "skate" : "walk" });
    for (const f of ducks) f.duck.play("sing");
    const voices = ducks.map((f, i) => ({
      f,
      context: { id: f.id, index: i, part: parts[i], soloist: f === star, x: f.g.position.x, notes: lines[i] },
      cursor: lineCursor(lines[i], score.bpm),
      level: 0,
      open: 0,
      state: { open: 0, reach: 0, beat: 0, sway: 0 },
      onset: singer(hash(f.id), parts[i], i).onsetS,
    }));
    const lead = 0.4; // one short breath before the first note, independent of tempo
    const clock = env.choir?.start(samples, SAMPLE_RATE, lead, backing) ?? silentClock(lead);
    const finish = end + 1.6; // leave room for the staggered bow
    cue = { seconds: -lead, beat: -lead / beatS, beatS, tutti, end, piece: choirPiece(piece) };
    task.finally(() => {
      cue = null;
      clock.stop();
      for (const v of voices) v.f.duck.sing(null);
    });
    await new Promise((resolve, reject) => {
      // a hidden page draws no frame: the piece still ends on time
      const late = setTimeout(resolve, (lead + finish + 1) * 1000);
      task.finally(() => clearTimeout(late));
      const off = task.every((t, dt) => {
        const now = clock.time();
        const b = now / beatS; // beats since the first note
        cue.seconds = now;
        cue.beat = b;
        cue.reduced = !!env.reducedMotion?.matches;
        cue.dt = dt;
        cue.featured = featuredAt?.(b);
        const kL = slew(TAU.level, dt), kO = slew(TAU.open, dt);
        for (const v of voices) {
          const a = v.cursor.at(Math.max(0, now - v.onset));
          const on = now >= 0 && a.note ? 1 : 0;
          v.level += (on * a.level - v.level) * kL;
          v.open += (on * a.open - v.open) * kO;
          v.state.open = v.open * Math.min(1, v.level / 0.6);
          v.state.reach = a.reach;
          conduct(v.state, Object.assign(v.context, cue));
          v.f.duck.sing(v.state);
        }
        if (now >= finish) {
          off();
          resolve();
        }
      });
      task.signal.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
    }).catch(() => task.check());
    task.check();
    for (const v of voices) v.f.duck.sing(null);
    for (const f of ducks) f.duck.play("idle");
  }

  return { prepare, gather, sing, get cue() { return cue; } };
}
