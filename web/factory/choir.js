// The duck choir of the finale (#81): after the group picture, every Micro Duck gathers and sings
// a four-part carol. Seated by voice (the lowest voices sing bass, chorale/voice.js), in four
// sections from left to right: soprano, alto, tenor, bass; the small ones in front. A silent
// count-in, every head nodding on the beat; then each beak and head follows its own part's notes,
// and the voices (Pollen's duck chorale, ported) come from the screen's speakers.

import { parseMidi, PARTS } from "./chorale/midi.js";
import { seat, singer, hash, lineCursor, renderAsync, duration, slew, TAU } from "./chorale/voice.js";

const PIECE_URL = new URL("../assets/choir-les-anges.mid", import.meta.url);
export const COUNT_IN = 4; // silent beats before everyone comes in together
const SAMPLE_RATE = 24000;
// where the sections stand (the stage's frame), left to right as the children see them
const SECTION_X = { soprano: -4.7, alto: -1.6, tenor: 1.6, bass: 4.8 };
const FRONT_Z = 7.6, BACK_Z = 5.9, SPACING = 1.5;

const silentClock = (lead) => {
  const t0 = performance.now() / 1000 + lead;
  return { time: () => performance.now() / 1000 - t0, stop() {} };
};

let piece = null;
/** The score of the carol (fetched and parsed once). */
export function loadPiece() {
  piece ??= fetch(PIECE_URL)
    .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(`${PIECE_URL}: ${r.status}`))))
    .then(parseMidi)
    .catch((e) => {
      piece = null;
      throw e;
    });
  return piece;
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
 * deps (from finale.js): { ducks() → the ducks on stage [{ id, spec, duck, g, size }], go(task, f, x,
 * z, opts), camTo(view, ms), view (the camera on the choir), music(fn) }.
 */
export function createChoir(env, deps) {
  let prepared = null; // { key, promise of { score, samples } }

  const seating = () => {
    const ducks = deps.ducks();
    const parts = seat(ducks.map((f) => f.spec.voice ?? 1));
    return { ducks, parts };
  };
  /** The score and the rendered voices for these ducks (rendered once per cast, in the background). */
  function prepare() {
    const { ducks, parts } = seating();
    const player = env.choir;
    const key = ducks.map((f, i) => `${f.id}:${parts[i]}`).join(",") + (player?.enabled ? "+voice" : "");
    if (prepared?.key === key) return prepared.promise;
    const promise = loadPiece().then(async (score) => {
      if (!player?.enabled) return { score, samples: null };
      const singers = ducks.map((f, i) => singer(hash(f.id), parts[i], i));
      const samples = await renderAsync(score, singers, { sr: SAMPLE_RATE });
      return { score, samples };
    });
    promise.catch((e) => {
      console.warn("[factory] choir:", e);
      if (prepared?.promise === promise) prepared = null;
    });
    prepared = { key, promise };
    return promise;
  }

  // Everyone to their place, facing the children.
  async function gather(task) {
    prepare();
    const { ducks, parts } = seating();
    const spots = choirSpots(ducks, parts);
    deps.camTo(deps.view, 1400);
    await Promise.all(ducks.map((f) => () => deps.go(task, f, ...spots[f.id], { speed: 7, motion: f.spec.skates ? "skate" : "walk" })).map((fn) => fn()));
  }

  // The carol: the count-in, then every beak on its own part.
  async function sing(task) {
    const { ducks, parts } = seating();
    const spots = choirSpots(ducks, parts);
    const placed = ducks.every((f) => Math.hypot(f.g.position.x - spots[f.id][0], f.g.position.z - spots[f.id][1]) < 0.3);
    if (!placed) await gather(task);
    let ready = null;
    try {
      ready = await prepare();
    } catch {
      return; // no piece: nobody sings, nothing breaks
    }
    task.check();
    const { score, samples } = ready;
    const beatS = 60 / score.bpm, end = duration(score);
    deps.music((m) => m?.play?.(null, { fadeMs: 900 }));
    for (const f of ducks) f.duck.play("sing");
    const voices = ducks.map((f, i) => ({
      f,
      cursor: lineCursor(score.notes.filter((n) => n.part === parts[i]), score.bpm),
      level: 0,
      open: 0,
      state: { open: 0, reach: 0, beat: 0, sway: 0 },
      onset: singer(hash(f.id), parts[i], i).onsetS,
    }));
    const lead = COUNT_IN * beatS + 0.4;
    const clock = env.choir?.start(samples, SAMPLE_RATE, lead) ?? silentClock(lead);
    task.finally(() => {
      clock.stop();
      for (const v of voices) v.f.duck.sing(null);
    });
    await new Promise((resolve, reject) => {
      // a hidden page draws no frame: the piece still ends on time
      const late = setTimeout(resolve, (lead + end + 1) * 1000);
      task.finally(() => clearTimeout(late));
      const off = task.every((t, dt) => {
        const now = clock.time();
        const b = now / beatS; // beats since the first note (negative: the count-in)
        // the count-in: a clear nod on each beat; then a smaller one, and a sway every two beats
        const ph = b - Math.floor(b);
        const pulse = Math.max(0, 1 - ph / 0.35) ** 2;
        const beat = b < 0 ? (b >= -COUNT_IN ? pulse : 0) : 0.3 * pulse;
        const sway = b < 0 ? 0 : Math.sin((Math.PI * b) / 2) * Math.min(1, b / 2);
        const kL = slew(TAU.level, dt), kO = slew(TAU.open, dt);
        for (const v of voices) {
          const a = v.cursor.at(Math.max(0, now - v.onset));
          const on = now >= 0 && a.note ? 1 : 0;
          v.level += (on * a.level - v.level) * kL;
          v.open += (on * a.open - v.open) * kO;
          v.state.open = v.open * Math.min(1, v.level / 0.6);
          v.state.reach = a.reach;
          v.state.beat = beat;
          v.state.sway = sway;
          v.f.duck.sing(v.state);
        }
        if (now > end + 0.3) {
          off();
          resolve();
        }
      });
      task.signal.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
    }).catch(() => task.check());
    task.check();
    for (const v of voices) v.f.duck.sing(null);
    // the bow, everyone together
    for (const f of ducks) f.duck.play("bow");
    env.sfx("tada");
    await task.wait(1400);
    for (const f of ducks) f.duck.play("idle");
  }

  return { prepare, gather, sing };
}
