// Santa's toy factory on screen: createFactory(rootEl, { picks, scenes, toys, texts, sound, choirPiece }).
// API: docs/specs/contract.md, "Route F: the factory on screen", plus onInput(cb).
//
// Every method is safe in any order and at any time. Animated methods return a Promise that
// always resolves (never rejects), also when reset() or goTo() cuts the animation short.

import * as THREE from "three";
import { createWorld, BOX } from "./world.js";
import { createTasks, ease } from "./tasks.js";
import { createFx } from "./fx.js";
import { createRail } from "./rail.js";
import { createHud } from "./hud.js";
import { createDuck } from "./duck.js";
import { buildBaubles, buildGarland } from "./props.js";
import { buildFactoryHouse, DOOR } from "./building.js";
import { walk } from "./kit.js";
import { buildOutside } from "./outside.js";
import { buildMail } from "./mail.js";
import { buildMachine } from "./machine.js";
import { buildWrap } from "./wrap.js";
import { buildSleighScene } from "./sleigh.js";
import { buildFlight } from "./flight.js";
import { buildFinale } from "./finale.js";
import { createStoryBeats } from "./story-beats.js";
import { createTension, TENSION_CALLS } from "./tension.js";

const CSS_URL = new URL("../styles/factory.css", import.meta.url).href;
const SCENE_IDS = ["outside", "mail", "machine", "wrap", "sleigh", "flight", "finale"];
const INDOOR = new Set(["mail", "machine", "wrap", "sleigh", "flight"]);
const GAG_SCENE = { slide_in: "outside", fall_in_bag: "mail", letter: "mail", hand_gear: "machine", wheel_loop: "wrap", wheel_mummy: "wrap", wheel_away: "wrap", parcel: "sleigh", ride: "flight", spark: "flight" };
const DEFAULT_PICKS = [
  { id: "red", color: "#e5343a", seal: "heart", arrow: "ArrowLeft" },
  { id: "green", color: "#2fa35a", seal: "tree", arrow: "ArrowDown" },
  { id: "yellow", color: "#ffd21e", seal: "star", arrow: "ArrowRight" },
];

function ensureStyles() {
  if (document.querySelector("link[data-factory-css]")) return;
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = CSS_URL;
  link.dataset.factoryCss = "";
  document.head.append(link);
}

const V = (x, y, z) => new THREE.Vector3(x, y, z);

export function createFactory(rootEl, { picks, scenes, toys, texts, sound, choirPiece, onInput } = {}) {
  if (!rootEl) throw new Error("createFactory: root element missing");
  ensureStyles();
  rootEl.classList.add("factory");

  const pickList = (Array.isArray(picks) && picks.length ? picks : DEFAULT_PICKS)
    .filter((p) => p && p.id)
    .map((p) => ({ ...p, id: String(p.id), color: p.color || "#999999", seal: p.seal || "star" }));
  const pickById = (id) => pickList.find((p) => p.id === id) ?? null;
  const sceneDefs = Array.isArray(scenes) ? scenes : [];
  // content/toys.json: { slots, parts: { head: { red: "bear", … }, … } }
  const toyParts = toys && typeof toys === "object" && !Array.isArray(toys) && toys.parts ? toys.parts : null;
  const T = (key, fallback) => {
    const v = texts?.[key];
    return typeof v === "string" && v ? v : fallback;
  };
  const sfx = (name, opts) => {
    try {
      sound?.sfx?.play?.(name, opts);
    } catch (e) {
      console.warn("[factory] sfx", e);
    }
  };
  const music = (fn) => {
    try {
      fn(sound?.music);
    } catch (e) {
      console.warn("[factory] music", e);
    }
  };

  // ---- input ---------------------------------------------------------------------------------
  const listeners = new Set();
  if (typeof onInput === "function") listeners.add(onInput);
  function emit(input) {
    for (const cb of [...listeners]) {
      try {
        cb(input);
      } catch (e) {
        console.warn("[factory] onInput", e);
      }
    }
  }
  let unlocked = false;
  const unlock = () => {
    if (unlocked) return;
    unlocked = true;
    try {
      sound?.music?.unlock?.();
      sound?.sfx?.unlock?.();
      sound?.choir?.unlock?.();
    } catch {}
  };
  window.addEventListener("keydown", unlock, true);
  window.addEventListener("pointerdown", unlock, true);

  // ---- world -----------------------------------------------------------------------------------
  const world = createWorld(rootEl);
  const tasks = createTasks(world.onFrame);
  const fx = createFx(world);
  const hud = createHud(rootEl, { picks: pickList, T, onInput: emit });
  // the night veil: the one cut of the game (the sky to the front of the house) fades through it
  const veil = document.createElement("div");
  veil.className = "f-veil";
  rootEl.append(veil);
  const box = buildFactoryHouse(world.scene, { T });
  const duck = createDuck();
  // a soft warm spotlight follows Micro Duck: the star of the show
  const duckLight = new THREE.SpotLight("#ffe2b8", 0, 24, 0.36, 0.9, 1.2);
  world.scene.add(duckLight, duckLight.target);
  const dw = new THREE.Vector3(), toCam = new THREE.Vector3();
  const env = { world, tasks, fx, picks: pickList, pickById, T, toyParts, sfx, music, sceneMusic: (id) => sceneDefs.find((d) => d.id === id)?.music ?? null, choir: sound?.choir ?? null, choirPiece, reducedMotion: globalThis.matchMedia?.("(prefers-reduced-motion: reduce)") ?? null, duck, box, hud, emit, shared: {}, get current() { return current; } };

  const S = {};
  S.outside = buildOutside(env);
  S.mail = buildMail(env);
  S.machine = buildMachine(env);
  S.wrap = buildWrap(env);
  S.sleigh = buildSleighScene(env);
  S.flight = buildFlight(env);
  S.finale = buildFinale(env);
  S.outside.duckScale = 1.2;
  const beats = createStoryBeats(env, S); // the Story's letter, worries and badges

  // hall decor: garlands with lights hung from the tie beams, baubles under them
  const hall = new THREE.Group();
  world.scene.add(hall);
  const baubles = [];
  for (const z of [6, -6])
    for (let i = 0; i < 6; i++) {
      const x = -10 + i * 4 + (z > 0 ? 0 : 2);
      baubles.push([x, 11.6 - (i % 2) * 0.7, z, (i + (z > 0 ? 0 : 1)) % 3, 0.42 + (i % 3) * 0.06, 0]);
    }
  buildBaubles(hall, baubles, 14.3);
  for (const z of [6, -6]) buildGarland(hall, [-BOX.hw + 0.5, 14.2, z + 0.35], [BOX.hw - 0.5, 14.2, z + 0.35], 2.2, 26);

  // ---- the camera path ------------------------------------------------------------------------
  const rail = createRail([
    { id: "outside", ...S.outside.stage.cam },
    { pos: V(0, 4.6, 30), look: V(0, 4.4, 0) },
    { pos: V(0, 4.4, 13.2), look: V(0, 4, -6) },
    { id: "mail", ...S.mail.stage.cam },
    { pos: V(0, 5.6, -1), look: V(0, 4.5, -12) },
    { id: "machine", ...S.machine.stage.cam },
    { pos: V(0, 5.8, -12.5), look: V(0, 4, -24) },
    { id: "wrap", ...S.wrap.stage.cam },
    { id: "sleigh", ...S.sleigh.stage.cam },
    { id: "flight", ...S.flight.stage.cam },
    { pos: V(0, 15, -2), look: V(0, 17, 12) },
    { pos: V(0, 24, 20), look: V(0, 12, 34) },
    { id: "finale", ...S.finale.stage.cam },
  ]);
  rail.place(world, "outside");

  let current = "outside";
  // Micro Duck never jumps from one place to another in sight. placeDuck() puts him on his spot in
  // scene `id`: a stage with `keepDuck` (the rink) keeps him where he already is on it, he gets up
  // there and its own idle takes him on. When the camera leaves for another scene (`pendingDuck`),
  // he stays where he is until the camera can see neither him nor his new spot, and only then goes
  // there; if it never could, he walks in from behind the camera (walkIn). Cut short in a gag, he
  // gets up where he is and walks back to his spot (duckHome).
  let pendingDuck = null;
  function placeDuck(id = current, force = false) {
    const s = S[id];
    if (!s) return;
    if (pendingDuck && !force) {
      if (pendingDuck === id) return;
      pendingDuck = null;
    }
    if (force) {
      pendingDuck = null;
      tasks.abort("duck:leave");
      tasks.abort("duck:home");
      tasks.abort("arrive");
    }
    if (s.keepDuck && duck.group.parent === s.stage.group && duck.group.visible) {
      duck.group.rotation.x = duck.group.rotation.z = 0;
      duck.group.position.y = 0;
      duck.setSkates(id === "outside");
      duck.play("idle");
      return;
    }
    s.stage.group.add(duck.group);
    const sp = s.duckSpot;
    duck.group.position.set(sp.x, 0, sp.z);
    duck.group.rotation.set(0, sp.yaw ?? 0, 0);
    duck.group.scale.setScalar(s.duckScale ?? 1);
    duck.group.visible = true;
    duck.setSkates(id === "outside"); // on the ice only
    duck.play("idle");
  }
  placeDuck("outside");

  // the finale's cast shows in the finale; when the camera leaves it, the cast stays until the
  // camera can no longer see it (onFrame), never vanishing in sight
  function setVisibility() {
    const g = S.finale.stage.group;
    g.visible = current === "finale" || (g.visible && finaleInView());
  }
  S.finale.stage.group.visible = current === "finale";

  // ---- frame ------------------------------------------------------------------------------------
  const camPos = world.camera.position;
  const near = (s, d = 46) => s.stage.group.position.distanceTo(camPos) < d;
  const frustum = new THREE.Frustum(), viewM = new THREE.Matrix4(), seen = new THREE.Sphere();
  function inView(p) {
    const cam = world.camera;
    cam.updateMatrixWorld();
    viewM.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    frustum.setFromProjectionMatrix(viewM);
    seen.center.copy(p).y += 1.2;
    seen.radius = 2;
    if (!frustum.intersectsSphere(seen)) return false;
    // through the front wall, only by the open door
    const c = cam.position, wall = BOX.front - 0.4;
    if ((c.z - wall) * (seen.center.z - wall) >= 0) return true;
    if (!S.outside.isDoorAjar()) return false;
    const k = (wall - c.z) / (seen.center.z - c.z);
    const x = Math.abs(c.x + (seen.center.x - c.x) * k) - seen.radius, y = c.y + (seen.center.y - c.y) * k - seen.radius;
    return x < DOOR.hw && y < DOOR.rise + Math.sqrt(Math.max(0, DOOR.hw * DOOR.hw - x * x));
  }
  // Micro Duck can be seen: shown, on a shown stage, in the frame
  function duckInView() {
    for (let o = duck.group; o; o = o.parent) if (!o.visible) return false;
    if (!duck.group.parent) return false;
    return inView(duck.group.getWorldPosition(dw));
  }
  // the cast stands in a row from Madame Stamp (x -8.4) to Comet (x 9.2), hats included
  // and Micro Duck's friends in front of it, up to the rink
  const CAST_AT = [
    ...[-8.4, -5.4, -2.3, 0.8, 3.6, 6.4, 9.2].map((x) => S.finale.stage.world(x, 2.0, 1.4)),
    ...[5.2, 8.8].flatMap((z) => [-9, -4.5, 0, 4.5, 9].map((x) => S.finale.stage.world(x, 1.0, z))),
  ];
  function finaleInView() {
    const cam = world.camera;
    cam.updateMatrixWorld();
    viewM.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    frustum.setFromProjectionMatrix(viewM);
    seen.radius = 2.6;
    return CAST_AT.some((p) => frustum.intersectsSphere((seen.center.copy(p), seen)));
  }
  function spotInView(id) {
    const s = S[id];
    if (!s) return false;
    if (s.keepDuck && duck.group.parent === s.stage.group && duck.group.visible) return false; // he gets up where he is
    return inView(s.stage.world(s.duckSpot.x, 0, s.duckSpot.z));
  }
  world.onFrame((dt, t) => {
    if (pendingDuck) {
      if (pendingDuck !== current) pendingDuck = null;
      else if (!duckInView() && !spotInView(current)) placeDuck(current, true);
    }
    if (current !== "finale" && S.finale.stage.group.visible && !finaleInView()) S.finale.stage.group.visible = false;
    duck.update(dt);
    beats.update(dt, t);
    box.update(dt, t);
    if (duck.group.visible && duck.group.parent) {
      duck.group.getWorldPosition(dw);
      toCam.copy(world.camera.position).sub(dw).setY(0).normalize();
      duckLight.target.position.copy(dw).setY(dw.y + 1);
      duckLight.position.copy(dw).addScaledVector(toCam, 3.5).setY(dw.y + 9);
      duckLight.intensity = 14 + 36 * (1 - world.inside);
    } else duckLight.intensity = 0;
    for (const id of SCENE_IDS) {
      const s = S[id];
      if (id === "mail" || id === "machine" || id === "wrap") s.stage.group.visible = near(s);
      if (id === "sleigh") s.stage.group.visible = current === "sleigh" || current === "flight" || near(s);
      try {
        s.update(dt, t);
        if (s.host && (id !== "flight" || s.stage.group.visible)) s.host.update(dt, t);
      } catch (e) {
        console.warn("[factory] update", id, e);
      }
    }
    hall.visible = world.inside > 0.01 || camPos.z < BOX.front + 2;
  });

  // ---- pointer: 3D objects --------------------------------------------------------------------------
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  function onCanvasClick(e) {
    const r = world.renderer.domElement.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, world.camera);
    const offered = hud.offered;
    const objs = (S[current]?.pickables ?? []).filter((o) => o.visible !== false);
    const hits = objs.length ? ray.intersectObjects(objs, true) : [];
    for (const h of hits) {
      let o = h.object;
      while (o && o.userData.pick == null) o = o.parent;
      const id = o?.userData.pick;
      if (id != null && offered.has(String(id))) return emit({ type: "pick", id: String(id) });
    }
    emit(null);
  }
  world.renderer.domElement.addEventListener("click", onCanvasClick);
  const onOverlayClick = (e) => {
    if (e.target.closest?.("button")) return;
    if (e.target.closest?.(".f-title, .f-menu")) emit(null);
  };
  rootEl.addEventListener("click", onOverlayClick);

  // ---- helpers ---------------------------------------------------------------------------------------
  const safe = (fn) => (...args) => {
    try {
      return fn(...args);
    } catch (e) {
      console.warn("[factory]", e);
      return undefined;
    }
  };
  const safeP = (fn) => (...args) => {
    try {
      return Promise.resolve(fn(...args)).catch((e) => console.warn("[factory]", e));
    } catch (e) {
      console.warn("[factory]", e);
      return Promise.resolve();
    }
  };
  const method = (sceneId, name) =>
    safeP((...args) => tasks.run(`scene:${sceneId}:${name}`, (task) => S[sceneId].methods[name](task, ...args)));

  // ---- stage ------------------------------------------------------------------------------------------
  function goTo(id) {
    const s = S[id];
    if (!s) {
      console.warn(`[factory] goTo: unknown scene "${id}"`);
      return Promise.resolve();
    }
    tasks.abort();
    const prev = current;
    current = id;
    setVisibility();
    const def = sceneDefs.find((d) => d.id === id);
    if (def?.music) music((m) => m?.play?.(def.music));
    const wasAirborne = S.flight.airborne;
    if (prev !== id) S[prev].clear();
    if (INDOOR.has(id) && !S.outside.isDoorOpen()) tasks.run("door", (t) => S.outside.openDoorQuick(t));
    return tasks.run("ride", async (task) => {
      task.finally(() => {
        if (prev === "flight" && id !== "flight") S.flight.leave();
        if (pendingDuck === id && current === id) walkIn(id);
      });
      // Micro Duck stays where the camera leaves him until it can see neither him nor his new spot
      // (cut short in a gag, he gets up there)
      const from = S[prev];
      const seenNow = prev !== id && duck.group.visible && duckInView();
      if (prev !== id && duck.group.parent === s.stage.group && duck.group.visible) duckHome(id); // the same floor (sleigh and flight)
      else if (prev !== id && (seenNow || spotInView(id))) {
        pendingDuck = id;
        if (seenNow && duck.group.parent === from.stage.group && !from.keepDuck && prev !== "flight") tasks.run("duck:leave", (t) => getUp(t, from));
      } else if (prev !== id || !(duck.group.parent === s.stage.group && duck.group.visible)) placeDuck(id, true);
      s.enter?.();
      let extra = [], minMs = 2000;
      if (prev === "finale" && id === "outside") {
        // back to the title: the camera looks up at the stars while the cast goes home, and comes
        // down on the rink
        extra = [{ pos: V(0, 9, 38.5), look: V(0, 25, 6) }];
        minMs = 3600;
      }
      if (prev === "flight" && wasAirborne && (id === "finale" || id === "flight")) {
        // from the sky to the front of the house, or back to the sleigh hall when the flight starts
        // over: a cut under the night veil, the camera never travels through the roof or a wall
        task.finally(() => (veil.style.opacity = "0"));
        veil.style.opacity = "1";
        await task.wait(450);
        S.flight.leave();
        if (id === "flight") S.flight.enter(); // the sleigh home, the doors shut for the next pull
        rail.place(world, id);
        await task.wait(150);
        veil.style.opacity = "0";
        await task.wait(450);
        return;
      }
      if (prev === "flight" && wasAirborne) {
        extra = [{ pos: V(0, 34, -26), look: V(0, 4, -32) }];
        rail.at = rail.indexOf("flight");
      }
      await rail.ride(task, world, id, extra, minMs);
      if (id === "outside") tasks.run("door", (t) => S.outside.closeDoor(t));
    });
  }

  // Micro Duck is somewhere on the floor of stage `s`, or in something standing on it (a sack)
  function onStage(s) {
    for (let o = duck.group.parent; o; o = o.parent) if (o === s.stage.group) return true;
    return false;
  }

  // He gets up where he is on stage `s`: upright, on the floor, his own size (a hop down to the
  // front if he was up in something), with no jump.
  async function getUp(task, s) {
    const d = duck.group;
    if (d.parent !== s.stage.group) s.stage.group.attach(d);
    d.visible = true;
    const sc = s.duckScale ?? 1;
    const p0 = d.position.clone(), rx = d.rotation.x, rz = d.rotation.z, s0 = d.scale.x;
    const tilted = Math.abs(rx) > 0.01 || Math.abs(rz) > 0.01 || Math.abs(s0 - sc) > 0.01;
    const settle = (k) => {
      d.rotation.x = rx * (1 - k);
      d.rotation.z = rz * (1 - k);
      d.scale.setScalar(s0 + (sc - s0) * k);
    };
    if (p0.y > 0.3) {
      const to = new THREE.Vector3(p0.x, 0, Math.max(p0.z, s.duckSpot.z));
      duck.play("jump");
      await task.tween(Math.max(600, p0.distanceTo(to) * 220), (k) => {
        d.position.lerpVectors(p0, to, k);
        d.position.y += Math.sin(Math.PI * k) * 1.2;
        settle(k);
      });
    } else if (p0.y > 0.001 || tilted) {
      await task.tween(260, (k) => {
        d.position.y = p0.y * (1 - k);
        settle(k);
      });
    }
    d.position.y = 0;
    d.rotation.x = d.rotation.z = 0;
    d.scale.setScalar(sc);
  }

  // He gets up where he is and walks back to his spot in scene `id`.
  function duckHome(id = current) {
    const s = S[id];
    if (id === "flight" && S.flight.aboard()) return; // in the sleigh he stays seated, to the sky and back
    if (!s || s.keepDuck || !onStage(s)) return placeDuck(id);
    tasks.abort("duck:home");
    return tasks.run("duck:home", async (task) => {
      await getUp(task, s);
      const sp = s.duckSpot;
      await walk(task, duck, sp.x, sp.z, sp.yaw);
      duck.setSkates(false);
    });
  }

  // At the end of a ride the camera never lost sight of where he was or where he goes: he is put
  // on his spot if it is out of sight, else he walks in to it from behind the camera.
  function walkIn(id) {
    const s = S[id];
    placeDuck(id, true);
    if (s.keepDuck || id === "flight" || !spotInView(id)) return;
    const sp = s.duckSpot, d = duck.group;
    const cam = s.stage.group.worldToLocal(world.camera.position.clone());
    d.position.set(sp.x, 0, cam.z + 1.5);
    d.rotation.y = Math.PI;
    arriving = true;
    tasks.run("arrive", async (task) => {
      task.finally(() => (arriving = false));
      await walk(task, duck, sp.x, sp.z, sp.yaw, 3.4);
    });
  }
  let arriving = false; // walking in (walkIn): a gag waits for him to be on his spot

  function reset() {
    tasks.abort((tag) => tag !== "ride" && tag !== "door");
    for (const id of SCENE_IDS) {
      try {
        S[id].clear();
      } catch (e) {
        console.warn("[factory] clear", id, e);
      }
    }
    fx.clear();
    hud.reset();
    if (!(current === "flight" && duck.group.parent !== S.flight.stage.group && S.flight.airborne)) duckHome(current);
    return tasks.run("reset", (t) => t.wait(350));
  }

  function showTitle(on) {
    hud.showTitle(Boolean(on));
    if (on && current !== "outside") goTo("outside");
  }

  function flashPick(id, kind) {
    hud.flashPick(String(id), kind);
    try {
      S[current].highlight(String(id), kind);
    } catch (e) {
      console.warn("[factory] highlight", e);
    }
  }

  // The music steps back while Reachy speaks and while the microphone is open.
  let speaking = false, listening = false;
  const duckMusic = () => music((m) => m?.duck?.(speaking || listening));
  function setSpeaking(on) {
    speaking = Boolean(on);
    rootEl.classList.toggle("f-speaking", speaking);
    duckMusic();
  }
  function setListening(on, kind) {
    listening = Boolean(on);
    hud.setListening(on, kind);
    duckMusic();
  }

  function celebrate() {
    host("cheer");
    return tasks.run("celebrate", async (task) => {
      const s = S[current];
      sfx("tada");
      if (duck.group.parent === s.stage.group) duck.play("cheer");
      await task.wait(900);
      await task.wait(1100);
    });
  }

  // ---- characters ---------------------------------------------------------------------------------------
  function host(mood) {
    tasks.abort("host");
    return tasks.run("host", async (task) => {
      const h = S[current].host;
      if (!h) return task.wait(300);
      await h.play(String(mood), task);
    });
  }

  let duckTask = 0;
  function duckGag(gag) {
    tasks.abort("duck");
    const me = ++duckTask;
    return tasks.run("duck", async (task) => {
      const s = S[current];
      let name = String(gag);
      if (GAG_SCENE[name] && GAG_SCENE[name] !== current) name = "waddle";
      if (!GAG_SCENE[name] && !["waddle", "wave", "idle"].includes(name)) name = "waddle";
      let stay = false, done = false;
      // cut short, he gets up and walks back to his spot; at the end of a gag he stays where it
      // left him, on the floor of the stage (the slide on the rink ends by the snowman)
      task.finally(() => {
        if (stay || me !== duckTask || S[current] !== s) return;
        if (!done || duck.group.parent !== s.stage.group || !duck.group.visible) duckHome(current);
      });
      // still on his way from the scene before, he gets there first
      while (pendingDuck === current || arriving) await task.wait(60);
      // the duck starts from where he is, on the floor of the current stage; seated in the sleigh
      // of the flight, he stays there (the spark and the ride are played from his seat)
      const inSleigh = (current === "flight" && S.flight.aboard()) || (name === "spark" && duck.group.visible && duck.group.parent && duck.group.parent !== world.scene);
      if (!inSleigh && !onStage(s)) placeDuck(current, true); // hidden in something there, getUp shows him
      if (!inSleigh && !s.keepDuck) await getUp(task, s);
      if (s.gags[name]) {
        stay = (await s.gags[name](task, duck)) === "stay";
      } else if (name === "waddle") {
        const sp = s.duckSpot;
        env.sfx("quack");
        await walk(task, duck, sp.x + (sp.x < 0 ? 2.2 : -2.2), sp.z + 0.6, 0);
        await duck.play("wave");
        await walk(task, duck, sp.x, sp.z, sp.yaw);
      } else {
        if (name === "wave") env.sfx("quack");
        await duck.play(name);
      }
      done = true;
    });
  }

  // ---- the Story's beats: the letter that crosses the workshops, the worries, the badges ----------------
  // `name`: "worry", "badge" (arg: its id), "letter_machine", "letter_wrap", "letter_sleigh",
  // "recall" (arg: a badge id), "honor". A beat of another scene, or an unknown one, resolves at once.
  function storyBeat(name, arg) {
    const beat = beats.beat(String(name));
    if (!beat || (beat.scene && beat.scene !== current)) return Promise.resolve();
    if (!beat.duck) return tasks.run(`story:${name}`, (task) => beat.run(task, current, arg));
    // a beat that moves Micro Duck takes him as a gag does: one at a time, back to his spot if cut
    tasks.abort("duck");
    const me = ++duckTask;
    return tasks.run("duck:story", async (task) => {
      const s = S[current];
      let done = false;
      task.finally(() => {
        if (me !== duckTask || S[current] !== s) return;
        if (!done || duck.group.parent !== s.stage.group || !duck.group.visible) duckHome(current);
      });
      while (pendingDuck === current || arriving) await task.wait(60);
      if (!onStage(s)) placeDuck(current, true);
      if (!s.keepDuck && current !== "flight") await getUp(task, s);
      await beat.run(task, current, arg);
      done = true;
    });
  }

  // ---- Micro Duck's wish: his elf hat, the clock, his letter ---------------------------------------------
  // the hat state wanted last: an interrupted ceremony ends on it, never on its own idea
  let hatOn = true;
  function duckHat(on) {
    hatOn = !!on;
    const wasOn = duck.hat.visible;
    tasks.abort("hat");
    duck.setHat(hatOn && wasOn); // at once, even when a ceremony or a gag is running
    return tasks.run("hat", async (task) => {
      if (!on) {
        if (wasOn) {
          fx.puff(duck.hat.getWorldPosition(new THREE.Vector3()), { count: 4, size: 0.3, rise: 0.6, life: 0.8 });
          sfx("pop");
        }
        duck.setHat(false);
        return;
      }
      // the ceremony: the hat comes down from the sky, spinning, onto his head. In the finale the
      // camera comes close first, and Santa cheers.
      const h = duck.hat, rest = duck.hatRest;
      task.finally(() => duck.setHat(hatOn));
      if (current === "finale" && duck.group.visible) {
        const d = duck.group.getWorldPosition(new THREE.Vector3());
        const tall = duck.height * duck.group.scale.y;
        const from = { pos: world.camera.position.clone(), look: world.look.clone() };
        const to = { pos: d.clone().add(new THREE.Vector3(0, tall * 1.1, tall * 3.4)), look: d.clone().add(new THREE.Vector3(0, tall * 0.8, 0)) };
        task.finally(() => {
          if (current === "finale" && ![...tasks.live].some((t) => t.tag === "ride")) cameraTo(S.finale.stage.cam, 1100);
        });
        tasks.run("santa:hat", (t) => S.finale.host.play("cheer", t)); // everyone cheers with Santa
        duck.setHat(false);
        await task.tween(1000, (k) => {
          world.camera.position.lerpVectors(from.pos, to.pos, k);
          world.look.lerpVectors(from.look, to.look, k);
        }, ease.inOut);
      }
      duck.setHat(true);
      sfx("whoosh");
      await task.tween(1000, (k, raw) => {
        h.position.set(rest.p.x, rest.p.y + 3.2 * (1 - k), rest.p.z);
        h.rotation.set(rest.r.x, rest.r.y + (1 - raw) * Math.PI * 4, rest.r.z);
        h.scale.setScalar(0.6 + 0.4 * raw);
      }, ease.outBounce);
      duck.setHat(true);
      sfx("tada");
      if (duck.group.visible) duck.play("cheer");
      await task.wait(1300);
    });
  }

  // a short camera move outside the rail (the close-up of the hat), back to a stage's view
  function cameraTo(view, ms) {
    return tasks.run("cam:back", async (task) => {
      const p0 = world.camera.position.clone(), l0 = world.look.clone();
      task.finally(() => {
        if ([...tasks.live].some((t) => t.tag === "ride")) return; // a ride takes the camera from here
        world.camera.position.copy(view.pos);
        world.look.copy(view.look);
      });
      await task.tween(ms, (k) => {
        world.camera.position.lerpVectors(p0, view.pos, k);
        world.look.lerpVectors(l0, view.look, k);
      }, ease.inOut);
    });
  }

  let clockAt = null;
  function setClock(h) {
    const hour = h == null || !Number.isFinite(Number(h)) ? null : Math.round(Number(h));
    hud.setClock(hour);
    box.setClock(hour);
    if ((hour === 24 || hour === 0) && clockAt !== hour) sfx("bells");
    else if (hour != null && clockAt != null && hour !== clockAt) sfx("tick");
    clockAt = hour;
  }

  function showLetter(text) {
    const show = text != null && text !== "";
    if (show) sfx("paper");
    if (show && current === "finale" && S.finale.santa) tasks.run("santa:letter", (t) => S.finale.santa.play("think", t));
    hud.setLetter(show ? String(text) : null);
    return new Promise((r) => setTimeout(r, show ? 1000 : 450));
  }

  // ---- the factory -------------------------------------------------------------------------------------
  const factory = {
    goTo: safeP(goTo),
    reset: safeP(reset),
    showTitle: safe(showTitle),
    showMenu: safe((modes) => hud.showMenu(modes)),
    showCarols: safe((page) => hud.showCarols(page)),
    setMode: safe((m) => hud.setMode(m)),
    setPicks: safe((ids) => hud.setPicks(ids)),
    flashPick: safe(flashPick),
    setObjective: safe((o) => hud.setObjective(o)),
    setPrompt: safe((k, text) => hud.setPrompt(k, text)),
    setCount: safe((c) => hud.setCount(c)),
    setTurn: safe((n, name) => hud.setTurn(n, name)),
    setSubtitle: safe((t) => hud.setSubtitle(t)),
    setListening: safe(setListening),
    setSpeaking: safe(setSpeaking),
    setRobotStatus: safe((s) => hud.setRobotStatus(s)),
    celebrate: safeP(celebrate),
    host: safeP(host),
    duck: safeP(duckGag),
    duckHat: safeP(duckHat),
    setClock: safe(setClock),
    showLetter: safeP(showLetter),
    setStory: safe((state) => beats.setStory(state)),
    storyBeat: safeP(storyBeat),
    openDoor: method("outside", "openDoor"),
    mailLetter: method("mail", "mailLetter"),
    mailShuffle: method("mail", "mailShuffle"),
    mailOpen: method("mail", "mailOpen"),
    mailReveal: method("mail", "mailReveal"),
    machineGears: method("machine", "machineGears"),
    machineOffer: method("machine", "machineOffer"),
    machineFit: method("machine", "machineFit"),
    machineRun: method("machine", "machineRun"),
    // Micro Duck runs in the wheel: like a gag, the run waits for him to be in the workshop
    wrapRun: safeP((...args) => tasks.run("scene:wrap:wrapRun", async (task) => {
      const s = S.wrap;
      while (current === "wrap" && (pendingDuck === current || arriving)) await task.wait(60);
      if (current === "wrap") {
        tasks.abort("duck:home");
        if (!onStage(s)) placeDuck("wrap", true);
        await getUp(task, s);
      }
      await s.methods.wrapRun(task, ...args);
    })),
    wrapHint: safe((level) => S.wrap.sync.wrapHint(level)),
    wrapPerfect: method("wrap", "wrapPerfect"),
    wrapReveal: method("wrap", "wrapReveal"),
    sleighBay: method("sleigh", "sleighBay"),
    sleighPiece: method("sleigh", "sleighPiece"),
    sleighAim: safe((pick) => S.sleigh.sync.sleighAim(pick)),
    sleighDrop: method("sleigh", "sleighDrop"),
    sleighFill: method("sleigh", "sleighFill"),
    sleighRow: method("sleigh", "sleighRow"),
    sleighAside: method("sleigh", "sleighAside"),
    sleighPerfect: method("sleigh", "sleighPerfect"),
    sleighReady: method("sleigh", "sleighReady"),
    flightSling: safe((state) => S.flight.sync.flightSling(state)),
    flightHop: method("flight", "flightHop"),
    flightStretch: method("flight", "flightStretch"),
    // the autoplay and the demo pull the sleigh back as a child would; resolves with the power
    pullSling: safeP(async (power) => {
      let out = 0;
      await tasks.run("scene:flight:pull", async (task) => {
        out = await S.flight.methods.pullSling(task, power);
      });
      return out;
    }),
    takeoff: safeP(() => {
      return tasks.run("scene:flight:takeoff", async (task) => {
        task.finally(() => hud.setGauge(null));
        await S.flight.methods.takeoff(task);
      });
    }),
    flightLane: method("flight", "flightLane"),
    flightSpawn: method("flight", "flightSpawn"),
    flightHit: method("flight", "flightHit"),
    flightDrop: method("flight", "flightDrop"),
    // the answer to Micro Duck's wish, one beat at a time: "alone", "sack", "arrive", "meet", "dance",
    // "photo", "shot"; then the choir: "gather" (everyone to their section), "choir" (the carol)
    flock: safeP((step, piece) => (current === "finale" ? tasks.run("scene:finale:flock", (task) => S.finale.methods.flock(task, String(step), piece)) : Promise.resolve())),
    finale: safeP((text) => tasks.run("scene:finale:finale", (task) => S.finale.methods.finale(task, text || T("finale", "Joyeux Noël")))),
    onInput(cb) {
      if (typeof cb !== "function") return () => {};
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    destroy() {
      tasks.abort();
      window.removeEventListener("keydown", unlock, true);
      window.removeEventListener("pointerdown", unlock, true);
      rootEl.removeEventListener("click", onOverlayClick);
      world.dispose();
      rootEl.replaceChildren();
      rootEl.classList.remove("factory");
    },
    get scene() {
      return current;
    },
  };
  // The music follows the rounds: the calls that move a round on tell it how tense the round is.
  const tension = createTension((level, rampMs) => music((m) => m?.tension?.(level, { rampMs })));
  for (const name of TENSION_CALLS) {
    const call = factory[name];
    if (typeof call === "function") factory[name] = (...args) => (tension.on(name, args), call(...args));
  }
  Object.defineProperty(factory, "_debug", { value: { world, scenes: S, tasks, duck } }); // for the demo and tests
  return factory;
}
