// The present machine with Boulon: the gear puzzle. A cream board on the front of the machine has
// a golden driving gear and three gear-shaped holes, a small, a medium and a big one; the hole to
// fill shines. The three hoppers show the three gears on their pick colours; the chosen one flies
// to the hole: it fits with a clunk and turns with the others, or it bounces off and rolls to the
// floor. Go: every gear turns, the machine shakes and puffs, and a toy slides down the ramp and
// shows off. Micro Duck may carry a gear to its hole. Behind the glass, the machine room with its
// gift-wrapped GPUs, a toy-shop window in its left bay, and the small golden machine.

import * as THREE from "three";
import { makeStage } from "./rail.js";
import { mat, mesh, group, G, gold, roundedBox, contactShadow, batch, addFace } from "./mats.js";
import { badge, buildGpu, buildSpark, buildGarland, buildBaubles, glowSprite, hangingSign, bow, candyCane, firGeometry, buildToy } from "./props.js";
import { canvasTexture, stripesTexture, paperTexture, dotsTexture } from "./textures.js";
import { sealGeometry } from "./seals.js";
import { createBoulon } from "./hosts.js";
import { ease } from "./tasks.js";
import { arc, walk, pulser, drop } from "./kit.js";
import { buildPart, buildToy3, springTo, PART_IDS } from "./toyparts.js";

const MX = -0.6; // machine centre x
const HOP_Y = 3.75; // top of the machine, where the hoppers sit
const SHOW_Y = 1.55; // the gears float this high above their hopper
const SLOTS = ["head", "body", "feet"];
const DEFAULT_PARTS = {
  head: { red: "bear", green: "rabbit", yellow: "dragon" },
  body: { red: "spots", green: "stripes", yellow: "spring" },
  feet: { red: "wheels", green: "rocket", yellow: "flippers" },
};
const OUT = new THREE.Vector3(-4.3, 0, 0.5); // where the toy lands and shows off
const TOY_K = 1.45; // the size of the finished toy
// The gears: three sizes the children tell apart at a glance, and the golden driving gear.
const GEAR_R = { small: 0.36, medium: 0.54, big: 0.76 };
const GEAR_SIZES = Object.keys(GEAR_R);
const DRIVER_R = 0.42;
const FACE_Z = 1.42; // the gears' plane, just in front of the board, in the machine's frame
const BOARD_Y = 1.5; // the middle of the gear board

// A gear: teeth all round, a hole in the middle; in the XY plane, facing +z, `depth` thick.
const gearGeos = new Map();
function gearShape(r, hole) {
  const n = Math.max(6, Math.round(r * 15));
  const ro = r, ri = r - 0.11;
  const s = new THREE.Shape();
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, w = (Math.PI * 2) / n;
    const pts = [[ri, a], [ro, a + w * 0.18], [ro, a + w * 0.48], [ri, a + w * 0.66]];
    pts.forEach(([rr, aa], k) => (i === 0 && k === 0 ? s.moveTo : s.lineTo).call(s, Math.cos(aa) * rr, Math.sin(aa) * rr));
  }
  s.closePath();
  if (hole) {
    const h = new THREE.Path();
    h.absarc(0, 0, r * 0.2, 0, Math.PI * 2, true);
    s.holes.push(h);
  }
  return s;
}
function gearGeometry(r) {
  const key = `g${r}`;
  if (!gearGeos.has(key)) {
    const geo = new THREE.ExtrudeGeometry(gearShape(r, true), { depth: 0.14, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.025, bevelSegments: 1, curveSegments: 8 });
    geo.translate(0, 0, -0.07);
    gearGeos.set(key, geo);
  }
  return gearGeos.get(key);
}
function holeGeometry(r) {
  const key = `h${r}`;
  if (!gearGeos.has(key)) gearGeos.set(key, new THREE.ShapeGeometry(gearShape(r - 0.05, false), 6));
  return gearGeos.get(key);
}
// The outline of a hole: a dashed ring of little studs, so that neighbouring holes never merge.
function holeRing(r, m) {
  const g = new THREE.Group();
  const n = Math.round(r * 22);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    mesh(G.box(), m, { p: [Math.cos(a) * (r - 0.03), Math.sin(a) * (r - 0.03), 0], s: [0.05, ((Math.PI * 2 * r) / n) * 0.55, 0.03], r: [0, 0, a], parent: g, shadow: false });
  }
  return g;
}
/** A gear of `size` in `color`: its body, a golden hub, little round windows on the big ones. */
function buildGear(r, color, metal = false) {
  const g = new THREE.Group();
  const m = metal ? gold() : mat(color, { roughness: 0.4, metalness: 0.15, rim: 0.4 });
  mesh(gearGeometry(r), m, { parent: g });
  if (!metal) mesh(gearGeometry(r), mat("#4a2a20", { roughness: 0.7 }), { p: [0, 0, -0.04], s: [1.08, 1.08, 1], parent: g, shadow: false }); // a dark rim
  mesh(G.cyl(20), gold(), { s: [r * 0.32, 0.22, r * 0.32], r: [Math.PI / 2, 0, 0], parent: g });
  mesh(G.cyl(12), mat("#3a2a24"), { p: [0, 0, 0.12], s: [r * 0.1, 0.02, r * 0.1], r: [Math.PI / 2, 0, 0], parent: g, shadow: false });
  const k = r >= 0.5 ? (r >= 0.7 ? 6 : 4) : 3;
  for (let i = 0; i < k; i++) {
    const a = (i / k) * Math.PI * 2;
    // the gear's face is at z 0.095 (0.07 deep + the bevel): the window stands a little proud of it,
    // never in the same plane (the two would flicker)
    mesh(G.cyl(14), mat("#fff6e4", { roughness: 0.6 }), { p: [Math.cos(a) * r * 0.58, Math.sin(a) * r * 0.58, 0.1], s: [r * 0.13, 0.02, r * 0.13], r: [Math.PI / 2, 0, 0], parent: g, shadow: false });
  }
  g.userData.r = r;
  return g;
}

/**
 * Where the gears of a train sit: the driver, then each peg touching the one before, up and down in
 * turn, the whole centred on the board. `sizes`: the pegs' sizes. Returns `[{ r, x, y, ratio }]`, the
 * driver first; `ratio`: its turning speed against the driver's (meshed gears turn the other way).
 */
export function gearLayout(sizes) {
  const rs = [DRIVER_R, ...sizes.map((s) => GEAR_R[s] ?? GEAR_R.medium)];
  const TILT = 0.5;
  const out = [{ r: rs[0], x: 0, y: 0, ratio: 1 }];
  for (let i = 1; i < rs.length; i++) {
    const d = rs[i - 1] + rs[i] + 0.015;
    const a = (i % 2 ? -1 : 1) * TILT;
    const p = out[i - 1];
    out.push({ r: rs[i], x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d, ratio: -p.ratio * (rs[i - 1] / rs[i]) });
  }
  const x0 = Math.min(...out.map((p) => p.x - p.r)), x1 = Math.max(...out.map((p) => p.x + p.r));
  const y0 = Math.min(...out.map((p) => p.y - p.r)), y1 = Math.max(...out.map((p) => p.y + p.r));
  for (const p of out) {
    p.x -= (x0 + x1) / 2;
    p.y += BOARD_Y - (y0 + y1) / 2;
  }
  return out;
}

export function buildMachine(env) {
  const { world, picks, T } = env;
  const PARTS = env.toyParts ?? DEFAULT_PARTS;
  const partId = (slot, pickId) => {
    const s = PARTS[slot] ?? DEFAULT_PARTS[slot];
    const id = s?.[pickId];
    if (id) return id;
    const i = picks.findIndex((p) => p.id === pickId);
    return PART_IDS[slot]?.[Math.max(0, i)] ?? null;
  };
  const stage = makeStage(world.scene, "machine", [9, 0, -7], -90, [0, 5.4, 12.6], [0, 2.7, -1.6]);
  const g = stage.group;

  // ---- machine room behind the glass -----------------------------------------------------------
  const room = group(g, { p: [0, 0, -6.6] });
  mesh(G.box(), mat("#1c2338"), { p: [0, 0.05, 0], s: [16, 0.1, 4.6], parent: room, receive: true, shadow: false });
  mesh(G.box(), mat("#1a2236", { roughness: 0.9 }), { p: [0, 3.4, -2.25], s: [16, 6.8, 0.1], parent: room, receive: true, shadow: false });
  const rack = mat("#3a4258", { metalness: 0.4, roughness: 0.45 });
  // the two GPUs stand right of the machine, above Boulon; the left bay is a toy-shop window (see
  // buildWorkshop), dimmer than the finished toy on its rug in front of it
  const RX = 5.0;
  for (const x of [RX - 1.9, RX + 1.9]) mesh(G.box(), rack, { p: [x, 2.4, -0.6], s: [0.2, 4.8, 1.2], parent: room });
  for (const y of [1.2, 3.0]) mesh(G.box(), rack, { p: [RX, y, -0.6], s: [3.8, 0.15, 1.2], parent: room });
  const gpus = [buildGpu(room, [RX, 1.85, -0.5]), buildGpu(room, [RX, 3.65, -0.5])];
  gpus.forEach((gp) => gp.group.scale.setScalar(1.08));
  const roomLight = new THREE.PointLight("#8fc8ff", 26, 14, 1.5);
  roomLight.position.set(RX + 1, 4.5, 1.5);
  room.add(roomLight);
  // the small golden DGX Spark, out in front on its own gift pedestal, glowing, right of Boulon
  const ped = group(g, { p: [6.6, 0, -0.9], r: [0, -0.45, 0] });
  contactShadow(ped, 3.2, 3.2, 0.5);
  mesh(roundedBox(2.1, 1.5, 2.1, 0.12), mat("#2c6248", { roughness: 0.6 }), { p: [0, 0.75, 0], parent: ped, receive: true });
  mesh(G.box(), mat("#e3b45a", { roughness: 0.4, metalness: 0.4 }), { p: [0, 0.75, 0], s: [0.25, 1.54, 2.14], parent: ped });
  mesh(G.box(), mat("#e3b45a", { roughness: 0.4, metalness: 0.4 }), { p: [0, 0.75, 0], s: [2.14, 1.54, 0.25], parent: ped });
  const spark = buildSpark(ped, [0, 1.9, 0], 0);
  spark.group.scale.setScalar(1.25);
  const sparkGlow = glowSprite("#ffd56a", 4.2, 0.5);
  sparkGlow.position.set(0, 2.1, 0.2);
  ped.add(sparkGlow);
  const sparkLight = new THREE.PointLight("#ffd56a", 12, 7, 1.6);
  sparkLight.position.set(0, 3.4, 1.4);
  ped.add(sparkLight);
  buildGarland(room, [-7.5, 5.6, -1.6], [7.5, 5.6, -1.6], 0.8, 16);
  const glass = new THREE.Mesh(G.plane(), new THREE.MeshStandardMaterial({ color: "#bfe4ff", transparent: true, opacity: 0.12, roughness: 0.05, metalness: 0.3, depthWrite: false }));
  glass.scale.set(16, 6.4, 1);
  glass.position.set(0, 3.4, -4.3);
  g.add(glass);
  const frame = mat("#5a3826", { roughness: 0.75 });
  for (const x of [-8, -2.7, 2.7, 8]) mesh(G.box(), frame, { p: [x, 3.4, -4.3], s: [0.3, 6.6, 0.3], parent: g });
  mesh(G.box(), frame, { p: [0, 6.7, -4.3], s: [16.3, 0.3, 0.3], parent: g });
  mesh(G.box(), frame, { p: [0, 0.2, -4.3], s: [16.3, 0.4, 0.3], parent: g });
  buildBaubles(g, [[-6, 10, -1, 1, 0.55], [-2, 10.8, 1, 2, 0.6], [3.5, 10.2, -1.5, 0, 0.55], [7, 11, 1.5, 1, 0.5]]);
  const workshop = buildWorkshop(g, picks);

  // ---- the machine -------------------------------------------------------------------------------
  const machine = group(g, { p: [MX, 0, -1.4] });
  const shake = group(machine);
  const red = mat("#c42a33", { roughness: 0.42, rim: 0.5 });
  contactShadow(machine, 6.4, 4.0, 0.6);
  mesh(roundedBox(4.8, 3.2, 2.6, 0.35), red, { p: [0, 1.6, 0], parent: shake, receive: true });
  mesh(roundedBox(5.0, 0.5, 2.8, 0.18), mat("#2c6248", { roughness: 0.5 }), { p: [0, 3.35, 0], parent: shake });
  for (const x of [-2.42, 2.42]) mesh(roundedBox(0.12, 2.6, 2.0, 0.05), mat("#e3b45a", { metalness: 0.6, roughness: 0.3 }), { p: [x, 1.65, 0], parent: shake });
  // two little gauges up on the front, their needles dance while it works
  const needles = [];
  for (const x of [-1.95, 1.95]) {
    mesh(G.cyl(20), mat("#fbf4e4", { roughness: 0.4 }), { p: [x, 2.92, 1.31], s: [0.22, 0.05, 0.22], r: [Math.PI / 2, 0, 0], parent: shake, shadow: false });
    mesh(G.torus(0.16, Math.PI * 2, 20), gold(), { p: [x, 2.92, 1.34], s: 0.24, parent: shake, shadow: false });
    const n = group(shake, { p: [x, 2.92, 1.36], r: [0, 0, -0.6] });
    mesh(G.box(), mat("#c42a33"), { p: [0, 0.08, 0], s: [0.03, 0.16, 0.02], parent: n, shadow: false });
    needles.push(n);
  }
  for (const x of [-2.2, 2.2]) mesh(G.sphere(12), gold(), { p: [x, 3.35, 1.3], s: 0.22, parent: shake });
  for (const x of [-1.6, 1.6]) mesh(G.cyl(12), mat("#3a3f4a"), { p: [x, 0.2, 0.9], s: [0.35, 0.4, 0.35], parent: shake });
  // the gear board: cream, a golden frame, a little smile under the gauges
  mesh(roundedBox(4.3, 2.36, 0.08, 0.06), mat("#fbf4e4", { roughness: 0.7 }), { p: [0, BOARD_Y, 1.31], parent: shake, receive: true });
  for (const y of [BOARD_Y - 1.2, BOARD_Y + 1.2]) mesh(roundedBox(4.4, 0.08, 0.12, 0.03), gold(), { p: [0, y, 1.33], parent: shake });
  for (const x of [-2.2, 2.2]) mesh(roundedBox(0.08, 2.44, 0.12, 0.03), gold(), { p: [x, BOARD_Y, 1.33], parent: shake });
  const face = group(shake, { p: [0, 2.92, 1.32] });
  addFace(face, 0.55, { eyeY: 0.3, smileY: -0.25, smile: 0.32, mouth: "#c42a33", cheeks: true }).group.position.z = -0.5;
  // chimneys
  const chimneys = [-1.5, 1.6].map((x) => {
    mesh(G.cyl(12), mat("#c9953f", { metalness: 0.5, roughness: 0.35 }), { p: [x, 4.4, -0.9], s: [0.28, 1.6, 0.28], parent: shake });
    mesh(G.cyl(12), mat("#c9953f", { metalness: 0.5, roughness: 0.35 }), { p: [x, 5.25, -0.9], s: [0.4, 0.2, 0.4], parent: shake });
    return new THREE.Vector3(MX + x, 5.5, -2.3);
  });

  // ---- the gear train on the board ----------------------------------------------------------------
  const board = group(shake);
  const holeM = new THREE.MeshBasicMaterial({ color: "#8a5a44", transparent: true, opacity: 0.28, depthWrite: false });
  const holeLine = mat("#6b3a2a", { roughness: 0.8 });
  const ringM = new THREE.MeshBasicMaterial({ color: new THREE.Color("#ffd21e").multiplyScalar(1.6), transparent: true, opacity: 0.9 });
  const ring = mesh(G.torus(0.1, Math.PI * 2, 48), ringM, { parent: board, shadow: false });
  ring.visible = false;
  const ringGlow = glowSprite("#fff2a8", 2.2, 0);
  board.add(ringGlow);
  let train = null; // { pegs: [{ size, r, x, y, ratio, hole, axle, gear }], driver: { gear, ratio } }
  let current = null; // the peg to fill
  let offer = null; // { [pickId]: size } on the hoppers now
  let spin = 0; // the driver's angle
  let speed = 0; // how fast the train turns now
  let running = false;
  const fallen = new Set(); // gears that bounced off, on the floor until the next peg
  const connected = () => {
    if (!train) return 0;
    let n = 0;
    while (n < train.pegs.length && train.pegs[n].gear) n++;
    return n;
  };

  function clearTrain() {
    if (!train) return;
    drop(train.driver.gear);
    for (const p of train.pegs) {
      drop(p.hole);
      drop(p.axle);
      if (p.gear) drop(p.gear);
    }
    train = null;
    current = null;
    ring.visible = false;
    ringGlow.material.opacity = 0;
  }
  function makeTrain(sizes) {
    clearTrain();
    const lay = gearLayout(sizes);
    const d = buildGear(lay[0].r, null, true);
    d.position.set(lay[0].x, lay[0].y, FACE_Z);
    board.add(d);
    const pegs = sizes.map((size, i) => {
      const p = lay[i + 1];
      const hole = mesh(holeGeometry(p.r), holeM, { p: [p.x, p.y, 1.36], parent: board, shadow: false });
      const ring = holeRing(p.r, holeLine);
      ring.position.z = 0.01;
      hole.add(ring);
      const axle = mesh(G.cyl(14), gold(), { p: [p.x, p.y, 1.4], s: [0.07, 0.16, 0.07], r: [Math.PI / 2, 0, 0], parent: board });
      return { size, r: p.r, x: p.x, y: p.y, ratio: p.ratio, hole, axle, gear: null };
    });
    train = { driver: { gear: d, ratio: 1 }, pegs };
    spin = 0;
    return train;
  }
  // a gear goes onto its peg: it stays there and turns with the train
  function seat(peg, gear) {
    board.attach(gear);
    gear.position.set(peg.x, peg.y, FACE_Z);
    gear.rotation.set(0, 0, spin * peg.ratio);
    gear.scale.setScalar(1);
    peg.gear = gear;
    peg.hole.visible = false;
    peg.axle.visible = false;
    if (current != null && train?.pegs[current] === peg) {
      ring.visible = false;
      ringGlow.material.opacity = 0;
    }
  }
  const pegWorld = (peg, z = FACE_Z) => board.localToWorld(new THREE.Vector3(peg.x, peg.y, z));

  // ---- the hoppers: one per pick, each with its display above ----------------------------------------
  const hoppers = new Map();
  const pickables = [];
  picks.forEach((p, i) => {
    const x = (i - (picks.length - 1) / 2) * 1.72;
    const h = group(shake, { p: [x, HOP_Y, 0.35], name: `hopper:${p.id}` });
    const inner = group(h);
    mesh(G.cyl(24, 1.5), mat(p.color, { roughness: 0.45 }), { p: [0, 0.32, 0], s: [0.52, 0.64, 0.52], parent: inner });
    mesh(G.torus(0.12, Math.PI * 2, 24), mat("#fff6d8"), { p: [0, 0.65, 0], s: 0.78, r: [Math.PI / 2, 0, 0], parent: inner });
    mesh(G.cyl(20), mat("#2a1a14", { roughness: 1 }), { p: [0, 0.64, 0], s: [0.7, 0.02, 0.7], parent: inner, shadow: false });
    // the display: a round plate in the pick colour behind the gear, a golden ring, the seal
    const disp = group(h, { p: [0, SHOW_Y, -0.35] });
    const plate = group(disp);
    mesh(G.cyl(40), mat(p.color, { roughness: 0.5, emissive: p.color, emissiveIntensity: 0.18 }), { s: [0.82, 0.08, 0.82], r: [Math.PI / 2, 0, 0], parent: plate });
    mesh(G.cyl(40), mat("#fff6e4", { roughness: 0.6 }), { p: [0, 0, 0.045], s: [0.68, 0.02, 0.68], r: [Math.PI / 2, 0, 0], parent: plate, shadow: false });
    mesh(G.torus(0.06, Math.PI * 2, 48), gold(), { s: 0.82, parent: plate, shadow: false });
    badge(p, 0.42, plate, [0.6, -0.6, 0.08]);
    mesh(G.cyl(8), gold(), { p: [0, -0.75, -0.05], s: [0.05, 0.3, 0.05], parent: plate, shadow: false });
    plate.scale.setScalar(0.001);
    const slot = group(disp, { p: [0, 0, 0.3] }); // the gear, turning in front of the plate
    inner.userData.pick = p.id;
    h.userData.pick = p.id;
    disp.userData.pick = p.id;
    hoppers.set(p.id, { group: h, inner, disp, plate, slot, part: null, x: MX + x, pick: p, pulse: pulser(inner, "#fff2a8", 2.6, 0.5) });
    pickables.push(h);
  });

  // ---- the ramp: a candy-striped slide from the machine's outlet down to the rug -------------------
  // The outlet is a little green spout set into the machine's front-left corner, its mouth turned to
  // the rug and to the children; the ramp starts inside the mouth, so the toy visibly leaves the
  // machine. The spout stands still with the ramp (the machine's shake hides in the overlap).
  const RAMP0 = new THREE.Vector3(MX - 2.75, 1.0, -0.85), RAMP1 = new THREE.Vector3(OUT.x - 0.05, 0.05, OUT.z - 0.35);
  const rampDir = RAMP1.clone().sub(RAMP0);
  const rampYaw = Math.atan2(rampDir.x, rampDir.z);
  const flat = new THREE.Vector3(rampDir.x, 0, rampDir.z).normalize();
  const spout = group(g, { p: [RAMP0.x, 0, RAMP0.z], r: [0, rampYaw, 0] });
  const spoutM = mat("#2c6248", { roughness: 0.5 });
  mesh(roundedBox(1.7, 1.3, 1.2, 0.14), spoutM, { p: [0, 1.5, -0.5], parent: spout, receive: true });
  mesh(roundedBox(1.86, 0.18, 1.3, 0.06), gold(), { p: [0, 2.2, -0.5], parent: spout });
  // the mouth: a dark opening in a golden frame
  mesh(G.box(), mat("#2a1a14", { roughness: 1 }), { p: [0, 1.44, 0.1], s: [1.36, 0.88, 0.02], parent: spout, shadow: false });
  for (const x of [-0.72, 0.72]) mesh(roundedBox(0.1, 1.0, 0.1, 0.03), gold(), { p: [x, 1.46, 0.12], parent: spout });
  mesh(roundedBox(1.54, 0.1, 0.1, 0.03), gold(), { p: [0, 1.93, 0.12], parent: spout });
  // the hatch: a golden flap hinged on top of the mouth, it swings out when the toy pops
  const hatchDoor = group(spout, { p: [0, 1.88, 0.16] });
  mesh(roundedBox(1.3, 0.86, 0.06, 0.03), mat("#e3b45a", { metalness: 0.5, roughness: 0.35 }), { p: [0, -0.43, 0], parent: hatchDoor });
  mesh(G.sphere(10), red, { p: [0, -0.7, 0.05], s: 0.08, parent: hatchDoor, shadow: false });
  {
    const top = RAMP0.clone().addScaledVector(flat, -0.25); // the ramp starts a little inside the mouth
    const len = top.distanceTo(RAMP1);
    const ramp = group(g, { p: top.clone().lerp(RAMP1, 0.5).toArray() });
    ramp.rotation.order = "YXZ";
    const dir = RAMP1.clone().sub(top);
    ramp.rotation.y = rampYaw;
    ramp.rotation.x = -Math.atan2(dir.y, Math.hypot(dir.x, dir.z));
    const tex = stripesTexture("#e5343a", "#fffaf0", 8).clone();
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1, 3);
    tex.needsUpdate = true;
    mesh(roundedBox(1.3, 0.12, len, 0.05), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45 }), { parent: ramp, receive: true });
    for (const s of [-1, 1]) mesh(roundedBox(0.1, 0.24, len, 0.04), gold(), { p: [s * 0.65, 0.12, 0], parent: ramp });
  }
  contactShadow(g, 3.2, 3.2, 0.4).position.set(OUT.x, 0.02, OUT.z);
  // a little round rug where the toy shows off
  mesh(G.cyl(40), mat("#b02a33", { roughness: 0.8 }), { p: [OUT.x, 0.02, OUT.z], s: [1.5, 0.04, 1.5], parent: g, receive: true, shadow: false });
  mesh(G.torus(0.05, Math.PI * 2, 40), mat("#e3b45a", { metalness: 0.6, roughness: 0.3 }), { p: [OUT.x, 0.05, OUT.z], s: 1.45, r: [Math.PI / 2, 0, 0], parent: g, shadow: false });
  hangingSign(g, T("decorMachine", "Machine à cadeaux"), { p: [MX, 7.1, -2.4], w: 3.9, top: 14.3 });
  // a warm spot from the front on the rug: the toy shows off in the light
  const showLight = new THREE.SpotLight("#fff0d0", 26, 16, 0.42, 0.6, 1.2);
  showLight.position.set(OUT.x + 2.2, 7.5, OUT.z + 5.5);
  showLight.target.position.set(OUT.x, 1.6, OUT.z);
  g.add(showLight, showLight.target);

  // ---- the order easel, a blueprint of gears pinned on it ------------------------------------------
  const easel = group(g, { p: [-8.3, 0, -0.4], r: [0, 0.5, 0] }); // left of the rug, never behind the toy
  contactShadow(easel, 2.6, 1.4, 0.45);
  for (const x of [-0.9, 0.9]) mesh(G.cyl(8), mat("#6b4129"), { p: [x, 1.6, -0.1], s: [0.08, 3.4, 0.08], r: [-0.1, 0, 0], parent: easel });
  mesh(G.cyl(8), mat("#6b4129"), { p: [0, 1.5, -0.5], s: [0.07, 3.0, 0.07], r: [0.3, 0, 0], parent: easel });
  mesh(roundedBox(2.5, 2.9, 0.1, 0.04), mat("#5a3826", { roughness: 0.8 }), { p: [0, 3.0, -0.06], parent: easel });
  const planTex = canvasTexture(256, 300, (c, w, h) => {
    c.fillStyle = "#2f6fb8";
    c.fillRect(0, 0, w, h);
    c.strokeStyle = "rgba(200,230,255,0.35)";
    c.lineWidth = 2;
    for (let i = 0; i <= w; i += 24) {
      c.beginPath();
      c.moveTo(i, 0);
      c.lineTo(i, h);
      c.stroke();
    }
    for (let i = 0; i <= h; i += 24) {
      c.beginPath();
      c.moveTo(0, i);
      c.lineTo(w, i);
      c.stroke();
    }
    c.strokeStyle = "#eaf6ff";
    c.lineWidth = 5;
    for (const [x, y, r] of [[70, 110, 34], [128, 165, 48], [190, 105, 30], [150, 245, 26]]) {
      c.beginPath();
      for (let i = 0; i <= 64; i++) {
        const a = (i / 64) * Math.PI * 2;
        const rr = r * (1 + (Math.cos(a * Math.round(r / 4)) > 0 ? 0.14 : 0));
        c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
      }
      c.stroke();
    }
  });
  mesh(G.plane(), new THREE.MeshStandardMaterial({ map: planTex, roughness: 0.8 }), { p: [0, 3.0, 0.02], s: [2.2, 2.57, 1], parent: easel, shadow: false });

  // ---- Boulon --------------------------------------------------------------------------------------
  const host = createBoulon();
  host.group.position.set(4.0, 0, 0.8);
  host.group.rotation.y = -0.5;
  g.add(host.group);

  let output = null; // the toy on show
  const extra = new Set();

  // ---- the empty pegs of the puzzle ------------------------------------------------------------------
  async function machineGears(task, sizes) {
    for (const f of fallen) drop(f);
    fallen.clear();
    if (output) {
      drop(output);
      output = null;
    }
    const list = Array.isArray(sizes) ? sizes.filter((s) => GEAR_R[s]) : null;
    if (!list?.length) {
      clearTrain();
      return;
    }
    const t = makeTrain(list);
    const parts = [t.driver.gear, ...t.pegs.map((p) => p.hole), ...t.pegs.map((p) => p.axle)];
    const base = parts.map((o) => o.scale.clone());
    const grow = (o, i, k) => o.scale.copy(base[i]).multiplyScalar(Math.max(0.001, k));
    task.finally(() => parts.forEach((o, i) => grow(o, i, 1)));
    parts.forEach((o, i) => grow(o, i, 0));
    env.sfx("pop");
    await task.tween(600, (k, raw) => {
      parts.forEach((o, i) => grow(o, i, ease.outBack(Math.min(1, Math.max(0, (raw - (i % 4) * 0.12) / 0.6)))));
    }, ease.linear);
  }

  // ---- the three gears of a peg on show, the hole to fill shining -----------------------------------
  function clearDisplay(h, poof = false) {
    if (h.part) {
      if (poof) env.fx.puff(h.slot.getWorldPosition(new THREE.Vector3()), { count: 4, size: 0.3, rise: 0.6, life: 0.6 });
      drop(h.part);
      h.part = null;
    }
  }
  function displayGear(h, size) {
    const gear = buildGear(GEAR_R[size], h.pick.color);
    gear.userData.size = size;
    return gear;
  }
  async function machineOffer(task, i, next) {
    const list = [...hoppers.values()];
    const peg = Number.isInteger(i) ? train?.pegs[i] : null;
    const shown = peg && next && typeof next === "object" ? next : null;
    task.finally(() => {
      for (const h of list) {
        h.plate.scale.setScalar(shown && h.part ? 1 : 0.001);
        if (h.part) h.part.scale.setScalar(1);
      }
    });
    if (list.some((h) => h.part)) {
      await task.tween(200, (k) => list.forEach((h) => h.part?.scale.setScalar(Math.max(0.001, 1 - k))), ease.in);
      for (const h of list) clearDisplay(h);
    }
    for (const f of fallen) drop(f);
    fallen.clear();
    offer = shown;
    current = shown ? i : null;
    if (!shown || peg.gear) {
      ring.visible = false;
      ringGlow.material.opacity = 0;
      await task.tween(200, (k) => list.forEach((h) => h.plate.scale.setScalar(Math.max(0.001, Math.min(h.plate.scale.x, 1 - k)))), ease.in);
      return;
    }
    ring.position.set(peg.x, peg.y, 1.38);
    ring.scale.setScalar(peg.r + 0.06);
    ring.visible = true;
    ringGlow.position.set(peg.x, peg.y, 1.45);
    for (const h of list) {
      const size = shown[h.pick.id];
      if (!GEAR_R[size]) continue;
      h.part = displayGear(h, size);
      h.part.scale.setScalar(0.001);
      h.slot.add(h.part);
    }
    env.sfx("pop");
    await task.tween(620, (k, raw) => {
      list.forEach((h, j) => {
        const e = ease.outBack(Math.min(1, Math.max(0, (raw - j * 0.12) / 0.64)));
        if (!h.part) return;
        h.plate.scale.setScalar(Math.max(0.001, Math.max(h.plate.scale.x, e)));
        h.part.scale.setScalar(Math.max(0.001, e));
      });
    }, ease.linear);
  }

  // ---- a gear goes to its hole: it fits, or it bounces off --------------------------------------------
  async function machineFit(task, i, pickId) {
    const peg = Number.isInteger(i) ? train?.pegs[i] : null;
    const h = hoppers.get(String(pickId));
    if (!peg || !h) return;
    const others = () => {
      for (const o of hoppers.values()) if (o !== h) clearDisplay(o, true);
      for (const o of hoppers.values()) o.plate.scale.setScalar(0.001);
    };
    if (peg.gear) {
      // already in place (Micro Duck brought it): a little clunk, the rest go away
      clearDisplay(h);
      others();
      env.sfx("clunk");
      return;
    }
    const size = offer?.[h.pick.id] ?? h.part?.userData.size ?? peg.size;
    const gear = h.part ?? displayGear(h, size);
    if (!h.part) h.slot.add(gear);
    h.part = null;
    board.attach(gear);
    extra.add(gear);
    const fits = size === peg.size;
    const p0 = gear.position.clone();
    const front = new THREE.Vector3(peg.x, peg.y, FACE_Z + (fits ? 0.6 : 0.9));
    if (fits) {
      task.finally(() => {
        extra.delete(gear);
        if (peg.gear !== gear) seat(peg, gear);
        others();
      });
      env.sfx("whoosh");
      await task.tween(480, (k, raw) => {
        gear.position.lerpVectors(p0, front, k);
        gear.position.y += Math.sin(raw * Math.PI) * 0.5;
        gear.rotation.z = raw * Math.PI * 2;
        gear.rotation.y = 0;
        for (const o of hoppers.values()) if (o !== h && o.part) o.part.scale.setScalar(Math.max(0.001, 1 - k));
      }, ease.inOut);
      others();
      await task.tween(160, (k) => gear.position.lerpVectors(front, new THREE.Vector3(peg.x, peg.y, FACE_Z), k), ease.in);
      extra.delete(gear);
      seat(peg, gear);
      env.sfx("clunk");
      await task.tween(260, (k, raw) => gear.scale.setScalar(1 + Math.sin(raw * Math.PI) * 0.12), ease.linear);
      gear.scale.setScalar(1);
      return;
    }
    // too big: it bumps the edge and bounces off; too small: it wobbles loose and drops
    const big = GEAR_SIZES.indexOf(size) > GEAR_SIZES.indexOf(peg.size);
    const floor = new THREE.Vector3(THREE.MathUtils.clamp(peg.x + (peg.x < 0 ? -1.3 : 1.3), -2.6, 2.6), 0.1, FACE_Z + 1.4 + Math.random() * 0.4);
    task.finally(() => {
      extra.delete(gear);
      gear.position.copy(floor);
      gear.rotation.set(-Math.PI / 2, 0, gear.rotation.z);
      fallen.add(gear);
      h.plate.scale.setScalar(0.001);
    });
    env.sfx("whoosh");
    await task.tween(440, (k, raw) => {
      gear.position.lerpVectors(p0, front, k);
      gear.position.y += Math.sin(raw * Math.PI) * 0.5;
      gear.rotation.z = raw * Math.PI * 1.5;
    }, ease.inOut);
    env.sfx("boing");
    if (big) {
      await task.tween(500, (k, raw) => {
        const s = Math.sin(raw * Math.PI * 3) * (1 - raw);
        gear.position.set(front.x + s * 0.18, front.y, front.z - Math.abs(s) * 0.25);
        gear.rotation.z += 0.02;
      }, ease.linear);
    } else {
      await task.tween(520, (k, raw) => {
        gear.position.set(front.x + Math.sin(raw * Math.PI * 6) * 0.25, front.y - raw * 0.2, front.z - 0.3);
        gear.rotation.z = Math.sin(raw * Math.PI * 6) * 0.6;
      }, ease.linear);
    }
    h.plate.scale.setScalar(0.001);
    await arc(task, gear, floor, 0.6, 480, ease.in, [-Math.PI / 2, 0, 3]);
    env.sfx("clunk");
    env.fx.puff(board.localToWorld(floor.clone()), { count: 5, size: 0.3, rise: 0.4, life: 0.6 });
  }

  // ---- Go: the gears turn, the drumroll, the toy -------------------------------------------------------
  function resolveToy(toy) {
    const out = {};
    for (const s of SLOTS) {
      const pid = toy && typeof toy === "object" ? toy[s] : null;
      out[s] = partId(s, String(pid ?? picks[(Math.random() * picks.length) | 0]?.id));
    }
    return out;
  }

  async function machineRun(task, toySpec) {
    const ids = resolveToy(toySpec);
    if (output) {
      drop(output);
      output = null;
    }
    for (const h of hoppers.values()) {
      clearDisplay(h);
      h.plate.scale.setScalar(0.001);
    }
    for (const f of fallen) drop(f);
    fallen.clear();
    offer = null;
    // a run with holes still empty (the demo, a skipped puzzle): the right gears pop in first
    if (!train) makeTrain(GEAR_SIZES);
    train.pegs.forEach((peg, i) => {
      if (!peg.gear) seat(peg, buildGear(peg.r, picks[i % picks.length]?.color ?? "#e5343a"));
    });
    task.finally(() => {
      running = false;
      shake.position.set(0, 0, 0);
      shake.scale.set(1, 1, 1);
      hatchDoor.rotation.x = 0;
      for (const n of needles) n.rotation.z = -0.6;
      if (!output) placeToy(ids);
      if (output) {
        output.position.copy(OUT);
        output.rotation.set(0, 0.35, 0);
        output.scale.setScalar(TOY_K);
      }
    });
    running = true;
    env.sfx("drumroll");
    env.sfx("machine");
    let nextPuff = 0;
    await task.tween(2000, (k, raw, dt) => {
      speed = 1 + raw * 9;
      const a = Math.sin(raw * Math.PI) * 0.06 + raw * 0.02;
      shake.position.x = Math.sin(raw * 70) * a;
      shake.scale.set(1 + Math.sin(raw * 40) * a * 0.5, 1 - Math.sin(raw * 40) * a * 0.5, 1);
      for (const [i, n] of needles.entries()) n.rotation.z = -0.6 + Math.sin(raw * 30 + i * 2) * 1.2;
      nextPuff -= dt;
      if (nextPuff <= 0) {
        nextPuff = 0.18;
        const c = chimneys[(Math.random() * 2) | 0];
        env.fx.puff(stage.world(c.x, c.y, c.z + 1.4), { count: 3, size: 0.45, rise: 2.4, life: 1.2 });
      }
    }, ease.linear);
    shake.position.set(0, 0, 0);
    shake.scale.set(1, 1, 1);
    // pop! the hatch opens and the toy slides down the ramp
    env.sfx("puff");
    env.sfx("pop");
    const toy = placeToy(ids);
    const rig = toy.userData.rig;
    toy.position.copy(RAMP0).setY(RAMP0.y + 0.1);
    toy.scale.setScalar(0.01);
    toy.rotation.set(0, -Math.PI / 2 + 0.4, 0);
    env.fx.puff(stage.world(RAMP0.x, RAMP0.y + 0.8, RAMP0.z), { count: 10, size: 0.5, rise: 1.4, spread: 1.2, life: 1 });
    await task.tween(260, (k) => {
      hatchDoor.rotation.x = -k * 1.4;
      toy.scale.setScalar(0.01 + k * (TOY_K - 0.01));
    }, ease.outBack);
    env.sfx("slide");
    await task.tween(620, (k) => {
      toy.position.lerpVectors(RAMP0, RAMP1, k);
      toy.position.y += 0.1;
      toy.rotation.y = -Math.PI / 2 + 0.4 + k * (Math.PI / 2 - 0.05);
      rig.feet?.wheels.forEach((w) => (w.rotation.x = -k * 12));
    }, ease.in);
    await arc(task, toy, OUT, 0.5, 300, ease.out);
    hatchDoor.rotation.x = 0;
    running = false;
    env.sfx("boing");
    await task.tween(260, (k, raw) => springTo(rig, 1 - Math.sin(raw * Math.PI) * 0.25), ease.linear);
    springTo(rig, 1);
    env.sfx("tada");
    await showOff(task, toy);
  }

  function placeToy(ids) {
    const toy = buildToy3(ids);
    toy.position.copy(OUT);
    toy.scale.setScalar(TOY_K);
    toy.rotation.set(0, 0.35, 0);
    g.add(toy);
    output = toy;
    return toy;
  }
  // the show-off: the feet decide how it moves, the spring adds its boing, the head its little gag
  async function showOff(task, toy) {
    const rig = toy.userData.rig;
    const feet = rig.ids.feet, body = rig.ids.body, headId = rig.ids.head;
    const base = OUT.clone();
    const springy = body === "spring";
    task.finally(() => {
      rig.lift.position.set(0, 0, 0);
      rig.sway.rotation.set(0, 0, 0);
      rig.sway.position.set(0, 0, 0);
      springTo(rig, 1);
      if (rig.feet?.flame) rig.feet.flame.scale.setScalar(0.35);
      for (const f of rig.feet?.flippers ?? []) f.pad.rotation.x = 0;
      toy.position.copy(base);
    });
    if (feet === "rocket") {
      env.sfx("whoosh");
      await task.tween(300, (k) => springTo(rig, 1 - k * 0.2), ease.out);
      await task.tween(1300, (k, raw) => {
        const h = Math.sin(raw * Math.PI);
        rig.lift.position.y = h * 2.6;
        rig.sway.rotation.y = raw * Math.PI * 2;
        springTo(rig, springy ? 1 + Math.sin(raw * Math.PI * 6) * 0.25 : 1);
        rig.feet.flame.scale.setScalar(0.4 + (raw < 0.7 ? 1.2 : 0.3) + Math.sin(raw * 80) * 0.15);
      }, ease.linear);
      rig.feet.flame.scale.setScalar(0.35);
      env.sfx("boing");
      env.fx.puff(stage.world(base.x, 0.2, base.z), { count: 8, size: 0.4, rise: 0.6, spread: 1.4 });
      await task.tween(320, (k, raw) => springTo(rig, 1 - Math.sin(raw * Math.PI) * 0.25), ease.linear);
    } else if (feet === "flippers") {
      env.sfx("quack");
      await task.tween(1800, (k, raw) => {
        const step = Math.sin(raw * Math.PI * 8);
        rig.sway.rotation.z = step * 0.16;
        rig.sway.rotation.y = Math.sin(raw * Math.PI * 2) * 0.5;
        toy.position.x = base.x + Math.sin(raw * Math.PI * 2) * 0.9;
        rig.lift.position.y = Math.abs(step) * 0.08 + (springy ? Math.abs(Math.sin(raw * Math.PI * 8)) * 0.5 : 0);
        for (const f of rig.feet.flippers) f.pad.rotation.x = Math.max(0, step * f.s) * 0.6;
        if (springy) springTo(rig, 1 + Math.sin(raw * Math.PI * 16) * 0.18);
      }, ease.linear);
    } else {
      // wheels: a little drive there and back, a spin
      env.sfx("whoosh");
      let last = 0;
      await task.tween(1800, (k, raw) => {
        const x = Math.sin(raw * Math.PI * 2) * 1.6;
        toy.position.x = base.x + x;
        const v = x - last;
        last = x;
        rig.feet?.wheels.forEach((w) => (w.rotation.x += v * 5));
        rig.sway.rotation.z = -v * 1.2;
        rig.sway.rotation.y = raw > 0.75 ? (raw - 0.75) * 4 * Math.PI * 2 : 0;
        rig.lift.position.y = springy ? Math.abs(Math.sin(raw * Math.PI * 6)) * 0.6 : 0;
        if (springy) springTo(rig, 1 + Math.sin(raw * Math.PI * 12) * 0.2);
      }, ease.inOut);
    }
    springTo(rig, 1);
    rig.lift.position.y = 0;
    rig.sway.rotation.set(0, 0, 0);
    toy.position.copy(base);
    // the head's little gag
    if (headId === "dragon" && rig.head?.snout) {
      env.sfx("puff");
      env.fx.puff(rig.head.snout.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0.6, 0.1, 0.3)), { count: 6, size: 0.25, rise: 0.8, spread: 0.8, life: 0.8, color: "#ffd8a0" });
    } else env.sfx("pop");
    await task.tween(700, (k, raw) => {
      for (const e of rig.head?.ears ?? []) e.g.rotation.z = e.rest.z + Math.sin(raw * Math.PI * 6) * 0.35 * e.s * (1 - raw);
      if (rig.head) rig.neck.rotation.z = Math.sin(raw * Math.PI * 4) * 0.15 * (1 - raw);
    }, ease.linear);
    if (rig.head) rig.neck.rotation.z = 0;
  }


  // ---- Micro Duck carries the gear that fits to its hole ----------------------------------------------
  const duckSpot = { x: 5.3, z: 2.7, yaw: -0.45 };
  async function duckGear(task, duck) {
    const d = duck.group;
    const peg = current != null ? train?.pegs[current] : null;
    const h = peg && offer ? [...hoppers.values()].find((o) => o.part && offer[o.pick.id] === peg.size) : null;
    if (!peg || peg.gear || !h) {
      duck.play("cheer");
      await task.wait(1300);
      return;
    }
    const gear = h.part;
    h.part = null;
    g.attach(gear);
    gear.scale.setScalar(1); // even if it was still popping up on its hopper
    extra.add(gear);
    const at = g.worldToLocal(pegWorld(peg));
    const lx = at.x, lz = 1.2;
    const onHead = () => d.position.clone().add(new THREE.Vector3(0, duck.height + 0.35 + gear.userData.r, 0));
    task.finally(() => {
      extra.delete(gear);
      if (!peg.gear && gear.parent) seat(peg, gear);
      for (const o of hoppers.values()) o.plate.scale.setScalar(0.001);
    });
    // he waddles under the hoppers, the gear drops into his wings
    await walk(task, duck, MX + h.group.position.x, lz, Math.PI, 4.5);
    env.sfx("whoosh");
    await arc(task, gear, onHead(), 0.4, 520, ease.in, [0, 0, 2]);
    duck.play("cheer");
    env.sfx("quack");
    // he carries it, held high, to below its hole
    const from = d.position.clone();
    const to = new THREE.Vector3(lx, 0, lz);
    duck.play("walk");
    d.rotation.y = Math.atan2(to.x - from.x, to.z - from.z);
    await task.tween(Math.max(300, from.distanceTo(to) * 300), (k) => {
      d.position.lerpVectors(from, to, k);
      gear.position.copy(onHead());
      gear.rotation.z += 0.05;
    }, ease.inOut);
    d.rotation.y = Math.PI;
    duck.play("jump");
    // a hop, and the gear goes onto its peg
    const top = d.position.clone().setY(Math.max(0.3, at.y - duck.height - 0.2));
    await task.tween(420, (k, raw) => {
      d.position.lerpVectors(to, top, k);
      gear.position.copy(onHead());
    }, ease.out);
    const g0 = gear.position.clone();
    await task.tween(260, (k) => gear.position.lerpVectors(g0, at, k), ease.in);
    extra.delete(gear);
    seat(peg, gear);
    env.sfx("clunk");
    duck.play("fall");
    await arc(task, d, to, 0.2, 380, ease.in);
    duck.play("cheer");
    await task.wait(900);
    await walk(task, duck, duckSpot.x, duckSpot.z, duckSpot.yaw, 4.5);
  }

  return {
    id: "machine",
    stage,
    host,
    duckSpot,
    pickables,
    highlight(id, kind) {
      hoppers.get(id)?.pulse.trigger(kind);
    },
    clear() {
      if (output) drop(output);
      output = null;
      for (const p of extra) drop(p);
      extra.clear();
      for (const f of fallen) drop(f);
      fallen.clear();
      for (const h of hoppers.values()) {
        clearDisplay(h);
        h.plate.scale.setScalar(0.001);
        h.pulse.stop();
      }
      clearTrain();
      offer = null;
      running = false;
      speed = 0;
      hatchDoor.rotation.x = 0;
      shake.position.set(0, 0, 0);
      shake.scale.set(1, 1, 1);
    },
    update(dt, t) {
      for (const h of hoppers.values()) {
        h.pulse.update(dt);
        if (h.part) {
          h.part.rotation.z = t * 0.6;
          h.part.rotation.y = Math.sin(t * 1.4 + h.x) * 0.25;
          h.part.position.y = Math.sin(t * 2.2 + h.x) * 0.06;
        }
      }
      // the gear train: what is meshed to the driver turns slowly, all of it fast while it works;
      // with nothing meshed the driver only twitches, stuck
      if (train) {
        if (!running) speed += ((connected() ? 0.6 + connected() * 0.25 : 0) - speed) * Math.min(1, dt * 3);
        const n = running ? train.pegs.length : connected();
        spin += dt * speed;
        train.driver.gear.rotation.z = n || running ? spin : Math.sin(t * 7) * 0.04 * (Math.sin(t * 0.9) > 0.3 ? 1 : 0);
        train.pegs.forEach((p, i) => {
          if (p.gear && i < n) p.gear.rotation.z = spin * p.ratio + (i % 2 ? Math.PI / Math.max(6, Math.round(p.r * 15)) : 0);
        });
      }
      if (current != null && ring.visible) {
        const k = 0.5 + 0.5 * Math.sin(t * 4);
        ringM.opacity = 0.55 + 0.45 * k;
        ringGlow.material.opacity = 0.25 + 0.25 * k;
      }
      for (const gpu of gpus) for (const b of gpu.blades) b.rotation.z += dt * 9;
      spark.led.material.emissiveIntensity = 1.2 + Math.sin(t * 3) * 0.8;
      workshop.update(t);
      sparkGlow.material.opacity = 0.35 + Math.sin(t * 1.5) * 0.12;
      if (output && !output.userData.busy) {
        const rig = output.userData.rig;
        if (rig.feet?.flame) rig.feet.flame.scale.setScalar(0.3 + Math.sin(t * 30) * 0.05);
      }
    },
    methods: { machineGears, machineOffer, machineFit, machineRun },
    gags: { hand_gear: duckGear },
  };
}

// ---- the workshop around the machine (#41) ---------------------------------------------------------
// A real toy workshop all around: a high shelf of toys and presents along the hall wall under
// swags of garland with fairy lights, stockings hanging from the glass, a decorated tree on the
// left, a workbench with its tools under the window on the right, piles of presents in the
// corners. The room's left bay is a toy-shop window: shelves of toys, a little tree with a train
// going round it, a music box and a jack-in-the-box. Everything static is merged into a few
// meshes; what moves is the fairy lights' slow twinkle and the three small toys of the bay, each
// baked into a few meshes of its own.
function buildWorkshop(g, picks) {
  const src = new THREE.Group(); // built here as plain meshes, then baked into `g`
  let seed = 41;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const wood = mat("#6b4129", { roughness: 0.75 });
  const darkWood = mat("#4a2e20", { roughness: 0.8 });
  const iron = mat("#2b2522", { metalness: 0.45, roughness: 0.5 });
  const cream = mat("#fbf7f0", { roughness: 0.8 });
  const goldM = gold();

  // fairy lights: bulbs in two sets that twinkle in turn, each colour glowing (basic, HDR)
  const BULBS = ["#ff4a4a", "#ffc21e", "#52e07f", "#6ab0ff", "#ff9ad5"];
  const bulbs = [[], []];
  let nb = 0;
  const bulb = (x, y, z, size = 0.11) => {
    bulbs[nb % 2].push([x, y, z, BULBS[(nb * 3) % BULBS.length], size]);
    nb++;
  };

  // papers: plain colours, the picks' papers (as in the wrap scene), stripes and dots
  const plain = (c) => mat(c, { roughness: 0.55 });
  const papers = new Map();
  const paper = (key) => {
    if (!papers.has(key)) {
      const [kind, a, b] = key.split(":");
      const pick = picks.find((p) => p.id === a);
      const tex = kind === "pick" && pick ? paperTexture(pick) : kind === "stripes" ? stripesTexture(a, b, 6) : dotsTexture(1, a);
      papers.set(key, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55 }));
    }
    return papers.get(key);
  };
  const PAPERS = ["#c42a33", "#2c6248", "#e3b45a", "#5b7fc4", "#f2e2c8", "#9b6be0", "#3fc1b0", "#ff8fc8",
    "pick:red", "pick:green", "pick:yellow", "stripes:#e5343a:#fffaf0", "stripes:#2fa35a:#fff4e2", "dots:#5ab4e5"];
  const RIBBONS = ["#fff3c4", "#e5343a", "#f2b83a", "#2fa35a"];
  // the props' bow in fewer triangles: there are dozens of them, all far away
  function lowBow(color, size, parent, p) {
    const b = group(parent, { p, s: size });
    const m = mat(color, { roughness: 0.42 });
    for (const sd of [-1, 1]) {
      mesh(G.sphere(8), m, { p: [sd * 0.3, 0.14, 0], s: [0.34, 0.22, 0.17], r: [0, sd * 0.25, sd * 0.42], parent: b });
      mesh(G.box(), m, { p: [sd * 0.16, -0.18, 0.04], s: [0.14, 0.38, 0.04], r: [0.15, 0, sd * 0.45], parent: b });
    }
    mesh(G.sphere(8), m, { p: [0, 0.1, 0.02], s: [0.13, 0.12, 0.12], parent: b });
    return b;
  }
  function present(parent, x, y, z, w, h, d, k, yaw = 0) {
    const key = PAPERS[k % PAPERS.length];
    const b = group(parent, { p: [x, y + h / 2, z], r: [0, yaw, 0] });
    mesh(key.startsWith("#") ? roundedBox(w, h, d, Math.min(0.06, w * 0.08), 1) : G.box(), key.startsWith("#") ? plain(key) : paper(key), { s: key.startsWith("#") ? 1 : [w, h, d], parent: b });
    let rc = RIBBONS[k % RIBBONS.length];
    if (rc === key || (key === "#f2e2c8" && rc === "#fff3c4")) rc = "#e5343a";
    const rm = mat(rc, { roughness: 0.45 });
    const t = 0.1 * Math.min(w, d);
    mesh(G.box(), rm, { s: [w + 0.03, h + 0.03, t], parent: b });
    mesh(G.box(), rm, { s: [t, h + 0.03, d + 0.03], parent: b });
    const bs = Math.min(w, d) * 0.55;
    lowBow(rc, bs, b, [0, h / 2 + 0.1 * bs, 0]);
    return b;
  }
  // a pile: a few presents side by side, a smaller one or two on top
  function pile(parent, x, z, n, size = 1, k0 = 0, yaw = 0, y = 0) {
    const p = group(parent, { p: [x, y, z], r: [0, yaw, 0] });
    const base = [];
    let cx = -((n - 1) * 0.9 * size) / 2;
    for (let i = 0; i < n; i++) {
      const w = (0.7 + rnd() * 0.5) * size, h = (0.55 + rnd() * 0.55) * size, d = (0.7 + rnd() * 0.4) * size;
      const zz = (rnd() - 0.5) * 0.5 * size;
      present(p, cx, 0, zz, w, h, d, k0 + i * 5, (rnd() - 0.5) * 0.6);
      base.push([cx, h, zz, w]);
      cx += 0.9 * size + rnd() * 0.15 * size;
    }
    for (let i = 0; i + 1 < base.length; i += 2) {
      const [ax, ah, az] = base[i], [bx, bh] = base[i + 1];
      const s = (0.45 + rnd() * 0.25) * size;
      present(p, (ax + bx) / 2, Math.max(ah, bh), az * 0.5, s, s * 0.9, s, k0 + 17 + i * 3, rnd());
    }
    return p;
  }
  // a toy of the game, built from its parts
  const toy = (parent, ids, x, y, z, s, yaw = 0) => {
    const t = buildToy3(ids);
    t.position.set(x, y, z);
    t.rotation.y = yaw;
    t.scale.setScalar(s);
    parent.add(t);
    return t;
  };
  const part = (parent, slot, id, x, y, z, s, r = [0, 0, 0]) => {
    const p = buildPart(slot, id).group;
    p.position.set(x, y, z);
    p.rotation.set(...r);
    p.scale.setScalar(s);
    parent.add(p);
    return p;
  };
  const rid = (slot) => PART_IDS[slot][Math.floor(rnd() * 3)];
  const anyToy = () => ({ head: rid("head"), body: rid("body"), feet: rid("feet") });

  // ---- the high shelf along the hall wall, above the glass: toys and presents ----------------------
  const SH = { y: 7.55, z: -7.95, x0: -10.4, x1: 16.5 };
  mesh(roundedBox(SH.x1 - SH.x0, 0.16, 0.95, 0.05, 2), wood, { p: [(SH.x0 + SH.x1) / 2, SH.y, SH.z], parent: src });
  mesh(G.box(), goldM, { p: [(SH.x0 + SH.x1) / 2, SH.y - 0.02, SH.z + 0.48], s: [SH.x1 - SH.x0, 0.06, 0.03], parent: src });
  for (let x = SH.x0 + 0.8; x < SH.x1; x += 3.3) mesh(roundedBox(0.14, 0.5, 0.7, 0.04, 2), darkWood, { p: [x, SH.y - 0.32, SH.z - 0.1], parent: src });
  {
    let x = SH.x0 + 0.9, k = 0;
    while (x < SH.x1 - 0.8) {
      if (k % 3 === 1) {
        // two or three presents
        const n = 2 + (k % 2);
        pile(src, x + 0.35 + (n - 1) * 0.36, SH.z - 0.05, n, 0.8, k * 3, (rnd() - 0.5) * 0.3, SH.y + 0.08);
        x += n * 0.75 + 0.8;
      } else {
        toy(src, anyToy(), x + 0.3, SH.y + 0.08, SH.z, 0.48, (rnd() - 0.5) * 0.8);
        x += 1.35;
      }
      k++;
    }
  }

  // ---- swags of garland on the beam of the hall wall, post to post, with fairy lights and bows -------
  const garlandM = mat("#1f7a43", { roughness: 0.9, flatShading: true });
  const POSTS = [-17, -7.55, 1.1, 9.75, 17];
  for (let i = 0; i + 1 < POSTS.length; i++) {
    const a = new THREE.Vector3(POSTS[i], 9.75, -8.2), b = new THREE.Vector3(POSTS[i + 1], 9.75, -8.2);
    const mid = a.clone().lerp(b, 0.5);
    mid.y -= 1.3;
    const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
    mesh(new THREE.TubeGeometry(curve, 28, 0.2, 7), garlandM, { parent: src });
    const n = Math.round(a.distanceTo(b) * 1.3);
    for (let j = 0; j < n; j++) {
      const p = curve.getPoint((j + 0.5) / n);
      bulb(p.x, p.y - 0.22, p.z + 0.1);
    }
    if (i > 0) bow("#e5343a", 0.7, src, [POSTS[i], 9.75, -7.95]);
  }

  // ---- stockings hanging from the top of the glass frame -------------------------------------------
  const STOCK = ["#c42a33", "#2c6248", "#fbf7f0", "#c42a33", "#2c6248", "#e3b45a"];
  const fur = mat("#ffffff", { roughness: 0.95 });
  function stocking(x, i, y = 6.55, z = -4.0) {
    const c = mat(STOCK[i % STOCK.length], { roughness: 0.75 });
    const band = mat(STOCK[i % STOCK.length] === "#fbf7f0" ? "#c42a33" : "#fbf7f0", { roughness: 0.75 });
    const s = group(src, { p: [x, y, z], r: [0, 0, (rnd() - 0.5) * 0.12] });
    const f = i % 2 ? 1 : -1; // which way the toe points
    mesh(G.torus(0.3, Math.PI * 2, 10), goldM, { p: [0, -0.03, 0], s: 0.07, parent: s });
    mesh(roundedBox(0.4, 0.62, 0.2, 0.08, 2), c, { p: [0, -0.55, 0], parent: s });
    mesh(roundedBox(0.62, 0.3, 0.2, 0.1, 2), c, { p: [f * 0.1, -0.84, 0], parent: s });
    for (const y of [-0.45, -0.64]) mesh(G.box(), band, { p: [0, y, 0], s: [0.405, 0.06, 0.205], parent: s });
    mesh(roundedBox(0.5, 0.2, 0.26, 0.08, 2), fur, { p: [0, -0.18, 0], parent: s });
    mesh(G.sphere(10), goldM, { p: [f * 0.38, -0.84, 0.06], s: 0.06, parent: s });
  }
  [-7.1, -6.0, -4.9, 4.0, 5.1, 6.2].forEach((x, i) => stocking(x, i));

  // ---- the tree on the left: baubles, fairy lights in a spiral, a golden star, presents under it -----
  const TREE = { x: -13.0, z: -7.0, s: 1.0 };
  // the outdoor fir of the game, its snow turned to a lighter green indoors
  const firGeo = firGeometry();
  const col = firGeo.attributes.color, light = new THREE.Color("#2f8a5c");
  for (let i = 0; i < col.count; i++) if (col.getX(i) > 0.8) col.setXYZ(i, light.r, light.g, light.b);
  const tree = new THREE.Mesh(firGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }));
  tree.position.set(TREE.x, 0, TREE.z);
  tree.scale.setScalar(TREE.s);
  tree.receiveShadow = true;
  g.add(tree);
  const TIERS = [[2.3, 2.6, 1.9], [1.85, 2.3, 3.3], [1.35, 2.0, 4.6], [0.85, 1.7, 5.8]];
  const treeR = (y) => Math.max(0, ...TIERS.map(([r, h, y0]) => (y >= y0 && y <= y0 + h ? r * (1 - (y - y0) / h) : 0)));
  const at = (y, a, out = 1.0) => {
    const r = treeR(y) * out * TREE.s;
    return [TREE.x + Math.sin(a) * r, y * TREE.s, TREE.z + Math.cos(a) * r];
  };
  const BAUB = ["#e5343a", "#ffc21e", "#2f8fd8", "#e5343a", "#f2f2f2", "#9b6be0"];
  TIERS.forEach(([, , y0], ti) => {
    const n = 5 - ti;
    for (let j = 0; j < n; j++) {
      const a = (j / (n - 1 || 1) - 0.5) * 2.2 + (ti % 2) * 0.25;
      const p = at(y0 + 0.35, a, 0.86);
      mesh(G.sphere(14), mat(BAUB[(ti * 2 + j) % BAUB.length], { metalness: 0.3, roughness: 0.25 }), { p, s: 0.17 - ti * 0.015, parent: src });
    }
  });
  for (let j = 0; j < 34; j++) {
    const f = j / 33, y = 1.9 + f * 5.4, a = -1.6 + f * Math.PI * 2 * 3.2;
    if (Math.cos(a) < -0.15) continue; // the side we cannot see
    const p = at(y, a, 0.8);
    bulb(p[0], p[1], p[2]);
  }
  const star = mesh(sealGeometry("star", 1, 0.18), mat("#ffd84a", { emissive: "#ffb21e", emissiveIntensity: 1.6, metalness: 0.4, roughness: 0.3 }), { p: [TREE.x, 7.55 * TREE.s + 0.35, TREE.z], s: 0.9, parent: src });
  pile(src, TREE.x + 0.4, TREE.z + 2.0, 3, 0.85, 2, 0.15);
  present(src, TREE.x - 1.7, 0, TREE.z + 1.3, 0.8, 0.6, 0.7, 11, 0.4);
  present(src, TREE.x + 2.2, 0, TREE.z + 1.4, 0.6, 0.9, 0.6, 9, -0.3);

  // ---- the workbench under the window on the right ---------------------------------------------------
  const WB = group(src, { p: [12.7, 0, -7.75] });
  mesh(roundedBox(4.4, 0.22, 1.3, 0.05, 2), wood, { p: [0, 1.75, 0], parent: WB });
  for (const x of [-2.0, 2.0]) for (const z of [-0.5, 0.5]) mesh(G.box(), darkWood, { p: [x, 0.83, z], s: [0.18, 1.66, 0.18], parent: WB });
  mesh(G.box(), darkWood, { p: [0, 0.45, 0], s: [4.0, 0.1, 1.1], parent: WB });
  // a vice on the left corner, a jar of screwdrivers, a hammer, a spool of ribbon, a lamp
  mesh(G.box(), mat("#3e6b52", { metalness: 0.3, roughness: 0.5 }), { p: [-1.75, 2.02, 0.35], s: [0.5, 0.32, 0.4], parent: WB });
  mesh(G.box(), mat("#3e6b52", { metalness: 0.3, roughness: 0.5 }), { p: [-1.75, 2.12, 0.6], s: [0.5, 0.36, 0.12], parent: WB });
  mesh(G.cyl(8), iron, { p: [-1.75, 2.06, 0.8], s: [0.04, 0.6, 0.04], r: [0, 0, Math.PI / 2], parent: WB });
  mesh(G.cyl(14), mat("#cfe6f0", { roughness: 0.2, metalness: 0.1 }), { p: [-0.9, 2.1, 0.1], s: [0.2, 0.5, 0.2], parent: WB });
  ["#e5343a", "#ffc21e", "#2fa35a"].forEach((c, i) => {
    const sd = group(WB, { p: [-0.9 + (i - 1) * 0.08, 2.3, 0.1], r: [(i - 1) * 0.1, 0, (i - 1) * 0.25] });
    mesh(G.cyl(8), mat(c, { roughness: 0.4 }), { p: [0, 0.25, 0], s: [0.05, 0.24, 0.05], parent: sd });
    mesh(G.cyl(6), iron, { p: [0, 0, 0], s: [0.015, 0.3, 0.015], parent: sd });
  });
  const hammer = group(WB, { p: [0.0, 1.9, 0.45], r: [0, 0.4, 0] });
  mesh(G.cyl(8), wood, { s: [0.045, 0.8, 0.045], r: [0, 0, Math.PI / 2], parent: hammer });
  mesh(G.box(), iron, { p: [0.4, 0.04, 0], s: [0.12, 0.14, 0.34], parent: hammer });
  mesh(G.cyl(18), mat("#e5343a", { roughness: 0.5 }), { p: [0.75, 2.02, -0.1], s: [0.26, 0.32, 0.26], r: [Math.PI / 2, 0, 0], parent: WB });
  mesh(G.cyl(18), goldM, { p: [0.75, 2.02, -0.1], s: [0.1, 0.34, 0.1], r: [Math.PI / 2, 0, 0], parent: WB });
  // toys in the making: a head, a body and a pair of wheels waiting to be put together
  part(WB, "head", "rabbit", 1.45, 1.86, 0.15, 0.55, [0, -0.5, 0]);
  part(WB, "feet", "wheels", 0.5, 1.86, 0.35, 0.5, [0, 0.4, 0]);
  const lamp = group(WB, { p: [1.85, 1.86, -0.3] });
  mesh(G.cyl(12), iron, { s: [0.22, 0.06, 0.22], parent: lamp });
  mesh(G.cyl(6), iron, { p: [-0.1, 0.45, 0], s: [0.03, 0.9, 0.03], r: [0, 0, 0.3], parent: lamp });
  mesh(G.cone(14), mat("#2f5a45", { roughness: 0.5, metalness: 0.2 }), { p: [-0.35, 0.92, 0.05], s: [0.22, 0.28, 0.22], r: [0.2, 0, -0.5], parent: lamp });
  mesh(G.sphere(10), mat("#fff0c8", { emissive: "#ffc46e", emissiveIntensity: 3 }), { p: [-0.45, 0.8, 0.1], s: 0.09, parent: lamp });
  // the pegboard behind it: tools and ribbon rolls
  const peg = group(src, { p: [12.7, 3.15, -8.5] });
  mesh(roundedBox(4.2, 1.75, 0.08, 0.03, 2), mat("#c9a878", { roughness: 0.9 }), { parent: peg });
  for (let i = 0; i < 4; i++) mesh(G.cyl(16), mat(["#e5343a", "#2fa35a", "#ffc21e", "#5ab4e5"][i], { roughness: 0.5 }), { p: [-1.45 + i * 0.38, 0.35, 0.2], s: [0.16, 0.3, 0.16], parent: peg });
  mesh(G.cyl(6), iron, { p: [-0.9, 0.35, 0.2], s: [0.025, 1.7, 0.025], r: [0, 0, Math.PI / 2], parent: peg });
  // a saw, a wrench, a pair of scissors (big rings) and a hammer, hanging
  mesh(G.box(), mat("#d8dde4", { metalness: 0.7, roughness: 0.3 }), { p: [0.55, -0.35, 0.08], s: [1.0, 0.28, 0.02], r: [0, 0, -0.05], parent: peg });
  mesh(roundedBox(0.3, 0.32, 0.08, 0.04, 2), wood, { p: [-0.05, -0.32, 0.1], parent: peg });
  mesh(G.box(), iron, { p: [1.4, 0.1, 0.08], s: [0.1, 0.9, 0.03], r: [0, 0, 0.2], parent: peg });
  mesh(G.torus(0.35, Math.PI * 2, 12), iron, { p: [1.32, 0.55, 0.08], s: 0.12, parent: peg });
  for (const s of [-1, 1]) mesh(G.torus(0.3, Math.PI * 2, 12), mat("#e5343a", { roughness: 0.4 }), { p: [1.75 + s * 0.1, -0.45, 0.08], s: 0.1, parent: peg });
  mesh(G.box(), mat("#d8dde4", { metalness: 0.7, roughness: 0.3 }), { p: [1.75, -0.12, 0.08], s: [0.05, 0.5, 0.02], parent: peg });
  pile(src, 10.9, -5.9, 2, 0.75, 6, -0.2);

  // ---- presents waiting by the walls and in the front corners ------------------------------------------
  pile(src, 11.2, -3.2, 3, 1.0, 3, -0.35);
  pile(src, -7.6, 3.0, 2, 0.95, 8, 0.35);
  pile(src, 7.3, 3.6, 2, 0.85, 12, -0.4);
  for (const [x, z, h, r] of [[15.4, -7.1, 2.4, Math.PI * 0.9], [-10.6, -5.6, 2.2, 0.3]]) {
    const cane = candyCane(h);
    cane.position.set(x, 0, z);
    cane.rotation.y = r;
    src.add(cane);
  }

  // ---- the room's left bay: a toy-shop window ---------------------------------------------------------
  // Shelves of finished toys against the back under a string of lights, a little tree with a toy
  // train going round it, a music box and a jack-in-the-box, presents stacked in the corner. It
  // stays behind the glass and in the room's dim light, so the toy on the rug still reads in front.
  const RS = { y: 3.45, z: -8.4, x0: -7.75, x1: -2.95 };
  const RX0 = (RS.x0 + RS.x1) / 2, RW = RS.x1 - RS.x0;
  mesh(G.box(), mat("#7e2c38", { roughness: 0.9, emissive: "#4a1a20", emissiveIntensity: 0.35 }), { p: [RX0, 1.95, -8.79], s: [RW + 0.1, 3.8, 0.04], parent: src });
  for (const x of [RS.x0, (RS.x0 + RS.x1) / 2, RS.x1]) mesh(roundedBox(0.14, 3.4, 0.75, 0.03, 2), darkWood, { p: [x, 1.8, RS.z], parent: src });
  for (const y of [0.32, 1.27, 2.36, RS.y]) {
    mesh(roundedBox(RW + 0.2, 0.14, 0.75, 0.04, 2), darkWood, { p: [RX0, y, RS.z], parent: src });
    mesh(G.box(), goldM, { p: [RX0, y - 0.01, RS.z + 0.38], s: [RW + 0.2, 0.05, 0.02], parent: src });
  }
  // a string of lights in small swags along the front of the two middle shelves
  for (const y of [1.27, 2.36]) {
    for (let i = 0; i <= 16; i++) {
      const f = i / 16;
      bulb(RS.x0 + 0.1 + f * (RW - 0.2), y - 0.1 - 0.12 * Math.abs(Math.sin(f * Math.PI * 4)), RS.z + 0.42, 0.075);
    }
  }
  // a spinning top: two cones point to point, a band and a little handle
  const spinTop = (parent, x, y, z, s, a, b) => {
    const t = group(parent, { p: [x, y, z], s });
    mesh(G.cone(16), mat(a, { roughness: 0.45 }), { p: [0, 0.2, 0], s: [0.32, 0.38, 0.32], r: [Math.PI, 0, 0], parent: t });
    mesh(G.cone(16), mat(b, { roughness: 0.45 }), { p: [0, 0.5, 0], s: [0.32, 0.22, 0.32], parent: t });
    mesh(G.cyl(16), goldM, { p: [0, 0.4, 0], s: [0.33, 0.04, 0.33], parent: t });
    mesh(G.cyl(8), mat("#6b4129"), { p: [0, 0.66, 0], s: [0.04, 0.2, 0.04], parent: t });
  };
  const shopToy = (id, x, y, z, s, yaw = 0) => {
    const t = buildToy(id);
    t.position.set(x, y, z);
    t.rotation.y = yaw;
    t.scale.setScalar(s);
    src.add(t);
  };
  // the lower shelf: one of each, in a row
  {
    const y = 1.34, z = RS.z + 0.05;
    shopToy("teddy", -7.35, y, z, 0.72, 0.2);
    shopToy("train", -6.55, y, z, 0.62, -0.5);
    spinTop(src, -5.85, y, z, 0.95, "#e5343a", "#fff3dc");
    shopToy("robot", -5.0, y, z, 0.72, -0.1);
    shopToy("drum", -4.3, y, z, 0.7);
    shopToy("doll", -3.65, y, z, 0.72, -0.2);
    spinTop(src, -3.2, y, z + 0.1, 0.8, "#2fa35a", "#ffd21e");
  }
  // the middle shelf: a rabbit of the factory (the bear and the dragon sit on the top shelf)
  {
    const y = 2.43, z = RS.z + 0.05;
    toy(src, { head: "rabbit", body: "stripes", feet: "wheels" }, -7.3, y, z, 0.36, 0.3);
    pile(src, -6.4, z, 2, 0.5, 6, 0.1, y);
    shopToy("doll", -5.7, y, z, 0.7, 0.2);
    shopToy("teddy", -4.95, y, z, 0.72, -0.1);
    spinTop(src, -4.25, y, z, 0.85, "#5b7fc4", "#fff3dc");
    shopToy("rocket", -3.5, y, z, 0.8, -0.3);
  }
  // the top shelf, as before
  toy(src, { head: "bear", body: "spots", feet: "wheels" }, -7.0, RS.y + 0.07, RS.z, 0.42, 0.3);
  pile(src, -5.75, RS.z, 2, 0.55, 4, 0.1, RS.y + 0.07);
  toy(src, { head: "dragon", body: "spring", feet: "flippers" }, -4.4, RS.y + 0.07, RS.z, 0.42, -0.3);
  present(src, -3.45, RS.y + 0.07, RS.z, 0.5, 0.5, 0.5, 10, 0.3);
  // the side of the bay: a wall and three short shelves, their toys turned to the room
  mesh(G.box(), mat("#7e2c38", { roughness: 0.9, emissive: "#4a1a20", emissiveIntensity: 0.35 }), { p: [-7.97, 3.3, -6.6], s: [0.04, 6.4, 4.4], parent: src });
  const SS = { x: -7.6, z0: -8.15, z1: -5.75 };
  mesh(roundedBox(0.7, 3.4, 0.12, 0.03, 2), darkWood, { p: [SS.x, 1.8, SS.z1], parent: src });
  for (const y of [0.32, 1.27, 2.36, RS.y]) {
    mesh(roundedBox(0.7, 0.12, SS.z1 - SS.z0, 0.04, 2), darkWood, { p: [SS.x, y, (SS.z0 + SS.z1) / 2], parent: src });
    mesh(G.box(), goldM, { p: [SS.x + 0.36, y - 0.01, (SS.z0 + SS.z1) / 2], s: [0.02, 0.05, SS.z1 - SS.z0], parent: src });
  }
  for (const y of [1.27, 2.36]) {
    for (let i = 0; i <= 8; i++) {
      const f = i / 8;
      bulb(SS.x + 0.4, y - 0.1 - 0.12 * Math.abs(Math.sin(f * Math.PI * 2)), SS.z0 + 0.1 + f * (SS.z1 - SS.z0 - 0.2), 0.075);
    }
  }
  shopToy("teddy", SS.x, 1.34, -7.6, 0.7, 1.0);
  shopToy("car", SS.x, 1.34, -6.45, 0.6, 0.3);
  shopToy("rocket", SS.x, 2.43, -7.55, 0.75, 0.8);
  spinTop(src, SS.x, 2.43, -6.75, 0.85, "#9b6be0", "#fff3dc");
  shopToy("robot", SS.x, 2.43, -6.15, 0.7, 0.9);
  shopToy("drum", SS.x, RS.y + 0.07, -7.45, 0.65, 0.4);
  pile(src, SS.x, -6.35, 2, 0.45, 15, Math.PI / 2, RS.y + 0.07);
  pile(src, SS.x, -6.95, 3, 0.42, 7, Math.PI / 2, 0.39);
  // the bottom shelf, just off the floor: presents in a row
  pile(src, -6.1, RS.z + 0.05, 5, 0.5, 9, 0, 0.39);
  pile(src, -3.9, RS.z + 0.05, 2, 0.5, 13, 0.1, 0.39);

  // a little tree on the floor of the bay, its own lights and a star, a train going round it
  const LT = { x: -6.1, z: -6.55, s: 0.36, r: 1.18 };
  const miniTree = new THREE.Mesh(firGeo, tree.material);
  miniTree.position.set(LT.x, 0.1, LT.z);
  miniTree.scale.setScalar(LT.s);
  g.add(miniTree);
  const atMini = (y, a, out = 0.85) => {
    const r = treeR(y) * out * LT.s;
    return [LT.x + Math.sin(a) * r, 0.1 + y * LT.s, LT.z + Math.cos(a) * r];
  };
  TIERS.forEach(([, , y0], ti) => {
    for (let j = 0; j < 4 - ti; j++) {
      const p = atMini(y0 + 0.4, (j / Math.max(1, 3 - ti) - 0.5) * 2.0 + ti * 0.4);
      mesh(G.sphere(10), mat(BAUB[(ti + j * 2) % BAUB.length], { metalness: 0.3, roughness: 0.25 }), { p, s: 0.075, parent: src });
    }
  });
  for (let j = 0; j < 22; j++) {
    const f = j / 21, y = 2.0 + f * 5.2, a = -1.4 + f * Math.PI * 2 * 2.6;
    if (Math.cos(a) < -0.1) continue;
    const p = atMini(y, a, 0.8);
    bulb(p[0], p[1], p[2], 0.06);
  }
  mesh(star.geometry, star.material, { p: [LT.x, 0.1 + 7.55 * LT.s + 0.14, LT.z], s: 0.36, parent: src });
  // the track: a round wooden bed, two golden rails, sleepers
  const trackGeos = [new THREE.RingGeometry(LT.r - 0.2, LT.r + 0.2, 48), new THREE.TorusGeometry(LT.r - 0.1, 0.025, 4, 64), new THREE.TorusGeometry(LT.r + 0.1, 0.025, 4, 64)];
  mesh(trackGeos[0], mat("#4a2e20", { roughness: 0.85 }), { p: [LT.x, 0.12, LT.z], r: [-Math.PI / 2, 0, 0], parent: src });
  for (const tg of trackGeos.slice(1)) mesh(tg, goldM, { p: [LT.x, 0.17, LT.z], r: [Math.PI / 2, 0, 0], parent: src });
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    mesh(G.box(), wood, { p: [LT.x + Math.sin(a) * LT.r, 0.14, LT.z + Math.cos(a) * LT.r], s: [0.07, 0.04, 0.5], r: [0, a, 0], parent: src });
  }
  // presents under the tree, inside the loop
  present(src, LT.x - 0.45, 0.1, LT.z + 0.5, 0.36, 0.3, 0.32, 3, 0.3);
  present(src, LT.x + 0.5, 0.1, LT.z + 0.4, 0.3, 0.36, 0.3, 8, -0.4);
  // a tower of presents in the back corner, by the shelves
  present(src, -3.45, 0.1, -7.55, 0.8, 0.6, 0.7, 1, 0.15);
  present(src, -3.45, 0.7, -7.55, 0.6, 0.5, 0.55, 5, -0.25);
  present(src, -3.45, 1.2, -7.55, 0.42, 0.38, 0.4, 2, 0.4);

  // the moving toys, each baked into a few meshes of its own
  const bakeMover = (parent, build) => {
    const tmp = new THREE.Group();
    build(tmp);
    tmp.updateMatrixWorld(true);
    const b = batch();
    tmp.traverse((o) => {
      if (o.isMesh && !Array.isArray(o.material)) b.add(o.geometry, o.material, {}, o.matrixWorld);
    });
    b.flush(parent, { shadow: false, receive: true });
  };
  // the train: an engine and two wagons of presents on the circle (one group turns)
  const train = group(g, { p: [LT.x, 0.17, LT.z] });
  const TR = { red: mat("#e5343a"), green: mat("#2fa35a"), yellow: mat("#ffd21e"), dark: mat("#3a3a40") };
  bakeMover(train, (root) => {
    const car = (a) => group(root, { p: [Math.sin(a) * LT.r, 0, Math.cos(a) * LT.r], r: [0, a, 0] });
    const engine = buildToy("train");
    engine.scale.setScalar(0.5);
    engine.rotation.y = Math.PI;
    car(0).add(engine);
    [-0.48, -0.92].forEach((a, i) => {
      const w = car(a);
      mesh(G.rbox(0.1), i ? TR.green : TR.red, { p: [0, 0.14, 0], s: [0.42, 0.16, 0.26], parent: w });
      for (const x of [-0.13, 0.13]) for (const z of [-0.13, 0.13]) mesh(G.cyl(12), TR.yellow, { p: [x, 0.07, z], s: [0.07, 0.04, 0.07], r: [Math.PI / 2, 0, 0], parent: w });
      mesh(G.rbox(0.1), i ? TR.yellow : TR.green, { p: [0, 0.32, 0], s: [0.24, 0.2, 0.2], parent: w });
      mesh(G.box(), i ? TR.red : TR.yellow, { p: [0, 0.32, 0], s: [0.05, 0.21, 0.21], parent: w });
    });
  });
  // the music box: a little dancer turns on its lid
  const MB = group(src, { p: [-4.7, 0.1, -4.95], r: [0, 0.35, 0] });
  mesh(roundedBox(0.7, 0.36, 0.5, 0.05, 2), mat("#ff8fc8", { roughness: 0.5 }), { p: [0, 0.18, 0], parent: MB });
  mesh(G.box(), goldM, { p: [0, 0.3, 0], s: [0.72, 0.04, 0.52], parent: MB });
  mesh(G.cyl(16), goldM, { p: [0.38, 0.18, 0], s: [0.05, 0.1, 0.05], r: [0, 0, Math.PI / 2], parent: MB });
  const dancer = group(g, { p: [-4.7, 0.46, -4.95] });
  bakeMover(dancer, (root) => {
    mesh(G.cyl(20), mat("#fbf7f0", { roughness: 0.4 }), { p: [0, 0.02, 0], s: [0.2, 0.04, 0.2], parent: root });
    const d = buildToy("doll");
    d.scale.setScalar(0.42);
    d.position.y = 0.04;
    root.add(d);
  });
  // the jack-in-the-box: open lid, a spring, a clown's head that bobs
  const JB = group(src, { p: [-7.0, 0.1, -5.0], r: [0, 0.5, 0] });
  mesh(G.box(), paper("stripes:#2fa35a:#fff4e2"), { p: [0, 0.25, 0], s: [0.5, 0.5, 0.5], parent: JB });
  mesh(G.box(), mat("#e5343a", { roughness: 0.5 }), { p: [0, 0.5, -0.27], s: [0.52, 0.04, 0.5], r: [-1.9, 0, 0], parent: JB });
  const jack = group(g, { p: [-7.0, 0.6, -5.0], r: [0, 0.8, 0] });
  bakeMover(jack, (root) => {
    for (let i = 0; i < 5; i++) mesh(G.torus(0.2, Math.PI * 2, 14), goldM, { p: [0, 0.06 + i * 0.07, 0], s: 0.12, r: [Math.PI / 2, 0, 0], parent: root });
    const h = group(root, { p: [0, 0.52, 0], r: [0, -0.3, 0] });
    mesh(G.sphere(16), mat("#fbe3c8", { roughness: 0.5 }), { s: 0.17, parent: h });
    mesh(G.sphere(10), mat("#e5343a", { roughness: 0.4 }), { p: [0, -0.01, 0.17], s: 0.045, parent: h });
    addFace(h, 0.17, { eyeY: 0.25, smileY: -0.35, smile: 0.2 });
    mesh(G.cone(14), mat("#5b7fc4", { roughness: 0.5 }), { p: [0, 0.22, 0], s: [0.14, 0.24, 0.14], r: [0, 0, 0.2], parent: h });
    mesh(G.sphere(8), mat("#ffd21e"), { p: [-0.05, 0.35, 0], s: 0.045, parent: h });
    mesh(G.torus(0.35, Math.PI * 2, 14), mat("#fbf7f0", { roughness: 0.8 }), { p: [0, -0.15, 0], s: [0.15, 0.15, 0.15], r: [Math.PI / 2, 0, 0], parent: h });
  });

  // ---- more Christmas around the GPUs and on the left of the room (#71) --------------------------------
  // a small decorated tree: the fir of the game, baubles, a golden star
  const smallTree = (x, z, sc, y = 0) => {
    const t = new THREE.Mesh(firGeo, tree.material);
    t.position.set(x, y, z);
    t.scale.setScalar(sc);
    g.add(t);
    TIERS.forEach(([r, , y0], ti) => {
      for (let j = 0; j < 4 - ti; j++) {
        const a = (j / Math.max(1, 3 - ti) - 0.5) * 2.2 + ti * 0.5;
        const rr = r * 0.82 * sc;
        mesh(G.sphere(10), mat(BAUB[(ti + j) % BAUB.length], { metalness: 0.3, roughness: 0.25 }), { p: [x + Math.sin(a) * rr, y + (y0 + 0.4) * sc, z + Math.cos(a) * rr], s: 0.2 * sc + 0.03, parent: src });
      }
    });
    mesh(star.geometry, star.material, { p: [x, y + 7.55 * sc + 0.35 * sc, z], s: 0.9 * sc, parent: src });
  };
  // The GPU bay, behind the glass on the right (the room's frame: the rack from x 3.1 to 6.9, z -7.2):
  // candy-striped posts, fairy lights along the shelves, presents on top and at its feet, a tree.
  const GZ = -7.2;
  for (const x of [3.1, 6.9]) {
    for (let i = 0; i < 12; i++) mesh(G.cyl(12), mat(i % 2 ? "#fbf7f0" : "#e5343a", { roughness: 0.5 }), { p: [x, 0.2 + i * 0.4, GZ + 0.62], s: [0.12, 0.2, 0.03], parent: src });
  }
  for (const y of [1.2, 3.0, 4.8]) {
    for (let i = 0; i <= 14; i++) {
      const f = i / 14;
      bulb(3.2 + f * 3.6, y - 0.12 - 0.12 * Math.abs(Math.sin(f * Math.PI * 3)), GZ + 0.66, 0.075);
    }
  }
  pile(src, 4.3, GZ, 2, 0.7, 4, 0.1, 4.82);
  toy(src, { head: "bear", body: "stripes", feet: "rocket" }, 5.9, 4.82, GZ, 0.4, -0.3);
  present(src, 6.5, 4.82, GZ + 0.1, 0.5, 0.45, 0.5, 13, 0.4);
  pile(src, 3.9, GZ + 1.5, 3, 0.55, 9, 0.2);
  pile(src, 6.2, GZ + 1.5, 2, 0.6, 2, -0.2);
  shopToy("drum", 5.05, 0.1, GZ + 1.6, 0.7, 0.2);
  smallTree(7.55, -8.15, 0.42);
  pile(src, 7.4, GZ + 1.7, 2, 0.45, 11, 0.5);
  // the left of the room: a small tree against the glass, a train on the floor, a teddy and a drum by
  // the easel, presents against the glass and behind the easel; the rug stays clear for the new toy
  smallTree(-6.4, -3.3, 0.36);
  pile(src, -9.4, -1.4, 3, 0.75, 5, 0.3);
  pile(src, -8.1, -3.5, 2, 0.7, 14, -0.1);
  present(src, -5.1, 0, -3.6, 0.7, 1.0, 0.7, 6, 0.2);
  present(src, -5.1, 1.0, -3.6, 0.5, 0.45, 0.5, 15, -0.3);
  shopToy("train", -7.4, 0, 1.6, 1.1, 0.9);
  shopToy("teddy", -9.9, 0, 0.9, 1.15, 0.6);
  shopToy("drum", -9.2, 0, 2.2, 0.9, 0.3);
  shopToy("robot", -6.6, 0, -2.4, 0.95, 0.3);
  spinTop(src, -8.4, 0, 2.0, 1.2, "#5b7fc4", "#fff3dc");
  {
    const cane = candyCane(1.9);
    cane.position.set(-7.0, 0, -2.5);
    cane.rotation.y = 0.6;
    src.add(cane);
  }

  // ---- the far left, by the big tree and the window (#136) -----------------------------------------
  // On the wall (its face at z -8.7): a swag of garland under the high shelf, stockings on a rail under
  // the window, a wreath and a picture left of it, a picture and a small tool board right of the tree. On the floor:
  // piles of presents, a crate of toys, toys left out. All of it outside the play area.
  const WZ = -8.68;
  const swag = (x0, x1, y, sag) => {
    const a = new THREE.Vector3(x0, y, WZ + 0.15), b = new THREE.Vector3(x1, y, WZ + 0.15);
    const curve = new THREE.QuadraticBezierCurve3(a, a.clone().lerp(b, 0.5).setY(y - sag), b);
    mesh(new THREE.TubeGeometry(curve, 20, 0.16, 7), garlandM, { parent: src });
    const n = Math.round(a.distanceTo(b) * 1.4);
    for (let j = 0; j < n; j++) {
      const q = curve.getPoint((j + 0.5) / n);
      bulb(q.x, q.y - 0.18, q.z + 0.12, 0.09);
    }
    bow("#e5343a", 0.5, src, [x1, y, WZ + 0.3]);
  };
  swag(-21.4, -19.0, 7.1, 0.7);
  swag(-16.2, -13.0, 7.1, 0.8);
  swag(-13.0, -10.6, 7.1, 0.7);
  swag(-10.6, -8.3, 6.95, 0.6);
  // the wreath, left of the window: fir tufts in a ring, red berries, a bow at the bottom
  {
    const W = group(src, { p: [-20.0, 5.9, WZ + 0.2] });
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      mesh(G.sphere(6), garlandM, { p: [Math.cos(a) * 0.62, Math.sin(a) * 0.62, 0], s: [0.3, 0.26, 0.2], r: [i, i * 0.7, a], parent: W });
    }
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + 0.3;
      mesh(G.sphere(8), mat("#e5343a", { roughness: 0.35 }), { p: [Math.cos(a) * 0.66, Math.sin(a) * 0.66, 0.2], s: 0.08, parent: W });
    }
    bow("#e5343a", 0.55, W, [0, -0.62, 0.22]);
  }
  // stockings on a little rail under the window
  mesh(roundedBox(4.0, 0.16, 0.22, 0.05, 2), darkWood, { p: [-17.0, 4.0, WZ + 0.1], parent: src });
  for (const x of [-16.0, -16.75, -17.5, -18.25]) mesh(G.sphere(8), goldM, { p: [x, 4.0, WZ + 0.24], s: 0.07, parent: src });
  [-16.0, -16.75, -17.5, -18.25].forEach((x, i) => stocking(x, i + 1, 3.95, WZ + 0.25));
  // framed pictures: a fir under the stars, and a sleigh under the moon (drawn on canvas)
  const framed = (x, y, w, h, draw) => {
    const f = group(src, { p: [x, y, WZ + 0.06] });
    mesh(roundedBox(w + 0.24, h + 0.24, 0.1, 0.04, 2), goldM, { parent: f });
    const tex = canvasTexture(128, Math.round((128 * h) / w), draw);
    mesh(G.plane(), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 }), { p: [0, 0, 0.06], s: [w, h, 1], parent: f });
  };
  framed(-11.0, 4.55, 0.9, 1.15, (c, w, h) => {
    c.fillStyle = "#1d3566";
    c.fillRect(0, 0, w, h);
    c.fillStyle = "#fbf7f0";
    c.fillRect(0, h * 0.78, w, h);
    for (const [x, y] of [[20, 20], [100, 30], [60, 14], [30, 60], [108, 70]]) c.fillRect(x, y, 4, 4);
    c.fillStyle = "#2f8a5c";
    for (let i = 0; i < 3; i++) {
      c.beginPath();
      c.moveTo(w / 2, h * (0.22 + i * 0.16));
      c.lineTo(w / 2 - 22 - i * 10, h * (0.46 + i * 0.16));
      c.lineTo(w / 2 + 22 + i * 10, h * (0.46 + i * 0.16));
      c.fill();
    }
    c.fillStyle = "#ffd21e";
    c.fillRect(w / 2 - 6, h * 0.18, 12, 12);
  });
  framed(-20.0, 4.05, 1.1, 0.85, (c, w, h) => {
    c.fillStyle = "#c42a33";
    c.fillRect(0, 0, w, h);
    c.fillStyle = "#fff3c4";
    c.beginPath();
    c.arc(w * 0.68, h * 0.4, h * 0.26, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "#3a1a14";
    c.fillRect(w * 0.18, h * 0.66, w * 0.42, h * 0.08);
    c.fillRect(w * 0.18, h * 0.5, w * 0.1, h * 0.18);
    c.fillRect(w * 0.5, h * 0.42, w * 0.08, h * 0.26);
  });
  // a small tool board: a hammer, a wrench, spools of ribbon
  {
    const tb = group(src, { p: [-12.4, 5.05, WZ + 0.05] });
    mesh(roundedBox(1.7, 1.05, 0.06, 0.03, 2), mat("#c9a878", { roughness: 0.9 }), { parent: tb });
    for (let i = 0; i < 3; i++) mesh(G.cyl(14), mat(["#e5343a", "#2fa35a", "#ffc21e"][i], { roughness: 0.5 }), { p: [-0.5 + i * 0.3, 0.25, 0.14], s: [0.12, 0.22, 0.12], r: [0, 0, Math.PI / 2], parent: tb });
    mesh(G.cyl(8), wood, { p: [0.45, -0.1, 0.06], s: [0.04, 0.65, 0.04], r: [0, 0, 0.3], parent: tb });
    mesh(G.box(), iron, { p: [0.55, 0.22, 0.06], s: [0.32, 0.1, 0.08], r: [0, 0, 0.3], parent: tb });
    mesh(G.box(), iron, { p: [-0.35, -0.22, 0.05], s: [0.6, 0.08, 0.03], r: [0, 0, 0.1], parent: tb });
    mesh(G.torus(0.35, Math.PI * 2, 12), iron, { p: [-0.7, -0.18, 0.05], s: 0.12, parent: tb });
  }
  // on the floor: presents by the tree and under the window, a crate of toys, toys left out
  pile(src, -10.6, -3.3, 3, 0.85, 3, 0.25);
  pile(src, -16.4, -6.6, 3, 0.9, 10, 0.1);
  pile(src, -15.2, -3.4, 2, 0.8, 7, -0.4);
  pile(src, -12.6, -1.2, 2, 0.75, 12, 0.5);
  present(src, -11.3, 0, 0.6, 0.8, 0.7, 0.8, 4, 0.3);
  present(src, -11.3, 0.7, 0.6, 0.5, 0.45, 0.5, 9, -0.2);
  {
    const crate = group(src, { p: [-13.6, 0, 0.2], r: [0, 0.35, 0] });
    mesh(roundedBox(1.5, 0.8, 1.0, 0.04, 2), wood, { p: [0, 0.4, 0], parent: crate });
    for (const y of [0.22, 0.6]) mesh(G.box(), darkWood, { p: [0, y, 0.51], s: [1.52, 0.1, 0.03], parent: crate });
    shopToy("teddy", -13.9, 0.6, 0.1, 0.8, 0.5);
    shopToy("rocket", -13.15, 0.55, 0.25, 0.85, -0.3);
  }
  toy(src, anyToy(), -12.1, 0, 1.9, 0.55, 0.7);
  shopToy("car", -14.4, 0, 1.8, 0.9, 1.1);
  spinTop(src, -15.6, 0, 0.3, 1.1, "#e5343a", "#fff3dc");
  shopToy("doll", -16.8, 0, -4.8, 1.0, 0.6);

  // ---- bake: one mesh per material ---------------------------------------------------------------------
  src.updateMatrixWorld(true);
  const B = batch();
  const same = new Map(); // materials that look alike far away share one draw call
  src.traverse((o) => {
    if (!o.isMesh || Array.isArray(o.material)) return;
    const m = o.material;
    const key = [m.type, m.color?.getHexString(), m.map?.uuid, m.emissive?.getHexString(), m.emissiveIntensity, m.metalness > 0.3].join(":");
    if (!same.has(key)) same.set(key, m);
    B.add(o.geometry, same.get(key), {}, o.matrixWorld);
  });
  B.flush(g, { shadow: false, receive: true });
  src.traverse((o) => {
    if (o.isMesh && o.geometry.type === "TubeGeometry") o.geometry.dispose();
  });
  trackGeos.forEach((tg) => tg.dispose());

  const sets = bulbs.map((list) => {
    const m = new THREE.MeshBasicMaterial({ color: "#ffffff" });
    const im = new THREE.InstancedMesh(G.sphere(8), m, list.length);
    const d = new THREE.Object3D(), c = new THREE.Color();
    list.forEach(([x, y, z, col, size], i) => {
      d.position.set(x, y, z);
      d.scale.setScalar(size);
      d.updateMatrix();
      im.setMatrixAt(i, d.matrix);
      im.setColorAt(i, c.set(col).multiplyScalar(2.2));
    });
    g.add(im);
    return m;
  });
  const starGlow = glowSprite("#ffd56a", 2.2, 0.55);
  starGlow.position.set(TREE.x, 7.55 * TREE.s + 0.4, TREE.z + 0.2);
  g.add(starGlow);

  return {
    // the fairy lights breathe slowly, the two sets in turn; in the bay, the train goes round the
    // tree, the dancer turns and the jack bobs on his spring
    update(t) {
      train.rotation.y = t * 0.45;
      dancer.rotation.y = t * 0.9;
      jack.position.y = 0.6 + Math.abs(Math.sin(t * 1.8)) * 0.08;
      const k = 0.5 + 0.5 * Math.sin(t * 1.6);
      sets[0].color.setScalar(0.55 + 0.45 * k);
      sets[1].color.setScalar(1.0 - 0.45 * k);
    },
  };
}
