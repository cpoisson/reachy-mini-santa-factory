// Evaluated in the game's demo page (web/demo.html, served by the game's own server): replaces the
// demo's factory with one that has the French texts of the game, and gives the shots helpers to
// move the camera. Nothing of this file is part of the game.
(async () => {
  window.factory?.destroy?.();
  const legend = document.getElementById("legend");
  if (legend) legend.style.display = "none"; // the demo keeps writing to it
  const { createFactory } = await import("./factory/factory.js");
  const load = (f) => fetch(`/content/${f}`).then((r) => r.json());
  const [rawPicks, scenes, toys, pack] = await Promise.all([load("picks.json"), load("scenes.json"), load("toys.json"), load("fr/pack.json")]);
  const picks = rawPicks.map((p) => ({ ...p, ...(pack.picks?.[p.id] ?? {}) }));
  const F = createFactory(document.getElementById("factory"), { picks, scenes, toys, texts: pack.screen });
  const { world } = F._debug;
  const THREE = await import("three");
  // cam(pos0, look0, pos1, look1, ms, ease): a camera move of the shot, from now. It is applied
  // just before each render, so it wins over the rail and the scene's own camera moves.
  let move = null;
  const render = world.renderer.render.bind(world.renderer);
  world.renderer.render = (scene, camera) => {
    if (move) {
      const k = Math.min(1, (performance.now() - move.t0) / move.ms);
      const e = move.ease === "linear" ? k : move.ease === "out" ? 1 - (1 - k) ** 3 : k * k * (3 - 2 * k);
      world.camera.position.lerpVectors(move.p0, move.p1, e);
      world.look.lerpVectors(move.l0, move.l1, e);
      world.camera.lookAt(world.look);
    }
    render(scene, camera);
  };
  const v = (a) => (a.isVector3 ? a.clone() : new THREE.Vector3(...a));
  window.SHOT = {
    F,
    screen: pack.screen,
    cam(p0, l0, p1 = p0, l1 = l0, ms = 1, ease = "smooth") {
      move = { p0: v(p0), l0: v(l0), p1: v(p1), l1: v(l1), ms, ease, t0: performance.now() };
    },
    // a point of a stage in world coordinates, and where Micro Duck stands now
    at(scene, x, y, z) {
      return F._debug.scenes[scene].stage.world(x, y, z).toArray();
    },
    duck() {
      return F._debug.duck.group.getWorldPosition(new THREE.Vector3()).toArray();
    },
    // the camera as it is now, to start a move from the scene's own framing
    here() {
      return { pos: world.camera.position.toArray(), look: world.look.toArray() };
    },
    free() {
      move = null;
    },
  };
  return true;
})();
