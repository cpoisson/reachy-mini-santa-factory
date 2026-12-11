// flight: everyone taps Go to take off (the gauge leaks). In the Story the gauge stops one tap short
// of full, whatever the children do: the magic lacks a spark. Micro Duck quacks one, the gauge
// fills, midnight strikes and the sleigh takes off.
// Then the delivery, in three lanes of sky: a pick moves the sleigh to that lane at once. Stars and
// snow clouds come down the lanes: a star in the sleigh's lane is caught, a cloud bumps it (a laugh,
// nothing lost). A house comes, announced from afar; when its chimney passes, a short window opens:
// Go while the sleigh is in its lane drops the present in. No failure: a house nobody answers goes by.

import { recall } from "./thread.js";

const STUCK_TAPS = 3;   // Story: taps on the stuck gauge before Reachy notices...
const STUCK_MS = 4000;  // ...or this long with no tap
const AFTER_WINDOW_MS = 400; // nothing arrives until this long after a house's window closes
const LEAD_MS = 300;         // the first thing appears this long after the flight starts
const CALM_ROWS = 2;         // the first rows bring stars only

const randIntOf = (random) => (n) => Math.min(n - 1, Math.max(0, Math.floor(random() * n)));

/**
 * The sky of one delivery round, always fair: rows of things arriving together, one row every
 * `rowMs` (from `rowMs[0]` down to `rowMs[1]`: the tempo rises). A house row brings only the house,
 * in a lane other than the last house's, and nothing arrives during its window. A sky row brings a
 * star, a cloud, or both in two lanes: never more than one cloud, so two lanes are always free; the
 * first rows bring stars only. The row before a house brings no cloud in the house's lane, and its
 * star, if any, leads to it. Houses are announced early (`houseEtaMs`, longer than `etaMs`), three
 * to five rows apart. Deterministic for a given `random`.
 *
 * Returns `{ objects: [{ kind, lane, at, eta, spawn }], end }`: `spawn` is when `flightSpawn` is
 * called, `at = spawn + eta` when the thing reaches the sleigh, `end` when the last window closes.
 */
export function flightPattern({ houses = 6, random = Math.random, lanes = ["red", "green", "yellow"],
  rowMs = [1700, 1000], etaMs = 2500, houseEtaMs = 4500, windowMs = 1400 } = {}) {
  const randInt = randIntOf(random);
  const pickOf = (list) => list[randInt(list.length)];
  const plan = [];
  const houseLanes = [];
  for (let h = 0; h < houses; h++) {
    const sky = h === 0 ? 3 : 3 + randInt(3);
    for (let k = 0; k < sky; k++) plan.push("sky");
    plan.push("house");
    const before = houseLanes[h - 1];
    houseLanes.push(pickOf(lanes.filter((l) => l !== before)));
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
    const calm = sky++ < CALM_ROWS;
    const withStar = calm || r < 0.35 || r >= 0.65;
    const withCloud = !calm && r >= 0.35;
    let star = null;
    if (withStar) {
      star = nextHouse ?? pickOf(lanes.filter((l) => l !== lastStar));
      objects.push({ kind: "star", lane: star, at });
      lastStar = star;
    }
    if (withCloud) {
      const free = lanes.filter((l) => l !== star && l !== nextHouse);
      objects.push({ kind: "cloud", lane: pickOf(free), at });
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

export async function playFlight(ctx, cfg) {
  await ctx.act("goTo", "flight");
  if (cfg.intro) await ctx.say("flight_intro");
  const taps = Math.max(1, cfg.taps ?? 20);
  const leakMs = cfg.leakMs ?? 1500;

  // The magic gauge: Go adds one step, one step leaks every leakMs with no Go.
  const story = cfg.mode === "story";
  const top = story ? taps - 1 : taps; // the Story's gauge stops one tap short of full
  let steps = 0;
  let encouraged = false;
  ctx.fx("setPicks", null);
  ctx.fx("flightCharge", 0);
  ctx.fx("setPrompt", "mash");
  try {
    await ctx.drain();
    while (steps < top) {
      const x = await ctx.guard(ctx.io.nextInput({
        timeoutMs: leakMs,
        verdict: (i) => (i.type === "go" ? "ok" : "not_now"),
      }));
      if (!x) {
        if (steps > 0) {
          steps--;
          ctx.fx("flightCharge", steps / taps);
          if (!encouraged) { encouraged = true; await ctx.say("flight_charge"); }
        }
        await ctx.noteSilence(leakMs);
        continue;
      }
      ctx.touch();
      if (x.type === "menu") throw new ctx.ToMenu();
      if (x.type === "go") {
        steps++;
        ctx.fx("flightCharge", steps / taps);
      }
    }
    // Stuck: more taps are taken but do nothing, and the gauge no longer leaks.
    if (story) {
      for (let extra = 0; extra < STUCK_TAPS;) {
        const x = await ctx.guard(ctx.io.nextInput({
          timeoutMs: STUCK_MS,
          verdict: (i) => (i.type === "go" ? "ok" : "not_now"),
        }));
        if (!x) break;
        ctx.touch();
        if (x.type === "menu") throw new ctx.ToMenu();
        if (x.type === "go") extra++;
      }
    }
  } finally {
    ctx.fx("setPrompt", null);
  }
  if (story) {
    await ctx.say("story_stuck");
    ctx.look("screen");
    await recall(ctx, cfg); // the four things he learned, the four badges: then his quack
    await ctx.act("duck", "spark");
    await ctx.say("story_spark");
    ctx.look("front");
    ctx.fx("flightCharge", 1);
    ctx.fx("setClock", 24); // midnight
  }
  await ctx.together(ctx.act("takeoff"), ctx.say("takeoff"));
  ctx.fx("duck", "ride");
  await ctx.say("duck_ride");

  // The delivery.
  const lanes = ctx.pickIds;
  const { objects } = flightPattern({
    houses: cfg.houses, random: () => ctx.io.random(), lanes,
    rowMs: cfg.rowMs, etaMs: cfg.etaMs, houseEtaMs: cfg.houseEtaMs, windowMs: cfg.windowMs,
  });
  const windowMs = cfg.windowMs ?? 1400;
  let lane = lanes[1] ?? lanes[0];
  let window = null; // the house whose chimney is under the sleigh now: { lane }
  let passed = 0;
  let delivered = 0;
  let stars = 0;
  const chance = (p) => ctx.io.random() < p;
  const houseDone = () => {
    passed++;
    window = null;
    ctx.fx("setPrompt", null);
    ctx.fx("setCount", { n: passed, total: cfg.houses });
  };
  const events = [];
  for (const o of objects) {
    events.push({ t: o.spawn, run: () => {
      ctx.fx("flightSpawn", o.kind, o.lane, o.eta);
      if (o.kind === "house") ctx.fx("flashPick", o.lane, "hint");
    } });
    events.push({ t: o.at, run: (at, add) => {
      if (o.kind === "house") {
        const open = { lane: o.lane };
        window = open;
        ctx.fx("setPrompt", "go");
        add(at + windowMs, () => {
          if (window !== open) return; // the present already fell
          ctx.fx("flightHit", "miss", o.lane);
          houseDone();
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

  ctx.fx("setCount", { n: 0, total: cfg.houses });
  await ctx.say("flight_houses");
  ctx.fx("flightLane", lane);
  ctx.fx("setPicks", lanes);
  try {
    await ctx.timeline(events, {
      verdict: (x) => (x.type === "pick" ? (lanes.includes(x.id) ? "ok" : "unknown") : x.type === "go" ? "ok" : "not_now"),
      onInput: (x) => {
        if (x.type === "pick" && lanes.includes(x.id)) {
          lane = x.id;
          ctx.fx("flightLane", lane);
        } else if (x.type === "go" && window) {
          const ok = window.lane === lane;
          ctx.fx("flightDrop", ok);
          if (ok) delivered++;
          houseDone();
          if (chance(0.5)) ctx.chatter(ok ? "flight_good" : "flight_miss");
        }
      },
    });
  } finally {
    ctx.fx("setPrompt", null);
    ctx.fx("setPicks", null);
  }
  await ctx.hush();
  await ctx.say("flight_done", { nombre: delivered }, { delivered });
  if (stars > 0) await ctx.say("flight_stars", { nombre: stars }, { stars });
  await ctx.act("celebrate");
}
