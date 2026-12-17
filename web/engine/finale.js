// finale (Story only): Micro Duck's wish comes true, then the group picture, the duck choir, the
// fireworks, the big text; nothing to do. choir (from the menu): the children pick a carol, the
// duck choir sings it.

import { carry, honor } from "./thread.js";

const LETTER_MS = 3000;  // how long the duck's letter stays on screen once read, unless Go comes first
const LISTEN_EVERY_MS = 100; // during the choir, how often Escape is looked for: the next step follows the bow at once

/**
 * A pause of `ms`, or less when Go comes; Escape leaves for the menu as everywhere. Keys only
 * (`voice: false`): the finale never listens, so the robot's microphone stays closed.
 */
async function pauseOrGo(ctx, ms) {
  ctx.fx("setPrompt", "go");
  try {
    await ctx.drain();
    for (let k = 0; k < 4; k++) { // a few other keys do not end the pause
      const x = await ctx.guard(ctx.io.nextInput({
        timeoutMs: ms,
        verdict: (i) => (i.type === "go" || i.type === "menu" ? "ok" : "not_now"),
        voice: false,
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
 * Waits for a factory call that lasts (the choir), Escape still going back to the menu. Nobody is
 * asked anything meanwhile: the waits are keys only (`voice: false`), so the robot's microphone stays
 * closed while the ducks sing (it would hear the carol; `io.quiet` also turns push-to-talk off) and no listening sign is shown. Short waits,
 * so that the next step follows the end of the call at once.
 */
async function untilDone(ctx, promise) {
  let done = false;
  Promise.resolve(promise).then(() => (done = true), () => (done = true));
  ctx.io.quiet?.(true); // push-to-talk too: the page keeps the microphone closed until the carol ends
  try {
    await ctx.drain({ menu: true });
    while (!done) {
      const x = await ctx.guard(ctx.io.nextInput({
        timeoutMs: LISTEN_EVERY_MS,
        verdict: (i) => (i.type === "menu" ? "ok" : "not_now"),
        voice: false,
      }));
      if (x?.type === "menu") throw new ctx.ToMenu();
    }
    await ctx.guard(promise);
  } finally {
    ctx.io.quiet?.(false);
  }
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

/**
 * The page of carols (`carols` of the choir in scenes.json, their names in the pack's `carols`): one
 * card each, the first one lit. ← and → (the left and right picks) move the light and Go sings the lit
 * card, the middle pick lights the middle card; a card's key (1, 2…), a touch on it or its name said aloud sings it at once. Escape: the menu.
 */
async function chooseCarol(ctx, carols) {
  const names = ctx.content.carols ?? {};
  const cards = carols.map((id, i) => ({ key: String(i + 1), id, label: names[id]?.label ?? id }));
  const left = ctx.pickIds[0], right = ctx.pickIds.at(-1), middle = ctx.pickIds[1];
  const card = (x) => (x.type === "mode" ? cards.find((c) => c.key === String(x.key ?? "") || c.id === x.id) ?? null : null);
  const moves = (x) => x.type === "pick" && (x.id === left || x.id === right || x.id === middle);
  let at = 0;
  const title = ctx.content.modes?.choir?.label ?? "";
  const show = () => ctx.fx("showCarols", { title, cards, at });
  show();
  try {
    await ctx.say("choir_choose");
    for (;;) {
      const x = await ctx.awaitInput((i) => Boolean(card(i)) || i.type === "go" || moves(i), {
        verdict: (i) => (card(i) || i.type === "go" || moves(i) ? "ok" : i.type === "mode" ? "unknown" : "not_now"),
      });
      if (x.type === "go") return cards[at];
      if (moves(x)) {
        at = x.id === middle ? Math.floor(cards.length / 2) : (at + (x.id === left ? -1 : 1) + cards.length) % cards.length;
        show();
        continue;
      }
      return card(x);
    }
  } finally {
    ctx.fx("showCarols", null);
  }
}

/**
 * The concert, from the menu: the children pick a carol, and the ducks sing it on the finale's stage.
 * Reachy names it in one line while they gather, then lets them sing; back to the menu at the end.
 * The piece goes to the factory with the step (`flock("gather" | "choir", piece)`): the setting
 * `choirPiece`, which the Story's finale sings, never changes.
 */
export async function playChoir(ctx, cfg = {}) {
  ctx.fx("setPrompt", null);
  const carols = Array.isArray(cfg.carols) ? cfg.carols : [];
  if (!carols.length) { // no shelf of carols: the finale's choir, as it is
    await ctx.act("goTo", "finale"); // Micro Duck already wears his hat (story.js)
    await choir(ctx);
    await ctx.say("bye");
    return;
  }
  const carol = await chooseCarol(ctx, carols);
  await ctx.act("goTo", "finale");
  ctx.look("screen");
  await ctx.together(ctx.say("choir_intro", { chant: carol.label }), ctx.act("flock", "gather", carol.id));
  await untilDone(ctx, ctx.act("flock", "choir", carol.id));
  ctx.look("front");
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
  ctx.fx("setPrompt", null); // nothing left from the take-off
  await ctx.act("goTo", "finale");
  const story = cfg.mode !== "solo";
  if (story) await reveal(ctx, { ...cfg, mode: "story" });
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
