// Loading the sleigh with Comète: the present puzzle. The load bay of the sleigh is a small grid,
// three columns wide (the three picks: left, middle, right). Presents of different shapes come on
// Comète's candy-striped crane and wait above the bay; a ghost shows where each would land for
// every pick; it falls, squashes and settles. A full row sparkles and is strapped; a hole under a
// present is filled by a little elf or a penguin; then the load is roped and the reindeer are
// harnessed. The rules are the engine's (web/engine/sleigh.js): the factory only shows them.
// The sleigh, its reindeer and Santa are shared with the flight (env.shared.sleigh).

import * as THREE from "three";
import { makeStage } from "./rail.js";
import { mat, mesh, group, G, clamp, lathe, contactShadow, roundedBox } from "./mats.js";
import { buildSleigh, buildReindeer, buildGarland, hangingSign, bow, ribbonBox, candyCane, firGeometry, badge, glowSprite } from "./props.js";
import { stripesTexture, canvasTexture } from "./textures.js";
import { sealGeometry } from "./seals.js";
import { createComete, createSanta, createPenguin } from "./hosts.js";
import { ease } from "./tasks.js";
import { arc, drop, turnTo, walk } from "./kit.js";
import { CELL, DEPTH, HEIGHTS, heightsOf, buildParcel, buildGhost, buildTinyPresents } from "./parcels.js";
import { buildHall, createElf } from "./sleigh-hall.js";

export const SLEIGH_HOME = new THREE.Vector3(0, 0, -1);
const WALL_Z = -8.8; // the inside face of the back wall, in the stage frame
const ARCH = { hw: 6.2, rise: 5.2 }; // the doorway (BACKDOOR in building.js)
const COLS = 3;
const FLOOR = 1.85; // the deck of the load bay, in the sleigh's frame
const BAY_Z = 0.2; // the bay stands in the middle of the sleigh: Micro Duck rides behind it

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


  // the sign hangs from the top of the arch
  hangingSign(g, T("decorSleigh", "Traîneau"), { p: [0, 10.45, WALL_Z + 0.9], w: 3.4, top: ARCH.rise + ARCH.hw });
  buildGarland(g, [-15, 9.2, WALL_Z + 0.2], [-7.6, 9.2, WALL_Z + 0.2], 0.9, 9);
  buildGarland(g, [7.6, 9.2, WALL_Z + 0.2], [15, 9.2, WALL_Z + 0.2], 0.9, 9);

  // the sleigh
  const sl = buildSleigh(picks);
  sl.group.position.copy(SLEIGH_HOME);
  g.add(sl.group);
  // the puzzle needs no flags and no balance level: each column has its seal
  for (const f of sl.flags) f.visible = false;
  sl.level.visible = false;
  // Santa's sack and Santa (seen in the flight), in front of the load
  const sack = group(sl.tilt, { p: [-0.9, 1.58, -1.02], s: 0.58 });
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


  // ---- Comète, by the sleigh, and her list: one line per row of the bay, ticked twice ------------------
  const host = createComete();
  host.group.position.set(3.8, 0, 0.6);
  host.group.rotation.y = -0.9;
  host.group.scale.setScalar(1.1);
  g.add(host.group);
  const POST = { p: host.group.position.clone(), yaw: host.group.rotation.y };
  let rows = 4;
  const ticks = []; // per row: 0, 1 or 2 ticks
  const listCanvas = document.createElement("canvas");
  listCanvas.width = 256;
  listCanvas.height = 352;
  const listTex = new THREE.CanvasTexture(listCanvas);
  listTex.colorSpace = THREE.SRGBColorSpace;
  function drawList() {
    const c = listCanvas.getContext("2d"), w = 256, h = 352;
    c.fillStyle = "#fff6e0";
    c.fillRect(0, 0, w, h);
    c.strokeStyle = "#c9a878";
    c.lineWidth = 8;
    c.strokeRect(4, 4, w - 8, h - 8);
    const lh = (h - 40) / rows;
    for (let i = 0; i < rows; i++) {
      // the top line of the list is the top row of the bay
      const r = rows - 1 - i, y = 20 + lh * (i + 0.5);
      for (let k = 0; k < 3; k++) {
        c.fillStyle = picks[k]?.color ?? "#999";
        c.beginPath();
        c.roundRect(24 + k * 34, y - 14, 28, 28, 6);
        c.fill();
      }
      for (let k = 0; k < 2; k++) {
        const x = 150 + k * 46;
        c.strokeStyle = "#b8a07a";
        c.lineWidth = 4;
        c.strokeRect(x - 16, y - 16, 32, 32);
        if ((ticks[r] ?? 0) > k) {
          c.strokeStyle = "#1f9a4c";
          c.lineWidth = 9;
          c.lineCap = c.lineJoin = "round";
          c.beginPath();
          c.moveTo(x - 12, y);
          c.lineTo(x - 3, y + 10);
          c.lineTo(x + 16, y - 16);
          c.stroke();
        }
      }
    }
    listTex.needsUpdate = true;
  }
  const easel = group(g, { p: [6.5, 0, -1.0], r: [0, -0.3, 0], s: 1.2, name: "list" });
  const wood = mat("#6b4129", { roughness: 0.7 });
  for (const [x, r] of [[-0.5, 0.12], [0.5, -0.12]]) mesh(G.box(), wood, { p: [x, 1.25, -0.1], s: [0.09, 2.6, 0.09], r: [0.12, 0, r], parent: easel });
  mesh(G.box(), wood, { p: [0, 1.2, -0.5], s: [0.09, 2.5, 0.09], r: [-0.3, 0, 0], parent: easel });
  mesh(G.box(), wood, { p: [0, 0.98, 0.05], s: [1.3, 0.08, 0.16], parent: easel });
  mesh(G.box(), [wood, wood, wood, wood, new THREE.MeshStandardMaterial({ map: listTex, roughness: 0.7 }), wood], { p: [0, 1.82, 0.0], s: [1.2, 1.65, 0.05], r: [-0.1, 0, 0], parent: easel });
  contactShadow(g, 2.4, 1.9, 0.4).position.set(6.5, 0.012, -1.1);
  // she counts twice: two nods, one tick each
  function countTwice(row) {
    const head = host.rig?.head;
    env.tasks.run("sleigh:count", async (t) => {
      t.finally(() => {
        if (head) head.rotation.x = 0;
        ticks[row] = 2;
        drawList();
      });
      for (let k = 1; k <= 2; k++) {
        await t.tween(260, (kk, raw) => {
          if (head) head.rotation.x = Math.sin(raw * Math.PI) * 0.4;
        }, ease.linear);
        ticks[row] = k;
        drawList();
        env.sfx("tick");
      }
    });
  }

  // ---- the load bay: a deck on the sleigh, three columns wide, and its rack -------------------------------
  const BAYZ = SLEIGH_HOME.z + BAY_Z; // the plane of the bay, in the stage frame
  const colX = (c) => (c - (COLS - 1) / 2) * CELL;
  const pieceX = (shape, col) => colX(col) + ((heightsOf(shape).length - 1) / 2) * CELL;
  const goldM = mat("#e3b45a", { metalness: 0.65, roughness: 0.3 });
  mesh(roundedBox(COLS * CELL + 0.16, FLOOR - 1.56, DEPTH + 0.2, 0.06), mat("#2c6248", { roughness: 0.55 }), { p: [0, (FLOOR + 1.56) / 2 - 0.01, BAY_Z], parent: sl.tilt, receive: true });
  mesh(G.box(), goldM, { p: [0, FLOOR - 0.05, BAY_Z + DEPTH / 2 + 0.1], s: [COLS * CELL + 0.2, 0.07, 0.04], parent: sl.tilt, shadow: false });
  const bayRoot = group(sl.tilt, { p: [0, FLOOR, BAY_Z], name: "bay" });
  const rack = group(sl.tilt, { p: [0, FLOOR, BAY_Z], name: "rack" });
  const rackParts = group(rack);
  const hitM = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
  const pickables = [];
  function buildRack() {
    rackParts.clear();
    pickables.length = 0;
    const W = COLS * CELL, H = rows * CELL;
    const board = mat("#12343a", { roughness: 0.9 });
    mesh(G.box(), board, { p: [0, H / 2, -DEPTH / 2 - 0.1], s: [W + 0.1, H + 0.1, 0.08], parent: rackParts, shadow: false, receive: true });
    const lineM = mat("#3f8a7c", { roughness: 0.8, emissive: "#1f5a50", emissiveIntensity: 0.6 });
    for (let c = 1; c < COLS; c++) mesh(G.box(), lineM, { p: [colX(c) - CELL / 2, H / 2, -DEPTH / 2 - 0.05], s: [0.035, H, 0.02], parent: rackParts, shadow: false });
    for (let r = 1; r < rows; r++) mesh(G.box(), lineM, { p: [0, r * CELL, -DEPTH / 2 - 0.05], s: [W, 0.035, 0.02], parent: rackParts, shadow: false });
    for (const s of [-1, 1]) {
      mesh(G.cyl(10), goldM, { p: [s * (W / 2 + 0.1), H / 2 + 0.05, -DEPTH / 2 - 0.1], s: [0.07, H + 0.3, 0.07], parent: rackParts });
      mesh(G.sphere(10), goldM, { p: [s * (W / 2 + 0.1), H + 0.26, -DEPTH / 2 - 0.1], s: 0.13, parent: rackParts, shadow: false });
    }
    // each column under the seal of its pick, on the back of the sleigh; and where a click picks it
    picks.slice(0, COLS).forEach((p, c) => {
      badge(p, 0.62, rackParts, [colX(c), 1.76 - FLOOR, 2.41 - BAY_Z]);
      const hit = mesh(G.box(), hitM, { p: [colX(c), (H + 2.4) / 2, 0], s: [CELL, H + 2.4, DEPTH + 0.4], parent: rackParts, shadow: false });
      hit.userData.pick = p.id;
      pickables.push(hit);
    });
  }
  buildRack();

  // what stands in the bay: parcels, helpers and their tiny presents, the straps
  const placed = [];
  const helpers = []; // rigs, for their blink
  let counts = {}; // parcels of each shape so far, for their looks
  let star = null;
  let rope = null;
  function clearBay() {
    for (const o of placed) drop(o);
    placed.length = 0;
    helpers.length = 0;
    counts = {};
    if (star) drop(star);
    star = null;
    if (rope) drop(rope);
    rope = null;
    ticks.length = 0;
    drawList();
  }
  drawList();
  const newParcel = (shape) => {
    const id = HEIGHTS[shape] ? shape : "cube";
    counts[id] = (counts[id] ?? 0) + 1;
    return buildParcel(id, counts[id] - 1);
  };

  // ---- the pedestal where the next present waits, and its belt coming in from the left -------------------
  const PED = new THREE.Vector3(-5.7, 1.0, BAYZ);
  const ironM = mat("#2b2522", { metalness: 0.45, roughness: 0.5 });
  contactShadow(g, 2.8, 2.6, 0.45).position.set(PED.x, 0.01, PED.z);
  mesh(lathe([[0, 0], [1.1, 0], [1.1, 0.12], [0.8, 0.22], [0.75, PED.y - 0.12], [1.08, PED.y - 0.08], [1.08, PED.y], [0, PED.y]], 32), wood, { p: [PED.x, 0, PED.z], parent: g, receive: true });
  mesh(G.torus(0.06, Math.PI * 2, 32), goldM, { p: [PED.x, PED.y, PED.z], s: 1.06, r: [Math.PI / 2, 0, 0], parent: g });
  const beltTex = stripesTexture("#c42a33", "#fff6e4", 8).clone();
  beltTex.wrapS = THREE.RepeatWrapping;
  beltTex.repeat.set(5, 1);
  beltTex.needsUpdate = true;
  const BELT = { x0: -14.5, x1: PED.x - 1.0 };
  const belt = group(g, { p: [(BELT.x0 + BELT.x1) / 2, PED.y - 0.1, PED.z] });
  const beltL = BELT.x1 - BELT.x0;
  mesh(G.box(), new THREE.MeshStandardMaterial({ map: beltTex, roughness: 0.6 }), { s: [beltL, 0.2, 1.1], parent: belt, receive: true });
  for (const z of [-0.6, 0.6]) mesh(G.box(), goldM, { p: [0, 0.08, z], s: [beltL + 0.1, 0.18, 0.12], parent: belt });
  for (const x of [-3.6, 0, 3.6]) mesh(G.cyl(10), ironM, { p: [x, -(PED.y - 0.1) / 2, 0], s: [0.14, PED.y - 0.1, 0.14], parent: belt });
  contactShadow(g, beltL + 0.6, 1.8, 0.3).position.set((BELT.x0 + BELT.x1) / 2, 0.01, PED.z);
  let next = null; // { parcel, shape }: the present waiting on the pedestal
  function setNext(shape) {
    if (next) drop(next.parcel);
    next = null;
    if (!shape) return null;
    const p = newParcel(shape);
    p.position.set(PED.x, PED.y, PED.z);
    g.add(p);
    next = { parcel: p, shape: p.userData.shape };
    return p;
  }
  // a present comes along the belt and hops onto the pedestal
  function bringNext(shape) {
    const p = setNext(shape);
    if (!p) return;
    env.tasks.run("sleigh:next", async (t) => {
      t.finally(() => {
        p.position.set(PED.x, PED.y, PED.z);
        p.rotation.set(0, 0, 0);
      });
      p.position.set(PED.x - 3.4, PED.y, PED.z);
      await t.tween(520, (k) => (p.position.x = PED.x - 3.4 + 2.2 * k), ease.out);
      await arc(t, p, new THREE.Vector3(PED.x, PED.y, PED.z), 0.5, 300, ease.inOut);
      env.sfx("pop");
    });
  }

  // ---- the candy-striped crane: a mast on the left, a long jib over the pedestal and the bay ---------------
  const MAST = new THREE.Vector3(-8.3, 0, BAYZ - 1.7);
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
  contactShadow(crane, 2.6, 2.6, 0.5).position.set(MAST.x, 0.02, MAST.z);
  mesh(roundedBox(1.7, 0.5, 1.7, 0.12), mat("#2c6248", { roughness: 0.55 }), { p: [MAST.x, 0.25, MAST.z], parent: crane, receive: true });
  mesh(G.torus(0.08, Math.PI * 2, 32), goldM, { p: [MAST.x, 0.5, MAST.z], s: 0.62, r: [Math.PI / 2, 0, 0], parent: crane, shadow: false });
  const mast = mesh(G.cyl(16), caneTex(9), { s: [0.26, 1, 0.26], parent: crane });
  const head = group(crane, { p: [MAST.x, 9, MAST.z] });
  const JIB = { from: -1.4, to: 2.9 - MAST.x }; // along x, in the head's frame: to just past the bay
  const jibM = caneTex(1);
  jibM.map.repeat.set(1, 12);
  const jibZ = BAYZ - MAST.z;
  mesh(G.box(), [jibM, jibM, jibM, jibM, jibM, jibM], { p: [(JIB.from + JIB.to) / 2, 0, jibZ], s: [JIB.to - JIB.from, 0.3, 0.3], parent: head });
  mesh(G.box(), jibM, { p: [0, 0, jibZ / 2], s: [0.28, 0.28, jibZ + 0.3], parent: head });
  mesh(roundedBox(0.7, 0.7, 0.7, 0.1), mat("#e5343a", { roughness: 0.5 }), { p: [0, 0.15, 0], parent: head });
  mesh(G.sphere(12), goldM, { p: [0, 0.62, 0], s: 0.16, parent: head, shadow: false });
  // a present as counterweight, on the short arm
  const cw = group(head, { p: [JIB.from + 0.2, -0.55, jibZ] });
  mesh(G.box(), mat("#2c6248", { roughness: 0.5 }), { s: [0.9, 0.9, 0.9], parent: cw });
  ribbonBox(cw, 0.9, 0.9, 0.9, "#e3b45a", 0.5);
  // the trolley, its rope and the hook
  const trolley = group(head, { p: [0, -0.28, jibZ] });
  mesh(roundedBox(0.5, 0.26, 0.42, 0.06), goldM, { parent: trolley });
  for (const s of [-1, 1]) mesh(G.cyl(10), mat("#2b2522"), { p: [s * 0.16, 0.16, 0], s: [0.08, 0.46, 0.08], r: [Math.PI / 2, 0, 0], parent: trolley, shadow: false });
  const ropeM = mesh(G.cyl(6), mat("#f6ecd8", { roughness: 0.8 }), { s: [0.035, 1, 0.035], parent: trolley, shadow: false });
  const hookG = group(trolley);
  mesh(G.torus(0.25, Math.PI * 1.3, 16), goldM, { p: [0, 0.12, 0], s: 0.16, r: [0, 0, -Math.PI * 0.15], parent: hookG, shadow: false });
  const holdAt = group(hookG); // what hangs from the hook: its top is here
  // the hook: where it is in the stage frame (x along the jib, y the top of what it carries)
  let jibY = 9;
  const waitY = () => FLOOR + rows * CELL + 0.3; // the base of a present waiting above the bay
  const REST = () => ({ x: PED.x + 1.6, y: jibY - 1.3 });
  const hook = { x: PED.x + 1.6, y: 7.7, sway: 0 };
  function setJib() {
    jibY = waitY() + 2 * CELL + 1.25;
    head.position.y = jibY;
    mast.scale.y = jibY;
    mast.position.set(MAST.x, jibY / 2 + 0.2, MAST.z);
  }
  function placeHook() {
    trolley.position.x = clamp(hook.x - MAST.x, JIB.from + 0.9, JIB.to - 0.3);
    const len = Math.max(0.2, jibY - 0.4 - hook.y);
    ropeM.scale.y = len;
    ropeM.position.y = -len / 2;
    hookG.position.y = -len - 0.12;
    hookG.rotation.z = hook.sway;
  }
  function moveHook(task, x, y, ms, easing = ease.inOut, sway = 0) {
    const x0 = hook.x, y0 = hook.y;
    return task.tween(ms, (k, raw) => {
      hook.x = x0 + (x - x0) * k;
      hook.y = y0 + (y - y0) * k;
      hook.sway = Math.sin(raw * Math.PI) * sway;
    }, easing);
  }
  const hookHome = () => env.tasks.run("sleigh:hook", (t) => moveHook(t, REST().x, REST().y, 420));
  setJib();
  Object.assign(hook, REST());
  placeHook();

  // ---- the game ---------------------------------------------------------------------------------------------
  // cur: the present hanging above the bay: { parcel, shape, options: [{ pick, col, row }], ghosts: Map }
  let cur = null;
  let gen = 0;
  let gameView = false; // the camera comes close to the bay while the puzzle is played
  const aside = new Set();
  function clearCur() {
    if (!cur) return;
    for (const gh of cur.ghosts.values()) gh.dispose();
    drop(cur.parcel);
    cur = null;
  }
  const hangX = (shape, opt) => pieceX(shape, opt.col);
  // The flight played alone: the sleigh never flies empty. A full bay of four rows, with no game.
  const DEFAULT_LOAD = [["big", 0, 0], ["tall", 2, 0], ["wide", 1, 2], ["tall", 0, 2], ["wide", 1, 3]];
  function loadBay() {
    if (placed.length) return;
    for (const [shape, col, row] of DEFAULT_LOAD) {
      const p = buildParcel(shape, (counts[shape] = (counts[shape] ?? 0) + 1) - 1);
      p.position.set(pieceX(shape, col), row * CELL, 0);
      bayRoot.add(p);
      placed.push(p);
    }
  }

  const centreX = (shape) => (heightsOf(shape).length > 1 ? 0 : colX(1));

  /** The bay is emptied and shows `n` rows; the camera comes close. */
  async function sleighBay(task, n) {
    gen++;
    clearCur();
    setNext(null);
    clearBay();
    const want = clamp(Math.round(Number(n) || 4), 2, 6);
    if (want !== rows) {
      rows = want;
      buildRack();
      setJib();
    }
    drawList();
    Object.assign(hook, REST());
    gameView = true;
    env.sfx("whoosh");
    await task.wait(700);
  }

  /** A present of `shape` comes on the crane and waits above the bay; `options` are where it may go. */
  async function sleighPiece(task, shape, options, nextShape) {
    const me = ++gen;
    clearCur();
    env.tasks.abort("sleigh:hook");
    env.tasks.abort("sleigh:next");
    const id = HEIGHTS[shape] ? shape : "cube";
    const opts = (Array.isArray(options) ? options : []).filter((o) => o && env.pickById(String(o.pick)) && Number.isFinite(o.col) && Number.isFinite(o.row));
    // the one waiting on the pedestal, or a new one there
    let parcel, fresh = false;
    if (next && next.shape === id) {
      parcel = next.parcel;
      next = null;
    } else {
      setNext(null);
      parcel = newParcel(id);
      g.add(parcel);
      fresh = true;
    }
    parcel.position.set(PED.x, PED.y, PED.z);
    parcel.rotation.set(0, 0, 0);
    const H = parcel.userData.h * CELL;
    const ghosts = new Map();
    const mine = { parcel, shape: id, options: opts, ghosts, aimed: null };
    cur = mine;
    const wx = centreX(id), wy = waitY() + H;
    const hang = () => {
      holdAt.add(parcel);
      parcel.position.set(0, -H, 0);
      parcel.rotation.set(0, 0, 0);
      parcel.scale.setScalar(1);
    };
    const showGhosts = () => {
      if (cur !== mine || ghosts.size) return;
      const wide = heightsOf(id).length > 1;
      for (const o of opts) {
        const gh = buildGhost(id, env.pickById(String(o.pick)), wide && o.col > 0 ? 1 : 0);
        gh.group.position.set(pieceX(id, o.col), o.row * CELL, wide ? (o.col > 0 ? 0.03 : 0.0) : 0);
        rack.add(gh.group);
        gh.update(0, 0);
        ghosts.set(String(o.pick), gh);
      }
    };
    task.finally(() => {
      if (cur !== mine || me !== gen) return;
      hang();
      hook.x = wx;
      hook.y = wy;
      hook.sway = 0;
      showGhosts();
      if (!next && nextShape) setNext(nextShape);
    });
    if (fresh) {
      // a new one pops on the pedestal
      parcel.scale.setScalar(0.01);
      env.sfx("pop");
      await task.tween(240, (k) => parcel.scale.setScalar(Math.max(0.01, k)), ease.outBack);
    }
    // the hook comes down on it, lifts it and carries it above the bay
    await moveHook(task, PED.x, PED.y + H, 300);
    hang();
    env.sfx("slide");
    await moveHook(task, PED.x, wy, 340);
    if (nextShape) bringNext(nextShape);
    await moveHook(task, wx, wy, 620, ease.inOut, -0.16);
    env.sfx("ding");
    showGhosts();
    await task.wait(150);
  }

  /** The crane carries the present above the place of that pick; its ghost lights up. */
  function sleighAim(pick) {
    const c = cur;
    const o = c?.options.find((x) => String(x.pick) === String(pick));
    if (!c || !o) return;
    c.aimed = String(pick);
    for (const [id, gh] of c.ghosts) gh.set(id === c.aimed ? 2 : 0.45);
    env.sfx("tick");
    env.tasks.abort("sleigh:aim");
    env.tasks.run("sleigh:aim", (t) => moveHook(t, hangX(c.shape, o), hook.y, 240, ease.inOut, 0.1));
  }

  /** The present falls to the place of that pick, squashes and settles. */
  async function sleighDrop(task, pick) {
    const c = cur;
    if (!c) return task.wait(200);
    cur = null;
    env.tasks.abort("sleigh:aim");
    const o = c.options.find((x) => String(x.pick) === String(pick)) ?? c.options[0];
    for (const gh of c.ghosts.values()) gh.dispose();
    const p = c.parcel;
    if (!o) {
      drop(p);
      return task.wait(200);
    }
    const target = new THREE.Vector3(pieceX(c.shape, o.col), o.row * CELL, 0);
    let done = false;
    const settle = () => {
      if (done) return;
      done = true;
      if (p.parent !== bayRoot) bayRoot.add(p);
      p.position.copy(target);
      p.rotation.set(0, 0, 0);
      p.scale.setScalar(1);
      if (!placed.includes(p)) placed.push(p);
      sl.tilt.position.y = 0;
    };
    task.finally(settle);
    // above its place
    if (Math.abs(hook.x - target.x) > 0.02) await moveHook(task, target.x, hook.y, 200, ease.inOut, 0.08);
    // it lets go
    bayRoot.attach(p);
    p.rotation.set(0, 0, 0);
    p.position.x = target.x;
    p.position.z = 0;
    hookHome();
    env.sfx("whoosh");
    const y0 = p.position.y;
    await task.tween(170 + 75 * Math.max(0, y0 - target.y), (k) => (p.position.y = y0 + (target.y - y0) * k), ease.in);
    // thump: it squashes, the sleigh dips, a puff of dust
    env.sfx("clunk");
    const w = bayRoot.localToWorld(target.clone());
    env.fx.puff(w.clone().add(new THREE.Vector3(0, 0.05, 0.5)), { count: 6, size: 0.3, rise: 0.5, spread: 1.6, life: 0.6 });
    await task.tween(380, (k, raw) => {
      const sq = Math.sin(raw * Math.PI) * (1 - raw * 0.5) * 0.2;
      p.scale.set(1 + sq * 0.6, 1 - sq, 1 + sq * 0.6);
      sl.tilt.position.y = -Math.sin(raw * Math.PI) * 0.06 * (1 - raw);
    }, ease.linear);
    settle();
    await task.wait(120);
  }

  /** The holes under a present: `who` ("elf" or "penguin") hops into the top one, tiny presents fill the others. */
  async function sleighFill(task, cells, who) {
    const list = (Array.isArray(cells) ? cells : []).filter((c) => c && Number.isFinite(c.col) && Number.isFinite(c.row)).sort((a, b) => b.row - a.row);
    if (!list.length) return task.wait(200);
    const top = list[0];
    const rig = who === "penguin" ? createPenguin(["#e5343a", "#2fa35a", "#ffd21e"][helpers.length % 3]) : createElf(["#c8323c", "#3a62c8", "#8a4a9a"][helpers.length % 3], "#2f8f57");
    const k = who === "penguin" ? 0.46 : 0.27;
    const h = rig.group;
    h.traverse((o) => {
      if (o.name === "contact") o.visible = false;
    });
    const seat = new THREE.Vector3(colX(top.col), top.row * CELL + 0.03, 0.12);
    bayRoot.add(h);
    placed.push(h);
    helpers.push(rig);
    const tiny = list.slice(1).map((c, i) => {
      const t = buildTinyPresents(helpers.length + i);
      t.position.set(colX(c.col), c.row * CELL, 0.1);
      t.scale.setScalar(0.01);
      bayRoot.add(t);
      placed.push(t);
      return t;
    });
    task.finally(() => {
      h.position.copy(seat);
      h.scale.setScalar(k);
      h.rotation.set(0, 0, 0);
      for (const t of tiny) t.scale.setScalar(1);
    });
    // up from behind the back of the sleigh, and into the hole
    h.position.set(seat.x, 1.9 - FLOOR, 2.7 - BAY_Z);
    h.scale.setScalar(0.01);
    env.sfx("boing");
    await task.tween(220, (kk) => h.scale.setScalar(Math.max(0.01, k * kk)), ease.outBack);
    await arc(task, h, seat, 0.9, 520, ease.inOut);
    env.sfx("pop");
    env.fx.sparkle(bayRoot.localToWorld(seat.clone().add(new THREE.Vector3(0, 0.4, 0.5))), { count: 16, colors: ["#ffd21e", "#fff6c8"], speed: 1.6, life: 0.7 });
    for (const t of tiny) {
      env.sfx("pop");
      await task.tween(200, (kk) => t.scale.setScalar(Math.max(0.01, kk)), ease.outBack);
    }
    await rig.play("hello", task);
  }

  /** These rows are full: a sparkle runs along each, a bell rings, a strap goes across; Comète counts it twice. */
  async function sleighRow(task, list) {
    const done = (Array.isArray(list) ? list : [list]).map(Number).filter((r) => Number.isInteger(r) && r >= 0 && r < rows);
    if (!done.length) return task.wait(200);
    const W = COLS * CELL;
    const straps = done.map((r) => {
      const s = group(bayRoot, { p: [-W / 2, (r + 0.5) * CELL, DEPTH / 2 + 0.13], name: "strap" });
      mesh(G.box(), goldM, { p: [W / 2, 0, 0], s: [W + 0.08, 0.13, 0.03], parent: s, shadow: false });
      mesh(G.box(), mat("#e5343a", { roughness: 0.5 }), { p: [W / 2, 0, 0.012], s: [W + 0.08, 0.07, 0.03], parent: s, shadow: false });
      for (let c = 0; c <= COLS; c++) mesh(G.sphere(10), mat("#ffd21e", { metalness: 0.6, roughness: 0.3, emissive: "#a06a00", emissiveIntensity: 0.6 }), { p: [c * CELL, -0.12, 0.04], s: 0.1, parent: s, shadow: false });
      s.scale.x = 0.001;
      placed.push(s);
      return s;
    });
    task.finally(() => {
      for (const s of straps) s.scale.x = 1;
    });
    hostPlay("happy");
    for (const [i, r] of done.entries()) {
      env.sfx("ding");
      countTwice(r);
      await task.tween(420, (k) => {
        straps[i].scale.x = Math.max(0.001, k);
        if (Math.random() < 0.7) env.fx.sparkle(bayRoot.localToWorld(new THREE.Vector3(-W / 2 + W * k, (r + 0.5) * CELL, DEPTH / 2 + 0.2)), { count: 3, colors: ["#ffd21e", "#fff6c8", "#ffffff"], speed: 1.4, life: 0.7, size: 0.4 });
      }, ease.inOut);
      env.sfx("bells");
      env.fx.sparkle(bayRoot.localToWorld(new THREE.Vector3(0, (r + 0.5) * CELL, DEPTH / 2 + 0.3)), { count: 40, colors: ["#ffd21e", "#fff6c8", "#ff8fc8"], speed: 3, radius: 1.2, life: 1 });
      await task.wait(260);
    }
    await task.wait(300);
  }

  /** It fits nowhere any more: the crane puts it back on the belt, which takes it away for the next trip. */
  async function sleighAside(task) {
    const c = cur;
    if (!c) return task.wait(200);
    cur = null;
    for (const gh of c.ghosts.values()) gh.dispose();
    const p = c.parcel;
    aside.add(p);
    task.finally(() => {
      drop(p);
      aside.delete(p);
    });
    hostPlay("think");
    const H = p.userData.h * CELL, bx = BELT.x1 - 1.3;
    await moveHook(task, bx, hook.y, 900, ease.inOut, 0.14);
    await moveHook(task, bx, PED.y + H, 380);
    g.attach(p);
    p.position.set(bx, PED.y, PED.z);
    env.sfx("slide");
    hookHome();
    await task.tween(900, (k) => (p.position.x = bx - 8 * k), ease.in);
  }

  /** Not one hole: a golden star on top of the load, the presents hop one after the other. */
  async function sleighPerfect(task) {
    if (star) drop(star);
    const top = rows * CELL;
    star = group(bayRoot, { p: [0, top + 0.75, 0], name: "star" });
    mesh(sealGeometry("star", 1, 0.22), mat("#ffd21e", { emissive: "#ffb000", emissiveIntensity: 1.8, metalness: 0.4, roughness: 0.3 }), { s: 1.25, p: [0, 0, -0.11], parent: star, shadow: false });
    star.add(glowSprite("#ffd98a", 4.2, 0.6));
    const mine = star;
    const parcels = placed.filter((o) => o.name?.startsWith("parcel"));
    task.finally(() => {
      mine.scale.setScalar(1);
      mine.rotation.set(0, 0, 0);
      for (const p of parcels) p.scale.setScalar(1);
      gameView = false;
    });
    hostPlay("cheer");
    env.sfx("tada");
    const at = bayRoot.localToWorld(new THREE.Vector3(0, top + 0.75, 0.3));
    env.fx.sparkle(at, { count: 90, colors: ["#ffd21e", "#fff6c8", "#ffffff"], speed: 5, life: 1.4 });
    for (const x of [-2.2, 2.2]) env.fx.confetti(bayRoot.localToWorld(new THREE.Vector3(x, top, 0.6)), { count: 70, speed: 6 });
    await task.tween(1700, (k, raw) => {
      mine.scale.setScalar(Math.max(0.01, ease.outBack(Math.min(1, raw * 3))));
      mine.rotation.y = (1 - k) * Math.PI * 4;
      parcels.forEach((p, i) => {
        const u = clamp(raw * 3.2 - i * 0.28, 0, 1);
        const sq = Math.sin(u * Math.PI) * 0.12;
        p.scale.set(1 - sq * 0.5, 1 + sq, 1 - sq * 0.5);
      });
      if (Math.random() < 0.3) env.fx.sparkle(bayRoot.localToWorld(new THREE.Vector3((Math.random() - 0.5) * 3, Math.random() * top, 0.6)), { count: 2, colors: ["#ffd21e", "#ffffff"], speed: 1, life: 0.8, size: 0.4 });
    }, ease.out);
    env.sfx("bells");
    await task.wait(500);
    gameView = false;
  }

  /** The load is roped, the reindeer are harnessed, bells. */
  async function sleighReady(task) {
    gen++;
    clearCur();
    gameView = false;
    hookHome();
    if (rope) drop(rope);
    rope = null;
    if (placed.length) {
      const top = rows * CELL, hw = (COLS * CELL) / 2;
      const pts = [[-hw - 0.12, 0.0], [-hw - 0.1, top * 0.6], [-hw + 0.1, top + 0.06], [0, top + 0.12], [hw - 0.1, top + 0.06], [hw + 0.1, top * 0.6], [hw + 0.12, 0.0]].map(([x, y]) => new THREE.Vector3(x, y, 0));
      rope = group(bayRoot, { name: "rope" });
      const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 80, 0.05, 8);
      for (const z of [-0.22, 0.22]) mesh(geo, mat("#e5343a", { roughness: 0.6 }), { p: [0, 0, z], parent: rope, shadow: false });
      const total = geo.index.count;
      geo.setDrawRange(0, 0);
      const mine = rope;
      task.finally(() => geo.setDrawRange(0, Infinity));
      env.sfx("paper");
      await task.tween(700, (kk) => geo.setDrawRange(0, Math.floor((total * kk) / 6) * 6), ease.inOut);
      geo.setDrawRange(0, Infinity);
      env.sfx("bow");
      if (!star) bow("#ffd21e", 0.9, mine, [0, top + 0.22, 0.3]);
    }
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

  // Comète's moods during the game, without waiting for them
  function hostPlay(mood) {
    env.tasks.abort("sleigh:host");
    env.tasks.run("sleigh:host", (t) => host.play(mood, t));
  }

  // ---- the camera: the stage's view, and a close one on the bay while the puzzle is played ---------------
  let viewK = 0;
  const rideLive = () => [...env.tasks.live].some((t) => t.tag === "ride" || t.tag === "cam:back" || t.tag === "hat" || t.tag.startsWith("scene:flight"));
  function followCamera(dt) {
    if (env.current !== "sleigh" || rideLive()) {
      viewK = 0;
      gameView = gameView && env.current === "sleigh";
      return;
    }
    // a beat of the Story has the whole hall: the camera steps back
    if (gameView && [...env.tasks.live].some((t) => t.tag === "duck:story" || t.tag.startsWith("story:"))) gameView = false;
    const to = gameView ? 1 : 0;
    if (viewK === to && to === 0) return;
    viewK = Math.abs(to - viewK) < 0.002 ? to : viewK + (to - viewK) * Math.min(1, dt * 3.2);
    const k = ease.inOut(viewK);
    // a taller bay is seen from a little further and higher
    const up = (rows - 4) * CELL * 0.5, back = (rows - 4) * 1.1;
    world.camera.position.lerpVectors(stage.cam.pos, stage.world(0.3, 4.9 + up, 9.0 + back), k);
    world.look.lerpVectors(stage.cam.look, stage.world(0.3, 3.9 + up, BAYZ), k);
  }

  // ---- Micro Duck's gag: he gets himself wrapped, and the crane takes him for a present ----------------------
  const duckSpot = { x: -3.0, z: BAYZ, yaw: 0.5 }; // beside the sleigh, under the jib
  async function parcelGag(task, duck) {
    const d = duck.group;
    const tall = duck.height * d.scale.y;
    // a sleeve of paper round his body, a bow on top: his head and his feet stick out
    const sleeve = group(d, { p: [0, tall * 0.42, 0], name: "sleeve" });
    const sw = tall * 0.72, sh = tall * 0.5;
    const paperM = mat("#d8323c", { roughness: 0.55 });
    mesh(G.box(), paperM, { s: [sw, sh, sw], parent: sleeve });
    const rib = mat("#ffd21e", { roughness: 0.45 });
    mesh(G.box(), rib, { s: [sw * 0.14, sh + 0.02, sw + 0.03], parent: sleeve, shadow: false });
    mesh(G.box(), rib, { s: [sw + 0.03, sh * 0.2, sw + 0.03], parent: sleeve, shadow: false });
    bow("#ffd21e", tall * 0.45, sleeve, [0, 0, sw / 2 + 0.06]);
    sleeve.scale.setScalar(0.01);
    const home = new THREE.Vector3(duckSpot.x, 0, duckSpot.z);
    task.finally(() => {
      drop(sleeve);
      hook.sway = 0;
      if (d.parent === holdAt) g.attach(d); // cut short on the hook, he gets down from where he is (factory.js)
      hookHome();
    });
    env.tasks.abort("sleigh:hook");
    await walk(task, duck, home.x, home.z); // from where he is: he never jumps to his spot
    duck.play("jump");
    env.sfx("quack");
    env.sfx("paper");
    env.fx.sparkle(stage.world(home.x, tall * 0.6, home.z + 0.4), { count: 24, colors: ["#ffd21e", "#fff6c8"], speed: 2, life: 0.7 });
    await task.tween(360, (k) => sleeve.scale.setScalar(Math.max(0.01, k)), ease.outBack);
    await turnTo(task, d, 0, 200);
    // the crane takes him for a present, and lifts him as high as the sleigh
    await moveHook(task, home.x, tall + 0.1, 520);
    holdAt.attach(d);
    d.position.set(0, -tall - 0.05, 0);
    duck.play("hang");
    env.sfx("slide");
    const wy = tall + 2.5;
    await moveHook(task, home.x, wy, 700);
    await moveHook(task, home.x + 0.5, wy, 420, ease.inOut, -0.25);
    // Comète checks her list, twice: no duck on it
    hostPlay("think");
    env.sfx("quack");
    await task.tween(1500, (k, raw) => {
      hook.sway = Math.sin(raw * 22) * 0.14 * Math.sin(raw * Math.PI);
    }, ease.linear);
    env.sfx("quack");
    await moveHook(task, home.x, wy, 420, ease.inOut, 0.2);
    await moveHook(task, home.x, tall + 0.05, 700);
    g.attach(d);
    d.position.copy(home);
    d.rotation.set(0, 0, 0);
    hookHome();
    // the paper pops off
    env.sfx("pop");
    env.fx.confetti(stage.world(home.x, tall * 0.6, home.z + 0.3), { count: 40, speed: 4, scale: 0.6 });
    drop(sleeve);
    duck.play("jump");
    await task.wait(450);
    await turnTo(task, d, duckSpot.yaw, 200);
    await duck.play("wave");
  }

  const hall = buildHall(env, g, { WALL_Z, ARCH });
  env.shared.sleigh = { sl, stage, santa, deer, sack, yard, crane, host, loadBay, setHarness, aimReins, get harnessed() { return harnessed; } };

  return {
    id: "sleigh",
    stage,
    host,
    duckSpot,
    pickables,
    highlight(id, kind) {
      // a place that is not offered: its ghost is not there; the one chosen flashes
      const gh = cur?.ghosts.get(String(id));
      if (gh && kind === "hint") gh.set(2);
    },
    clear() {
      // in the air the loaded presents stay in the sleigh, the team stays harnessed
      const flying = env.current === "flight";
      gen++;
      clearCur();
      setNext(null);
      for (const p of aside) drop(p);
      aside.clear();
      holdAt.clear();
      gameView = false;
      Object.assign(hook, REST(), { sway: 0 });
      // the load stays for the take-off: a reset in the hall keeps it too (the next game, or
      // coming in again, empties the bay)
      if (!flying && env.current !== "sleigh") clearBay();
      if (!flying) {
        sl.tilt.rotation.z = 0;
        sl.tilt.position.y = 0;
        setHarness(false);
      }
      host.group.position.copy(POST.p);
      host.group.rotation.set(0, POST.yaw, 0);
    },
    enter() {
      host.group.position.copy(POST.p); // back from where the slingshot sent her (sling.js)
      host.group.rotation.set(0, POST.yaw, 0);
      santa.group.visible = false;
      crane.visible = true;
      clearBay();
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
      // the rack and the next present belong to the hall; in the air the load is tied down small
      const here = env.current === "sleigh";
      rack.visible = here;
      const small = env.shared.flying || env.current === "flight" ? 0.6 : 1;
      bayRoot.scale.setScalar(bayRoot.scale.x + (small - bayRoot.scale.x) * Math.min(1, dt * 4));
      placeHook();
      beltTex.offset.x -= dt * 0.25;
      if (cur) {
        for (const gh of cur.ghosts.values()) gh.update(dt, t);
        if (cur.parcel.parent === holdAt) cur.parcel.rotation.y = Math.sin(t * 1.3) * 0.05;
      }
      for (const h of helpers) h.update(dt, t);
      if (star) star.position.y = rows * CELL + 0.75 + Math.sin(t * 2) * 0.06;
      hall.update(dt, t);
      followCamera(dt);
    },
    methods: { sleighBay, sleighPiece, sleighDrop, sleighFill, sleighRow, sleighAside, sleighPerfect, sleighReady },
    sync: { sleighAim },
    gags: { parcel: parcelGag },
  };
}
