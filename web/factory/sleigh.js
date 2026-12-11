// Loading the sleigh with Comète: the crane. A present of size 1, 2 or 3 swings from Comète's
// candy-striped crane above the sleigh; Go drops it on the pile, which grows and wobbles like a
// tower of presents; a present may slide off into a snow drift; then the pile is roped and the
// reindeer are harnessed.
// The sleigh, its reindeer and Santa are shared with the flight (env.shared.sleigh).

import * as THREE from "three";
import { makeStage } from "./rail.js";
import { mat, mesh, group, G, clamp, lathe, contactShadow, roundedBox } from "./mats.js";
import { buildSleigh, buildReindeer, buildPresent, buildBaubles, buildGarland, hangingSign, bow, ribbonBox, candyCane, firGeometry } from "./props.js";
import { dotsTexture, stripesTexture, canvasTexture } from "./textures.js";
import { createComete, createSanta } from "./hosts.js";
import { ease } from "./tasks.js";
import { arc, walk, drop, turnTo } from "./kit.js";

export const SLEIGH_HOME = new THREE.Vector3(0, 0, -1);
const PED = new THREE.Vector3(3.9, 1.0, -3.4);
const WALL_Z = -8.8; // the inside face of the back wall, in the stage frame
const ARCH = { hw: 6.2, rise: 5.2 }; // the doorway (BACKDOOR in building.js)

export function buildSleighScene(env) {
  const { world, picks, T } = env;
  // a three-quarter view, low and close: the sleigh fills the middle of the frame, the open
  // doorway and the night behind it; the pedestal and the belt on the right, above the buttons
  const stage = makeStage(world.scene, "sleigh", [0, 0, -31], 0, [2.0, 7.2, 12.2], [0.7, 3.0, -1.0]);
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
  // the crane game needs no flags and no balance level: Go drops the present
  for (const f of sl.flags) f.visible = false;
  sl.level.visible = false;
  const pickables = [];
  // the sack (where the duck hides) and Santa (seen in the flight), in front of the pile
  const sack = group(sl.tilt, { p: [-0.8, 1.58, -0.62], s: 0.85 });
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

  // ---- Comète at the controls of her candy-striped crane ----------------------------------------------
  const host = createComete();
  host.group.position.set(6.0, 0, 1.7);
  host.group.rotation.y = -1.05;
  host.group.scale.setScalar(1.1);
  g.add(host.group);
  const POST = { p: host.group.position.clone(), yaw: host.group.rotation.y };

  // the pile stands in the back of the sleigh; the crane swings the presents above it
  const PILE = new THREE.Vector3(0, 1.58, 1.0); // in the sleigh's frame (sl.tilt)
  const PILE_STAGE = new THREE.Vector3(SLEIGH_HOME.x + PILE.x, SLEIGH_HOME.y + PILE.y, SLEIGH_HOME.z + PILE.z);
  const SWING = 2.3; // half the swing, in units: offset ±1
  const ROPE = 2.5;
  const MAST = new THREE.Vector3(4.7, 0, PILE_STAGE.z);
  const caneTex = (rep) => {
    const t = stripesTexture("#e5343a", "#fffaf0", 10).clone();
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(1, rep);
    t.rotation = 0.5;
    t.needsUpdate = true;
    // matte: the moonlight from the doorway grazes the mast, and a glossy edge would bloom into a bar of light
    return new THREE.MeshLambertMaterial({ map: t, color: "#d8d0c8" });
  };
  const crane = group(g, { name: "crane" });
  const goldM = mat("#e3b45a", { metalness: 0.65, roughness: 0.3 });
  contactShadow(crane, 2.6, 2.6, 0.5).position.set(MAST.x, 0.02, MAST.z);
  mesh(roundedBox(1.7, 0.5, 1.7, 0.12), mat("#2c6248", { roughness: 0.55 }), { p: [MAST.x, 0.25, MAST.z], parent: crane, receive: true });
  mesh(G.torus(0.08, Math.PI * 2, 32), goldM, { p: [MAST.x, 0.5, MAST.z], s: 0.62, r: [Math.PI / 2, 0, 0], parent: crane, shadow: false });
  const MAST_LOW = 5.0;
  mesh(G.cyl(16), caneTex(6), { p: [MAST.x, MAST_LOW / 2 + 0.4, MAST.z], s: [0.26, MAST_LOW, 0.26], parent: crane });
  // the upper part slides up as the pile grows
  const upper = group(crane, { p: [MAST.x, 0, MAST.z] });
  const upperMast = mesh(G.cyl(16), caneTex(3), { s: [0.2, 1, 0.2], parent: upper });
  const head = group(crane, { p: [MAST.x, 7, MAST.z] });
  const JIB_L = MAST.x + 0.8; // to just past the pile
  const jibM = caneTex(1);
  jibM.map.repeat.set(1, 8);
  mesh(G.box(), [jibM, jibM, jibM, jibM, jibM, jibM], { p: [-JIB_L / 2 + 0.3, 0, 0], s: [JIB_L + 0.6, 0.3, 0.3], parent: head });
  mesh(roundedBox(0.7, 0.7, 0.7, 0.1), mat("#e5343a", { roughness: 0.5 }), { p: [0, 0.15, 0], parent: head });
  mesh(G.sphere(12), goldM, { p: [0, 0.62, 0], s: 0.16, parent: head, shadow: false });
  // a present as counterweight, on the short arm
  const cw = group(head, { p: [1.15, -0.1, 0] });
  mesh(G.box(), mat("#2c6248", { roughness: 0.5 }), { s: [0.9, 0.9, 0.9], parent: cw });
  ribbonBox(cw, 0.9, 0.9, 0.9, "#e3b45a", 0.5);
  mesh(G.box(), jibM, { p: [0.6, 0, 0], s: [1.2, 0.26, 0.26], parent: head });
  // the trolley, its rope and the hook
  const trolley = group(head, { p: [-MAST.x, -0.28, 0] });
  mesh(roundedBox(0.5, 0.26, 0.42, 0.06), goldM, { parent: trolley });
  for (const s of [-1, 1]) mesh(G.cyl(10), mat("#2b2522"), { p: [s * 0.16, 0.16, 0], s: [0.08, 0.46, 0.08], r: [Math.PI / 2, 0, 0], parent: trolley, shadow: false });
  const swingG = group(trolley, { p: [0, -0.12, 0] }); // turns with the pendulum
  const ropeM = mesh(G.cyl(6), mat("#f6ecd8", { roughness: 0.8 }), { p: [0, -ROPE / 2, 0], s: [0.035, ROPE, 0.035], parent: swingG, shadow: false });
  void ropeM;
  const hook = group(swingG, { p: [0, -ROPE, 0] });
  mesh(G.torus(0.25, Math.PI * 1.3, 16), goldM, { p: [0, -0.1, 0], s: 0.16, r: [0, 0, -Math.PI * 0.15], parent: hook, shadow: false });
  const holdAt = group(hook, { p: [0, -0.22, 0] }); // where a present hangs
  // Comète's control box, a big red button
  const ctrl = group(crane, { p: [MAST.x + 0.65, 0, MAST.z + 1.05], r: [0, -0.6, 0] });
  mesh(roundedBox(0.6, 1.0, 0.45, 0.08), mat("#2c6248", { roughness: 0.55 }), { p: [0, 0.5, 0], parent: ctrl });
  const button = mesh(G.cyl(16), mat("#e5343a", { emissive: "#a01020", emissiveIntensity: 0.5 }), { p: [0, 1.04, 0.05], s: [0.14, 0.08, 0.14], parent: ctrl, shadow: false });
  // the aim: a golden ring on top of the pile, the shadow of the present and a dotted line
  const ring = mesh(G.torus(0.12, Math.PI * 2, 40), mat("#ffd21e", { emissive: "#ffb000", emissiveIntensity: 0.8, transparent: true, opacity: 0.9 }), { s: 0.5, r: [Math.PI / 2, 0, 0], parent: g, shadow: false });
  const shadowM = new THREE.MeshBasicMaterial({ color: "#1a0e10", transparent: true, opacity: 0.4, depthWrite: false });
  const shadow = mesh(G.circle(32), shadowM, { r: [-Math.PI / 2, 0, 0], parent: g, shadow: false });
  shadow.renderOrder = 2;
  const NDOT = 14;
  const dots = new THREE.InstancedMesh(G.sphere(6), new THREE.MeshBasicMaterial({ color: "#fff6c8", transparent: true, opacity: 0.85 }), NDOT);
  dots.frustumCulled = false;
  g.add(dots);
  const aimOn = (on) => (ring.visible = shadow.visible = dots.visible = on);
  aimOn(false);
  // two low wooden boxes full of fresh snow beside the sleigh, where a slipping present lands softly
  const DRIFT = { left: new THREE.Vector3(-3.1, 0, PILE_STAGE.z + 0.4), right: new THREE.Vector3(3.0, 0, PILE_STAGE.z + 1.9) };
  const SNOW_TOP = 0.5; // the snow surface in the box
  const boxSnow = mat("#dfe6f4", { roughness: 0.9 });
  const BOX = { w: 2.3, d: 1.7, h: 0.46, t: 0.14 };
  for (const [side, d] of Object.entries(DRIFT)) {
    const box = group(g, { p: [d.x, 0, d.z], r: [0, side === "left" ? 0.18 : -0.22, 0] });
    contactShadow(box, BOX.w + 0.6, BOX.d + 0.6, 0.35);
    for (const [x, z, w, dd] of [[0, BOX.d / 2 - BOX.t / 2, BOX.w, BOX.t], [0, -BOX.d / 2 + BOX.t / 2, BOX.w, BOX.t], [BOX.w / 2 - BOX.t / 2, 0, BOX.t, BOX.d], [-BOX.w / 2 + BOX.t / 2, 0, BOX.t, BOX.d]]) {
      mesh(roundedBox(w, BOX.h, dd, 0.04), crateM, { p: [x, BOX.h / 2, z], parent: box, receive: true });
    }
    for (const x of [-1, 1]) mesh(G.box(), slat, { p: [x * BOX.w * 0.28, BOX.h / 2, BOX.d / 2 + 0.01], s: [0.1, BOX.h * 0.9, 0.03], parent: box, shadow: false });
    // the snow: a flat bed level with the rim, and soft lumps above it
    mesh(G.box(), boxSnow, { p: [0, SNOW_TOP - 0.06, 0], s: [BOX.w - BOX.t * 2, 0.12, BOX.d - BOX.t * 2], parent: box, receive: true, shadow: false });
    for (const [x, z, r, h] of [[-0.35, 0.05, 0.62, 0.24], [0.42, -0.12, 0.55, 0.2], [0.05, 0.3, 0.45, 0.15], [-0.6, -0.35, 0.36, 0.13], [0.7, 0.35, 0.32, 0.12]]) {
      mesh(G.sphere(18), boxSnow, { p: [x, SNOW_TOP - 0.04, z], s: [r, h, r * 0.85], parent: box, receive: true, shadow: false });
    }
  }

  // ---- the pile: a chain of presents, each one standing on the one below ------------------------------
  const pileRoot = group(sl.tilt, { p: PILE.toArray(), name: "pile" });
  const pile = []; // { joint, present, size, x }
  let pileH = 0;
  let lean = 0, leanTo = 0, swayAmp = 0, swayT = 0;
  const LEAN_K = 0.06;
  let k = 0; // present counter, for the colours
  const SIZE_K = 1.15;
  function newPresent(size) {
    const s = [1, 2, 3].includes(Number(size)) ? Number(size) : 2;
    const p = buildPresent(s, k++, dotsTexture);
    p.scale.setScalar(SIZE_K);
    p.userData.size *= SIZE_K;
    return p;
  }
  // the top of the pile, in the stage frame
  const tmpV = new THREE.Vector3();
  function pileTop(v = tmpV) {
    const last = pile[pile.length - 1];
    if (!last) return v.copy(PILE_STAGE);
    last.joint.localToWorld(v.set(last.x, last.size, 0));
    return g.worldToLocal(v);
  }
  function addToPile(p, x) {
    const below = pile[pile.length - 1];
    const joint = group(below ? below.joint : pileRoot, { p: below ? [below.x, below.size, 0] : [0, 0, 0] });
    joint.add(p);
    p.position.set(x, p.userData.size / 2, 0);
    p.rotation.set(0, (k % 3) * 0.18 - 0.18, 0);
    const e = { joint, present: p, size: p.userData.size, x };
    pile.push(e);
    pileH += e.size;
    return e;
  }

  function clearPile() {
    for (const e of pile) drop(e.joint);
    pile.length = 0;
    pileH = 0;
    lean = leanTo = swayAmp = 0;
  }

  // ---- the swinging present -------------------------------------------------------------------------
  let swing = null; // { present, size, L, A, t0, period, ramp }
  let falling = null; // { present, size, x, y, vy, offset, task }
  let jibY = 7.2, jibTo = 7.2;
  let trolleyX = -MAST.x; // in the head's frame: 0 at the mast
  function updateJib(dt) {
    const top = pileTop(new THREE.Vector3()).y;
    jibTo = Math.max(7.2, top + ROPE + 2.9);
    jibY += (jibTo - jibY) * Math.min(1, dt * 2.5);
    head.position.y = jibY;
    const lowTop = MAST_LOW + 0.4;
    upperMast.scale.y = Math.max(0.01, jibY - lowTop + 0.2);
    upperMast.position.y = lowTop + (jibY - lowTop) / 2;
    trolley.position.x = trolleyX;
  }
  function pendulum(now) {
    const s = swing;
    if (!s) return 0;
    const tt = (now - s.t0) / s.period;
    const r = Math.min(1, Math.max(0, (now - s.t0) / (s.period * 0.5)));
    return s.A * ease.inOut(r) * Math.sin(tt * Math.PI * 2);
  }
  function hangPresent(p) {
    holdAt.add(p);
    p.position.set(0, -p.userData.size / 2, 0);
    p.rotation.set(0, 0.3, 0);
  }

  async function sleighSwing(task, size, periodMs) {
    // a present still hanging or falling is put on the pile at once
    settle();
    const p = newPresent(size);
    const period = Math.max(600, Number(periodMs) || 2400);
    const L = ROPE + 0.22 + p.userData.size / 2;
    const A = Math.asin(Math.min(0.95, SWING / L));
    hangPresent(p);
    swing = { present: p, size: p.userData.size, L, A, t0: Infinity, period };
    const me = swing;
    task.finally(() => {
      if (swing !== me) return;
      trolleyX = -MAST.x + PILE_STAGE.x;
      if (!Number.isFinite(me.t0)) me.t0 = performance.now() - me.period * 0.5;
      me.present.scale.setScalar(SIZE_K);
      aimOn(true);
    });
    // the trolley brings the present from the mast, the hook swaying behind
    p.scale.setScalar(0.01);
    trolleyX = -0.4;
    env.sfx("pop");
    env.fx.sparkle(holdAt.getWorldPosition(new THREE.Vector3()), { count: 20, colors: ["#ffd21e", "#fff6c8"], speed: 2, life: 0.6 });
    await task.tween(260, (kk) => p.scale.setScalar(0.01 + kk * (SIZE_K - 0.01)), ease.outBack);
    env.sfx("slide");
    const x0 = trolleyX, x1 = -MAST.x + PILE_STAGE.x;
    await task.tween(700, (kk, raw) => {
      trolleyX = x0 + (x1 - x0) * kk;
      swingG.rotation.z = -Math.sin(raw * Math.PI) * 0.35;
    }, ease.inOut);
    swingG.rotation.z = 0;
    me.t0 = performance.now();
    aimOn(true);
    env.sfx("whoosh");
    await task.wait(period * 0.5);
  }

  // drops now: where is it, from -1 to 1
  function sleighDrop() {
    if (!swing) return { offset: 0 };
    const s = swing;
    swing = null;
    const th = pendulum(performance.now());
    const x = s.L * Math.sin(th);
    const offset = clamp(x / SWING, -1, 1);
    const p = s.present;
    // from the hook to the stage, where it is now
    g.attach(p);
    p.rotation.set(0, 0.3, 0);
    swingG.rotation.z = 0;
    aimOn(false);
    env.sfx("whoosh");
    // Comète presses the big red button with her nose
    const head = host.rig?.head;
    const h0 = head ? head.rotation.x : 0;
    env.tasks.run("sleigh:button", async (t) => {
      t.finally(() => {
        button.position.y = 1.04;
        if (head) head.rotation.x = h0;
      });
      await t.tween(300, (kk, raw) => {
        button.position.y = 1.04 - Math.sin(raw * Math.PI) * 0.05;
        if (head) head.rotation.x = h0 + Math.sin(raw * Math.PI) * 0.45;
      }, ease.linear);
    });
    falling = { present: p, size: s.size, offset, vy: 0, landed: false };
    // it falls on its own; sleighLand() takes over at once (or the default landing comes)
    const f = falling;
    env.tasks.run("sleigh:fall", async (t) => {
      f.task = t;
      await t.tween(1600, (kk, raw, dt) => {
        f.vy += 26 * dt;
        p.position.y -= f.vy * dt;
        const floor = Math.abs(p.position.x - PILE_STAGE.x) < 0.9 ? pileTop(new THREE.Vector3()).y + f.size / 2 : f.size / 2;
        if (p.position.y <= floor) {
          p.position.y = floor;
          t.abort();
        }
      }, ease.linear);
    }).then(() => {
      if (falling === f && !f.taken) {
        // nobody said how it landed: the swing decides
        const a = Math.abs(f.offset);
        env.tasks.run("scene:sleigh:sleighLand", (t) => sleighLand(t, a < 0.2 ? "perfect" : a < 0.75 ? "ok" : "slip", null));
      }
    });
    return { offset };
  }

  function settle() {
    // anything left hanging or falling goes on the pile straight away
    if (swing) {
      const p = swing.present;
      swing = null;
      aimOn(false);
      drop(p);
    }
    if (falling) {
      falling.task?.abort();
      const f = falling;
      falling = null;
      f.taken = true;
      if (f.present.parent === g) addToPile(f.present, 0);
    }
  }

  // the tower leans by `lean` and wobbles
  function kickSway(a) {
    swayAmp = Math.max(swayAmp * 0.5, a);
    swayT = 0;
  }

  async function sleighLand(task, kind, l) {
    const kindOk = ["perfect", "ok", "slip"].includes(kind) ? kind : "ok";
    if (l != null && Number.isFinite(Number(l))) leanTo = clamp(Number(l), -1, 1);
    const f = falling;
    if (!f) {
      kickSway(0.04);
      return task.wait(400);
    }
    falling = null;
    f.taken = true;
    f.task?.abort();
    const p = f.present;
    const size = f.size;
    if (kindOk === "slip") {
      const side = f.offset < 0 ? "left" : "right";
      const d = DRIFT[side];
      const land = new THREE.Vector3(d.x + (side === "left" ? -0.2 : 0.2), SNOW_TOP + size * 0.22, d.z + 0.2);
      task.finally(() => {
        p.position.copy(land);
        p.rotation.set(0.25, 0.5, side === "left" ? 0.4 : -0.4);
      });
      env.sfx("slide");
      kickSway(0.03);
      await arc(task, p, land, 0.9, 760, ease.in, [0.25, 1.2, side === "left" ? 2.5 : -2.5]);
      env.sfx("puff");
      env.fx.puff(stage.world(land.x, SNOW_TOP + 0.2, land.z), { count: 12, size: 0.45, rise: 1.1, spread: 1.5, life: 1.1 });
      env.fx.sparkle(stage.world(land.x, 0.8, land.z), { count: 16, colors: ["#ffffff", "#dfe9ff"], speed: 2, life: 0.8 });
      await task.wait(250);
      // Comète fetches it and puts it back on the belt
      env.tasks.run("sleigh:fetch", (t) => fetch(t, p, side));
      return;
    }
    // onto the pile: perfect squarely, ok where it fell
    const top = pileTop(new THREE.Vector3());
    const below = pile[pile.length - 1];
    const room = below ? (below.size + size) / 2 * 0.62 : 0.75;
    const relX = kindOk === "perfect" ? 0 : clamp(p.position.x - top.x, -room, room) || (f.offset < 0 ? -room * 0.5 : room * 0.5);
    const target = new THREE.Vector3(top.x + relX, top.y + size / 2, top.z);
    const from = p.position.clone();
    const ms = Math.max(120, Math.min(600, Math.sqrt(Math.max(0.01, from.y - target.y) / 13) * 1000));
    let added = null;
    task.finally(() => {
      if (!added) added = addToPile(p, relX);
    });
    await task.tween(ms, (kk) => {
      p.position.lerpVectors(from, target, kk);
    }, ease.in);
    added = addToPile(p, relX);
    // thunk!
    env.sfx("clunk");
    kickSway(kindOk === "perfect" ? 0.025 : 0.06);
    const w = p.getWorldPosition(new THREE.Vector3());
    if (kindOk === "perfect") {
      env.sfx("ding");
      env.fx.sparkle(w.clone().add(new THREE.Vector3(0, size / 2, 0)), { count: 50, colors: ["#ffd21e", "#fff6c8", "#ff8fc8"], speed: 3.5, life: 1.1 });
      env.fx.confetti(w.clone().add(new THREE.Vector3(0, size / 2, 0)), { count: 24, speed: 3.5, scale: 0.7 });
    } else env.fx.puff(w.clone().add(new THREE.Vector3(relX > 0 ? size / 2 : -size / 2, -size / 2, 0)), { count: 4, size: 0.25, rise: 0.5, life: 0.6 });
    await task.tween(360, (kk, raw) => {
      const sq = Math.sin(raw * Math.PI) * (1 - raw * 0.4) * 0.22;
      p.scale.set(SIZE_K * (1 + sq), SIZE_K * (1 - sq), SIZE_K * (1 + sq));
      p.position.y = size / 2 - sq * size * 0.5;
    }, ease.linear);
    p.scale.setScalar(SIZE_K);
    p.position.y = size / 2;
    await task.wait(300);
  }

  // Comète trots to the drift, takes the present on her back, trots back and puts it on the pedestal
  // by the belt: it will come again
  const FETCH = { left: [new THREE.Vector3(2.6, 0, 3.4), new THREE.Vector3(-1.0, 0, 3.6), new THREE.Vector3(-2.2, 0, 2.7)], right: [new THREE.Vector3(4.0, 0, 3.0)] };
  async function fetch(task, p, side) {
    const d = DRIFT[side];
    const legs = host.legs ?? [];
    const trot = (from, to) => task.tween(Math.max(200, (from.distanceTo(to) / 5.5) * 1000), (kk, raw) => {
      host.group.position.lerpVectors(from, to, kk);
      host.group.position.y = Math.abs(Math.sin(raw * Math.PI * 6)) * 0.12;
      legs.forEach((l, i) => (l.rotation.x = Math.sin(raw * 40 + i * 1.6) * 0.5));
    }, ease.inOut);
    const face = (to) => turnTo(task, host.group, Math.atan2(to.x - host.group.position.x, to.z - host.group.position.z), 200);
    fetched.add(p);
    task.finally(() => {
      host.group.position.copy(POST.p);
      host.group.rotation.set(0, POST.yaw, 0);
      legs.forEach((l) => (l.rotation.x = 0));
      drop(p);
      fetched.delete(p);
    });
    const path = FETCH[side];
    let from = POST.p.clone();
    for (const to of path) {
      await face(to);
      await trot(from, to);
      from = to.clone();
    }
    await face(d);
    // a nudge with the nose, and the present hops onto her back
    env.sfx("boing");
    host.group.attach(p);
    await arc(task, p, new THREE.Vector3(0, 1.9 + p.userData.size / 2.2, -0.15), 1.0, 420, ease.inOut);
    p.rotation.set(0, 0, 0);
    for (const to of [...path.slice(0, -1)].reverse().concat([POST.p.clone()])) {
      await face(to);
      await trot(from, to);
      from = to.clone();
    }
    await turnTo(task, host.group, POST.yaw, 250);
    g.attach(p);
    env.sfx("pop");
    await arc(task, p, new THREE.Vector3(PED.x, PED.y + p.userData.size / 2, PED.z), 1.6, 520, ease.inOut);
    env.fx.sparkle(stage.world(PED.x, PED.y + 0.8, PED.z), { count: 18, colors: ["#ffd21e", "#fff6c8"], speed: 2, life: 0.7 });
    await task.wait(500);
    await task.tween(240, (kk) => p.scale.setScalar(Math.max(0.001, SIZE_K * (1 - kk))), ease.in);
  }
  const fetched = new Set();

  async function sleighSpill(task) {
    settle();
    const e = pile.pop();
    if (!e) return task.wait(300);
    pileH -= e.size;
    const p = e.present;
    const side = (lean || leanTo || e.x) < 0 ? "left" : "right";
    const s = side === "left" ? -1 : 1;
    g.attach(p);
    drop(e.joint);
    const d = DRIFT[side];
    const land = new THREE.Vector3(d.x + s * 0.3, SNOW_TOP + e.size * 0.22, d.z - 0.2);
    spilled.add(p);
    task.finally(() => {
      p.position.copy(land);
      p.rotation.set(0.3, 0.4, -s * 0.5);
      leanTo = 0;
    });
    env.sfx("slide");
    // it slides off the top, then tumbles softly into the snow
    const from = p.position.clone();
    await task.tween(380, (kk) => {
      p.position.x = from.x + s * kk * 0.7;
      p.rotation.z = -s * kk * 0.5;
    }, ease.in);
    leanTo = 0;
    kickSway(0.05);
    await arc(task, p, land, 0.6, 760, ease.in, [0.3, 0.4, -s * 2.2]);
    env.sfx("puff");
    env.fx.puff(stage.world(land.x, SNOW_TOP + 0.2, land.z), { count: 10, size: 0.4, rise: 0.8, spread: 1.4, life: 1 });
    await task.wait(500);
  }
  const spilled = new Set();

  // the pile is roped, the reindeer harnessed, bells
  let rope = null;
  async function sleighReady(task) {
    settle();
    aimOn(false);
    if (rope) drop(rope);
    rope = null;
    const H = Math.max(0.4, pileH);
    if (pile.length) {
      const top = pile.reduce((y, e) => y + e.size, 0);
      const pts = [[-1.5, 0.15], [-0.8, top * 0.5], [-0.55, top + 0.05], [0, top + 0.12], [0.55, top + 0.05], [0.8, top * 0.5], [1.5, 0.15]].map(([x, y]) => new THREE.Vector3(x, y, 0));
      rope = group(pileRoot, { name: "rope" });
      const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 80, 0.06, 8);
      for (const z of [-0.25, 0.25]) mesh(geo, mat("#e5343a", { roughness: 0.6 }), { p: [0, 0, z], parent: rope, shadow: false });
      const total = geo.index.count;
      geo.setDrawRange(0, 0);
      env.sfx("paper");
      await task.tween(700, (kk) => geo.setDrawRange(0, Math.floor((total * kk) / 6) * 6), ease.inOut);
      geo.setDrawRange(0, Infinity);
      env.sfx("bow");
      bow("#ffd21e", 0.9, rope, [0, top + 0.25, 0.3]);
    }
    void H;
    leanTo = 0;
    kickSway(0.02);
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
      const walkK = Math.min(1, raw / 0.7), turn = clamp((raw - 0.6) / 0.4, 0, 1);
      const w = 1 - (1 - walkK) * (1 - walkK), tt = turn * turn * (3 - 2 * turn);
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

  // the camera eases back and up as the pile grows
  const camBase = { pos: stage.cam.pos.clone(), look: stage.cam.look.clone() };
  const camGoal = { pos: new THREE.Vector3(), look: new THREE.Vector3() };
  let camH = 0;
  const rideLive = () => [...env.tasks.live].some((t) => t.tag === "ride" || t.tag === "cam:back" || t.tag.startsWith("scene:flight"));
  function followCamera(dt) {
    if (env.current !== "sleigh" || rideLive()) {
      camH = pileH;
      return;
    }
    const target = pileH;
    if (Math.abs(target - camH) < 0.002 && camH === 0) return;
    camH += (target - camH) * Math.min(1, dt * 1.6);
    const h = camH;
    camGoal.pos.copy(stage.world(2.0, 7.2 + h * 0.8, 12.2 + h * 1.1));
    camGoal.look.copy(stage.world(0.7, 3.0 + h * 0.75, -1.0));
    world.camera.position.lerp(camGoal.pos, Math.min(1, dt * 3));
    world.look.lerp(camGoal.look, Math.min(1, dt * 3));
  }
  void camBase;

  // ---- the duck hides in the sack ----------------------------------------------------------------
  const duckSpot = { x: -4.4, z: 2.2, yaw: 1.2 }; // in front of the left box of snow, not in it
  async function hideInSack(task, duck) {
    const d = duck.group;
    await walk(task, duck, -2.4, 2.1, Math.PI / 2);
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
    await arc(task, d, new THREE.Vector3(-2.4, 0, 2.1), 1.2, 600, ease.inOut);
    await walk(task, duck, duckSpot.x, duckSpot.z, duckSpot.yaw);
    await duck.play("wave");
  }

  const dummy = new THREE.Object3D();
  env.shared.sleigh = { sl, stage, santa, deer, sack, yard, crane, setHarness, aimReins, get harnessed() { return harnessed; } };

  return {
    id: "sleigh",
    stage,
    host,
    duckSpot,
    pickables,
    highlight() {},
    clear() {
      // in the air the loaded presents stay in the sleigh, the team stays harnessed
      const flying = env.current === "flight";
      gen++;
      swing = null;
      falling = null;
      if (!flying) clearPile();
      for (const p of spilled) drop(p);
      spilled.clear();
      for (const p of fetched) drop(p);
      fetched.clear();
      holdAt.clear();
      if (rope && !flying) drop(rope);
      if (!flying) rope = null;
      aimOn(false);
      trolleyX = -0.4;
      swingG.rotation.z = 0;
      if (!flying) {
        sl.tilt.rotation.z = 0;
        setHarness(false);
      }
      sackIn.rotation.z = 0;
      host.group.position.copy(POST.p);
      host.group.rotation.set(0, POST.yaw, 0);
    },
    enter() {
      santa.group.visible = false;
      crane.visible = true;
      clearPile();
      if (rope) drop(rope);
      rope = null;
    },
    update(dt, t) {
      yard.visible = world.inside > 0.5 && !env.shared.flying;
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
      if (!g.visible) return;
      updateJib(dt);
      // the swing
      if (swing && Number.isFinite(swing.t0)) swingG.rotation.z = pendulum(performance.now());
      if (swing) swing.present.rotation.y = 0.3 + Math.sin(t * 0.8) * 0.1;
      // the tower leans and wobbles
      lean += (leanTo - lean) * Math.min(1, dt * 2.2);
      swayT += dt;
      const n = pile.length;
      const sway = swayAmp * Math.exp(-swayT * 1.5) * Math.sin(swayT * 7.5) + Math.sin(t * 1.9) * 0.004 * Math.min(1, n / 4) * (1 + Math.abs(lean) * 2);
      for (const e of pile) e.joint.rotation.z = -lean * LEAN_K + sway;
      // the aim: where the present would land
      if (ring.visible) {
        const top = pileTop(new THREE.Vector3());
        ring.position.set(top.x, top.y + 0.03, top.z);
        const pw = holdAt.getWorldPosition(new THREE.Vector3());
        g.worldToLocal(pw);
        const size = swing?.size ?? 1;
        const onPile = Math.abs(pw.x - top.x) < 1.0;
        const sy = onPile ? top.y + 0.04 : 0.04;
        shadow.position.set(pw.x, sy, top.z);
        shadow.scale.setScalar(size * 1.1);
        const off = swing ? Math.abs(pw.x - PILE_STAGE.x) / SWING : 1;
        const good = off < 0.2;
        shadowM.color.set(good ? "#ffb000" : "#1a0e10");
        shadowM.opacity = good ? 0.55 : 0.35;
        ring.material.emissiveIntensity = good ? 2.4 : 0.6 + Math.sin(t * 5) * 0.2;
        ring.scale.setScalar(0.5 + (good ? 0.08 : 0));
        const yTop = pw.y - size, yBot = sy;
        for (let i = 0; i < NDOT; i++) {
          const kk = (i + 0.5) / NDOT;
          dummy.position.set(pw.x, yTop + (yBot - yTop) * kk, top.z);
          dummy.scale.setScalar(yTop > yBot ? 0.045 : 0);
          dummy.updateMatrix();
          dots.setMatrixAt(i, dummy.matrix);
        }
        dots.instanceMatrix.needsUpdate = true;
      }
      followCamera(dt);
    },
    methods: { sleighSwing, sleighLand, sleighSpill, sleighReady },
    sync: { sleighDrop },
    gags: { hide_in_sack: hideInSack },
  };
}
