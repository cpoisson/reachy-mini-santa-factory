// flight: everyone taps Go to take off (the gauge leaks), then each present goes into the
// chimney of its colour. No failure: a house with nobody to answer just goes by.
// In the Story the gauge stops one tap short of full, whatever the children do: the magic lacks a
// spark. Micro Duck quacks one, the gauge fills, midnight strikes and the sleigh takes off.

const STUCK_TAPS = 3;   // Story: taps on the stuck gauge before Reachy notices...
const STUCK_MS = 4000;  // ...or this long with no tap

export async function playFlight(ctx, cfg) {
  await ctx.act("goTo", "flight");
  if (cfg.intro) await ctx.say("flight_intro");
  const taps = Math.max(1, cfg.taps ?? 20);
  const leakMs = cfg.leakMs ?? 1500;
  const windowMs = cfg.windowMs ?? 5000;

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
    await ctx.act("duck", "spark");
    await ctx.say("story_spark");
    ctx.look("front");
    ctx.fx("flightCharge", 1);
    ctx.fx("setClock", 24); // midnight
  }
  await ctx.together(ctx.act("takeoff"), ctx.say("takeoff"));
  ctx.fx("duck", "ride");
  await ctx.say("duck_ride");

  // The houses.
  let delivered = 0;
  ctx.fx("setCount", { n: 0, total: cfg.houses });
  await ctx.say("flight_houses");
  for (let i = 0; i < cfg.houses; i++) {
    const colour = ctx.randomItem(ctx.pickIds);
    const house = ctx.act("flightHouse", colour, windowMs); // gone after windowMs
    house.catch(() => {});
    ctx.fx("setPicks", ctx.pickIds);
    const chosen = await ctx.pickWithin(ctx.pickIds, windowMs);
    if (chosen === colour) {
      delivered++;
      await ctx.act("flightDrop", colour, true);
      await ctx.sometimes("flight_good", {}, { pick: colour });
    } else if (chosen) {
      await ctx.act("flightDrop", chosen, false);
      await ctx.sometimes("flight_miss", {}, { pick: chosen });
    }
    await house;
    ctx.fx("setCount", { n: i + 1, total: cfg.houses });
  }
  ctx.fx("setPicks", null);
  await ctx.say("flight_done", { nombre: delivered }, { delivered });
  await ctx.act("celebrate");
}
