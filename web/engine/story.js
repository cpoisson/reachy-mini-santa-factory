// Game engine of Santa's Toy Factory. No DOM, no network, no timers: everything goes through `io`
// (see docs/specs/contract.md, route E). The menu, the Story (every scene in order) and the
// workshops one by one, in a loop until Escape.

import { validateContent } from "./validate.js";
import { createContext, ToMenu, ToTitle } from "./context.js";
import { playOutside } from "./outside.js";
import { playMail } from "./mail.js";
import { playMachine } from "./machine.js";
import { playWrap } from "./wrap.js";
import { playSleigh } from "./sleigh.js";
import { playFlight } from "./flight.js";
import { playFinale } from "./finale.js";
import { startThread, endThread } from "./thread.js";

export { IDLE_REMINDERS_BEFORE_TITLE } from "./context.js";

const GAMES = {
  outside: playOutside,
  mail: playMail,
  machine: playMachine,
  wrap: playWrap,
  sleigh: playSleigh,
  flight: playFlight,
  finale: playFinale,
};

/**
 * The Story's clock (docs/specs/contract.md, "The story"): the hour shown when a scene of the
 * Story starts. Midnight (24) strikes in the flight, when the duck finds the spark.
 */
const STORY_CLOCK = { outside: 19, machine: 21, wrap: 22, sleigh: 23 };

/**
 * The numbers of a scene for this mode (`story` or `solo` of scenes.json), and its `slow` numbers
 * when the game is played slowly (by voice).
 */
const sceneConfig = (scene, mode, intro, slow) =>
  ({ ...scene, ...(scene[mode] ?? {}), ...(slow ? scene.slow ?? {} : {}), mode, intro, slow });

/**
 * Plays until `io.signal` aborts. Throws at once on content that cannot make a game (see
 * validate.js); a category with no line only says nothing.
 */
export async function runGame(io, content) {
  const problems = validateContent(content, content?.emotions);
  if (problems.length > 0) {
    throw new Error(`Invalid game content (${problems.length} problem${problems.length > 1 ? "s" : ""}):\n- ${problems.join("\n- ")}`);
  }
  const ctx = createContext(io, content);
  const { scenes } = content;
  const labels = content.modes ?? {};
  // Story first, then every scene with a menu entry: keys 1 to 6.
  const modes = [{ id: "story" }, ...scenes.filter((s) => s.menu).map((s) => ({ id: s.id }))]
    .map((m, i) => ({ key: String(i + 1), id: m.id, label: labels[m.id]?.label ?? m.id, hint: labels[m.id]?.hint ?? "" }));
  const sceneById = new Map(scenes.map((s) => [s.id, s]));

  function showBanner(id) {
    const label = labels[id]?.label;
    ctx.fx("setMode", label ? { id, label } : null);
  }
  async function playScene(id, mode, intro) {
    const scene = sceneById.get(id);
    await ctx.cleanScene();
    showBanner(id);
    // after the reset, so that a factory clearing its HUD on reset still shows the hour
    if (mode === "story" && STORY_CLOCK[id]) ctx.fx("setClock", STORY_CLOCK[id]);
    // a scene played without the voice is not slowed down for it, only when the pace says so
    const voice = scene.voice !== false;
    ctx.setVoice(voice);
    const slow = ctx.slow && (voice || ctx.settings.pace === "slow");
    await GAMES[id](ctx, sceneConfig(scene, mode, intro, slow));
  }
  // The Story: Micro Duck's wish. He starts with no elf hat; the clock runs to midnight.
  async function story() {
    ctx.fx("duckHat", false);
    startThread(ctx); // no letter and no badge yet
    try {
      for (const scene of scenes) await playScene(scene.id, "story", true);
    } finally {
      endThread(ctx);
      ctx.fx("setClock", null); // back to the menu or the title screen: no clock
    }
  }
  // One workshop alone, pass after pass, until Escape. Micro Duck wears his hat: no Story beat.
  async function solo(id) {
    ctx.fx("duckHat", true);
    let first = true;
    for (;;) {
      await playScene(id, "solo", first);
      first = false;
      await ctx.endOfRound();
    }
  }

  async function chooseMode() {
    ctx.fx("setMode", null);
    ctx.fx("setObjective", null);
    ctx.fx("setTurn", null);
    // On the menu, Escape goes back to the title screen when the io has one.
    const back = typeof io.title === "function";
    const offered = (x) => x.type === "mode" && modes.some((m) => m.key === String(x.key ?? "") || m.id === x.id);
    for (;;) {
      ctx.fx("showMenu", modes);
      await ctx.say("menu");
      let x;
      try {
        x = await ctx.awaitInput(offered, {
          menu: back ? "return" : false,
          verdict: (i) => (offered(i) ? "ok" : i.type === "mode" ? "unknown" : "not_now"),
        });
      } catch (e) {
        if (!(e instanceof ToTitle)) throw e;
        x = { type: "menu" }; // nobody chose a game: back to the title screen too
      }
      ctx.fx("showMenu", null);
      if (x.type !== "menu") return modes.find((m) => m.key === String(x.key ?? "") || m.id === x.id);
      await ctx.guard(io.title());
    }
  }

  try {
    if (!content.settings?.skipWelcome) await ctx.say("welcome");
    for (;;) {
      const mode = await chooseMode();
      ctx.turn.reset();
      try {
        if (mode.id === "story") await story();
        else await solo(mode.id);
      } catch (e) {
        if (!(e instanceof ToMenu) && !(e instanceof ToTitle)) throw e;
        await ctx.cleanScene();
        if (e instanceof ToTitle) await ctx.guard(io.title());
        continue;
      }
      await ctx.cleanScene(); // the Story is over: back to the menu
    }
  } catch (e) {
    if (e instanceof ctx.Quit || io.signal?.aborted) return;
    throw e;
  } finally {
    ctx.dispose();
  }
}
