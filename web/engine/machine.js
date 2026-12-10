// machine: a toy needs three parts in order, then Go pulls the lever. In Story the duck sometimes
// pulls it himself and a funny toy comes out.

export async function playMachine(ctx, cfg) {
  await ctx.act("goTo", "machine");
  if (cfg.intro) await ctx.say("machine_intro");
  const toys = ctx.content.toys.filter((t) => !t.funny && Array.isArray(t.steps) && t.steps.length > 0);
  const funnyToys = ctx.content.toys.filter((t) => t.funny);
  let lastId = null;
  for (let i = 0; i < cfg.toys; i++) {
    await ctx.turn.begin();
    const fresh = toys.filter((t) => t.id !== lastId);
    const toy = ctx.randomItem(fresh.length > 0 ? fresh : toys);
    lastId = toy.id;
    const name = ctx.toyName(toy.id);
    await ctx.act("machineOrder", toy.id);
    await ctx.say("machine_order", { jouet: name }, { toy: toy.id });
    // The parts, in order.
    let done = 0;
    let wrong = 0;
    ctx.fx("setObjective", { steps: toy.steps, done, hidden: false });
    while (done < toy.steps.length) {
      const chosen = await ctx.pick(ctx.pickIds);
      if (chosen === toy.steps[done]) {
        wrong = 0;
        ctx.fx("flashPick", chosen, "ok");
        done++;
        ctx.fx("setObjective", { steps: toy.steps, done, hidden: false });
        await ctx.act("machineFeed", chosen);
        if (done < toy.steps.length) await ctx.sometimes("machine_good", {}, { pick: chosen });
      } else {
        wrong++;
        ctx.fx("flashPick", chosen, "bad");
        await ctx.say("machine_bad", {}, { pick: chosen });
        if (wrong >= 2) ctx.fx("flashPick", toy.steps[done], "hint");
      }
    }
    ctx.fx("setPicks", null);
    ctx.fx("setObjective", null);
    // One time in four in Story, never the first toy: the duck pulls the lever himself.
    const funny = cfg.mode === "story" && i > 0 && funnyToys.length > 0
      && ctx.io.random() < (cfg.funnyChance ?? 0);
    if (funny) {
      const toyId = ctx.randomItem(funnyToys).id;
      ctx.look("screen");
      await ctx.act("duck", "pull_lever");
      await ctx.together(ctx.act("machineRun", toyId), ctx.say("duck_lever"));
      await ctx.say("machine_funny", { jouet: ctx.toyName(toyId) }, { toy: toyId });
      ctx.look("front");
    } else {
      await ctx.say("machine_go");
      await ctx.go("go");
      ctx.look("screen");
      await ctx.together(ctx.act("machineRun", toy.id), ctx.say("machine_toy", { jouet: name }, { toy: toy.id }));
      ctx.look("front");
    }
    ctx.turn.next();
  }
  await ctx.say("machine_done");
  await ctx.act("celebrate");
}
