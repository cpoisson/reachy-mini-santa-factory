// Merry Christmas: everyone in front of the door. Micro Duck's wish comes true: ten ducks of every
// colour come out of Santa's sack and off the rink; then the group picture, fireworks, the sleigh
// crossing the moon. The robot is beside the screen, never drawn in it.

import * as THREE from "three";
import { makeStage } from "./rail.js";
import { mat, mesh, group, G, white, lathe } from "./mats.js";
import { createTampon, createBoulon, createPenguins, createComete, createSanta } from "./hosts.js";
import { createFlock } from "./flock.js";
import { ease } from "./tasks.js";
import { createChoir } from "./choir.js";
import { createConcertLook } from "../concert-look.js";
import { snowfall } from "../winter.js";

const DUCK = 1.15; // Micro Duck's size on this stage
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// Where everyone stands, in the frame of the stage (x to the right, z towards the camera; the hosts
// are in a row at z ≈ 0 to 1.4, the rink starts at z ≈ 7).
const SPOT = { x: 0, z: 4.2 };  // Micro Duck, before his friends come
const SACK = { x: -4.6, z: 5.0 };
const MEET = { x: 0.8, z: 5.8 }; // where he watches them come, and where they hug him
const PARTY = {
  woolly: [-9.6, 5.6], twinA: [-8.0, 7.8], twinB: [-6.2, 8.6], shy: [-6.4, 3.9], tiny: [-1.8, 7.8], clumsy: [1.6, 9.6],
  dancer: [3.8, 7.4], fast: [7.4, 5.6], big: [5.0, 9.8], skater: [8.2, 7.8],
};
// the hug: the angle round Micro Duck (0 is the camera's side) and how far
const HUG = {
  tiny: [0, 1.5], fast: [0.62, 1.8], shy: [-0.62, 1.85], twinB: [1.3, 2.0], twinA: [-1.3, 2.0], dancer: [2.0, 2.1],
  woolly: [-2.0, 2.1], skater: [2.65, 2.2], clumsy: [-2.65, 2.25], big: [Math.PI, 2.0],
};
const LINE_Z = 7.2; // the line dance, left to right; Micro Duck in the middle
const LINE = ["big", "woolly", "twinA", "shy", "fast", "micro", "tiny", "dancer", "twinB", "clumsy", "skater"];
// the picture: the big ones at both ends, the small ones in front, Micro Duck in the middle
const PHOTO = {
  big: [-9.4, 4.2], woolly: [-7.4, 6.0], twinA: [-4.4, 7.0], shy: [-3.3, 3.4], fast: [-1.9, 7.4], micro: [0, 4.6],
  tiny: [1.7, 7.2], dancer: [5.4, 4.6], twinB: [4.0, 7.2], clumsy: [6.5, 6.4], skater: [8.3, 2.6],
};
const SQUEEZE = 0.8; // the hosts come closer together for the picture
const BEAT = 480;

export function buildFinale(env) {
  const { world, picks } = env;
  const stage = makeStage(world.scene, "finale", [0, 0, 17.5], 0);
  stage.cam = { pos: new THREE.Vector3(0, 5.4, 33.5), look: new THREE.Vector3(0, 3.9, 12) }; // the whole cast, feet included, the door and the lit windows
  const g = stage.group;
  const view = (p, l) => ({ pos: stage.world(...p), look: stage.world(...l) });
  const VIEW = {
    wide: view([0, 5.4, 21.5], [0, 2.4, 4.0]),     // the cast and the snow in front of it, up to the rink
    hug: view([0.8, 3.8, 13.6], [0.8, 1.7, 5.8]),
    photo: view([0, 5.8, 16.8], [0, 2.5, 2.0]),    // from a little higher, so that nobody hides anybody
    party: view([0, 4.4, 19.5], [0, 5.2, 2.5]),    // the same crowd, and the sky for the fireworks
    choir: view([0, 3.4, 15.8], [0, 2.5, 6.0]),    // the four sections of the choir, all the beaks
  };

  const cast = [];
  const add = (host, x, z, yaw = 0, s = 1) => {
    host.group.position.set(x, 0, z);
    host.group.rotation.y = yaw;
    host.group.scale.setScalar(s);
    g.add(host.group);
    cast.push(host);
    return host;
  };
  add(createTampon(), -8.4, 0, 0.4);
  add(createBoulon(), -5.4, 1.2, 0.25, 1.1);
  // Santa in the middle of everyone, the tallest: he reads Micro Duck's letter and gives the hat
  const santa = add(createSanta(), -2.3, 0.2, 0.25, 1.3);
  const peng = createPenguins(picks.map((p) => p.color));
  peng.list.forEach((p, i) => {
    p.group.position.set(2.2 + i * 1.5, 0, 1.4 + (i % 2) * 0.5);
    p.group.scale.setScalar(0.95);
    peng.group.add(p.group);
  });
  g.add(peng.group);
  cast.push(peng);
  add(createComete(), 9.2, 0.4, -0.5, 1.2);
  g.visible = true;
  // what the squeeze of the picture moves: each host, and each penguin
  const movable = [...cast.filter((c) => c !== peng).map((c) => c.group), ...peng.list.map((p) => p.group)];
  const homeX = movable.map((o) => o.position.x);
  let squeezed = 0;
  const squeeze = (k) => {
    squeezed = k;
    movable.forEach((o, i) => (o.position.x = homeX[i] * (1 - (1 - SQUEEZE) * k)));
  };

  // ---- Santa's sack: red velvet, white fur, far too small for what comes out of it ---------------------
  const sack = group(g, { p: [SACK.x, 0, SACK.z], name: "santa-sack" });
  const bag = group(sack, { r: [0.22, 0, -0.1] });
  mesh(lathe([[0.0, 0.0], [0.95, 0.06], [1.32, 0.62], [1.26, 1.3], [0.86, 1.86], [0.64, 2.12]], 24), mat("#b3262f", { roughness: 0.85, rim: true }), { parent: bag });
  mesh(G.torus(0.22, Math.PI * 2, 24), white(), { p: [0, 2.12, 0], s: [0.7, 0.7, 0.75], r: [Math.PI / 2, 0, 0], parent: bag });
  mesh(G.circle(24), mat("#2a0d12", { roughness: 1 }), { p: [0, 2.2, 0], s: 1.3, r: [-Math.PI / 2, 0, 0], parent: bag, shadow: false });
  mesh(G.torus(0.05, Math.PI * 2, 24), mat("#f2b83a", { metalness: 0.55, roughness: 0.32 }), { p: [0, 1.84, 0], s: [0.9, 0.9, 0.9], r: [Math.PI / 2, 0, 0], parent: bag });
  sack.visible = false;
  const mouth = () => V(SACK.x + 0.1, 1.9, SACK.z + 0.5);

  // ---- the ducks ---------------------------------------------------------------------------------------
  const flock = createFlock(g, DUCK);
  const F = flock.byId;
  const micro = { id: "micro", spec: { voice: 1 }, duck: env.duck, g: env.duck.group, size: DUCK };
  const everyDuck = () => [micro, ...flock.list];
  // 0: nobody yet; 1: the sack is there; 2: the ducks are there
  let phase = 0, restless = 0;

  const show = (f, x, z, yaw = 0, y = 0) => {
    f.g.visible = true;
    f.g.position.set(x, y, z);
    f.g.rotation.set(0, yaw, 0);
    f.g.scale.setScalar(f.size);
  };
  const quack = (f) => {
    f.duck.play("quack");
    env.sfx("quack", { rate: f.spec.voice });
  };
  const snow = (f, n = 6) => env.fx.puff(stage.world(f.g.position.x, 0.3, f.g.position.z), { count: n, size: 0.3, rise: 0.9, spread: 1.1, life: 0.7 });
  const par = (...fns) => Promise.all(fns.map((fn) => fn()));
  function turn(task, f, yaw, ms = 220) {
    const from = f.g.rotation.y, d = wrap(yaw - from);
    return task.tween(ms, (k) => (f.g.rotation.y = from + d * k));
  }
  // walks (or runs, or skates) to a spot of the stage, then faces `face` (0: the camera)
  async function go(task, f, x, z, { speed = 5, motion = "walk", face = 0, turnMs = 180, easing = ease.linear } = {}) {
    const from = f.g.position.clone().setY(0), to = V(x, 0, z), dist = from.distanceTo(to);
    f.g.rotation.x = f.g.rotation.z = 0;
    if (dist > 0.05) {
      f.duck.play(motion);
      await turn(task, f, Math.atan2(to.x - from.x, to.z - from.z), turnMs);
      await task.tween((dist / speed) * 1000, (k) => f.g.position.lerpVectors(from, to, k), easing);
    }
    if (face != null) await turn(task, f, face, 200);
    f.duck.play("idle");
  }
  // a jump to a spot: `grow` from that share of his size (out of the sack), `flip` somersaults
  async function leap(task, f, x, z, { h = 2.6, ms = 800, grow = 1, flip = 0, face = 0 } = {}) {
    const from = f.g.position.clone(), to = V(x, 0, z), r0 = f.g.rotation.y, d = wrap(face - r0);
    f.duck.play("jump");
    await task.tween(ms, (k, raw) => {
      f.g.position.lerpVectors(from, to, raw);
      f.g.position.y += Math.sin(Math.PI * raw) * h;
      f.g.scale.setScalar(f.size * (grow + (1 - grow) * Math.min(1, raw * 2.2)));
      f.g.rotation.set(-flip * Math.PI * 2 * ease.inOut(raw), r0 + d * raw, 0);
    }, ease.linear);
    f.g.rotation.x = 0;
    snow(f);
  }
  // a little hop on the spot
  const hop = (task, f, h = 0.5, ms = 320) => task.tween(ms, (k, raw) => (f.g.position.y = Math.sin(Math.PI * raw) * h), ease.linear);

  function camTo(v, ms) {
    env.tasks.abort("cam:back"); // the hat's close-up coming back
    env.tasks.abort("finale:cam");
    return env.tasks.run("finale:cam", async (task) => {
      const p0 = world.camera.position.clone(), l0 = world.look.clone();
      await task.tween(ms, (k) => {
        world.camera.position.lerpVectors(p0, v.pos, k);
        world.look.lerpVectors(l0, v.look, k);
      }, ease.inOut);
    });
  }
  const hosts = (mood) => env.tasks.run("finale:hosts", (t) => Promise.all(cast.map((c) => c.play(mood, t))));

  // the sack swells and wobbles: something moves in there
  function bulge(task, amount = 0.12, ms = 420) {
    return task.tween(ms, (k, raw) => {
      const w = Math.sin(raw * Math.PI);
      bag.scale.set(1 + w * amount, 1 - w * amount * 0.6, 1 + w * amount);
      bag.rotation.z = -0.1 + Math.sin(raw * Math.PI * 3) * amount * 0.8;
    }, ease.linear);
  }
  function setSack(on) {
    sack.visible = on;
    sack.position.set(SACK.x, 0, SACK.z);
    sack.scale.setScalar(1);
    bag.scale.setScalar(1);
    bag.rotation.set(0.22, 0, -0.1);
  }
  function loseSack() {
    if (!sack.visible) return;
    env.fx.puff(stage.world(SACK.x, 1, SACK.z), { count: 12, size: 0.5, rise: 1.2, spread: 1.4, life: 0.8 });
    env.sfx("puff");
    sack.visible = false;
  }
  /** Everybody who is not there yet is at once: a beat asked for without the one before it. */
  function ensureFlock() {
    phase = 2;
    for (const f of flock.list) {
      f.g.rotation.x = f.g.rotation.z = 0;
      f.g.position.y = 0;
      f.g.scale.setScalar(f.size);
      if (f.g.visible) continue;
      show(f, ...PARTY[f.id]);
      f.duck.play("idle");
    }
    if (micro.g.parent !== g) return;
    micro.g.rotation.x = micro.g.rotation.z = 0;
    micro.g.position.y = 0;
  }

  // ---- the beats ---------------------------------------------------------------------------------------
  // The letter is read. He is the only duck of the factory: he quacks, and nobody answers.
  async function alone(task) {
    const d = stage.world(micro.g.position.x, 0, micro.g.position.z), tall = micro.duck.height * DUCK;
    env.tasks.run("santa:alone", (t) => santa.play("think", t));
    camTo({ pos: d.clone().add(V(0.7, tall * 0.7, tall * 1.9)), look: d.clone().add(V(0, tall * 0.6, 0)) }, 1100);
    await task.wait(900);
    quack(micro);
    await task.wait(1300);
    // he looks to one side, to the other: nobody
    await turn(task, micro, -0.7, 500);
    await task.wait(450);
    await turn(task, micro, 0.7, 650);
    await task.wait(450);
    await turn(task, micro, 0, 450);
    micro.duck.play("hide"); // and makes himself small
    await task.wait(1500);
    micro.duck.play("idle");
    await camTo(stage.cam, 900);
  }

  // Santa's sack lands in the snow, and something moves in it.
  async function bringSack(task) {
    phase = Math.max(phase, 1);
    camTo(VIEW.wide, 1200);
    env.tasks.run("santa:sack", (t) => santa.play("hello", t));
    setSack(true);
    sack.position.y = 11;
    env.sfx("whoosh");
    await task.tween(650, (k) => (sack.position.y = 11 * (1 - k)), ease.outBounce);
    env.fx.puff(stage.world(SACK.x, 0.3, SACK.z), { count: 14, size: 0.5, rise: 1.1, spread: 1.8, life: 0.9 });
    env.sfx("clunk");
    if (micro.g.parent === g) {
      micro.duck.play("jump"); // it made him jump
      await turn(task, micro, Math.atan2(SACK.x - micro.g.position.x, SACK.z - micro.g.position.z), 350);
    }
    await task.wait(350);
    for (const rate of [0.7, 1.5]) {
      env.sfx("quack", { rate }); // from inside
      await bulge(task, 0.14, 520);
      await task.wait(280);
    }
    if (micro.g.parent === g) await go(task, micro, MEET.x, MEET.z, { speed: 2.6, face: -1.1 });
  }

  // They come: out of the sack one after the other, and three by the rink.
  async function arrive(task) {
    if (phase < 1) setSack(true);
    phase = 2;
    camTo(VIEW.wide, 900);
    hosts("happy");
    const m = mouth();
    // Micro Duck cannot believe it: he keeps turning to the last one who came
    let focus = null;
    const here = micro.g.parent === g;
    if (here) {
      micro.g.position.set(MEET.x, 0, MEET.z);
      micro.duck.play("idle");
      task.every((t, dt) => {
        if (!focus) return;
        const d = wrap(Math.atan2(focus.g.position.x - micro.g.position.x, focus.g.position.z - micro.g.position.z) - micro.g.rotation.y);
        micro.g.rotation.y += d * Math.min(1, dt * 9);
      });
    }
    const startle = () => here && micro.duck.play("jump");
    const out = async (f, x, z, o = {}) => {
      void bulge(task, 0.1, 380).catch(() => {});
      env.sfx("pop");
      show(f, m.x, m.z, 0, m.y);
      focus = f;
      await leap(task, f, x, z, { h: 3.2, ms: 850, grow: 0.25, flip: 1, ...o });
    };
    const after = async (ms, fn) => {
      await task.wait(ms);
      await fn();
    };
    await par(
      // the shy one has a look first, and goes back in
      async () => {
        const f = F.shy;
        show(f, m.x - 0.1, m.z - 0.5, 0.5, -0.5);
        focus = f;
        startle();
        await task.tween(450, (k) => (f.g.position.y = -0.5 + 1.15 * k), ease.outBack);
        await turn(task, f, -0.5, 380);
        await turn(task, f, 0.6, 380);
        await task.tween(280, (k) => (f.g.position.y = 0.65 - 1.3 * k), ease.in);
        f.g.visible = false;
      },
      // the tiny one, very high
      () => after(1600, async () => {
        await out(F.tiny, ...PARTY.tiny, { h: 5, ms: 950, flip: 2 });
        quack(F.tiny);
        startle();
      }),
      // the twins, together
      () => after(2500, () => par(() => out(F.twinA, ...PARTY.twinA), () => out(F.twinB, ...PARTY.twinB, { h: 3.6 }))),
      () => after(3300, async () => {
        await out(F.dancer, ...PARTY.dancer, { h: 4.4, ms: 1000 });
        restless = 0.2; // he never stops wiggling
      }),
      // the one with the hat over his eyes leaves the wrong way
      () => after(3900, async () => {
        const f = F.woolly;
        await out(f, -8.6, 5.2, { h: 2.6, face: -1.6 });
        await go(task, f, -13.2, 6.6, { speed: 3.4, face: null });
        await task.wait(350);
        f.duck.play("jump");
        await turn(task, f, 1.4, 300);
        await go(task, f, ...PARTY.woolly, { speed: 3.4, face: 0.5 });
      }),
      // the very fast one: across the whole picture, back, and he brakes too late
      () => after(3500, async () => {
        const f = F.fast;
        show(f, 17, 9.2, -Math.PI / 2);
        focus = f;
        env.sfx("whoosh");
        await go(task, f, -16, 9.0, { speed: 27, turnMs: 0, face: null });
        focus = f;
        await go(task, f, 16, 7.8, { speed: 27, turnMs: 120, face: null });
        env.sfx("whoosh");
        focus = f;
        const [x, z] = PARTY.fast;
        await go(task, f, x + 1.6, z, { speed: 22, turnMs: 120, face: null });
        f.duck.play("slide");
        env.sfx("slide");
        await task.tween(520, (k) => (f.g.position.x = x + 1.6 - 1.6 * k), ease.out);
        snow(f, 8);
        await turn(task, f, 0, 200);
        f.duck.play("idle");
      }),
      // the skater: a long curve on the ice, a pirouette, a bow
      () => after(5200, async () => {
        const f = F.skater, [x, z] = PARTY.skater;
        show(f, 17, 12.5, -Math.PI / 2);
        focus = f;
        f.duck.play("skate");
        const p = V(0, 0, 0);
        await task.tween(2300, (k) => {
          p.set(17 + (x - 17) * k, 0, 12.5 + (z - 12.5) * k + Math.sin(k * Math.PI * 2) * 1.6);
          const dx = p.x - f.g.position.x, dz = p.z - f.g.position.z;
          if (dx * dx + dz * dz > 1e-6) f.g.rotation.y = Math.atan2(dx, dz);
          f.g.position.copy(p);
        }, ease.out);
        f.duck.play("spin");
        const r0 = f.g.rotation.y;
        await task.tween(900, (k) => (f.g.rotation.y = r0 + (Math.PI * 4 - wrap(r0)) * k), ease.out);
        f.g.rotation.y = 0;
        await f.duck.play("bow");
      }),
      // the one who falls exactly like him: arms going round, and across the ice on his belly
      () => after(5800, async () => {
        const f = F.clumsy, [x, z] = PARTY.clumsy;
        show(f, -17, z + 0.4, Math.PI / 2);
        focus = f;
        f.duck.play("windmill");
        await task.tween(900, (k) => (f.g.position.x = -17 + 8 * k), ease.linear);
        f.duck.play("teeter");
        await task.tween(320, (k) => (f.g.position.x = -9 + 1.2 * k), ease.out);
        f.duck.play("belly");
        env.sfx("slide");
        const x0 = f.g.position.x;
        await task.tween(1500, (k) => f.g.position.set(x0 + (x - x0) * k, 0, z + 0.4 - 0.4 * k), ease.out);
        snow(f, 10);
        env.sfx("boing");
        await task.wait(450);
        f.duck.play("jump");
        await turn(task, f, 0, 300);
        startle();
      }),
      // the big one: the sack swells, and out he squeezes; the sack is flat
      () => after(6600, async () => {
        const f = F.big;
        env.sfx("quack", { rate: f.spec.voice });
        await task.tween(700, (k) => bag.scale.set(1 + 0.3 * k, 1 + 0.12 * k, 1 + 0.3 * k), ease.inOut);
        env.sfx("pop");
        show(f, m.x, m.z, 0, m.y - 0.6);
        focus = f;
        void task.tween(450, (k) => bag.scale.set(1.3 - 0.2 * k, 1.12 - 0.72 * k, 1.3 - 0.2 * k), ease.out).catch(() => {});
        await leap(task, f, -1.2, 9.2, { h: 2.0, ms: 900, grow: 0.5 });
        env.sfx("clunk");
        snow(f, 12);
        await go(task, f, ...PARTY.big, { speed: 3.3, face: -0.35 });
      }),
      // and the shy one, at last, who stays behind the sack
      () => after(8600, async () => {
        const f = F.shy, [x, z] = PARTY.shy;
        show(f, m.x - 0.3, m.z - 0.6, 0.4, 0.2);
        await leap(task, f, x, z, { h: 1.3, ms: 600, grow: 0.5, face: 0.75 });
        f.duck.play("hide");
      }),
    );
    if (here) {
      focus = null;
      await turn(task, micro, 0, 350);
    }
  }

  // He quacks, and this time ten quacks answer. Then the hug, all on top of him.
  async function meet(task) {
    ensureFlock();
    const here = micro.g.parent === g;
    const c = here ? micro.g.position.clone().setY(0) : V(MEET.x, 0, MEET.z);
    const all = flock.list;
    const toward = (f) => Math.atan2(c.x - f.g.position.x, c.z - f.g.position.z);
    camTo(VIEW.wide, 700);
    restless = 0;
    for (const f of all) f.duck.play("idle");
    await par(...all.map((f) => () => turn(task, f, toward(f), 350)), () => (here ? turn(task, micro, 0, 350) : null));
    await task.wait(400);
    if (here) quack(micro);
    await task.wait(1250);
    // one after the other, from left to right, each with its own voice
    const order = [...all].sort((a, b) => a.g.position.x - b.g.position.x);
    await par(...order.map((f, i) => async () => {
      await task.wait(i * 140);
      quack(f);
      await hop(task, f, 0.45 + 0.3 * (1 - f.spec.s));
    }));
    await task.wait(500);
    if (here) {
      micro.duck.play("cheer");
    }
    for (const f of all) quack(f); // and all together
    hosts("cheer");
    await task.wait(1000);
    // the hug: everybody runs to him
    camTo(VIEW.hug, 1500);
    await par(...all.map((f) => async () => {
      const [a, r] = HUG[f.id], x = c.x + Math.sin(a) * r, z = c.z + Math.cos(a) * r;
      if (f.id !== "clumsy") return go(task, f, x, z, { speed: 7.5, face: wrap(a + Math.PI), motion: f.spec.skates ? "skate" : "walk" });
      // he trips on the way, and ends the run flat on his front
      const fx = c.x + Math.sin(a) * (r + 2.2), fz = c.z + Math.cos(a) * (r + 2.2);
      await go(task, f, fx, fz, { speed: 7.5, face: null });
      f.duck.play("fall");
      env.sfx("boing");
      const p0 = f.g.position.clone();
      await task.tween(550, (k) => f.g.position.lerpVectors(p0, V(x, 0, z), k), ease.out);
      snow(f, 8);
    }));
    env.sfx("boing");
    if (here) micro.duck.play("wiggle"); // squeezed
    const lean = (k) => all.forEach((f) => f.id !== "clumsy" && (f.g.rotation.x = 0.2 * k));
    await task.tween(260, lean, ease.out);
    for (let i = 0; i < 3; i++) {
      await task.tween(400, (k, raw) => everyDuck().forEach((f) => (f !== micro || here) && (f.g.position.y = Math.sin(Math.PI * raw) * 0.4)), ease.linear);
    }
    await task.wait(500);
    await task.tween(260, (k) => lean(1 - k), ease.inOut);
  }

  // one beat of the line dance for one duck: a side step, a hop; on the eighth, a full turn
  async function danceStep(task, f, x0, b) {
    const sway = [0.55, 1.1, 0.55, 0, -0.55, -1.1, -0.55, 0];
    const late = f.id === "clumsy"; // half a beat late, and the other way
    const amp = (f.id === "big" ? 0.6 : 1) * (late ? -1 : 1);
    const from = f.g.position.x, to = x0 + sway[b % 8] * amp;
    const spin = b % 8 === 7, high = (f.id === "tiny" ? 0.75 : 0.3) + (spin ? 0.5 : 0);
    if (late) await task.wait(BEAT * 0.4);
    if (spin && late) {
      f.duck.play("fall"); // the turn is too much for him
      await task.wait(BEAT * 0.55);
      return;
    }
    if (spin) f.duck.play("jump");
    else if (f.duck.mode !== "walk") f.duck.play("walk");
    await task.tween(BEAT * (late ? 0.55 : 0.92), (k, raw) => {
      f.g.position.x = from + (to - from) * k;
      f.g.position.y = Math.sin(Math.PI * raw) * high;
      f.g.rotation.z = -Math.sin(Math.PI * raw) * 0.16 * Math.sign(to - from || 1);
      if (spin) f.g.rotation.y = Math.PI * 2 * k;
    }, ease.inOut);
    f.g.rotation.y = f.g.rotation.z = 0;
  }
  const inLine = () => LINE.map((id, i) => ({ f: id === "micro" ? micro : F[id], x: (i - (LINE.length - 1) / 2) * 1.7 })).filter(({ f }) => f !== micro || micro.g.parent === g);
  async function lineDance(task, beats, line) {
    for (let b = 0; b < beats; b++) {
      if (b % 2 === 0) env.sfx("tick");
      if (b % 8 === 7) env.sfx("boing");
      await par(...line.map(({ f, x }) => () => danceStep(task, f, x, b)));
    }
    for (const { f } of line) f.g.rotation.set(0, 0, 0);
  }
  // The line dance: one line across the snow, Micro Duck in the middle.
  async function dance(task) {
    ensureFlock();
    loseSack();
    restless = 0;
    camTo(VIEW.wide, 1000);
    const line = inLine();
    await par(...line.map(({ f, x }) => () => go(task, f, x, LINE_Z + (f === micro ? 0.5 : 0), { speed: 8, motion: f.spec.skates ? "skate" : "walk" })));
    hosts("happy");
    await lineDance(task, 12, line);
    for (const { f } of line) f.duck.play("cheer");
    env.sfx("tada");
    await task.wait(900);
  }

  // ---- the group picture: everybody squeezes in, a flash, and the picture in its frame for a moment ----
  const root = world.renderer.domElement.parentElement;
  let frame = null, flashEl = null;
  function dropFrame() {
    for (const el of [frame, flashEl]) {
      if (!el) continue;
      if (el.dataset.url) URL.revokeObjectURL(el.dataset.url);
      el.remove();
    }
    frame = flashEl = null;
  }
  /** The picture as it is on screen now (a blob URL), or null. */
  function snapshot() {
    try {
      world.camera.lookAt(world.look);
      if (world.post) world.post.render(world.scene, world.camera);
      else world.renderer.render(world.scene, world.camera);
      return new Promise((resolve) => {
        try {
          world.renderer.domElement.toBlob((b) => resolve(b ? URL.createObjectURL(b) : null), "image/jpeg", 0.9);
        } catch {
          resolve(null);
        }
      });
    } catch {
      return Promise.resolve(null);
    }
  }
  function flash() {
    flashEl = document.createElement("div");
    flashEl.style.cssText = "position:absolute;inset:0;z-index:1;background:#fff;opacity:1;pointer-events:none;transition:opacity .7s ease-out";
    root.append(flashEl);
    const el = flashEl;
    requestAnimationFrame(() => requestAnimationFrame(() => (el.style.opacity = "0")));
  }
  function showFrame(url) {
    frame = document.createElement("div");
    frame.dataset.url = url;
    frame.style.cssText = "position:absolute;inset:0;z-index:1;display:flex;align-items:center;justify-content:center;pointer-events:none;background:rgba(8,12,34,.5);transition:opacity .45s";
    const card = document.createElement("div");
    card.style.cssText = "width:70%;box-sizing:border-box;padding:1.3% 1.3% 4.2%;background:#fffdf6;border-radius:.5vmin;box-shadow:0 2.4vmin 6vmin rgba(0,0,0,.55);transform:rotate(0deg) scale(1.32);transition:transform .5s cubic-bezier(.3,1.4,.5,1)";
    const img = document.createElement("img");
    img.alt = "";
    img.src = url;
    img.style.cssText = "display:block;width:100%;border-radius:.3vmin";
    card.append(img);
    frame.append(card);
    root.append(frame);
    requestAnimationFrame(() => requestAnimationFrame(() => (card.style.transform = "rotate(-2.5deg) scale(1)")));
  }

  async function photo(task) {
    const crowd = phase >= 2;
    if (crowd) choir.prepare(); // the voices of the choir that follows, rendered while they pose
    if (crowd) ensureFlock();
    loseSack();
    restless = 0;
    dropFrame();
    task.finally(dropFrame);
    const here = micro.g.parent === g;
    camTo(crowd ? VIEW.photo : stage.cam, 1500);
    const ducks = crowd ? everyDuck().filter((f) => f !== micro || here) : here ? [micro] : [];
    const s0 = squeezed;
    await par(
      () => task.tween(1100, (k) => squeeze(crowd ? Math.max(s0, k) : 0), ease.inOut),
      ...ducks.map((f) => () => go(task, f, ...(crowd ? PHOTO[f.id] : [SPOT.x, SPOT.z]), { speed: 8, motion: f.spec.skates ? "skate" : "walk" })),
    );
    // the pose: everybody holds it while Reachy counts down; `shot` takes the picture after "smile"
    hosts("hello");
    for (const f of ducks) f.duck.play(f.id === "tiny" || f.id === "dancer" ? "cheer" : "wave");
    posing = ducks;
  }

  // the picture itself, called right after Reachy's "smile": the fall, the flash, the frame
  let posing = [];
  async function shot(task) {
    const crowd = phase >= 2;
    dropFrame();
    task.finally(dropFrame);
    for (const f of posing) f.duck.play(f.id === "tiny" || f.id === "dancer" ? "cheer" : "wave");
    posing = [];
    if (crowd) F.clumsy.duck.play("fall"); // just as the picture is taken
    await task.wait(300);
    env.sfx("pop");
    env.sfx("ding");
    const picture = snapshot(); // the canvas is read at once; encoding it takes a moment, so the flash does not wait
    flash();
    const url = await picture;
    task.check();
    if (url) showFrame(url);
    await task.wait(2300);
    if (frame) frame.style.opacity = "0";
    await task.wait(450);
  }

  // the sleigh's silhouette crossing the sky in front of the moon
  const sil = group(world.scene, { name: "silhouette" });
  const ink = new THREE.MeshBasicMaterial({ color: "#10162e", fog: false });
  mesh(G.rbox(0.2), ink, { s: [3.4, 1.2, 1], parent: sil, shadow: false });
  mesh(G.sphere(10), ink, { p: [0.4, 1.1, 0], s: [0.7, 0.8, 0.5], parent: sil, shadow: false });
  mesh(G.cone(8), ink, { p: [0.3, 2.1, 0], s: [0.4, 0.8, 0.3], r: [0, 0, 0.4], parent: sil, shadow: false });
  for (let i = 0; i < 3; i++) {
    const d = group(sil, { p: [3.2 + i * 2.2, 0.6 + i * 0.4, 0] });
    mesh(G.capsule(1), ink, { s: [0.35, 0.5, 0.35], r: [0, 0, Math.PI / 2], parent: d, shadow: false });
    mesh(G.sphere(8), ink, { p: [0.8, 0.5, 0], s: 0.3, parent: d, shadow: false });
    for (const x of [-0.4, 0.4]) mesh(G.cyl(4), ink, { p: [x, -0.5, 0], s: [0.07, 0.7, 0.07], r: [0, 0, x], parent: d, shadow: false });
    mesh(G.cyl(4), ink, { p: [0.95, 0.95, 0], s: [0.05, 0.6, 0.05], r: [0, 0, -0.6], parent: d, shadow: false });
  }
  sil.scale.setScalar(2.4);
  sil.visible = false;

  async function finale(task, text) {
    const crowd = phase >= 2;
    env.hud.showFinale(text);
    task.finally(() => {
      env.hud.showFinale(null);
      sil.visible = false;
    });
    env.sfx("tada");
    if (crowd) camTo(VIEW.party, 1600);
    // the cast cheers and waves, in turn; the ducks do not stand still either
    env.tasks.run("finale:cast", async (t) => {
      let i = 0;
      while (!t.aborted) {
        await Promise.all(cast.map((c, j) => c.play(["cheer", "hello", "happy"][(i + j) % 3], t)));
        await t.wait(200);
        i++;
      }
    });
    task.finally(() => env.tasks.abort("finale:cast"));
    if (crowd) {
      env.tasks.run("finale:ducks", async (t) => {
        const moves = ["cheer", "jump", "wiggle", "wave", "quack"];
        for (let i = 0; !t.aborted; i++) {
          everyDuck().forEach((f, j) => {
            if (f === micro && micro.g.parent !== g) return;
            const move = moves[(i * 3 + j * 2) % moves.length];
            f.duck.play(move);
            if (move === "quack" && j % 3 === i % 3) env.sfx("quack", { rate: f.spec.voice });
          });
          await t.wait(1500);
        }
      });
      task.finally(() => env.tasks.abort("finale:ducks"));
    }
    sil.visible = true;
    let next = 0;
    await task.tween(12000, (k, raw, dt) => {
      // the silhouette: from left to right, high in the sky
      sil.position.set(-130 + 260 * raw, 70 + Math.sin(raw * Math.PI) * 20, -110);
      next -= dt;
      if (next <= 0 && raw < 0.92) {
        next = 0.55 + Math.random() * 0.6;
        const c = picks[(Math.random() * picks.length) | 0]?.color ?? "#ffd21e";
        env.sfx("firework");
        world.flash?.(c);
      }
    }, ease.linear);
  }

  // ---- the choir: every duck in its section, then the carol (choir.js) -----------------------------------
  const onStage = () => everyDuck().filter((f) => f !== micro || micro.g.parent === g);
  const choir = createChoir(env, { ducks: onStage, go, camTo, view: VIEW.choir, music: env.music });

  // The concert's look (#169, concert-look.js and winter.js, as on the choir page): from the gather
  // to the bow, the choir's light, haze, halos and snow over this stage and a camera that breathes
  // with the music; then it fades back to the factory's own light. The world's lights are only
  // blended (world.onLate), the world's sky and post-processing stay; nothing stays changed after.
  const LOOK_S = 1.2; // the fade in and out
  let concert = null; // { on, amount, frame, flakes, off }
  function concertLook(on) {
    if (concert || !on) {
      if (concert) concert.on = on;
      return;
    }
    const frame = createConcertLook({
      THREE, scene: world.scene, renderer: world.renderer, camera: world.camera, stage: {}, key: world.key,
      hemi: world.hemi, rim: world.rim, ducks: onStage, parent: g, sky: false, vignette: !world.post, envMap: false,
    });
    const flakes = snowfall();
    flakes.visible = false;
    g.add(flakes);
    const c = { on: true, amount: 0, frame, flakes };
    c.off = world.onLate((dt, time) => {
      c.amount = Math.min(1, Math.max(0, c.amount + (c.on ? dt : -dt) / LOOK_S));
      if (!c.on && c.amount === 0) return endLook(c);
      const still = !!env.reducedMotion?.matches;
      // the choir's snow in place of the world's
      flakes.visible = c.amount > 0.5;
      if (world.snow) world.snow.visible = !flakes.visible;
      flakes.material.uniforms.height.value = world.renderer.domElement.height;
      if (!still) flakes.material.uniforms.seconds.value += dt;
      frame({ time, dt, cue: still ? null : choir.cue, look: world.look, amount: ease.inOut(c.amount) });
    });
    concert = c;
  }
  let lookOwner = 0; // the last gather or carol to turn the look on; only its own end turns it off
  function endLook(c) {
    c.off();
    c.frame.dispose();
    c.flakes.removeFromParent();
    c.flakes.geometry.dispose();
    c.flakes.material.dispose();
    if (world.snow) world.snow.visible = true;
    if (concert === c) concert = null;
  }
  // `piece`: the carol the children picked for the concert; none: the setting's (the Story's finale)
  async function gather(task, piece) {
    ensureFlock();
    loseSack();
    restless = 0;
    dropFrame();
    hosts("happy");
    lookOwner++;
    concertLook(true);
    await choir.gather(task, piece);
  }
  async function sing(task, piece) {
    ensureFlock();
    loseSack();
    restless = 0;
    // the music stops for the choir, and comes back after it (if we are still here)
    const mine = ++lookOwner;
    task.finally(() => {
      // a gather or a carol that cut this one keeps its look
      if (lookOwner === mine) concertLook(false);
      if (env.current === "finale") env.music((m) => m?.play?.(env.sceneMusic("finale"), { fadeMs: 2500 }));
    });
    concertLook(true);
    await choir.sing(task, piece);
  }

  // ---- the factory's `flock(step)`: one at a time; a new one cuts the one before ------------------------
  const STEPS = { alone, sack: bringSack, arrive, meet, dance, photo, shot, gather, choir: sing };
  function step(task, name, piece) {
    const run = STEPS[name];
    if (!run) return null;
    if (name !== "gather" && name !== "choir") concertLook(false);
    env.tasks.abort("flock:");
    return env.tasks.run(`flock:${name}`, (t) => run(t, piece));
  }

  // Nobody vanishes in sight: while the stage is shown (the finale, or the camera leaving it for the
  // title), the ducks, the sack and the squeezed hosts stay; they go once the camera no longer sees
  // the stage (update), or when the finale is entered again.
  let stale = false;
  function strike() {
    stale = false;
    flock.hide();
    setSack(false);
    squeeze(0);
    phase = 0;
  }
  function clear() {
    env.tasks.abort("flock:");
    env.tasks.abort("finale:");
    concertLook(false);
    sil.visible = false;
    dropFrame();
    restless = 0;
    if (g.visible && (phase > 0 || squeezed > 0)) {
      stale = true;
      for (const f of flock.list) if (f.g.visible) f.duck.play("idle");
    } else strike();
  }

  return {
    id: "finale",
    stage,
    host: {
      group: g,
      play: (mood, task) => Promise.all(cast.map((c) => c.play(mood, task))),
      update: (dt, t) => cast.forEach((c) => c.update(dt, t)),
    },
    duckSpot: { x: SPOT.x, z: SPOT.z, yaw: 0 },
    duckScale: DUCK,
    pickables: [],
    highlight() {},
    santa,
    flock,
    clear,
    enter() {
      if (stale) strike();
    },
    update(dt) {
      if (!g.visible) {
        if (stale) strike();
        return;
      }
      flock.update(dt);
      // the dancer cannot stand still
      if (restless > 0 && F.dancer.g.visible && F.dancer.duck.mode === "idle" && (restless -= dt) <= 0) {
        F.dancer.duck.play("wiggle");
        restless = 1.9;
      }
    },
    methods: { finale, flock: step },
    gags: {},
  };
}
