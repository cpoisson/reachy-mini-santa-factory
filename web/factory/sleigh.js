// Loading the sleigh with Comète: presents of size 1, 2 or 3 go left or right, the sleigh
// leans, a present may slide off into the snow; then the reindeer are harnessed.
// The sleigh, its reindeer and Santa are shared with the flight (env.shared.sleigh).

import * as THREE from "three";
import { makeStage } from "./rail.js";
import { mat, mesh, group, G, clamp, lathe, contactShadow } from "./mats.js";
import { buildSleigh, buildReindeer, buildPresent, buildBaubles, buildGarland, glowSprite, hangingSign } from "./props.js";
import { dotsTexture, labelTexture, stripesTexture } from "./textures.js";
import { createComete, createSanta } from "./hosts.js";
import { ease } from "./tasks.js";
import { arc, walk, pulser, drop } from "./kit.js";

export const SLEIGH_HOME = new THREE.Vector3(0, 0, -1);
const PED = new THREE.Vector3(0, 1.0, 3.6);

export function buildSleighScene(env) {
  const { world, picks, T } = env;
  const stage = makeStage(world.scene, "sleigh", [0, 0, -31], 0, [0, 6.0, 10.2], [0, 2.2, -2.2]);
  const g = stage.group;

  // decor: snow blown in through the roof hatch, in two soft drifts, lights, a sign
  const snowM = mat("#c4d4ff", { roughness: 0.75, emissive: "#9fb4ea", emissiveIntensity: 0.34, rim: 0.6 });
  const glintM = mat("#ffffff", { emissive: "#ffffff", emissiveIntensity: 3 });
  // a drift: a few soft lumps of different heights, so it reads as snow and not as a disc
  const drift = (x, z, w, h, d, r = 0) => {
    const geo = G.sphere(28);
    const lumps = [[0, 0, 1, 1], [0.45, 0.3, 0.6, 1.25], [-0.4, -0.25, 0.65, 1.15], [0.1, -0.45, 0.5, 0.9], [-0.2, 0.45, 0.45, 0.8]];
    for (const [dx, dz, k, kh] of lumps)
      mesh(geo, snowM, { p: [x + dx * w, 0, z + dz * d], s: [w * k, h * kh * 1.3, d * k], r: [0, r, 0], parent: g, receive: true });
    contactShadow(g, w * 2.6, d * 2.6, 0.25).position.set(x, 0.01, z);
    // a few glints, so that it sparkles like snow
    for (let i = 0; i < 6; i++) {
      const a = i * 2.4 + x, rr = 0.3 + (i % 3) * 0.2;
      mesh(G.sphere(4), glintM, { p: [x + Math.cos(a) * rr * w, h * 1.2 * (1 - rr * rr) + 0.02, z + Math.sin(a) * rr * d], s: 0.035, parent: g, shadow: false });
    }
  };
  const piles = { left: new THREE.Vector3(-4.6, 0, 0.2), right: new THREE.Vector3(4.6, 0, 0.2) };
  for (const [k, p] of Object.entries(piles)) {
    const s = k === "left" ? -1 : 1;
    drift(p.x, p.z, 1.6, 0.55, 1.4, 0.3 * s);
    drift(p.x + s * 1.2, p.z - 1.3, 1.1, 0.4, 1.0);
  }
  drift(-7.2, -5, 3, 1.0, 2.2);
  drift(7.6, -6, 3, 1.2, 2.4);
  buildBaubles(g, [[-5, 10, -4, 0, 0.6], [-1, 11, -6, 2, 0.6], [3.5, 10, -3, 1, 0.55], [6.5, 11, -5, 0, 0.6]], 14.3);
  hangingSign(g, T("decorSleigh", "Traîneau"), { p: [0, 7.0, -8.6], w: 3.6 });
  buildGarland(g, [-9.5, 7.6, -8.7], [-2.2, 7.4, -8.7], 0.9, 10);
  buildGarland(g, [2.2, 7.4, -8.7], [9.5, 7.6, -8.7], 0.9, 10);
  // the pedestal where presents arrive, and its little belt from the right
  const wood = mat("#6b4129", { roughness: 0.7 });
  mesh(lathe([[0, 0], [1.0, 0], [1.0, 0.12], [0.75, 0.22], [0.7, PED.y - 0.12], [0.95, PED.y - 0.08], [0.95, PED.y], [0, PED.y]], 32), wood, { p: [PED.x, 0, PED.z], parent: g, receive: true });
  mesh(G.torus(0.06, Math.PI * 2, 32), mat("#e3b45a", { metalness: 0.7, roughness: 0.3 }), { p: [PED.x, PED.y, PED.z], s: 0.95, r: [Math.PI / 2, 0, 0], parent: g });
  // a short candy-striped belt with golden rails (no long dark plank across the screen)
  const beltTex = stripesTexture("#e5343a", "#fff6e4", 8).clone();
  beltTex.wrapS = THREE.RepeatWrapping;
  beltTex.repeat.set(4, 1);
  beltTex.needsUpdate = true;
  const belt = group(g, { p: [4.2, PED.y - 0.1, PED.z] });
  mesh(G.box(), new THREE.MeshStandardMaterial({ map: beltTex, roughness: 0.6 }), { s: [6, 0.2, 1.1], parent: belt, receive: true });
  for (const z of [-0.6, 0.6]) mesh(G.box(), mat("#e3b45a", { metalness: 0.6, roughness: 0.3 }), { p: [0, 0.08, z], s: [6.1, 0.18, 0.12], parent: belt });
  for (const x of [-2.6, 2.6]) mesh(G.cyl(10), mat("#2b2522", { metalness: 0.4, roughness: 0.5 }), { p: [x, -(PED.y - 0.1) / 2, 0], s: [0.14, PED.y - 0.1, 0.14], parent: belt });

  // the sleigh
  const sl = buildSleigh(picks);
  sl.group.position.copy(SLEIGH_HOME);
  g.add(sl.group);
  const flagPulse = new Map();
  const pickables = [];
  const sides = { left: picks[0]?.id, right: picks[picks.length - 1]?.id };
  for (const f of sl.flags) {
    flagPulse.set(f.userData.pick, pulser(f, "#fff2a8", 2.6, 1.6));
    pickables.push(f);
  }
  // the sack (where the duck hides) and Santa (seen in the flight)
  const sack = group(sl.tilt, { p: [0, 1.6, -1.0] });
  const sackIn = group(sack);
  mesh(lathe([[0.05, 0], [0.62, 0.08], [0.8, 0.5], [0.74, 0.95], [0.4, 1.2], [0.26, 1.28], [0.34, 1.5], [0.24, 1.58]], 24), mat("#a8452f", { roughness: 0.95, rim: 0.5 }), { parent: sackIn });
  mesh(G.torus(0.25, Math.PI * 2, 14), mat("#e3b45a", { metalness: 0.5, roughness: 0.4 }), { p: [0, 1.27, 0], s: 0.36, r: [Math.PI / 2, 0, 0], parent: sackIn });
  const santa = createSanta();
  santa.group.position.set(0, 1.35, -1.75);
  santa.group.rotation.y = Math.PI;
  santa.group.scale.setScalar(0.95);
  santa.group.visible = false;
  sl.tilt.add(santa.group);
  // the harnessed reindeer, children of the sleigh so they fly with it
  const deer = [-1.7, 1.7].map((x, i) => {
    const r = buildReindeer({ scarf: i ? "#ffd21e" : "#e5343a" });
    r.group.position.set(x, 0, -6.4);
    r.group.rotation.y = Math.PI;
    r.group.visible = false;
    sl.group.add(r.group);
    return r;
  });
  const reins = [-1, 1].map((s) => {
    const a = new THREE.Vector3(s * 1.35, 1.6, -3.0), b = new THREE.Vector3(s * 1.7, 1.5, -5.8);
    const m = mesh(G.cyl(6), mat("#e5343a"), { parent: sl.group, shadow: false });
    m.position.copy(a).lerp(b, 0.5);
    m.scale.set(0.04, a.distanceTo(b), 0.04);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
    m.visible = false;
    return m;
  });
  const bells = [-1, 1].map((s) => {
    const b = mesh(G.sphere(10), mat("#ffd21e", { metalness: 0.6, roughness: 0.3 }), { p: [s * 1.7, 1.6, -5.4], s: 0.14, parent: sl.group, shadow: false });
    b.visible = false;
    return b;
  });
  let harnessed = false;
  let gen = 0;
  function setHarness(on) {
    harnessed = on;
    deer.forEach((d) => (d.group.visible = on));
    reins.forEach((r) => (r.visible = on));
    bells.forEach((b) => (b.visible = on));
    if (on) deer.forEach((d, i) => d.group.position.set(i ? 1.7 : -1.7, 0, -6.4));
  }

  // Comète
  const host = createComete();
  host.group.position.set(4.4, 0, 2.6);
  host.group.rotation.y = -0.7;
  host.group.scale.setScalar(1.15);
  g.add(host.group);

  // ---- presents ---------------------------------------------------------------------------------
  let offered = null;
  const loaded = []; // { present, side, slot, before }
  const spilled = new Set();
  let diffNow = 0;
  let k = 0;
  const tiltOf = (d) => clamp(-d * 0.055, -0.4, 0.4);
  function setBubble(d) {
    sl.bubble.position.x = clamp(-d * 0.13, -0.5, 0.5);
    sl.bubble.material = mat(Math.abs(d) <= 1 ? "#7fe08e" : Math.abs(d) <= 3 ? "#ffd21e" : "#ff6a5a", { emissive: Math.abs(d) <= 1 ? "#2fa35a" : "#c08000", emissiveIntensity: 0.5 });
  }

  async function sleighOffer(task, size) {
    const s = [1, 2, 3].includes(Number(size)) ? Number(size) : 2;
    if (offered) drop(offered);
    const p = buildPresent(s, k++, dotsTexture);
    const half = p.userData.size / 2;
    p.position.set(7, PED.y + half, PED.z);
    g.add(p);
    offered = p;
    task.finally(() => {
      if (offered === p) p.position.set(PED.x, PED.y + half, PED.z);
    });
    env.sfx("whoosh");
    await task.tween(900, (kk) => {
      p.position.x = 7 - 7 * kk;
      p.rotation.y = (1 - kk) * 0.6;
    }, ease.out);
    env.sfx("pop");
    await task.tween(250, (kk, raw) => p.scale.set(1 + Math.sin(raw * Math.PI) * 0.12, 1 - Math.sin(raw * Math.PI) * 0.1, 1));
  }

  async function tiltTo(task, d, ms = 700) {
    const from = sl.tilt.rotation.z, to = tiltOf(d);
    diffNow = d;
    setBubble(d);
    await task.tween(ms, (kk, raw) => (sl.tilt.rotation.z = from + (to - from) * kk + Math.sin(raw * Math.PI * 3) * 0.03 * (1 - raw)), ease.out);
  }

  async function sleighLoad(task, side, diff) {
    side = side === "right" ? "right" : "left";
    let p = offered;
    offered = null;
    if (!p) {
      p = buildPresent(2, k++, dotsTexture);
      p.position.copy(PED).setY(PED.y + p.userData.size / 2);
      g.add(p);
    }
    const sz = p.userData.size;
    const slot = sl.slots[side].reduce((a, b) => (b.h < a.h ? b : a));
    const target = new THREE.Vector3(slot.x, slot.h + sz / 2, slot.z);
    slot.h += sz;
    slot.items.push(p);
    const entry = { present: p, side, slot, before: diffNow, size: sz };
    loaded.push(entry);
    sl.tilt.attach(p);
    const d = Number.isFinite(Number(diff)) ? Number(diff) : diffNow;
    task.finally(() => {
      if (!loaded.includes(entry)) return;
      p.position.copy(target);
      p.rotation.set(0, 0, 0);
      sl.tilt.rotation.z = tiltOf(d);
      setBubble(d);
      diffNow = d;
    });
    env.sfx("whoosh");
    flagPulse.get(sides[side])?.trigger("ok");
    await arc(task, p, target, 2.2, 700, ease.inOut, [0, Math.PI * 2, 0]);
    p.rotation.set(0, 0, 0);
    env.sfx("clunk");
    await tiltTo(task, d);
  }

  async function sleighSpill(task) {
    const e = loaded.pop();
    if (!e) return;
    const p = e.present;
    e.slot.h -= e.size;
    e.slot.items = e.slot.items.filter((x) => x !== p);
    const s = e.side === "right" ? 1 : -1;
    // lean a bit more, wobble…
    const lean = sl.tilt.rotation.z - s * 0.08;
    const from = sl.tilt.rotation.z;
    await task.tween(400, (kk, raw) => (sl.tilt.rotation.z = from + (lean - from) * kk + Math.sin(raw * 30) * 0.015), ease.out);
    g.attach(p);
    spilled.add(p);
    const pile = piles[e.side];
    const land = new THREE.Vector3(pile.x + s * 0.3 + (Math.random() - 0.5), 0.9 + Math.random() * 0.3, pile.z + (Math.random() - 0.5) * 1.5);
    task.finally(() => {
      if (!spilled.has(p)) return;
      p.position.copy(land);
      p.rotation.set(0.3, 0.4, s * 0.5);
    });
    env.sfx("slide");
    await arc(task, p, land, 0.8, 900, ease.in, [0.3, 0.4, s * 2.5]);
    env.sfx("puff");
    env.fx.puff(stage.world(land.x, 0.8, land.z), { count: 10, size: 0.4, rise: 0.8, spread: 1.4, life: 1 });
    await tiltTo(task, e.before, 800);
  }

  async function sleighReady(task) {
    setHarness(true);
    deer.forEach((d, i) => d.group.position.set(i ? 9 : -9, 0, -6.4));
    const myGen = gen;
    task.finally(() => {
      if (myGen === gen) setHarness(true);
    });
    env.sfx("bells");
    await task.tween(1300, (kk, raw) => {
      deer.forEach((d, i) => {
        d.group.position.x = (i ? 1 : -1) * (1.7 + 7.3 * (1 - kk));
        d.legs.forEach((l, j) => (l.rotation.x = Math.sin(raw * 30 + j * 1.6) * 0.4 * (1 - raw)));
      });
    }, ease.out);
    deer.forEach((d) => d.legs.forEach((l) => (l.rotation.x = 0)));
    env.sfx("bells");
    env.fx.sparkle(stage.world(0, 2.5, -5.6), { count: 70, colors: ["#ffd21e", "#fff6c8"], speed: 4, radius: 1.5, life: 1.4 });
    await task.wait(400);
  }

  // ---- the duck hides in the sack ----------------------------------------------------------------
  const duckSpot = { x: -4.6, z: 2.4, yaw: 0.5 };
  async function hideInSack(task, duck) {
    const d = duck.group;
    await walk(task, duck, -2.4, 1.2, Math.PI / 2);
    duck.play("jump");
    env.sfx("quack");
    const inSack = new THREE.Vector3(0, 1.0, 0);
    sack.attach(d);
    await arc(task, d, inSack, 1.6, 600, ease.inOut);
    duck.play("hide");
    await task.tween(300, (kk) => (d.position.y = 1.0 - kk * 0.75));
    env.sfx("pop");
    await task.tween(1600, (kk, raw) => {
      sackIn.rotation.z = Math.sin(raw * 30) * 0.12 * Math.sin(raw * Math.PI);
      d.position.y = 0.25 + Math.max(0, Math.sin(raw * Math.PI * 2)) * 0.3;
    }, ease.linear);
    sackIn.rotation.z = 0;
    duck.play("jump");
    env.sfx("boing");
    g.attach(d);
    await arc(task, d, new THREE.Vector3(-2.4, 0, 1.6), 1.2, 600, ease.inOut);
    await walk(task, duck, duckSpot.x, duckSpot.z, duckSpot.yaw);
    await duck.play("wave");
  }

  env.shared.sleigh = { sl, stage, santa, deer, sack, setHarness, get harnessed() { return harnessed; } };

  return {
    id: "sleigh",
    stage,
    host,
    duckSpot,
    pickables,
    sides,
    highlight(id, kind) {
      flagPulse.get(id)?.trigger(kind);
    },
    clear() {
      gen++;
      if (offered) drop(offered);
      offered = null;
      for (const e of loaded) drop(e.present);
      loaded.length = 0;
      for (const p of spilled) drop(p);
      spilled.clear();
      for (const side of ["left", "right"]) for (const s of sl.slots[side]) {
        s.h = 1.6;
        s.items = [];
      }
      sl.tilt.rotation.z = 0;
      diffNow = 0;
      setBubble(0);
      setHarness(false);
      sackIn.rotation.z = 0;
      for (const p of flagPulse.values()) p.stop();
    },
    enter() {
      santa.group.visible = false;
    },
    update(dt, t) {
      for (const p of flagPulse.values()) p.update(dt);
      for (const f of sl.flags) f.children[1].rotation.y = Math.sin(t * 2 + f.position.x) * 0.15;
    },
    methods: { sleighOffer, sleighLoad, sleighSpill, sleighReady },
    gags: { hide_in_sack: hideInSack },
  };
}
