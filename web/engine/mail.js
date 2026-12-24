// mail: the shell game. The golden letter drops into the sack on one place (heart, tree, star);
// Madame Stamp swaps the sacks, more and faster letter after letter; find the sack. A wrong sack
// lets something funny pop out: pick again among the others; after two, the right sack wiggles.

import { worry, carry, badge } from "./thread.js";

/** Where the letter is after the swaps: `place` follows its sack through every `[a, b]`. */
export function followSack(place, swaps) {
  let at = place;
  for (const [a, b] of swaps) {
    if (at === a) at = b;
    else if (at === b) at = a;
  }
  return at;
}

/**
 * The shuffle of letter `i` (0 for the first): `count` swaps, one every `stepMs`. Three letters
 * make a game: the first is easy (`cfg.swaps[0]` slow swaps), the second is faster, the third has
 * more swaps and is faster still (`cfg.swaps[1]` swaps, `cfg.stepMs[1]` ms).
 */
export function mailLevel(i, cfg = {}) {
  const [fewest, most] = cfg.swaps ?? [2, 4];
  const [slowest, fastest] = cfg.stepMs ?? [1000, 700];
  return {
    count: Math.min(most, fewest + Math.max(0, i - 1) * 2),
    stepMs: Math.round(Math.max(fastest, slowest - (i * (slowest - fastest)) / 2)),
  };
}

/**
 * `count` swaps of two places. The first one always moves the letter's sack (at `place`), and the
 * same two places are never swapped twice in a row.
 */
export function makeSwaps(count, place, places, randInt) {
  const swaps = [];
  let last = "";
  for (let k = 0; k < count; k++) {
    const pairs = [];
    for (let a = 0; a < places.length; a++) {
      for (let b = a + 1; b < places.length; b++) {
        const pair = [places[a], places[b]];
        if (pair.join() === last) continue;
        if (k === 0 && !pair.includes(place)) continue;
        pairs.push(pair);
      }
    }
    const pair = pairs[randInt(pairs.length)];
    last = pair.join();
    swaps.push(randInt(2) === 0 ? pair : [pair[1], pair[0]]);
  }
  return swaps;
}

export async function playMail(ctx, cfg) {
  await ctx.act("goTo", "mail");
  await worry(ctx, cfg, "mail"); // Madame Stamp has lost a letter
  if (cfg.intro) await ctx.say("mail_intro");
  const letters = cfg.letters;
  const places = ctx.pickIds;
  let found = 0;
  let lastCount = 0;
  ctx.fx("setCount", { n: 0, total: letters });
  for (let i = 0; i < letters; i++) {
    await ctx.turn.begin();
    const { count, stepMs } = mailLevel(i, cfg);
    // The how-to is said once, at the first letter; later, one short cue when the swaps grow.
    if (i > 0 && count > lastCount) await ctx.say("mail_faster");
    lastCount = count;
    const start = ctx.randomItem(places);
    ctx.fx("setPicks", null);
    await ctx.act("mailLetter", start);
    if (i === 0) await ctx.say("mail_watch"); // its lines speak of a letter already in its bag
    const swaps = makeSwaps(count, start, places, ctx.randInt);
    await ctx.act("mailShuffle", swaps, stepMs);
    const letter = followSack(start, swaps);
    if (i === 0) await ctx.say("mail_find");
    const left = [...places];
    let wrong = 0;
    for (;;) {
      // a silence brings the how-to back
      const chosen = await ctx.pick([...left], { stuck: "mail_find" });
      if (chosen === letter) {
        ctx.fx("flashPick", letter, "ok");
        // Praise at once, in a few words, while the sack opens.
        await ctx.together(ctx.say("mail_good"), ctx.act("mailOpen", letter, true));
        found++;
        ctx.fx("setCount", { n: found, total: letters });
        break;
      }
      // Something funny pops out of that sack; the letter is in one of the others.
      wrong++;
      left.splice(left.indexOf(chosen), 1);
      ctx.fx("flashPick", chosen, "bad");
      await ctx.act("mailOpen", chosen, false);
      await ctx.say("mail_bad");
      if (wrong >= 2) {
        ctx.fx("flashPick", letter, "hint");
        await ctx.act("mailReveal", letter);
        await ctx.say("mail_hint");
      }
    }
    ctx.fx("setPicks", null);
    ctx.turn.next();
  }
  ctx.fx("setPicks", null);
  // Micro Duck's gag, once per mail game (the Story, or the first pass alone), once every letter is
  // found: he ends up in a bag and climbs out once.
  if (cfg.intro) {
    ctx.look("screen");
    if (cfg.mode === "story") {
      // The Story: he climbs out of the bag with a letter in his beak, a duck-foot seal. Kept for later.
      await ctx.together(ctx.say("duck_bag"), ctx.act("duck", "letter"));
      await ctx.say("story_letter");
      carry(ctx, cfg, true); // it was the lost letter: he carries it from now on, in his beak
      await badge(ctx, cfg, "mail");
    } else {
      await ctx.together(ctx.say("duck_bag"), ctx.act("duck", "fall_in_bag"));
    }
    ctx.look("front");
  }
  if (cfg.mode !== "story") await ctx.say("mail_done"); // in the Story, the badge is the party
  await ctx.act("celebrate");
}
