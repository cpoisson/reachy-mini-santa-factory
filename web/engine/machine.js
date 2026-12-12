// machine: the gear puzzle. Boulon's machine has three empty pegs, a small, a medium and a big one,
// in a random order. For each peg the hoppers show the three gears, one per pick; the child takes
// the one that fits. A wrong gear bounces off with a joke and leaves the picks: pick again among the
// others. Three gears in place, Go starts the machine and a toy comes out. No timer anywhere.
// With several players each child places one gear. Once, Micro Duck carries the chosen gear to its
// peg for the children.

import { worry, letterBeat, badge } from "./thread.js";

export const GEAR_SIZES = ["small", "medium", "big"];

/** A random order of `list` (Fisher-Yates on the game's dice). */
export function shuffled(list, randInt) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = randInt(i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * The three gears on the picks for one peg: `{ [pickId]: size }`. The gear that fits (`size`) is
 * never on `avoid`, the pick where the last right gear was, so the children cannot keep taking the
 * same place; the two others are shuffled.
 */
export function gearOffer(pickIds, randInt, size, avoid = null) {
  const places = pickIds.filter((id) => id !== avoid);
  const right = (places.length ? places : pickIds)[randInt(places.length || pickIds.length)];
  const others = shuffled(GEAR_SIZES.filter((s) => s !== size), randInt);
  return Object.fromEntries(pickIds.map((id) => [id, id === right ? size : others.shift()]));
}

let lastRight = null; // the pick of the last right gear, from one game to the next

export async function playMachine(ctx, cfg) {
  await ctx.act("goTo", "machine");
  await worry(ctx, cfg, "machine"); // Boulon doubts his machine tonight
  if (cfg.intro) await ctx.say("machine_intro");
  const picks = ctx.pickIds;
  const slots = ctx.content.toys?.slots ?? [];
  const pegs = shuffled(GEAR_SIZES, ctx.randInt);
  // Micro Duck's help: once in the Story, now and then alone; never the first peg.
  const duckAt = cfg.mode === "story" || ctx.io.random() < (cfg.funnyChance ?? 0) ? 1 + ctx.randInt(pegs.length - 1) : -1;
  await ctx.act("machineGears", pegs);
  ctx.fx("setCount", { n: 0, total: pegs.length });
  let offer = null;
  for (const [i, size] of pegs.entries()) {
    await ctx.turn.begin();
    offer = gearOffer(picks, ctx.randInt, size, lastRight);
    lastRight = picks.find((id) => offer[id] === size) ?? null;
    await ctx.act("machineOffer", i, offer);
    // The how-to is said once, at the first hole; a silence brings it back.
    if (i === 0) await ctx.say("machine_gear");
    const left = [...picks];
    for (;;) {
      const chosen = await ctx.pick([...left], { stuck: "machine_gear" });
      if (offer[chosen] === size) {
        ctx.fx("flashPick", chosen, "ok");
        ctx.fx("setPicks", null);
        if (i === duckAt) {
          ctx.look("screen");
          await ctx.together(ctx.act("duck", "hand_gear"), ctx.say("duck_gear"));
          ctx.look("front");
        }
        await ctx.act("machineFit", i, chosen);
        break;
      }
      // Too big or too small: it bounces off, never a mistake of the child's.
      left.splice(left.indexOf(chosen), 1);
      ctx.fx("flashPick", chosen, "bad");
      await ctx.act("machineFit", i, chosen);
      await ctx.say(GEAR_SIZES.indexOf(offer[chosen]) > GEAR_SIZES.indexOf(size) ? "machine_gear_big" : "machine_gear_small");
      if (left.length === 1) ctx.fx("flashPick", left[0], "hint");
    }
    ctx.fx("setCount", { n: i + 1, total: pegs.length });
    ctx.turn.next();
    if (i < pegs.length - 1) await ctx.sometimes("machine_good");
  }
  await ctx.act("machineOffer", null, null);

  // Go: the gears turn and the machine makes a toy, any toy of toys.json.
  await ctx.say("machine_go");
  await ctx.go("go");
  ctx.look("screen");
  const toy = Object.fromEntries(slots.map((slot) => [slot, ctx.randomItem(picks)]));
  await ctx.act("machineRun", toy);
  await ctx.say("machine_toy", { jouet: ctx.toyName(toy) });
  ctx.look("front");
  // The Story: the machine reads the mystery letter and makes no toy.
  await letterBeat(ctx, cfg, "machine");
  await badge(ctx, cfg, "machine");
  if (cfg.mode !== "story") await ctx.say("machine_done"); // in the Story, the badge is the party
  await ctx.act("celebrate");
}
