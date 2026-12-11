// outside (Story only): the arrival in the snow; Go opens the door of the factory. It is Christmas
// Eve: the sleigh leaves at midnight (story_eve).

export async function playOutside(ctx, cfg = {}) {
  await ctx.act("goTo", "outside");
  ctx.look("screen");
  await ctx.together(ctx.act("duck", "slide_in"), ctx.say("arrival"));
  if (cfg.mode !== "solo") {
    await ctx.say("story_eve");
    await ctx.say("story_goal"); // the foreman's goal for tonight: no incident. From now on.
  }
  await ctx.say("door_ask");
  await ctx.go("go");
  await ctx.together(ctx.act("openDoor"), ctx.say("door_open"));
  ctx.look("front");
}
