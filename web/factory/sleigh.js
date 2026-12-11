// Loading the sleigh with Comète: presents of size 1, 2 or 3 go left or right, the sleigh
// leans, a present may slide off into the snow; then the reindeer are harnessed.
// The sleigh, its reindeer and Santa are shared with the flight (env.shared.sleigh).

import * as THREE from "three";
import { makeStage } from "./rail.js";
import { mat, mesh, group, G, clamp, lathe, contactShadow, roundedBox } from "./mats.js";
import { buildSleigh, buildReindeer, buildPresent, buildBaubles, buildGarland, hangingSign, bow, ribbonBox, candyCane, firGeometry } from "./props.js";
import { dotsTexture, stripesTexture, canvasTexture } from "./textures.js";
import { createComete, createSanta } from "./hosts.js";
import { ease } from "./tasks.js";
import { arc, walk, pulser, drop } from "./kit.js";

export const SLEIGH_HOME = new THREE.Vector3(0, 0, -1);
const PED = new THREE.Vector3(3.9, 1.0, -3.4);
const WALL_Z = -8.8; // the inside face of the back wall, in the stage frame
const ARCH = { hw: 6.2, rise: 5.2 }; // the doorway (BACKDOOR in building.js)

export function buildSleighScene(env) {
  const { world, picks, T } = env;
  // a three-quarter view, low and close: the sleigh fills the middle of the frame, the open
  // doorway and the night behind it; the pedestal and the belt on the right, above the buttons
  const stage = makeStage(world.scene, "sleigh", [0, 0, -31], 0, [3.4, 3.9, 8.4], [0.4, 2.0, -2.4]);
  const g = stage.group;

  // ---- the open doorway onto the night ----------------------------------------------------------
  const stoneM = mat("#9a959e", { roughness: 0.9 });
  const keyM = mat("#b8222b", { roughness: 0.5 });
  {
    // a stone arch on the inside face: jambs and voussoirs
    const ring = new THREE.Shape();
    const R0 = ARCH.hw, R1 = ARCH.hw + 0.9;
    ring.absarc(0, 0, R1, 0, Math.PI, false);
    ring.lineTo(-R0, 0);
    ring.absarc(0, 0, R0, Math.PI, 0, true);
    ring.lineTo(R1, 0);
    const archGeo = new THREE.ExtrudeGeometry(ring, { depth: 0.5, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.06, bevelSegments: 2, curveSegments: 32 });
    mesh(archGeo, stoneM, { p: [0, ARCH.rise, WALL_Z - 0.1], parent: g, receive: true });
    for (const sx of [-1, 1]) mesh(roundedBox(0.9, ARCH.rise, 0.6, 0.06), stoneM, { p: [sx * (ARCH.hw + 0.45), ARCH.rise / 2, WALL_Z + 0.15], parent: g, receive: true });
    mesh(roundedBox(0.8, 1.1, 0.7, 0.08), keyM, { p: [0, ARCH.rise + ARCH.hw + 0.45, WALL_Z + 0.2], parent: g });
    mesh(G.torus(0.3, Math.PI * 2, 20), mat("#2a6a42", { roughness: 0.8 }), { p: [0, ARCH.rise + ARCH.hw - 0.6, WALL_Z + 0.5], s: 0.55, parent: g, shadow: false });
    bow("#c42a33", 0.5, g, [0, ARCH.rise + ARCH.hw - 1.05, WALL_Z + 0.62]);
  }
  // the yard behind the doorway: moonlit snow, firs, falling flakes, and a painted night beyond
  const yard = group(g, { name: "yard" });
  const yardSnow = mat("#cfdcf6", { roughness: 0.9, emissive: "#4a62a0", emissiveIntensity: 0.3 });
  mesh(G.plane(), yardSnow, { p: [0, 0.06, WALL_Z - 6], s: [30, 12, 1], r: [-Math.PI / 2, 0, 0], parent: yard, shadow: false, receive: true });
  const night = canvasTexture(1024, 512, (c, w, h) => {
    const sky = c.createLinearGradient(0, 0, 0, h * 0.72);
    sky.addColorStop(0, "#0a1236");
    sky.addColorStop(1, "#24407e");
    c.fillStyle = sky;
    c.fillRect(0, 0, w, h);
    let seed = 5;
    const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    c.fillStyle = "#fff6dc";
    for (let i = 0; i < 160; i++) c.fillRect(r() * w, r() * h * 0.6, 1.5, 1.5);
    // a moon glow, low on the right
    const mg = c.createRadialGradient(w * 0.78, h * 0.2, 0, w * 0.78, h * 0.2, 120);
    mg.addColorStop(0, "rgba(220,230,255,0.9)");
    mg.addColorStop(0.18, "rgba(200,215,255,0.5)");
    mg.addColorStop(1, "rgba(160,180,255,0)");
    c.fillStyle = mg;
    c.fillRect(0, 0, w, h);
    // far hills, then fir silhouettes, then the snow
    c.fillStyle = "#3a4f86";
    c.beginPath();
    c.moveTo(0, h * 0.7);
    for (let x = 0; x <= w; x += 16) c.lineTo(x, h * 0.62 + Math.sin(x * 0.006) * 22 + Math.sin(x * 0.017) * 8);
    c.lineTo(w, h);
    c.lineTo(0, h);
    c.fill();
    c.fillStyle = "#16244a";
    for (let i = 0; i < 26; i++) {
      const x = r() * w, b = h * (0.7 + r() * 0.06), ht = 50 + r() * 70, wd = ht * 0.42;
      c.beginPath();
      c.moveTo(x, b - ht);
      c.lineTo(x + wd / 2, b);
      c.lineTo(x - wd / 2, b);
      c.fill();
    }
    c.fillStyle = "#c8d6f4";
    c.fillRect(0, h * 0.74, w, h * 0.26);
    // a few warm windows far away
    c.fillStyle = "#ffcf7a";
    for (let i = 0; i < 6; i++) c.fillRect(r() * w, h * (0.7 + r() * 0.04), 5, 4);
  });
  mesh(G.plane(), new THREE.MeshBasicMaterial({ map: night, fog: false }), { p: [0, 7.5, WALL_Z - 12], s: [40, 20, 1], parent: yard, shadow: false });
  const yardFirs = new THREE.InstancedMesh(firGeometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, emissive: "#18264a", emissiveIntensity: 0.5 }), 5);
  [[-9, -5.5, 1.1], [-5.5, -9, 0.9], [7.5, -6.5, 1.2], [3.5, -10, 0.8], [11, -9, 1.0]].forEach(([x, dz, sc], i) => {
    const d = new THREE.Object3D();
    d.position.set(x, 0, WALL_Z + dz);
    d.scale.setScalar(sc);
    d.updateMatrix();
    yardFirs.setMatrixAt(i, d.matrix);
  });
  yard.add(yardFirs);
  // the flakes falling outside
  const NFLAKE = 260;
  const flakePos = new Float32Array(NFLAKE * 3);
  for (let i = 0; i < NFLAKE; i++) flakePos.set([(Math.random() - 0.5) * 22, Math.random() * 13, WALL_Z - 0.6 - Math.random() * 10], i * 3);
  const flakeGeo = new THREE.BufferGeometry();
  flakeGeo.setAttribute("position", new THREE.BufferAttribute(flakePos, 3));
  const flakes = new THREE.Points(flakeGeo, new THREE.PointsMaterial({ color: "#f4f8ff", size: 0.09, transparent: true, opacity: 0.9, depthWrite: false, fog: false }));
  yard.add(flakes);
  // a thin, low drift on the threshold, in the shade of the arch
  const driftM = mat("#dfe7f7", { roughness: 0.85 });
  for (let i = 0; i < 9; i++) {
    const x = -5.4 + i * 1.35;
    mesh(G.sphere(18), driftM, { p: [x, 0, WALL_Z + 0.25 - (i % 2) * 0.25], s: [1.05, 0.2 + (i % 3) * 0.06, 0.8], parent: g, receive: true, shadow: false });
  }
  contactShadow(g, 13, 2.4, 0.3).position.set(0, 0.015, WALL_Z + 0.4);
  // where a present lands when it slides off: in the snow at the threshold, left or right
  const piles = { left: new THREE.Vector3(-4.2, 0, WALL_Z + 0.3), right: new THREE.Vector3(4.2, 0, WALL_Z + 0.3) };
  // the night light from the doorway: a cool rim on the sleigh
  const moonIn = new THREE.SpotLight("#86a6ff", 110, 30, 0.75, 0.8, 1.2);
  moonIn.position.set(0, 7.5, WALL_Z - 2.5);
  moonIn.target.position.set(0, 1.5, 0);
  g.add(moonIn, moonIn.target);

  // ---- the runway to the door: dark planks, candy-cane posts with small lanterns ---------------
  mesh(roundedBox(4.6, 0.08, 7.4, 0.03), mat("#4a2e20", { roughness: 0.8 }), { p: [0, 0.04, -5.0], parent: g, receive: true, shadow: false });
  const glass = mat("#ffe7b0", { emissive: "#ffb24a", emissiveIntensity: 2.4, roughness: 0.3 });
  for (const z of [-4.6, -7.4]) for (const sx of [-1, 1]) {
    const cane = candyCane(1.6);
    cane.position.set(sx * 2.6, 0, z);
    cane.rotation.y = sx > 0 ? Math.PI : 0;
    g.add(cane);
    mesh(G.box(), glass, { p: [sx * 2.6 - sx * 0.48, 1.38, z], s: [0.18, 0.24, 0.18], parent: g, shadow: false });
  }

  // ---- crates and sacks along the walls, a pile of presents waiting at the end of the belt ------
  const crateM = mat("#9a6a40", { roughness: 0.85 }), slat = mat("#7a5030", { roughness: 0.85 });
  const ironM = mat("#2b2522", { metalness: 0.45, roughness: 0.5 });
  const crate = (x, y, z, sz, r = 0) => {
    const c = group(g, { p: [x, y + sz / 2, z], r: [0, r, 0] });
    mesh(roundedBox(sz, sz, sz, 0.06), crateM, { parent: c, receive: true });
    for (const yy of [-0.28, 0.28]) mesh(G.box(), slat, { p: [0, yy * sz, sz / 2 + 0.01], s: [sz * 0.94, sz * 0.12, 0.03], parent: c, shadow: false });
    mesh(G.box(), slat, { p: [0, 0, sz / 2 + 0.015], s: [sz * 0.12, sz * 0.94, 0.03], r: [0, 0, 0.78], parent: c, shadow: false });
  };
  crate(-9.2, 0, -6.2, 1.5, 0.2);
  crate(-8.0, 0, -7.4, 1.3, -0.1);
  crate(-8.9, 1.5, -6.4, 1.1, 0.5);
  const burlap = mat("#b8915e", { roughness: 0.95 });
  const sackGeo = lathe([[0.05, 0], [0.8, 0.12], [1.02, 0.7], [0.92, 1.35], [0.5, 1.8], [0.32, 1.95], [0.42, 2.2], [0.3, 2.3]], 18);
  for (const [x, z, sc, r] of [[-10.4, -4.6, 0.8, 0.4], [-10.0, -3.2, 0.7, -0.3]]) {
    const sk = group(g, { p: [x, 0, z], s: sc, r: [0, r, 0.06] });
    mesh(sackGeo, burlap, { parent: sk, receive: true });
    mesh(G.torus(0.3, Math.PI * 2, 14), mat("#7a5532", { roughness: 0.9 }), { p: [0, 1.92, 0], s: 0.36, r: [Math.PI / 2, 0, 0], parent: sk });
  }
  const waiting = [["#c42a33", 1.0], ["#2c6248", 0.85], ["#e3b45a", 0.8], ["#4a5f8a", 0.95], ["#c42a33", 0.7], ["#f2e2c8", 0.75]];
  waiting.forEach(([c, sz], i) => {
    const x = 10.6 + (i % 3) * 1.1, y = i < 3 ? 0 : 1.0, z = PED.z - 1.3 + (i % 2) * 0.4;
    const b = group(g, { p: [x, y + sz / 2, z], r: [0, i * 0.5, 0] });
    mesh(roundedBox(sz, sz, sz, 0.06), mat(c, { roughness: 0.55 }), { parent: b, receive: true });
    ribbonBox(b, sz, sz, sz, c === "#e3b45a" || c === "#f2e2c8" ? "#c42a33" : "#e3b45a", sz * 0.5);
  });
  contactShadow(g, 4.2, 2.4, 0.35).position.set(11.6, 0.01, PED.z - 1.1);
  buildBaubles(g, [[-8, 10, -5, 0, 0.6], [-5, 11, -7, 2, 0.6], [6, 10, -4, 1, 0.55], [9, 11, -6, 0, 0.6]], 14.3);
  // the sign hangs from the top of the arch
  hangingSign(g, T("decorSleigh", "Traîneau"), { p: [0, 9.6, WALL_Z + 0.9], w: 3.4, top: ARCH.rise + ARCH.hw });
  buildGarland(g, [-15, 9.2, WALL_Z + 0.2], [-7.6, 9.2, WALL_Z + 0.2], 0.9, 9);
  buildGarland(g, [7.6, 9.2, WALL_Z + 0.2], [15, 9.2, WALL_Z + 0.2], 0.9, 9);

  // ---- the pedestal where presents arrive, and its belt coming in from the right -----------------
  const wood = mat("#6b4129", { roughness: 0.7 });
  contactShadow(g, 2.6, 2.6, 0.45).position.set(PED.x, 0.01, PED.z);
  mesh(lathe([[0, 0], [1.0, 0], [1.0, 0.12], [0.75, 0.22], [0.7, PED.y - 0.12], [0.95, PED.y - 0.08], [0.95, PED.y], [0, PED.y]], 32), wood, { p: [PED.x, 0, PED.z], parent: g, receive: true });
  mesh(G.torus(0.06, Math.PI * 2, 32), mat("#e3b45a", { metalness: 0.7, roughness: 0.3 }), { p: [PED.x, PED.y, PED.z], s: 0.95, r: [Math.PI / 2, 0, 0], parent: g });
  const beltTex = stripesTexture("#c42a33", "#fff6e4", 8).clone();
  beltTex.wrapS = THREE.RepeatWrapping;
  beltTex.repeat.set(4, 1);
  beltTex.needsUpdate = true;
  const belt = group(g, { p: [PED.x + 3.9, PED.y - 0.1, PED.z] });
  mesh(G.box(), new THREE.MeshStandardMaterial({ map: beltTex, roughness: 0.6 }), { s: [6, 0.2, 1.1], parent: belt, receive: true });
  for (const z of [-0.6, 0.6]) mesh(G.box(), mat("#e3b45a", { metalness: 0.6, roughness: 0.3 }), { p: [0, 0.08, z], s: [6.1, 0.18, 0.12], parent: belt });
  for (const x of [-2.6, 2.6]) mesh(G.cyl(10), ironM, { p: [x, -(PED.y - 0.1) / 2, 0], s: [0.14, PED.y - 0.1, 0.14], parent: belt });
  contactShadow(g, 6.6, 1.8, 0.3).position.set(PED.x + 3.9, 0.01, PED.z);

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
  const reinM = mat("#e5343a");
  const reins = [-1, 1].map(() => {
    const m = mesh(G.cyl(6), reinM, { parent: sl.group, shadow: false });
    m.visible = false;
    return m;
  });
  const bells = [-1, 1].map(() => {
    const b = mesh(G.sphere(10), mat("#ffd21e", { metalness: 0.6, roughness: 0.3 }), { s: 0.14, parent: sl.group, shadow: false });
    b.visible = false;
    return b;
  });
  // the reins run from the dash to each reindeer's harness, wherever the reindeer is
  const ra = new THREE.Vector3(), rb = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  function aimReins() {
    reins.forEach((m, i) => {
      const s = i ? 1 : -1, d = deer[i].group.position;
      ra.set(s * 1.35, 1.9, -3.3);
      rb.set(d.x, d.y + 1.5, d.z + 0.6);
      m.position.copy(ra).lerp(rb, 0.5);
      m.scale.set(0.04, ra.distanceTo(rb), 0.04);
      m.quaternion.setFromUnitVectors(up, rb.sub(ra).normalize());
      bells[i].position.set(d.x, d.y + 1.6, d.z + 1.0);
    });
  }
  let harnessed = false;
  let gen = 0;
  function setHarness(on) {
    harnessed = on;
    deer.forEach((d) => (d.group.visible = on));
    reins.forEach((r) => (r.visible = on));
    bells.forEach((b) => (b.visible = on));
    if (on) deer.forEach((d, i) => {
      d.group.position.set(i ? 1.7 : -1.7, 0, -6.4);
      d.group.rotation.y = Math.PI;
    });
    aimReins();
  }

  // Comète
  const host = createComete();
  // Comète stands by the belt, beyond the pedestal, and watches the sleigh
  host.group.position.set(6.4, 0, -7.0);
  host.group.rotation.y = -0.95;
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
    // the team trots in from the snowy yard, through the doorway, and turns round in front of the sleigh
    const myGen = gen;
    task.finally(() => {
      if (myGen === gen) {
        setHarness(true);
        deer.forEach((d) => (d.group.rotation.y = Math.PI));
      }
    });
    env.sfx("bells");
    await task.tween(1700, (kk, raw) => {
      const walk = Math.min(1, raw / 0.7), turn = clamp((raw - 0.6) / 0.4, 0, 1);
      const w = 1 - (1 - walk) * (1 - walk), tt = turn * turn * (3 - 2 * turn);
      deer.forEach((d, i) => {
        const s = i ? 1 : -1;
        d.group.position.set(s * (1.7 + 1.3 * (1 - w)), Math.abs(Math.sin(raw * Math.PI * 7)) * 0.15 * (1 - turn), -6.4 - 9 * (1 - w));
        d.group.rotation.y = s * Math.PI * tt;
        d.legs.forEach((l, j) => (l.rotation.x = Math.sin(raw * 30 + j * 1.6) * 0.45 * (1 - turn)));
      });
      aimReins();
    });
    deer.forEach((d) => {
      d.legs.forEach((l) => (l.rotation.x = 0));
      d.group.position.y = 0;
      d.group.rotation.y = Math.PI;
    });
    aimReins();
    env.sfx("bells");
    env.fx.sparkle(stage.world(0, 2.5, -5.6), { count: 70, colors: ["#ffd21e", "#fff6c8"], speed: 4, radius: 1.5, life: 1.4 });
    await task.wait(400);
  }

  // ---- the duck hides in the sack ----------------------------------------------------------------
  const duckSpot = { x: -3.5, z: 1.2, yaw: 1.2 };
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

  env.shared.sleigh = { sl, stage, santa, deer, sack, yard, setHarness, aimReins, get harnessed() { return harnessed; } };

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
      yard.visible = world.inside > 0.5;
      if (yard.visible) {
        const a = flakeGeo.attributes.position;
        for (let i = 0; i < NFLAKE; i++) {
          let y = a.getY(i) - dt * (0.9 + (i % 5) * 0.15);
          if (y < 0) y += 13;
          a.setY(i, y);
          a.setX(i, a.getX(i) + Math.sin(t + i) * dt * 0.15);
        }
        a.needsUpdate = true;
      }
      for (const p of flagPulse.values()) p.update(dt);
      for (const f of sl.flags) f.children[1].rotation.y = Math.sin(t * 2 + f.position.x) * 0.15;
    },
    methods: { sleighOffer, sleighLoad, sleighSpill, sleighReady },
    gags: { hide_in_sack: hideInSack },
  };
}
