// finale (Story only): the end of Micro Duck's wish, then the fireworks, the big text, everyone
// waves; nothing to do.

import { carry, honor } from "./thread.js";

const LISTEN_MS = 10000; // how long the microphone waits for a child to start speaking
const LETTER_MS = 6000;  // how long the duck's letter stays on screen, unless Go comes first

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

/**
 * The reveal: Santa opens the letter with the duck-foot seal found in the mail. It is Micro Duck's:
 * he asks for no toy, he wishes to be a real elf of the factory. Santa gives him his elf hat.
 */
async function reveal(ctx, cfg) {
  ctx.look("screen");
  carry(ctx, cfg, false); // the letter leaves his head: Santa opens it
  await ctx.together(ctx.say("story_reveal"), ctx.act("showLetter", ctx.content.screen?.duckLetter ?? ""));
  await pauseOrGo(ctx, LETTER_MS);
  await ctx.act("showLetter", null);
  await honor(ctx, cfg); // Santa counts the four badges: the hat is earned
  await ctx.act("duckHat", true);
  await ctx.together(ctx.say("story_hat"), ctx.act("duck", "wave"));
  await ctx.say("story_report"); // the evening's report: the incidents, and one new elf
  ctx.look("front");
}

export async function playFinale(ctx, cfg = {}) {
  const io = ctx.io;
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
  const text = await ctx.say("merry_christmas");
  const big = ctx.content.screen?.finale ?? text ?? "";
  await ctx.together(ctx.act("finale", big), ctx.act("duck", "wave"));
  if (story) await ctx.say("story_done");
  await ctx.say("bye");
}
