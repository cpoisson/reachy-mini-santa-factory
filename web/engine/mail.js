// mail: each letter has a seal; send it to the bag with the same seal.

export async function playMail(ctx, cfg) {
  await ctx.act("goTo", "mail");
  if (cfg.intro) await ctx.say("mail_intro");
  const letters = cfg.letters;
  // Once per round, between two letters, the duck falls into a bag.
  const duckAfter = letters >= 2 ? ctx.randInt(letters - 1) : -1;
  for (let i = 0; i < letters; i++) {
    await ctx.turn.begin();
    const seal = ctx.randomItem(ctx.pickIds);
    await ctx.act("mailLetter", seal);
    let wrong = 0;
    for (;;) {
      const chosen = await ctx.pick(ctx.pickIds);
      if (chosen === seal) {
        ctx.fx("flashPick", seal, "ok");
        await ctx.act("mailSort", seal, true);
        await ctx.sometimes("mail_good", {}, { pick: seal });
        break;
      }
      wrong++;
      ctx.fx("flashPick", chosen, "bad");
      await ctx.act("mailSort", chosen, false);
      await ctx.say("mail_bad", {}, { pick: chosen });
      if (wrong >= 2) {
        ctx.fx("flashPick", seal, "hint");
        await ctx.say("mail_hint", {}, { pick: seal });
      }
    }
    ctx.turn.next();
    if (i === duckAfter) {
      ctx.look("screen");
      await ctx.together(ctx.act("duck", "fall_in_bag"), ctx.say("duck_bag"));
      if (cfg.mode === "story") {
        // The Story: he climbs out with a letter stuck on his head, a duck-foot seal. Kept for later.
        await ctx.act("duck", "letter");
        await ctx.say("story_letter");
      }
      ctx.look("front");
    }
  }
  ctx.fx("setPicks", null);
  await ctx.say("mail_done");
  await ctx.act("celebrate");
}
