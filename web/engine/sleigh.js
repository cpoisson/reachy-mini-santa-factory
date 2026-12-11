// sleigh: the crane. A present swings over the sleigh; Go drops it (Go is the only input). Close to
// the middle it lands square, a bit off it lands askew, far off it slips softly into the snow and
// comes back on the belt, swinging slower. Each present leans the pile by where it landed, the big
// ones more; leaning too far, the top present slides off and the pile straightens. The pile grows,
// the crane swings faster. The round ends when the pile has all its presents.

import { worry, letterBeat, badge } from "./thread.js";

/** How much a present of each size leans the pile, per unit of offset. */
export const LEAN_WEIGHT = { 1: 0.3, 2: 0.45, 3: 0.6 };
const SLOWER_AFTER_SLIP = 1.25; // a slipped present swings this much slower the next time
const GUIDED_AFTER = 2;         // after two slips of the same present, Comète guides it onto the pile
const FASTER_PER_PRESENT = 0.05;

const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));

/** `"perfect"`, `"ok"` or `"slip"` for an offset, with the tolerances of the scene. */
export function landing(offset, { perfect = 0.2, ok = 0.6 } = {}) {
  const d = Math.abs(offset);
  return d <= perfect ? "perfect" : d <= ok ? "ok" : "slip";
}

/** One full swing in ms: faster as the pile grows, slower after each slip of this present. */
export function swingPeriod(cfg, pile, slips) {
  const base = cfg.periodMs ?? 2400;
  const speed = Math.max(cfg.fastest ?? 0.6, 1 - FASTER_PER_PRESENT * pile);
  return Math.round(base * speed * SLOWER_AFTER_SLIP ** slips);
}

export async function playSleigh(ctx, cfg) {
  await ctx.act("goTo", "sleigh");
  await worry(ctx, cfg, "sleigh"); // Comète is afraid of being late
  if (cfg.intro) await ctx.say("sleigh_intro");
  const presents = cfg.presents;
  const tolerances = { perfect: cfg.perfect ?? 0.2, ok: cfg.ok ?? 0.6 };
  const spillAt = cfg.spillAt ?? 0.8;
  const maxSpills = cfg.maxSpills ?? 2;
  const duckAfter = presents >= 2 ? ctx.randInt(presents - 1) : -1;
  let pile = 0;
  let lean = 0;
  let spills = 0;
  let item = 0;
  ctx.fx("setPicks", null);
  ctx.fx("setCount", { n: 0, total: presents });
  while (pile < presents) {
    await ctx.turn.begin();
    const size = 1 + ctx.randInt(3);
    for (let slips = 0; ; ) {
      await ctx.act("sleighSwing", size, swingPeriod(cfg, pile, slips));
      if ((item === 0 && slips === 0) || ctx.slow) await ctx.say("sleigh_go");
      await ctx.go("go");
      const at = await ctx.act("sleighDrop");
      let offset = clamp(Number(at?.offset) || 0, -1, 1);
      let kind = landing(offset, tolerances);
      if (kind === "slip" && slips >= GUIDED_AFTER) {
        // Comète has seen it twice: she nudges it onto the pile.
        kind = "ok";
        offset = Math.sign(offset) * tolerances.ok;
      }
      if (kind === "slip") {
        slips++;
        await ctx.together(ctx.act("sleighLand", "slip", lean), ctx.say("sleigh_slip"));
        continue;
      }
      lean = clamp(lean + offset * (LEAN_WEIGHT[size] ?? 0.45), -1, 1);
      pile++;
      ctx.fx("setCount", { n: pile, total: presents });
      await ctx.act("sleighLand", kind, lean);
      if (Math.abs(lean) > spillAt && spills < maxSpills) {
        // Too far: the top present slides off into the snow, the pile straightens.
        spills++;
        pile--;
        lean = 0;
        ctx.fx("setCount", { n: pile, total: presents });
        await ctx.together(ctx.act("sleighSpill"), ctx.say("sleigh_spill"));
      } else if (kind === "perfect") {
        await ctx.say("sleigh_perfect");
      } else {
        await ctx.sometimes("sleigh_ok");
      }
      break;
    }
    ctx.turn.next();
    if (item === duckAfter) {
      ctx.look("screen");
      await ctx.together(ctx.act("duck", "hide_in_sack"), ctx.say("duck_sack"));
      ctx.look("front");
    }
    item++;
  }
  // The Story: Comète weighs the mystery letter; Micro Duck catches it, gently.
  await letterBeat(ctx, cfg, "sleigh");
  await badge(ctx, cfg, "sleigh");
  await ctx.together(ctx.act("sleighReady"), ctx.say("sleigh_done"));
  await ctx.act("celebrate");
}
