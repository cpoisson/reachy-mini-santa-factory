// The tension of a round, for the music: where the round is (its progress, from setCount) and what
// happens now (a shuffle, a hint, a present held over the bay, the elastic stretching) give a
// level 0..1; a success brings it down, the party (celebrate) and a new scene release it. Pure: it
// only watches the factory's calls and sends `send(level, rampMs)`, the music builds up from it.
//
// level = 0.12 + 0.55 * progress + moment, kept in 0..1, and 0 outside a round.

const BASE = 0.12;
const SPAN = 0.55;
const RISE_MS = 2500;
const FALL_MS = 1200;

/*
 * Each watched call sets the moment (`m`), optionally its ramp (`ms`), the progress (`p`), or ends
 * the round (`end`). A call that starts a round's play (`start`) makes the round live.
 */
const RULES = {
  // mail: the shuffle is the suspense, the found letter the relief
  mailLetter: () => ({ start: true, m: 0.05 }),
  mailShuffle: (swaps, stepMs) => ({ m: 0.3, ms: Math.max(800, (swaps?.length ?? 1) * (Number(stepMs) || 600)) }),
  mailOpen: (_pick, found) => (found ? { m: -0.25, ms: FALL_MS } : { m: 0.3 }),
  mailReveal: () => ({ m: 0.15 }),
  // machine: each hole a little more, the Go is the top, the toy the relief
  machineGears: (sizes) => (sizes ? { start: true, m: 0 } : null),
  machineOffer: (peg) => (peg === null || peg === undefined ? { m: 0.3 } : { m: 0.1 }),
  machineRun: () => ({ end: true }),
  // wrap: the rounds climb, a hint or a perfect parcel adds, the stowaway found is the relief
  wrapRun: () => ({ start: true, round: true, m: 0.05 }),
  wrapHint: (level) => ({ m: 0.05 + 0.08 * Math.min(3, Math.max(0, Number(level) || 0)) }),
  wrapPerfect: () => ({ m: 0.3 }),
  wrapReveal: () => ({ m: -0.25, ms: FALL_MS }),
  // sleigh: the rows fill up, a present held over the bay is a small suspense
  sleighBay: () => ({ start: true, m: 0 }),
  sleighPiece: () => ({ m: 0.1 }),
  sleighAim: () => ({ m: 0.18, ms: 800 }),
  sleighDrop: () => ({ m: 0, ms: 800 }),
  sleighRow: () => ({ m: -0.15, ms: FALL_MS }),
  sleighPerfect: () => ({ end: true }),
  sleighReady: () => ({ end: true }),
  // flight: the elastic stretches, the take-off lets go, the sky's houses climb one by one
  flightSling: (state) => (state ? { start: true, m: 0.15 } : null),
  flightStretch: (ratio) => ({ m: 0.15 + 0.5 * Math.min(1, Math.max(0, Number(ratio) || 0)), ms: 1500 }),
  pullSling: (power) => ({ m: 0.15 + 0.5 * Math.min(1, Math.max(0, Number(power) || 1)), ms: 1200 }),
  flightHop: () => ({ m: 0.1, ms: FALL_MS }),
  takeoff: () => ({ m: 0, ms: 1500 }),
  flightSpawn: (kind, _lane, etaMs) => ({ start: true, m: kind === "house" ? 0.3 : 0.15, ms: Math.max(600, Number(etaMs) || 1500) }),
  flightHit: () => ({ m: 0.05, ms: FALL_MS }),
  flightDrop: (ok) => (ok ? { m: -0.1, ms: FALL_MS } : { m: 0.05, ms: FALL_MS }),
  // every scene: the progress, the party
  setCount: (c) => (c && Number(c.total) > 0 ? { p: Math.min(1, Math.max(0, Number(c.n) / Number(c.total))) } : null),
  celebrate: () => ({ end: true }),
  goTo: () => ({ reset: true }),
};

export const TENSION_CALLS = Object.keys(RULES);

/** createTension(send) -> { on(name, args), level }: `send(level, rampMs)` when the level changes. */
export function createTension(send) {
  let live = false, progress = 0, moment = 0, rounds = 0, last = 0;
  const level = () => (live ? Math.min(1, Math.max(0, BASE + SPAN * progress + moment)) : 0);
  return {
    on(name, args = []) {
      const rule = RULES[name];
      if (!rule) return;
      const r = rule(...args);
      if (!r) return;
      let ms = r.ms;
      if (r.reset || r.end) {
        live = false;
        progress = moment = 0;
        if (r.reset) rounds = 0;
        ms = r.end ? FALL_MS * 1.5 : 600;
      }
      if (r.start) live = true;
      if (r.round) {
        rounds++;
        progress = Math.min(1, (rounds - 1) / 4); // the wrap has no count: its rounds are its progress
      }
      if (r.p !== undefined) {
        live = true;
        progress = r.p;
      }
      if (r.m !== undefined) moment = r.m;
      const now = level();
      if (Math.abs(now - last) < 1e-6 && !r.end && !r.reset) return;
      ms = ms ?? (now > last ? RISE_MS : FALL_MS);
      last = now;
      send(now, ms);
    },
    get level() {
      return level();
    },
  };
}
