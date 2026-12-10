// outside (Story only): the arrival in the snow; Go opens the door of the factory.

export async function playOutside(ctx) {
  await ctx.act("goTo", "outside");
  ctx.look("screen");
  await ctx.together(ctx.act("duck", "slide_in"), ctx.say("arrival"));
  await ctx.say("door_ask");
  await ctx.go("go");
  await ctx.together(ctx.act("openDoor"), ctx.say("door_open"));
  ctx.look("front");
}
