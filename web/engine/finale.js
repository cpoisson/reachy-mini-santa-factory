// finale (Story only): fireworks, the big text, everyone waves; nothing to do.

const LISTEN_MS = 10000; // how long the microphone waits for a child to start speaking

export async function playFinale(ctx) {
  const io = ctx.io;
  await ctx.act("goTo", "finale");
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
  await ctx.say("bye");
}
