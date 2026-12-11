// wrap: memory in rhythm. The penguins bob on a beat and show a sequence of papers, one per beat;
// the child repeats it. A right paper close to a beat earns a little star; a right paper off the
// beat is still right. A wrong paper pops into confetti, never sad: the record is kept and the next
// child starts again short. The sequence grows by one at each present, up to `max`.

import { worry, letterBeat, badge } from "./thread.js";

export const WRAP_RECORD_KEY = "santa.wrapRecord";

/** How far `t` is from the nearest beat of a grid started at `anchor`, in ms (0 to beatMs / 2). */
export function offBeat(t, anchor, beatMs) {
  const phase = (((t - anchor) % beatMs) + beatMs) % beatMs;
  return Math.min(phase, beatMs - phase);
}

export async function playWrap(ctx, cfg) {
  await ctx.act("goTo", "wrap");
  await worry(ctx, cfg, "wrap"); // the penguins bicker about the rhythm
  if (cfg.intro) await ctx.say("wrap_intro");
  const start = cfg.start ?? 2;
  const max = Math.max(start, cfg.max ?? 8);
  const rounds = cfg.rounds > 0 ? cfg.rounds : Infinity; // 0: until Escape
  const beatMs = Math.max(200, cfg.beatMs ?? 800);
  // A press within this many ms of a beat is on the beat (half a beat: every press is).
  const window = beatMs * Math.min(0.5, Math.max(0, cfg.onBeat ?? 0.3));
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
  try {
    for (let round = 0; round < rounds; round++) {
      await ctx.turn.begin();
      const sequence = Array.from({ length }, () => ctx.randomItem(ctx.pickIds));
      ctx.fx("setPicks", null);
      ctx.fx("setObjective", { steps: sequence, done: 0, hidden: true });
      // The beat starts: the papers are shown one per beat, then repeated on the same beat.
      ctx.fx("wrapBeat", beatMs);
      const anchor = ctx.now();
      if (round === 0 || ctx.slow) await ctx.say("wrap_watch");
      for (const p of sequence) await ctx.act("wrapShow", p);
      await ctx.say("wrap_your_turn");
      let done = 0;
      let stars = 0;
      let mistake = false;
      while (done < sequence.length) {
        const chosen = await ctx.pick(ctx.pickIds);
        const onBeat = offBeat(ctx.now(), anchor, beatMs) <= window;
        if (chosen !== sequence[done]) { mistake = true; break; }
        ctx.fx("flashPick", chosen, "ok");
        done++;
        if (onBeat) stars++;
        ctx.fx("setObjective", { steps: sequence, done, hidden: true });
        await ctx.act("wrapAdd", chosen, onBeat);
      }
      ctx.fx("wrapBeat", null);
      ctx.fx("setPicks", null);
      ctx.fx("setObjective", null);
      if (mistake) {
        await ctx.together(ctx.act("wrapFinish", false), ctx.say("wrap_oops"));
        await commit(achieved);
        length = start;
        achieved = 0;
      } else {
        achieved = length;
        const line = stars === sequence.length ? ctx.say("wrap_rhythm", {}, { stars }) : ctx.sometimes("wrap_good", {}, { length });
        await ctx.together(ctx.act("wrapFinish", true), line);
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
  } finally {
    ctx.fx("wrapBeat", null);
  }
  await commit(achieved);
  // The Story: the penguins wrapped the mystery letter by mistake; Micro Duck finds it, in rhythm.
  await letterBeat(ctx, cfg, "wrap");
  await badge(ctx, cfg, "wrap");
  await ctx.say("wrap_done");
  await ctx.act("celebrate");
}
