// wrap: spot the odd parcel. Micro Duck runs in the big wheel that unrolls the paper, the penguins
// wrap at full speed and three parcels come out, one per place. One of them is wrapped wrong:
// something sticks out, or it moves by itself. The child says which place holds it. No timing
// anywhere: the parcels wait as long as needed. A parcel that was not the odd one was perfect: the
// penguins applaud it, the odd one gives a bigger hint, and the child chooses again.

import { worry, letterBeat, badge } from "./thread.js";

/** What can hide in a parcel. `level`: 1 is seen at once, 3 needs a good look. */
export const ODDITIES = [
  { id: "penguin", level: 1 },
  { id: "reindeer", level: 1 },
  { id: "snowman", level: 1 },
  { id: "teapot", level: 2 },
  { id: "teddy", level: 2 },
  { id: "spring", level: 2 },
  { id: "cat", level: 3 },
  { id: "elf", level: 3 },
  { id: "flippers", level: 3 },
];
/** Micro Duck's gags, all born in the wheel: one of them, once per game. */
export const WHEEL_GAGS = ["wheel_loop", "wheel_mummy", "wheel_away"];
/** The odd parcel's hint grows at each parcel that was not it, and at each silence: 0 to this. */
export const MAX_HINT = 3;

/** The level of round `round` of `rounds`: from 1 to 3, a little subtler each time. */
export function levelOf(round, rounds) {
  return 1 + Math.min(2, Math.floor((round * 3) / Math.max(1, rounds)));
}

export async function playWrap(ctx, cfg) {
  await ctx.act("goTo", "wrap");
  await worry(ctx, cfg, "wrap"); // the penguins wrap so fast that they no longer look
  if (cfg.intro) await ctx.say("wrap_intro");
  const rounds = Math.max(1, cfg.rounds ?? 3);
  const gagAt = rounds < 2 ? -1 : 1 + ctx.randInt(Math.min(2, rounds - 1)); // once, not the first round
  const seen = new Set();
  // An oddity of the round's level not seen in this game; else any not seen; else any.
  function choose(level) {
    const fresh = ODDITIES.filter((o) => !seen.has(o.id));
    const pool = fresh.filter((o) => o.level === level);
    const odd = ctx.randomItem(pool.length ? pool : fresh.length ? fresh : ODDITIES);
    seen.add(odd.id);
    return odd;
  }

  for (let round = 0; round < rounds; round++) {
    await ctx.turn.begin();
    const odd = choose(levelOf(round, rounds));
    const place = ctx.randomItem(ctx.pickIds);
    ctx.fx("setPicks", null);
    // Micro Duck runs, the paper unrolls, three parcels land on the three places.
    const line = round === 0 ? ctx.say("wrap_run") : ctx.sometimes("wrap_run");
    await ctx.together(ctx.act("wrapRun", odd.id, place), line);
    await ctx.say("wrap_which");
    let hint = 0;
    const more = () => {
      hint = Math.min(MAX_HINT, hint + 1);
      ctx.fx("wrapHint", hint);
    };
    let allowed = [...ctx.pickIds];
    for (;;) {
      const chosen = await ctx.pick(allowed, { idle: "wrap_hint", onIdle: more });
      if (chosen === place) break;
      // Not the odd one: that parcel was perfect, and it goes. Never a mistake of the child.
      allowed = allowed.filter((id) => id !== chosen);
      ctx.fx("setPicks", null);
      await ctx.together(ctx.act("wrapPerfect", chosen), ctx.say("wrap_perfect"));
      more();
    }
    ctx.fx("flashPick", place, "ok");
    ctx.fx("setPicks", null);
    await ctx.together(ctx.act("wrapReveal"), ctx.say(`wrap_odd_${odd.id}`, {}, { oddity: odd.id }));
    ctx.turn.next();
    if (round === gagAt) {
      const gag = ctx.randomItem(WHEEL_GAGS);
      ctx.look("screen");
      await ctx.together(ctx.act("duck", gag), ctx.say(`duck_${gag}`));
      ctx.look("front");
    }
    if (round + 1 < rounds) await ctx.guard(ctx.io.sleep(600));
  }
  // The Story: the penguins wrapped the mystery letter too; Micro Duck checks the parcels one by one.
  await letterBeat(ctx, cfg, "wrap");
  await badge(ctx, cfg, "wrap");
  await ctx.say("wrap_done");
  await ctx.act("celebrate");
}
