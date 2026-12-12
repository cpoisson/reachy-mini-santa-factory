// The thread of the Story (docs/specs/story.md): Micro Duck's mystery letter crosses every workshop,
// each host has a worry the children solve by playing, and gives Micro Duck a badge for the one
// thing he learned there. The four badges unblock the take-off and earn him his elf hat.
// Story only: every helper does nothing when the workshop is played alone.

/** The badge of each workshop, in the order they are earned. */
export const BADGES = { mail: "stamp", machine: "bolt", wrap: "ribbon", sleigh: "bell" };
export const BADGE_ORDER = Object.values(BADGES);

const on = (cfg) => cfg?.mode === "story";
const state = (ctx) => (ctx.story ??= { letter: false, badges: [] });
/** The tray on screen: the letter Micro Duck carries, the badges earned so far. */
const show = (ctx) => ctx.fx("setStory", { letter: state(ctx).letter, badges: [...state(ctx).badges] });

/** The Story starts: no letter, no badge. */
export function startThread(ctx) {
  ctx.story = { letter: false, badges: [] };
  show(ctx);
}
/** An episode starts mid-Story: Micro Duck already carries what the earlier workshops gave him. */
export function seedThread(ctx, before) {
  const s = state(ctx);
  s.letter = before.includes("mail");
  s.badges = before.map((id) => BADGES[id]).filter(Boolean);
  show(ctx);
}
/** The Story is over or left: the tray goes. */
export function endThread(ctx) {
  ctx.story = null;
  ctx.fx("setStory", null);
}

/** The host's worry, before the game that solves it. */
export async function worry(ctx, cfg, scene) {
  if (!on(cfg)) return;
  ctx.look("screen");
  await ctx.together(ctx.say(`story_${scene}_worry`), ctx.act("storyBeat", "worry"));
  ctx.look("front");
}

/** Micro Duck now carries the mystery letter (`true`), or it has been handed over (`false`). */
export function carry(ctx, cfg, letter) {
  if (!on(cfg)) return;
  state(ctx).letter = Boolean(letter);
  show(ctx);
}

/** What happens to the mystery letter in this workshop, once its game is played. */
export async function letterBeat(ctx, cfg, scene) {
  if (!on(cfg)) return;
  ctx.look("screen");
  await ctx.together(ctx.say(`story_${scene}_letter`), ctx.act("storyBeat", `letter_${scene}`));
}

/** The host is relieved and gives Micro Duck the badge of what he learned here. */
export async function badge(ctx, cfg, scene) {
  if (!on(cfg)) return;
  const id = BADGES[scene];
  ctx.look("screen");
  await ctx.together(ctx.say(`story_${scene}_badge`), ctx.act("storyBeat", "badge", id));
  const s = state(ctx);
  if (!s.badges.includes(id)) s.badges.push(id);
  show(ctx); // also for a factory with no animation: the badge is on the tray
  ctx.look("front");
}

/** The stuck gauge: the four things he learned, two per line, each badge lighting in turn. */
export async function recall(ctx, cfg) {
  if (!on(cfg)) return;
  const [a, b, c, d] = BADGE_ORDER;
  const two = async (x, y) => {
    await ctx.act("storyBeat", "recall", x);
    await ctx.act("storyBeat", "recall", y);
  };
  await ctx.together(ctx.say("story_recall_a"), two(a, b));
  await ctx.together(ctx.say("story_recall_b"), two(c, d));
}

/** The finale: Santa counts the badges; the hat is earned. */
export async function honor(ctx, cfg) {
  if (!on(cfg)) return;
  await ctx.together(ctx.say("story_earned"), ctx.act("storyBeat", "honor"));
}
