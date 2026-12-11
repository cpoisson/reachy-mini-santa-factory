// sleigh: presents of size 1, 2 or 3 go left (red) or right (yellow); keep the sleigh level.

const SIDES = { red: "left", yellow: "right" };

export async function playSleigh(ctx, cfg) {
  await ctx.act("goTo", "sleigh");
  if (cfg.intro) await ctx.say("sleigh_intro");
  const tiltMax = cfg.tiltMax ?? 3;
  const offered = Object.keys(SIDES).filter((id) => ctx.pickIds.includes(id));
  let diff = 0; // right minus left, in size units
  const duckAfter = cfg.presents >= 2 ? ctx.randInt(cfg.presents - 1) : -1;
  for (let i = 0; i < cfg.presents; i++) {
    await ctx.turn.begin();
    const size = 1 + ctx.randInt(3);
    let spills = 0;
    for (;;) {
      await ctx.act("sleighOffer", size);
      const chosen = await ctx.pick(offered);
      const side = SIDES[chosen];
      const next = diff + (side === "right" ? size : -size);
      await ctx.act("sleighLoad", side, next);
      if (Math.abs(next) > tiltMax) {
        spills++;
        await ctx.act("sleighSpill");
        await ctx.say("sleigh_spill", {}, { side, size });
        // that present is offered again; after two spills, a hint: the lighter side
        if (spills >= 2) ctx.fx("flashPick", diff > 0 ? "red" : "yellow", "hint");
        continue;
      }
      diff = next;
      await ctx.sometimes("sleigh_good", {}, { side, size });
      break;
    }
    ctx.turn.next();
    if (i === duckAfter) {
      ctx.look("screen");
      await ctx.together(ctx.act("duck", "hide_in_sack"), ctx.say("duck_sack"));
      ctx.look("front");
    }
  }
  ctx.fx("setPicks", null);
  await ctx.together(ctx.act("sleighReady"), ctx.say("sleigh_done"));
  await ctx.act("celebrate");
}
