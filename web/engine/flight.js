// flight: the sleigh is launched like a stone from a slingshot: the children pull it back on its
// big elastic and let go (see `launch` below). In the Story the elastic stops short of full,
// whatever the children do: the magic lacks a spark. The four badges and Micro Duck's quack add
// their strength, the elastic stretches fully, midnight strikes and the sleigh takes off.
// The whole scene is played with the keyboard and the mouse: nothing is asked by voice
// (`voice: false` in content/scenes.json).
// Then the delivery, in three lanes of sky: a pick moves the sleigh to that lane at once. Stars and
// snow clouds come down the lanes: a star in the sleigh's lane is caught, a cloud bumps it (a laugh,
// nothing lost). Three presents to deliver, one house at a time, announced from afar; when its
// chimney passes, a short window opens: Go while the sleigh is in its lane drops the present in.
// No failure and no dead end: a present that misses bounces back into the sleigh, a house nobody
// answers goes by, and another house comes, in the sleigh's own lane, its window longer. The flight
// goes on until the three presents are delivered.

import { recall } from "./thread.js";

const AFTER_WINDOW_MS = 400; // nothing arrives until this long after a house's window closes
const LEAD_MS = 300;         // the first thing appears this long after the flight starts
const CALM_ROWS = 2;         // the first rows bring stars only
const TWIN_STARS = 0.5;      // a row with no cloud brings two stars this often

const randIntOf = (random) => (n) => Math.min(n - 1, Math.max(0, Math.floor(random() * n)));

/**
 * The sky of one delivery round, always fair: rows of things arriving together, one row every
 * `rowMs` (from `rowMs[0]` down to `rowMs[1]`: the tempo rises). A house row brings only the house,
 * in a lane other than the last house's, and nothing arrives during its window. A sky row brings a
 * star, a cloud, both in two lanes, or two stars: never more than one cloud, so two lanes are always
 * free; the first rows bring one star only. The row before a house brings no cloud in the house's lane, and its
 * star, if any, leads to it. Houses are announced early (`houseEtaMs`, longer than `etaMs`), three
 * to five rows apart. Deterministic for a given `random`.
 *
 * Returns `{ objects: [{ kind, lane, at, eta, spawn }], end }`: `spawn` is when `flightSpawn` is
 * called, `at = spawn + eta` when the thing reaches the sleigh, `end` when the last window closes.
 */
export function flightPattern({ houses = 6, random = Math.random, lanes = ["red", "green", "yellow"],
  rowMs = [1700, 1000], etaMs = 2500, houseEtaMs = 4500, windowMs = 1400,
  calmRows = CALM_ROWS, firstSky = 3, houseLane = null, lastHouseLane = null } = {}) {
  const randInt = randIntOf(random);
  const pickOf = (list) => list[randInt(list.length)];
  const plan = [];
  const houseLanes = [];
  for (let h = 0; h < houses; h++) {
    const sky = h === 0 ? firstSky : 3 + randInt(3);
    for (let k = 0; k < sky; k++) plan.push("sky");
    plan.push("house");
    const before = h === 0 ? lastHouseLane : houseLanes[h - 1];
    houseLanes.push(h === 0 && lanes.includes(houseLane) ? houseLane : pickOf(lanes.filter((l) => l !== before)));
  }
  const [first, last] = rowMs;
  const objects = [];
  let at = 0;
  let house = 0;
  let sky = 0;
  let lastStar = null;
  for (let j = 0; j < plan.length; j++) {
    const tempo = plan.length > 1 ? first + ((last - first) * j) / (plan.length - 1) : first;
    if (j > 0) at += plan[j - 1] === "house" ? Math.max(tempo, windowMs + AFTER_WINDOW_MS) : tempo;
    if (plan[j] === "house") {
      objects.push({ kind: "house", lane: houseLanes[house++], at });
      continue;
    }
    const nextHouse = plan[j + 1] === "house" ? houseLanes[house] : null;
    const r = random();
    const calm = sky++ < calmRows;
    const withStar = calm || r < 0.4 || r >= 0.6;
    const withCloud = !calm && r >= 0.4;
    let star = null;
    if (withStar) {
      star = nextHouse ?? pickOf(lanes.filter((l) => l !== lastStar));
      objects.push({ kind: "star", lane: star, at });
      lastStar = star;
    }
    if (withCloud) {
      const free = lanes.filter((l) => l !== star && l !== nextHouse);
      objects.push({ kind: "cloud", lane: pickOf(free), at });
    } else if (star && !nextHouse && !calm && random() < TWIN_STARS) {
      // no cloud in this row: sometimes a second star, in another lane
      objects.push({ kind: "star", lane: pickOf(lanes.filter((l) => l !== star)), at });
    }
  }
  const etaOf = (o) => (o.kind === "house" ? houseEtaMs : etaMs);
  const shift = Math.max(0, ...objects.map((o) => etaOf(o) - o.at)) + LEAD_MS;
  for (const o of objects) {
    o.at += shift;
    o.eta = etaOf(o);
    o.spawn = o.at - o.eta;
  }
  const lastHouse = objects.filter((o) => o.kind === "house").at(-1);
  return { objects, end: lastHouse ? lastHouse.at + windowMs : shift };
}

/**
 * The slingshot launch (docs/specs/contract.md, flight): the children pull the sleigh back on its
 * elastic (mouse, touch, or Space held) and let go: `{ type: "pull", power }`, power 0..1 of the
 * elastic's full stretch. Pulled at least `need`, the sleigh flies; less, a little hop
 * (`flightHop`), and each hop makes the next pull easier: it always flies in the end. In the Story
 * the elastic stops at STUCK, short of full: the first pull that would launch it sticks there, the
 * four badges and Micro Duck's quack add their strength, the elastic stretches fully by itself,
 * midnight strikes, and the children let go (or it lets go by itself after RELEASE_MS).
 */
export const PULL = { need: 0.7, step: 0.2, least: 0.15 };
const less = (need) => (need - PULL.step < PULL.least ? 0 : Math.round((need - PULL.step) * 100) / 100);
export const STUCK = 0.8;          // Story: how far the elastic stretches before the badges help
export const RELEASE_MS = 3500;    // Story: the full elastic lets go by itself after this long

const pullVerdict = (i) => (i.type === "pull" ? "ok" : "not_now");

async function launch(ctx, cfg) {
  const story = cfg.mode === "story";
  const max = story ? STUCK : 1;
  let need = Math.min(1, Math.max(PULL.least, Number(cfg.need) || PULL.need));
  ctx.fx("setPicks", null);
  for (;;) {
    const goal = Math.min(need, max);
    ctx.fx("flightSling", { max, need: goal });
    const x = await ctx.awaitInput((i) => i.type === "pull", { verdict: pullVerdict, prompt: "pull", idle: "flight_pull" });
    const power = Math.min(1, Math.max(0, Number(x.power) || 0));
    if (power >= goal - 1e-6) break;
    // a weak pull: a funny little hop, never a failure; the next pull needs less
    await ctx.act("flightHop", power);
    await ctx.say("flight_hop");
    need = less(need); // after three hops, any pull flies
  }
  ctx.fx("flightSling", null);
  if (!story) return;
  // the Story: the elastic will not stretch the last bit, however hard they pull
  await ctx.together(ctx.act("flightStretch", STUCK), ctx.say("story_stuck"));
  ctx.look("screen");
  await recall(ctx, cfg); // the four things he learned, the four badges: then his quack
  await ctx.act("duck", "spark");
  await ctx.together(ctx.act("flightStretch", 1), ctx.say("story_spark"));
  ctx.look("front");
  ctx.fx("setClock", 24); // midnight
  // the children let go, or it goes by itself
  await ctx.drain();
  ctx.fx("setPrompt", "go");
  try {
    const x = await ctx.guard(ctx.nextInput({ timeoutMs: RELEASE_MS, verdict: (i) => (i.type === "go" || i.type === "pull" ? "ok" : "not_now") }));
    if (x) ctx.touch();
    if (x?.type === "menu") throw new ctx.ToMenu();
  } finally {
    ctx.fx("setPrompt", null);
  }
}

export async function playFlight(ctx, cfg) {
  await ctx.act("goTo", "flight");
  if (cfg.intro) await ctx.say("flight_intro");
  await launch(ctx, cfg);
  await ctx.together(ctx.act("takeoff"), ctx.say("takeoff"));
  ctx.fx("duck", "ride");
  await ctx.say("duck_ride");

  // The delivery: one leg per house, a few rows of sky and then the house, until the three
  // presents are in their chimneys.
  const lanes = ctx.pickIds;
  const presents = Math.max(1, Number(cfg.houses) || 3);
  const windowMs = cfg.windowMs ?? 1400;
  const [fast, faster] = cfg.rowMs ?? [1700, 1000];
  let lane = lanes[1] ?? lanes[0];
  let delivered = 0;
  let stars = 0;
  let lastHouse = null;
  let help = false; // after a miss, the next house comes in the sleigh's lane, its window longer
  const chance = (p) => ctx.io.random() < p;

  async function leg(n) {
    const tempo = fast + ((faster - fast) * Math.min(1, n / Math.max(1, presents - 1)));
    const open = help ? Math.round(windowMs * 1.6) : windowMs;
    const { objects } = flightPattern({
      houses: 1, random: () => ctx.io.random(), lanes, rowMs: [tempo, tempo], etaMs: cfg.etaMs,
      houseEtaMs: cfg.houseEtaMs, windowMs: open, calmRows: n === 0 ? CALM_ROWS : 0,
      firstSky: n === 0 ? 3 : 2 + ctx.randInt(2), houseLane: help ? lane : null, lastHouseLane: lastHouse,
    });
    let window = null; // the house whose chimney is under the sleigh now: { lane }
    let outcome = "passed";
    const close = () => {
      window = null;
      ctx.fx("setPrompt", null);
    };
    const events = [];
    for (const o of objects) {
      events.push({ t: o.spawn, run: () => {
        ctx.fx("flightSpawn", o.kind, o.lane, o.eta);
        if (o.kind === "house") ctx.fx("flashPick", o.lane, "hint");
      } });
      events.push({ t: o.at, run: (at, add) => {
        if (o.kind === "house") {
          lastHouse = o.lane;
          const w = { lane: o.lane };
          window = w;
          ctx.fx("setPrompt", "go");
          add(at + open, () => {
            if (window !== w) return; // the present already fell
            ctx.fx("flightHit", "miss", o.lane);
            close();
            ctx.chatter("flight_pass");
          });
        } else if (o.lane !== lane) {
          ctx.fx("flightHit", "miss", o.lane);
        } else if (o.kind === "star") {
          stars++;
          ctx.fx("flightHit", "star", lane);
          if (chance(0.3)) ctx.chatter("flight_star");
        } else {
          ctx.fx("flightHit", "cloud", lane);
          if (chance(0.5)) ctx.chatter("flight_cloud");
        }
      } });
    }
    await ctx.timeline(events, {
      verdict: (x) => (x.type === "pick" ? (lanes.includes(x.id) ? "ok" : "unknown") : x.type === "go" ? "ok" : "not_now"),
      onInput: (x) => {
        if (x.type === "pick" && lanes.includes(x.id)) {
          lane = x.id;
          ctx.fx("flightLane", lane);
        } else if (x.type === "go" && window) {
          const ok = window.lane === lane;
          // a miss: the present bounces off the roof and back into the sleigh
          ctx.fx("flightDrop", ok);
          close();
          if (ok) {
            outcome = "delivered";
            delivered++;
            ctx.fx("setCount", { n: delivered, total: presents });
            if (chance(0.5)) ctx.chatter("flight_good");
          } else {
            outcome = "missed";
            ctx.chatter("flight_miss");
          }
        }
      },
    });
    return outcome;
  }

  ctx.fx("setCount", { n: 0, total: presents });
  await ctx.say("flight_houses");
  ctx.fx("flightLane", lane);
  ctx.fx("setPicks", lanes);
  try {
    for (let n = 0; delivered < presents; n++) help = (await leg(n)) !== "delivered";
  } finally {
    ctx.fx("setPrompt", null);
    ctx.fx("setPicks", null);
  }
  await ctx.hush();
  await ctx.say("flight_done", { nombre: delivered }, { delivered });
  if (stars > 0) await ctx.say("flight_stars", { nombre: stars }, { stars });
  await ctx.act("celebrate");
}
