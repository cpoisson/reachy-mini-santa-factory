// machine: the toy inventor. The order letter wishes one part (or none: invent what you like); for
// each slot of toys.json the hoppers show three parts and the child takes one; Go pulls the lever
// and the toy comes out, named from its parts. No wrong toy: a wish not granted is a surprise.
// With several players each child chooses one slot. Once, Micro Duck pulls the lever too early:
// the parts not chosen yet come at random.

import { worry, letterBeat, badge } from "./thread.js";

/** Three toys at most per game, in the Story and alone: more is too long for a child. */
export const MAX_TOYS = 3;

export async function playMachine(ctx, cfg) {
  await ctx.act("goTo", "machine");
  await worry(ctx, cfg, "machine"); // Boulon doubts his machine tonight
  if (cfg.intro) await ctx.say("machine_intro");
  const slots = ctx.content.toys?.slots ?? [];
  const picks = ctx.pickIds;
  const toys = Math.min(cfg.toys, MAX_TOYS);
  // The duck's gag: once in the Story (never the first toy), now and then alone.
  const gagRound = toys >= 2 && (cfg.mode === "story" || ctx.io.random() < (cfg.funnyChance ?? 0));
  const duckAt = gagRound ? 1 + ctx.randInt(toys - 1) : -1;
  ctx.fx("setCount", { n: 0, total: toys });
  for (let i = 0; i < toys; i++) {
    // The order: the first toy always wishes a part, the next ones now and then.
    const wish = i === 0 || ctx.io.random() < (cfg.wishChance ?? 0.7)
      ? { slot: ctx.randomItem(slots), pickId: ctx.randomItem(picks) }
      : null;
    await ctx.act("machineOrder", wish);
    if (wish) await ctx.say("machine_order", { piece: ctx.partName(wish.slot, wish.pickId) });
    else await ctx.say("machine_free");

    const toy = {};
    // The duck pulls the lever once one or two parts are in.
    const leverAfter = i === duckAt ? ctx.randInt(Math.max(1, slots.length - 1)) : -1;
    let lever = false;
    for (const [k, slot] of slots.entries()) {
      await ctx.turn.begin();
      await ctx.act("machineStage", slot);
      if (i === 0 || ctx.slow) await ctx.say(`machine_${slot}`);
      const chosen = await ctx.pick(picks);
      toy[slot] = chosen;
      ctx.fx("flashPick", chosen, "ok");
      ctx.fx("setPicks", null);
      await ctx.act("machineFeed", slot, chosen);
      ctx.turn.next();
      if (k === leverAfter) { lever = true; break; }
      if (k < slots.length - 1) await ctx.sometimes("machine_good");
    }
    await ctx.act("machineStage", null);

    if (lever) {
      for (const slot of slots) if (!toy[slot]) toy[slot] = ctx.randomItem(picks);
      ctx.look("screen");
      await ctx.act("duck", "pull_lever");
      await ctx.together(ctx.act("machineRun", toy), ctx.say("duck_lever"));
      await ctx.say("machine_funny", { jouet: ctx.toyName(toy) });
    } else {
      await ctx.say("machine_go");
      await ctx.go("go");
      ctx.look("screen");
      const name = ctx.toyName(toy);
      const granted = wish && toy[wish.slot] === wish.pickId;
      const line = !wish ? "machine_toy" : granted ? "machine_wish_yes" : "machine_wish_surprise";
      await ctx.act("machineRun", toy);
      await ctx.say(line, { jouet: name });
    }
    ctx.look("front");
    await ctx.act("machineOrder", null);
    ctx.fx("setCount", { n: i + 1, total: toys });
  }
  // The Story: the machine reads the mystery letter and makes no toy; Micro Duck waited for the signal.
  await letterBeat(ctx, cfg, "machine");
  await badge(ctx, cfg, "machine");
  await ctx.say("machine_done");
  await ctx.act("celebrate");
}
