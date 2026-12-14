// Evaluated in the game's demo page (web/demo.html, served by the game's own server): replaces the
// demo's factory with one that has the texts of the game in the capture's language
// (window.__PROMO_LANG, set by shoot.mjs; French by default), and gives the shots helpers to
// move the camera. Nothing of this file is part of the game.
(async () => {
  window.factory?.destroy?.();
  const legend = document.getElementById("legend");
  if (legend) legend.style.display = "none"; // the demo keeps writing to it
  const { createFactory } = await import("./factory/factory.js");
  const lang = window.__PROMO_LANG ?? "fr";
  const load = (f) => fetch(`/content/${f}`).then((r) => r.json());
  const [rawPicks, scenes, toys, pack] = await Promise.all([load("picks.json"), load("scenes.json"), load("toys.json"), load(`${lang}/pack.json`)]);
  const picks = rawPicks.map((p) => ({ ...p, ...(pack.picks?.[p.id] ?? {}) }));
  // the choir's voices are rendered by the game as usual but never played: the recorder keeps the
  // samples and the virtual time of their first beat, for the edit to lay them under the film
  const choir = {
    enabled: true,
    unlock() {},
    start(voices, sampleRate, leadS) {
      // the voices are mono, or [left, right] with a staged opening: folded to mono for the edit
      const samples = Array.isArray(voices) ? voices[0].map((v, i) => (v + (voices[1]?.[i] ?? v)) / 2) : voices;
      const t0 = performance.now() / 1000 + leadS;
      window.__CHOIR = { sampleRate, firstBeatMs: t0 * 1000, length: samples?.length ?? 0 };
      window.__CHOIR_SAMPLES = samples;
      return { time: () => performance.now() / 1000 - t0, stop() {} };
    },
  };
  const F = createFactory(document.getElementById("factory"), { picks, scenes, toys, texts: pack.screen, sound: { choir } });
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
    // the menu as the game shows it, in the pack's language
    modes: ["story", "mail", "machine", "wrap", "sleigh", "flight"].map((id, i) => ({ key: String(i + 1), id, ...pack.modes[id] })),
    cam(p0, l0, p1 = p0, l1 = l0, ms = 1, ease = "smooth") {
      move = { p0: v(p0), l0: v(l0), p1: v(p1), l1: v(l1), ms, ease, t0: performance.now() };
    },
    // the same move, written in the frame of a stage (its own x, y, z: x to the right of its
    // camera, z towards it), so a shot can frame a workshop without knowing where it stands
    camL(scene, p0, l0, p1 = p0, l1 = l0, ms = 1, ease = "smooth") {
      const w = (a) => F._debug.scenes[scene].stage.world(...a);
      this.cam(w(p0), w(l0), w(p1), w(l1), ms, ease);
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
