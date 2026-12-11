// Loading the sleigh with Comète: presents of size 1, 2 or 3 go left or right, the sleigh
// leans, a present may slide off into the snow; then the reindeer are harnessed.
// The sleigh, its reindeer and Santa are shared with the flight (env.shared.sleigh).

import * as THREE from "three";
import { makeStage } from "./rail.js";
import { mat, mesh, group, G, clamp, lathe, contactShadow, roundedBox } from "./mats.js";
import { buildSleigh, buildReindeer, buildPresent, buildBaubles, buildGarland, glowSprite, hangingSign, bow, ribbonBox } from "./props.js";
import { dotsTexture, labelTexture, stripesTexture } from "./textures.js";
import { createComete, createSanta } from "./hosts.js";
import { ease } from "./tasks.js";
import { arc, walk, pulser, drop } from "./kit.js";

export const SLEIGH_HOME = new THREE.Vector3(0, 0, -1);
const PED = new THREE.Vector3(4.7, 1.0, 1.2);

export function buildSleighScene(env) {
  const { world, picks, T } = env;
  // framed from above so that the sleigh, its flags and the pedestal sit above the row of buttons
  const stage = makeStage(world.scene, "sleigh", [0, 0, -31], 0, [0, 8.6, 12.6], [0, 0.9, -2.4]);
  const g = stage.group;

  // decor: the loading hall. Two big doors in the back wall, ajar on the night, with snow blown in
  // under them onto the floor (where a present lands when it slides off), crates, sacks and a pile
  // of presents waiting by the belt.
  const snowM = mat("#e4ecff", { roughness: 0.8, emissive: "#8fa6dc", emissiveIntensity: 0.22, rim: 0.4 });
  const plank = mat("#5a3826", { roughness: 0.75 });
  const ironM = mat("#2b2522", { metalness: 0.45, roughness: 0.5 });
  const fan = (x, s) => {
    // a flat fan of snow, thick at the door and thin at its rounded, lobed tip
    const sh = new THREE.Shape();
    sh.moveTo(-1.3, 0);
    sh.quadraticCurveTo(-2.4, 3.0, -2.0 + s * 0.4, 5.6);
    sh.quadraticCurveTo(-1.2, 7.4, 0.2, 6.6);
    sh.quadraticCurveTo(1.0, 7.6, 1.9 + s * 0.3, 5.8);
    sh.quadraticCurveTo(2.5, 3.0, 1.3, 0);
    sh.lineTo(-1.3, 0);
    const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.04, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.35, bevelSegments: 4, curveSegments: 18 });
    geo.rotateX(Math.PI / 2); // the shape's y runs towards the room, its thickness downwards
    mesh(geo, snowM, { p: [x, 0.17, -8.75], parent: g, receive: true, shadow: false });
    // a drift banked against the door
    for (const [dx, w, h] of [[-0.8, 1.2, 0.55], [0.5, 1.4, 0.7], [1.3, 0.8, 0.4]]) mesh(G.sphere(20), snowM, { p: [x + dx, 0, -8.5], s: [w, h, 0.9], parent: g, receive: true });
    contactShadow(g, 5.4, 8.6, 0.22).position.set(x, 0.01, -5.4);
  };
  const door = (x) => {
    const d = group(g, { p: [x, 0, -8.85] });
    // the night behind the door gap, a stone arch, two plank leaves (one ajar), iron straps
    mesh(G.plane(), mat("#1a2a5c", { emissive: "#2a3f80", emissiveIntensity: 0.6 }), { p: [0, 2.4, -0.05], s: [3.2, 4.8, 1], parent: d, shadow: false });
    mesh(roundedBox(4.0, 0.5, 0.5, 0.12), mat("#8d8a92", { roughness: 0.9 }), { p: [0, 5.0, 0.1], parent: d });
    for (const sx of [-1, 1]) mesh(roundedBox(0.45, 5.0, 0.5, 0.1), mat("#8d8a92", { roughness: 0.9 }), { p: [sx * 1.85, 2.5, 0.1], parent: d });
    for (const [sx, open] of [[-1, 0.0], [1, 0.55]]) {
      const hinge = group(d, { p: [sx * 1.6, 0, 0.12], r: [0, -sx * open, 0] });
      mesh(roundedBox(1.58, 4.7, 0.18, 0.05), plank, { p: [-sx * 0.8, 2.37, 0], parent: hinge });
      for (const y of [0.9, 3.8]) mesh(G.box(), ironM, { p: [-sx * 0.8, y, 0.1], s: [1.5, 0.12, 0.03], parent: hinge, shadow: false });
      mesh(G.box(), mat("#4a2c1c", { roughness: 0.8 }), { p: [-sx * 0.8, 2.37, 0.1], s: [0.08, 4.5, 0.02], parent: hinge, shadow: false });
    }
    mesh(G.torus(0.3, Math.PI * 2, 18), mat("#2a6a42", { roughness: 0.8 }), { p: [-0.8, 3.4, 0.35], s: 0.42, parent: d, shadow: false });
    bow("#c42a33", 0.4, d, [-0.8, 3.0, 0.42]);
  };
  for (const s of [-1, 1]) {
    door(s * 6.4);
    fan(s * 6.4, s);
  }
  const piles = { left: new THREE.Vector3(-5.6, 0, -3.2), right: new THREE.Vector3(5.6, 0, -3.2) };
  // crates and sacks along the walls, a pile of presents waiting at the end of the belt
  const crateM = mat("#9a6a40", { roughness: 0.85 }), slat = mat("#7a5030", { roughness: 0.85 });
  const crate = (x, y, z, sz, r = 0) => {
    const c = group(g, { p: [x, y + sz / 2, z], r: [0, r, 0] });
    mesh(roundedBox(sz, sz, sz, 0.06), crateM, { parent: c, receive: true });
    for (const yy of [-0.28, 0.28]) mesh(G.box(), slat, { p: [0, yy * sz, sz / 2 + 0.01], s: [sz * 0.94, sz * 0.12, 0.03], parent: c, shadow: false });
    mesh(G.box(), slat, { p: [0, 0, sz / 2 + 0.015], s: [sz * 0.12, sz * 0.94, 0.03], r: [0, 0, 0.78], parent: c, shadow: false });
  };
  crate(-9.4, 0, -5.6, 1.5, 0.2);
  crate(-8.0, 0, -6.4, 1.3, -0.1);
  crate(-8.9, 1.5, -5.8, 1.1, 0.5);
  crate(9.6, 0, -6.6, 1.4, -0.3);
  const burlap = mat("#b8915e", { roughness: 0.95 });
  const sackGeo = lathe([[0.05, 0], [0.8, 0.12], [1.02, 0.7], [0.92, 1.35], [0.5, 1.8], [0.32, 1.95], [0.42, 2.2], [0.3, 2.3]], 18);
  for (const [x, z, sc, r] of [[-10.6, -4.2, 0.8, 0.4], [-10.2, -2.8, 0.7, -0.3], [10.8, -4.8, 0.75, 0.2]]) {
    const sk = group(g, { p: [x, 0, z], s: sc, r: [0, r, 0.06] });
    mesh(sackGeo, burlap, { parent: sk, receive: true });
    mesh(G.torus(0.3, Math.PI * 2, 14), mat("#7a5532", { roughness: 0.9 }), { p: [0, 1.92, 0], s: 0.36, r: [Math.PI / 2, 0, 0], parent: sk });
  }
  const waiting = [["#c42a33", 1.1], ["#2c6248", 0.9], ["#e3b45a", 0.8], ["#4a5f8a", 1.0], ["#c42a33", 0.7], ["#f2e2c8", 0.75]];
  waiting.forEach(([c, sz], i) => {
    const x = 9.4 + (i % 3) * 1.15, y = i < 3 ? 0 : 1.05, z = -1.8 + (i % 2) * 0.4;
    const b = group(g, { p: [x, y + sz / 2, z], r: [0, i * 0.5, 0] });
    mesh(roundedBox(sz, sz, sz, 0.06), mat(c, { roughness: 0.55 }), { parent: b, receive: true });
    ribbonBox(b, sz, sz, sz, c === "#e3b45a" || c === "#f2e2c8" ? "#c42a33" : "#e3b45a", sz * 0.5);
  });
  contactShadow(g, 4.5, 2.5, 0.35).position.set(10.5, 0.01, -1.6);
  buildBaubles(g, [[-8, 10, -5, 0, 0.6], [-5, 11, -7, 2, 0.6], [6, 10, -4, 1, 0.55], [9, 11, -6, 0, 0.6]], 14.3);
  hangingSign(g, T("decorSleigh", "Traîneau"), { p: [0, 7.0, -8.6], w: 3.6 });
  buildGarland(g, [-9.5, 7.6, -8.7], [-2.2, 7.4, -8.7], 0.9, 10);
  buildGarland(g, [2.2, 7.4, -8.7], [9.5, 7.6, -8.7], 0.9, 10);
  // the pedestal where presents arrive, and its little belt from the right
  const wood = mat("#6b4129", { roughness: 0.7 });
  contactShadow(g, 2.6, 2.6, 0.45).position.set(PED.x, 0.01, PED.z);
  mesh(lathe([[0, 0], [1.0, 0], [1.0, 0.12], [0.75, 0.22], [0.7, PED.y - 0.12], [0.95, PED.y - 0.08], [0.95, PED.y], [0, PED.y]], 32), wood, { p: [PED.x, 0, PED.z], parent: g, receive: true });
  mesh(G.torus(0.06, Math.PI * 2, 32), mat("#e3b45a", { metalness: 0.7, roughness: 0.3 }), { p: [PED.x, PED.y, PED.z], s: 0.95, r: [Math.PI / 2, 0, 0], parent: g });
  // a short candy-striped belt with golden rails, coming in from the right
  const beltTex = stripesTexture("#c42a33", "#fff6e4", 8).clone();
  beltTex.wrapS = THREE.RepeatWrapping;
  beltTex.repeat.set(4, 1);
  beltTex.needsUpdate = true;
  const belt = group(g, { p: [PED.x + 4.0, PED.y - 0.1, PED.z], r: [0, 0.12, 0] });
  mesh(G.box(), new THREE.MeshStandardMaterial({ map: beltTex, roughness: 0.6 }), { s: [6, 0.2, 1.1], parent: belt, receive: true });
  for (const z of [-0.6, 0.6]) mesh(G.box(), mat("#e3b45a", { metalness: 0.6, roughness: 0.3 }), { p: [0, 0.08, z], s: [6.1, 0.18, 0.12], parent: belt });
  for (const x of [-2.6, 2.6]) mesh(G.cyl(10), ironM, { p: [x, -(PED.y - 0.1) / 2, 0], s: [0.14, PED.y - 0.1, 0.14], parent: belt });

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
  const sack = group(sl.tilt, { p: [-0.72, 1.58, -0.55] });
  const sackIn = group(sack);
  // Santa's big sack: deep red velvet, a gold rope, presents peeking out
  mesh(lathe([[0.05, 0], [0.75, 0.06], [1.0, 0.45], [1.02, 0.95], [0.8, 1.35], [0.45, 1.55], [0.32, 1.62], [0.46, 1.85], [0.6, 2.0], [0.5, 2.05]], 28), mat("#9e1f2c", { roughness: 0.85, rim: 0.6 }), { parent: sackIn, receive: true });
  mesh(G.torus(0.22, Math.PI * 2, 18), mat("#e3b45a", { metalness: 0.6, roughness: 0.35 }), { p: [0, 1.6, 0], s: 0.36, r: [Math.PI / 2, 0, 0], parent: sackIn });
  for (const [x, z, c, r] of [[-0.18, 0.05, "#2c6248", 0.3], [0.2, -0.08, "#e3b45a", -0.4]]) mesh(roundedBox(0.36, 0.36, 0.36, 0.05), mat(c, { roughness: 0.5 }), { p: [x, 2.05, z], r: [0.2, r, r], parent: sackIn });
  mesh(G.sphere(10), mat("#f6f0e0", { roughness: 0.9 }), { p: [0.55, 1.75, 0.3], s: 0.09, parent: sackIn, shadow: false });
  const santa = createSanta();
  santa.group.position.set(0, 1.35, -2.1);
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
    const a = new THREE.Vector3(s * 1.35, 1.9, -3.3), b = new THREE.Vector3(s * 1.7, 1.5, -5.8);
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
  host.group.position.set(-5.4, 0, -1.2);
  host.group.rotation.y = 0.55;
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
    p.position.set(PED.x + 7, PED.y + half, PED.z);
    g.add(p);
    offered = p;
    task.finally(() => {
      if (offered === p) p.position.set(PED.x, PED.y + half, PED.z);
    });
    env.sfx("whoosh");
    await task.tween(900, (kk) => {
      p.position.x = PED.x + 7 - 7 * kk;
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
    const land = new THREE.Vector3(pile.x + s * 0.3 + (Math.random() - 0.5), e.size * 0.42 + 0.1, pile.z + (Math.random() - 0.5) * 1.5);
    task.finally(() => {
      if (!spilled.has(p)) return;
      p.position.copy(land);
      p.rotation.set(0.3, 0.4, s * 0.5);
    });
    env.sfx("slide");
    await arc(task, p, land, 0.8, 900, ease.in, [0.3, 0.4, s * 2.5]);
    env.sfx("puff");
    env.fx.puff(stage.world(land.x, 0.3, land.z), { count: 10, size: 0.4, rise: 0.8, spread: 1.4, life: 1 });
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
