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

/** The scenes of the Story, in order (the order of scenes.json). */
const sceneConfig = (scene, mode, intro) => ({ ...scene, ...(scene[mode] ?? {}), mode, intro });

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
    await GAMES[id](ctx, sceneConfig(scene, mode, intro));
  }
  async function story() {
    for (const scene of scenes) await playScene(scene.id, "story", true);
  }
  // One workshop alone, pass after pass, until Escape.
  async function solo(id) {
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
