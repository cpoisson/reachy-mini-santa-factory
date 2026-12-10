// wrap: memory. A sequence of paper colours to repeat; it grows by one at each success.

export const WRAP_RECORD_KEY = "santa.wrapRecord";

export async function playWrap(ctx, cfg) {
  await ctx.act("goTo", "wrap");
  if (cfg.intro) await ctx.say("wrap_intro");
  const start = cfg.start ?? 2;
  const max = Math.max(start, cfg.max ?? 8);
  const rounds = cfg.rounds > 0 ? cfg.rounds : Infinity; // 0: until Escape
  const saved = Number(await ctx.load(WRAP_RECORD_KEY));
  let record = Number.isFinite(saved) && saved > 0 ? Math.floor(saved) : 0;
  ctx.fx("setRecord", record > 0 ? record : null);

  // The longest sequence repeated by the present chain; a mistake (or the end) puts it on the record.
  async function commit(achieved) {
    if (achieved > record) {
      record = achieved;
      ctx.fx("setRecord", record);
      await ctx.save(WRAP_RECORD_KEY, record);
      await ctx.say("wrap_record", { record }, { record });
    }
  }
  const duckAt = Number.isFinite(rounds) && rounds < 2 ? -1 : 1 + ctx.randInt(2); // once, not the first present
  let length = start;
  let achieved = 0;
  for (let round = 0; round < rounds; round++) {
    await ctx.turn.begin();
    const sequence = Array.from({ length }, () => ctx.randomItem(ctx.pickIds));
    ctx.fx("setPicks", null);
    ctx.fx("setObjective", { steps: sequence, done: 0, hidden: true });
    await ctx.say("wrap_watch", {}, { length });
    for (const p of sequence) await ctx.act("wrapShow", p);
    await ctx.say("wrap_your_turn");
    let done = 0;
    let mistake = false;
    while (done < sequence.length) {
      const chosen = await ctx.pick(ctx.pickIds);
      if (chosen !== sequence[done]) { mistake = true; break; }
      ctx.fx("flashPick", chosen, "ok");
      done++;
      ctx.fx("setObjective", { steps: sequence, done, hidden: true });
      await ctx.act("wrapAdd", chosen);
    }
    ctx.fx("setPicks", null);
    ctx.fx("setObjective", null);
    if (mistake) {
      await ctx.together(ctx.act("wrapFinish", false), ctx.say("wrap_oops"));
      await commit(achieved);
      length = start;
      achieved = 0;
    } else {
      achieved = length;
      await ctx.together(ctx.act("wrapFinish", true), ctx.sometimes("wrap_good", {}, { length }));
      if (length >= max) {
        await commit(achieved); // the longest there is: a new chain starts
        length = start;
        achieved = 0;
      } else {
        length++;
      }
    }
    ctx.turn.next();
    if (round === duckAt) {
      ctx.look("screen");
      await ctx.together(ctx.act("duck", "wrapped"), ctx.say("duck_wrapped"));
      ctx.look("front");
    }
    if (round + 1 < rounds) await ctx.guard(ctx.io.sleep(600));
  }
  await commit(achieved);
  await ctx.say("wrap_done");
  await ctx.act("celebrate");
}
