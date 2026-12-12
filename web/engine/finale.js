// finale (Story only): Micro Duck's wish comes true, then the group picture, the duck choir, the
// fireworks, the big text; nothing to do. choir (from the menu): the duck choir alone.

import { carry, honor } from "./thread.js";

const LISTEN_MS = 10000; // how long the microphone waits for a child to start speaking
const LETTER_MS = 3000;  // how long the duck's letter stays on screen once read, unless Go comes first

/** A pause of `ms`, or less when Go comes; Escape leaves for the menu as everywhere. */
async function pauseOrGo(ctx, ms) {
  ctx.fx("setPrompt", "go");
  try {
    await ctx.drain();
    for (let k = 0; k < 4; k++) { // a few other keys do not end the pause
      const x = await ctx.guard(ctx.io.nextInput({
        timeoutMs: ms,
        verdict: (i) => (i.type === "go" || i.type === "menu" ? "ok" : "not_now"),
      }));
      if (!x) return;
      ctx.touch();
      if (x.type === "menu") throw new ctx.ToMenu();
      if (x.type === "go") return;
    }
  } finally {
    ctx.fx("setPrompt", null);
  }
}

/** Waits for a factory call that lasts (the choir), Escape still going back to the menu. */
async function untilDone(ctx, promise) {
  let done = false;
  Promise.resolve(promise).then(() => (done = true), () => (done = true));
  await ctx.drain({ menu: true });
  while (!done) {
    const x = await ctx.guard(ctx.io.nextInput({
      timeoutMs: 300,
      verdict: (i) => (i.type === "menu" ? "ok" : "not_now"),
    }));
    if (x?.type === "menu") throw new ctx.ToMenu();
  }
  await ctx.guard(promise);
}

/**
 * The duck choir: every duck to its section, then a four-part carol (a silent count-in, the beaks
 * on their own notes); the bow, and Reachy's bravo.
 */
async function choir(ctx) {
  ctx.look("screen");
  await ctx.together(ctx.say("choir_gather"), ctx.act("flock", "gather"));
  await untilDone(ctx, ctx.act("flock", "choir"));
  ctx.look("front");
  await ctx.say("choir_bravo");
}

/** The choir alone, from the menu: on the finale's stage. */
export async function playChoir(ctx) {
  ctx.fx("setPrompt", null);
  await ctx.act("goTo", "finale"); // Micro Duck already wears his hat (story.js)
  await choir(ctx);
  await ctx.say("bye");
}

/**
 * The reveal: Santa opens the letter with the duck-foot seal found in the mail. It is Micro Duck's:
 * he asks for no toy, he wishes for friends; he is the only duck of the factory. He helped everyone
 * all evening (the four badges), so Santa gives him both: his elf hat, and his wish. Ten ducks of
 * every colour come; he quacks, they all answer, they hug him and dance in a line.
 */
async function reveal(ctx, cfg) {
  ctx.look("screen");
  carry(ctx, cfg, false); // the letter leaves him: Santa opens it
  await ctx.together(ctx.say("story_reveal"), ctx.act("showLetter", ctx.content.screen?.duckLetter ?? ""));
  await ctx.say("story_wish"); // what it says, for those who cannot read yet
  await pauseOrGo(ctx, LETTER_MS);
  await ctx.act("showLetter", null);
  await ctx.together(ctx.say("story_alone"), ctx.act("flock", "alone")); // he quacks; nobody answers
  await honor(ctx, cfg); // Santa counts the four badges: he helped everyone tonight
  await ctx.act("duckHat", true);
  await ctx.together(ctx.say("story_hat"), ctx.act("duck", "wave"));
  await ctx.together(ctx.say("story_sack"), ctx.act("flock", "sack")); // and his wish: Santa's sack
  await ctx.together(ctx.say("story_friends"), ctx.act("flock", "arrive"));
  await ctx.together(ctx.say("story_quack"), ctx.act("flock", "meet")); // ten quacks answer his
  await ctx.together(ctx.say("story_report"), ctx.act("flock", "dance")); // the evening's report
  ctx.look("front");
}

export async function playFinale(ctx, cfg = {}) {
  const io = ctx.io;
  ctx.fx("setPrompt", null); // nothing left from the take-off
  await ctx.act("goTo", "finale");
  const story = cfg.mode !== "solo";
  if (story) await reveal(ctx, { ...cfg, mode: "story" });
  // With a microphone, the child says the present he dreams of; Reachy answers by himself.
  if (typeof io.listen === "function") {
    await ctx.say("wish_ask");
    ctx.fx("setListening", true);
    let heard = false;
    try {
      await ctx.drain({ menu: true });
      heard = Boolean((await ctx.guard(io.listen({ timeoutMs: LISTEN_MS })))?.heard);
    } catch (e) {
      if (e instanceof ctx.Quit || e instanceof ctx.ToMenu || ctx.signal.aborted) throw e;
      // a failing microphone never blocks the game
    } finally {
      ctx.fx("setListening", false);
    }
    if (!heard) await ctx.say("wish_nothing");
  }
  // the group picture: everybody squeezes in and poses, Reachy counts down, and the flash fires
  // right after "smile" (not before the line is said), the picture in its frame for a moment
  ctx.look("screen");
  await ctx.together(ctx.say("photo"), ctx.act("flock", "photo"));
  await ctx.say("photo_smile");
  await ctx.act("flock", "shot");
  await choir(ctx);
  ctx.look("front");
  const text = await ctx.say("merry_christmas");
  const big = ctx.content.screen?.finale ?? text ?? "";
  await ctx.act("finale", big);
  if (story) await ctx.say("story_done");
  await ctx.say("bye");
}
