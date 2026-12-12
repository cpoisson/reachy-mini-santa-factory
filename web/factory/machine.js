// The present machine with Boulon: the toy inventor. The three hoppers show the three parts of a
// slot (head, body, feet) on their pick colours; a chosen part drops in and the porthole shows the
// toy growing on its blueprint; the lever, a drumroll, and the toy slides down the ramp and shows
// off. The order letter on the easel wishes one part. Behind the glass, the machine room with its
// gift-wrapped GPUs, a toy-shop window in its left bay, and the small golden machine.

import * as THREE from "three";
import { makeStage } from "./rail.js";
import { mat, mesh, group, G, gold, addFace, roundedBox, contactShadow, batch } from "./mats.js";
import { badge, buildGpu, buildSpark, buildGarland, buildBaubles, glowSprite, hangingSign, bow, candyCane, firGeometry, buildToy } from "./props.js";
import { canvasTexture, stripesTexture, paperTexture, dotsTexture } from "./textures.js";
import { sealGeometry } from "./seals.js";
import { createBoulon } from "./hosts.js";
import { ease } from "./tasks.js";
import { arc, walk, pulser, drop } from "./kit.js";
import { buildPart, buildToy3, springTo, PART_IDS, FEET_TOP, BODY_H } from "./toyparts.js";

const MX = -0.6; // machine centre x
const HOP_Y = 3.75; // top of the machine, where the hoppers sit
const SHOW_Y = 1.55; // the parts float this high above their hopper
const SLOTS = ["head", "body", "feet"];
const DEFAULT_PARTS = {
  head: { red: "bear", green: "rabbit", yellow: "dragon" },
  body: { red: "spots", green: "stripes", yellow: "spring" },
  feet: { red: "wheels", green: "rocket", yellow: "flippers" },
};
const OUT = new THREE.Vector3(-4.3, 0, 0.5); // where the toy lands and shows off
const TOY_K = 1.45; // the size of the finished toy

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
  // two little gauges on the front, their needles dance while it works
  const needles = [];
  for (const x of [-1.85, 1.85]) {
    mesh(G.cyl(20), mat("#fbf4e4", { roughness: 0.4 }), { p: [x, 2.6, 1.31], s: [0.3, 0.05, 0.3], r: [Math.PI / 2, 0, 0], parent: shake, shadow: false });
    mesh(G.torus(0.16, Math.PI * 2, 20), gold(), { p: [x, 2.6, 1.34], s: 0.32, parent: shake, shadow: false });
    const n = group(shake, { p: [x, 2.6, 1.36], r: [0, 0, -0.6] });
    mesh(G.box(), mat("#c42a33"), { p: [0, 0.1, 0], s: [0.03, 0.2, 0.02], parent: n, shadow: false });
    needles.push(n);
  }
  for (const x of [-2.2, 2.2]) mesh(G.sphere(12), gold(), { p: [x, 3.35, 1.3], s: 0.22, parent: shake });
  for (const x of [-1.6, 1.6]) mesh(G.cyl(12), mat("#3a3f4a"), { p: [x, 0.2, 0.9], s: [0.35, 0.4, 0.35], parent: shake });
  // the porthole: a blueprint where the toy grows, a smile when it is empty
  const port = group(shake, { p: [0, 1.72, 1.32] });
  const bpTex = canvasTexture(256, 256, (c, w, h) => {
    const r = c.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w / 2);
    r.addColorStop(0, "#2f6fb8");
    r.addColorStop(1, "#173a6e");
    c.fillStyle = r;
    c.fillRect(0, 0, w, h);
    c.strokeStyle = "rgba(200,230,255,0.35)";
    c.lineWidth = 2;
    for (let i = 0; i <= w; i += 24) {
      c.beginPath();
      c.moveTo(i, 0);
      c.lineTo(i, h);
      c.moveTo(0, i);
      c.lineTo(w, i);
      c.stroke();
    }
  });
  mesh(G.cyl(28), [mat("#173a6e"), new THREE.MeshStandardMaterial({ map: bpTex, roughness: 0.4, emissive: "#ffffff", emissiveMap: bpTex, emissiveIntensity: 0.35 }), mat("#173a6e")], { s: [1.05, 0.06, 1.05], r: [Math.PI / 2, 0, 0], parent: port, shadow: false });
  mesh(G.torus(0.13, Math.PI * 2, 32), gold(), { s: 1.08, parent: port, shadow: false });
  const portFace = group(port, { p: [0, 0, 0.04] });
  addFace(portFace, 0.95, { eyeY: 0.38, smileY: 0.1, smile: 0.32, mouth: "#ffd21e", cheeks: false }).group.position.z = -0.92;
  const blueprint = group(port, { p: [0, -0.78, 0.12], s: 0.6 }); // the toy growing
  let mini = { head: null, body: null, feet: null };
  // chimneys
  const chimneys = [-1.5, 1.6].map((x) => {
    mesh(G.cyl(12), mat("#c9953f", { metalness: 0.5, roughness: 0.35 }), { p: [x, 4.4, -0.9], s: [0.28, 1.6, 0.28], parent: shake });
    mesh(G.cyl(12), mat("#c9953f", { metalness: 0.5, roughness: 0.35 }), { p: [x, 5.25, -0.9], s: [0.4, 0.2, 0.4], parent: shake });
    return new THREE.Vector3(MX + x, 5.5, -2.3);
  });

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
    // the display: a round plate in the pick colour behind the part, a golden ring, the seal
    const disp = group(h, { p: [0, SHOW_Y, -0.35] });
    const plate = group(disp);
    mesh(G.cyl(40), mat(p.color, { roughness: 0.5, emissive: p.color, emissiveIntensity: 0.18 }), { s: [0.82, 0.08, 0.82], r: [Math.PI / 2, 0, 0], parent: plate });
    mesh(G.cyl(40), mat("#fff6e4", { roughness: 0.6 }), { p: [0, 0, 0.045], s: [0.68, 0.02, 0.68], r: [Math.PI / 2, 0, 0], parent: plate, shadow: false });
    mesh(G.torus(0.06, Math.PI * 2, 48), gold(), { s: 0.82, parent: plate, shadow: false });
    badge(p, 0.42, plate, [0.6, -0.6, 0.08]);
    mesh(G.cyl(8), gold(), { p: [0, -0.75, -0.05], s: [0.05, 0.3, 0.05], parent: plate, shadow: false });
    plate.scale.setScalar(0.001);
    const slot = group(disp, { p: [0, 0, 0.5] }); // the part, turning in front of the plate
    inner.userData.pick = p.id;
    h.userData.pick = p.id;
    disp.userData.pick = p.id;
    hoppers.set(p.id, { group: h, inner, disp, plate, slot, part: null, x: MX + x, pick: p, pulse: pulser(inner, "#fff2a8", 2.6, 0.5) });
    pickables.push(h);
  });
  let staged = null; // the slot on show

  // ---- the lever ---------------------------------------------------------------------------------
  const lever = group(shake, { p: [2.65, 2.2, 0.4] });
  mesh(G.cyl(14), mat("#3a3f4a"), { s: [0.35, 0.3, 0.35], r: [0, 0, Math.PI / 2], parent: lever });
  const arm = group(lever);
  mesh(G.cyl(8), mat("#c9953f", { metalness: 0.5 }), { p: [0.3, 0.7, 0], s: [0.07, 1.4, 0.07], parent: arm });
  mesh(G.sphere(16), red, { p: [0.3, 1.45, 0], s: 0.28, parent: arm });
  let leverDown = false;
  const setLever = (k) => (arm.rotation.x = k * 1.25);

  // ---- the ramp: a candy-striped slide from a hatch on the left side down to the floor -------------
  const hatch = group(shake, { p: [-2.45, 1.2, 0.4] });
  mesh(roundedBox(0.12, 1.2, 1.3, 0.05), mat("#2c6248", { roughness: 0.5 }), { parent: hatch });
  const hatchDoor = group(hatch, { p: [-0.07, 0.6, 0] });
  mesh(roundedBox(0.08, 1.1, 1.2, 0.04), mat("#e3b45a", { metalness: 0.5, roughness: 0.35 }), { p: [0, -0.55, 0], parent: hatchDoor });
  const RAMP0 = new THREE.Vector3(MX - 2.6, 1.0, -0.6), RAMP1 = new THREE.Vector3(OUT.x + 0.2, 0.05, OUT.z - 0.6);
  {
    const len = RAMP0.distanceTo(RAMP1);
    const ramp = group(g, { p: RAMP0.clone().lerp(RAMP1, 0.5).toArray() });
    ramp.rotation.order = "YXZ";
    const dir = RAMP1.clone().sub(RAMP0);
    ramp.rotation.y = Math.atan2(dir.x, dir.z);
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

  // ---- the order easel ---------------------------------------------------------------------------------
  const board = group(g, { p: [-8.3, 0, -0.4], r: [0, 0.5, 0] }); // left of the rug, never behind the toy
  contactShadow(board, 2.6, 1.4, 0.45);
  for (const x of [-0.9, 0.9]) mesh(G.cyl(8), mat("#6b4129"), { p: [x, 1.6, -0.1], s: [0.08, 3.4, 0.08], r: [-0.1, 0, 0], parent: board });
  mesh(G.cyl(8), mat("#6b4129"), { p: [0, 1.5, -0.5], s: [0.07, 3.0, 0.07], r: [0.3, 0, 0], parent: board });
  mesh(roundedBox(2.5, 2.9, 0.1, 0.04), mat("#5a3826", { roughness: 0.8 }), { p: [0, 3.0, -0.06], parent: board });
  const letterTex = canvasTexture(256, 300, (c, w, h) => {
    c.fillStyle = "#fff6e4";
    c.fillRect(0, 0, w, h);
    c.strokeStyle = "#c42a33";
    c.lineWidth = 10;
    c.setLineDash([18, 10]);
    c.strokeRect(12, 12, w - 24, h - 24);
    c.setLineDash([]);
    c.strokeStyle = "#c9a878";
    c.lineWidth = 5;
    c.lineCap = "round";
    for (let i = 0; i < 2; i++) {
      c.beginPath();
      for (let x = 40; x <= w - 40; x += 4) c.lineTo(x, 46 + i * 22 + Math.sin(x * 0.12 + i) * 3);
      c.stroke();
    }
  });
  const letter = mesh(G.plane(), new THREE.MeshStandardMaterial({ map: letterTex, roughness: 0.8 }), { p: [0, 3.0, 0.02], s: [2.2, 2.57, 1], parent: board, shadow: false });
  void letter;
  const wishSpot = group(board, { p: [0, 2.72, 0.45] });
  let wish = null; // { holder, part }

  // ---- Boulon --------------------------------------------------------------------------------------
  const host = createBoulon();
  host.group.position.set(4.0, 0, 0.8);
  host.group.rotation.y = -0.5;
  g.add(host.group);

  let output = null; // the toy on show
  const extra = new Set();

  // ---- the order letter: one wished part, drawn as the part itself ---------------------------------
  async function machineOrder(task, w) {
    if (wish) {
      const old = wish.holder;
      wish = null;
      env.tasks.run("machine:order-out", async (t) => {
        t.finally(() => drop(old));
        await t.tween(260, (k) => old.scale.setScalar(Math.max(0.001, 1 - k)), ease.in);
      });
    }
    if (!w || !SLOTS.includes(w.slot)) return;
    const id = partId(w.slot, w.pickId);
    if (!id) return;
    const holder = group(wishSpot);
    const pt = buildPart(w.slot, id);
    const box = new THREE.Box3().setFromObject(pt.group);
    const size = box.getSize(new THREE.Vector3());
    const sc = 1.25 / Math.max(size.x, size.y, 0.3);
    pt.group.scale.setScalar(sc);
    pt.group.position.y = -((box.min.y + box.max.y) / 2) * sc;
    holder.add(pt.group);
    const p = env.pickById(w.pickId);
    if (p) badge(p, 0.62, holder, [0.72, -0.9, -0.3]);
    holder.scale.setScalar(0.001);
    wish = { holder, part: pt.group };
    task.finally(() => holder.scale.setScalar(1));
    env.sfx("paper");
    await task.tween(550, (k) => {
      holder.scale.setScalar(Math.max(0.001, k));
      holder.rotation.z = (1 - k) * 0.6;
    }, ease.outBack);
    env.fx.sparkle(stage.world(-6.5, 3.0, 0.2), { count: 24, colors: ["#ffd21e", "#fff6c8"], speed: 2, life: 0.8 });
  }

  // ---- the three parts of a slot on show -------------------------------------------------------------
  function clearDisplay(h, poof = false) {
    if (h.part) {
      if (poof) env.fx.puff(h.slot.getWorldPosition(new THREE.Vector3()), { count: 4, size: 0.3, rise: 0.6, life: 0.6 });
      drop(h.part);
      h.part = null;
    }
  }
  function framePart(slot, id) {
    const pt = buildPart(slot, id);
    const box = new THREE.Box3().setFromObject(pt.group);
    const size = box.getSize(new THREE.Vector3());
    const sc = (slot === "feet" ? 1.25 : 1.15) / Math.max(size.x, size.y, 0.3);
    const holder = new THREE.Group();
    const tilt = new THREE.Group(); // feet are seen a little from above: their wheels and flippers show
    tilt.rotation.x = slot === "feet" ? 0.5 : 0.12;
    pt.group.scale.setScalar(sc);
    pt.group.position.y = -((box.min.y + box.max.y) / 2) * sc;
    tilt.add(pt.group);
    holder.add(tilt);
    holder.userData.rig = pt.rig;
    return holder;
  }
  async function machineStage(task, slot) {
    const s = SLOTS.includes(slot) ? slot : null;
    const list = [...hoppers.values()];
    task.finally(() => {
      for (const h of list) {
        h.plate.scale.setScalar(s ? 1 : 0.001);
        if (h.part) h.part.scale.setScalar(1);
      }
    });
    if (staged || list.some((h) => h.part)) {
      await task.tween(200, (k) => list.forEach((h) => h.part?.scale.setScalar(Math.max(0.001, 1 - k))), ease.in);
      for (const h of list) clearDisplay(h);
    }
    staged = s;
    if (!s) {
      await task.tween(200, (k) => list.forEach((h) => h.plate.scale.setScalar(Math.max(0.001, 1 - k))), ease.in);
      return;
    }
    for (const h of list) {
      h.part = framePart(s, partId(s, h.pick.id));
      h.part.scale.setScalar(0.001);
      h.slot.add(h.part);
    }
    env.sfx("pop");
    await task.tween(620, (k, raw) => {
      list.forEach((h, i) => {
        const kk = Math.min(1, Math.max(0, (raw - i * 0.12) / 0.64));
        const e = ease.outBack(kk);
        h.plate.scale.setScalar(Math.max(0.001, Math.max(h.plate.scale.x, e)));
        h.part?.scale.setScalar(Math.max(0.001, e));
      });
    }, ease.linear);
    for (const h of list) env.fx.sparkle(h.slot.getWorldPosition(new THREE.Vector3()), { count: 14, color: h.pick.color, speed: 2, life: 0.7 });
  }

  // ---- a part drops in, and the toy grows on the blueprint ----------------------------------------------
  function setMini(slot, id) {
    if (mini[slot]) drop(mini[slot]);
    mini[slot] = null;
    const all = { head: mini.head?.userData.id, body: mini.body?.userData.id, feet: mini.feet?.userData.id, [slot]: id };
    // rebuild the little toy from its parts (cheap: a handful of meshes)
    blueprint.clear();
    mini = { head: null, body: null, feet: null };
    const toy = buildToy3(all);
    toy.traverse((m) => (m.castShadow = false));
    blueprint.add(toy);
    for (const k of SLOTS) if (all[k]) mini[k] = { userData: { id: all[k] } };
    portFace.visible = false;
    return toy;
  }
  function clearMini() {
    blueprint.clear();
    mini = { head: null, body: null, feet: null };
    portFace.visible = true;
  }
  const miniIds = () => ({ head: mini.head?.userData.id, body: mini.body?.userData.id, feet: mini.feet?.userData.id });

  async function machineFeed(task, slot, pickId) {
    const s = SLOTS.includes(slot) ? slot : null;
    const h = hoppers.get(String(pickId));
    if (!s || !h) return;
    const id = partId(s, h.pick.id);
    // the chosen part falls into its hopper; the two others go away
    let part = staged === s ? h.part : null;
    if (part) h.part = null;
    else {
      part = framePart(s, id);
      h.slot.add(part);
    }
    for (const o of hoppers.values()) if (o !== h) clearDisplay(o, true);
    staged = null;
    const from = part.getWorldPosition(new THREE.Vector3());
    g.attach(part);
    extra.add(part);
    task.finally(() => {
      extra.delete(part);
      drop(part);
      for (const o of hoppers.values()) o.plate.scale.setScalar(0.001);
      if (!miniIds()[s] || miniIds()[s] !== id) setMini(s, id);
    });
    void from;
    const p0 = part.position.clone();
    const into = new THREE.Vector3(h.x, HOP_Y + 0.5, -1.05);
    env.sfx("whoosh");
    await task.tween(420, (k, raw) => {
      part.position.lerpVectors(p0, into, k);
      part.position.y += Math.sin(raw * Math.PI) * 0.6;
      part.scale.setScalar(Math.max(0.001, 1 - k * 0.7));
      part.rotation.y = raw * Math.PI * 2;
      for (const o of hoppers.values()) o.plate.scale.setScalar(Math.max(0.001, 1 - k));
    }, ease.in);
    extra.delete(part);
    drop(part);
    env.sfx("clunk");
    h.pulse.trigger("ok");
    await task.tween(260, (k, raw) => (shake.scale.set(1 + Math.sin(raw * Math.PI) * 0.03, 1 - Math.sin(raw * Math.PI) * 0.04, 1)), ease.linear);
    shake.scale.set(1, 1, 1);
    // the toy grows behind the porthole
    const toy = setMini(s, id);
    env.sfx("pop");
    env.fx.sparkle(stage.world(MX, 1.8, 0.4), { count: 26, colors: ["#bfe4ff", "#ffffff", "#ffd21e"], speed: 2.2, life: 0.8 });
    toy.scale.setScalar(0.001);
    await task.tween(380, (k) => toy.scale.setScalar(Math.max(0.001, k)), ease.outBack);
  }

  // ---- the lever, the drumroll, the toy -------------------------------------------------------------------
  async function pullLever(task) {
    if (leverDown) return;
    env.sfx("clunk");
    await task.tween(350, (k) => setLever(k), ease.outBack);
    leverDown = true;
  }

  function resolveToy(toy) {
    const ids = miniIds();
    const out = {};
    for (const s of SLOTS) {
      const pid = toy && typeof toy === "object" ? toy[s] : null;
      out[s] = pid != null ? partId(s, String(pid)) : ids[s] ?? partId(s, picks[(Math.random() * picks.length) | 0]?.id);
    }
    return out;
  }

  async function machineRun(task, toySpec) {
    const ids = resolveToy(toySpec);
    if (output) {
      drop(output);
      output = null;
    }
    for (const h of hoppers.values()) clearDisplay(h);
    staged = null;
    task.finally(() => {
      shake.position.set(0, 0, 0);
      shake.scale.set(1, 1, 1);
      setLever(0);
      leverDown = false;
      hatchDoor.rotation.z = 0;
      clearMini();
      for (const n of needles) n.rotation.z = -0.6;
      for (const h of hoppers.values()) h.plate.scale.setScalar(0.001);
      if (!output) placeToy(ids);
      if (output) {
        output.position.copy(OUT);
        output.rotation.set(0, 0.35, 0);
        output.scale.setScalar(TOY_K);
      }
    });
    for (const h of hoppers.values()) h.plate.scale.setScalar(0.001);
    if (!mini.head && !mini.body && !mini.feet) setMini("body", ids.body);
    await pullLever(task);
    env.sfx("drumroll");
    env.sfx("machine");
    let nextPuff = 0;
    const spin = blueprint.children[0];
    await task.tween(1900, (k, raw, dt) => {
      const a = Math.sin(raw * Math.PI) * 0.08 + raw * 0.03;
      shake.position.x = Math.sin(raw * 70) * a;
      shake.scale.set(1 + Math.sin(raw * 40) * a * 0.5, 1 - Math.sin(raw * 40) * a * 0.5, 1);
      for (const [i, n] of needles.entries()) n.rotation.z = -0.6 + Math.sin(raw * 30 + i * 2) * 1.2;
      if (spin) spin.rotation.y = raw * raw * Math.PI * 12;
      nextPuff -= dt;
      if (nextPuff <= 0) {
        nextPuff = 0.18;
        const c = chimneys[(Math.random() * 2) | 0];
        env.fx.puff(stage.world(c.x, c.y, c.z + 1.4), { count: 3, size: 0.45, rise: 2.4, life: 1.2 });
      }
    }, ease.linear);
    clearMini();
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
      hatchDoor.rotation.z = -k * 1.4;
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
    hatchDoor.rotation.z = 0;
    env.sfx("boing");
    await task.tween(260, (k, raw) => springTo(rig, 1 - Math.sin(raw * Math.PI) * 0.25), ease.linear);
    springTo(rig, 1);
    env.sfx("tada");
    env.fx.sparkle(stage.world(OUT.x, 2.2, OUT.z), { count: 70, colors: ["#ffd21e", "#fff6c8", "#ff8fc8"], speed: 4, life: 1.2 });
    env.fx.confetti(stage.world(OUT.x, 1.6, OUT.z), { count: 60, speed: 5 });
    env.tasks.run("machine:lever-up", (t) => t.tween(400, (k) => setLever(1 - k)).then(() => (leverDown = false)));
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
    let puffAcc = 0;
    if (feet === "rocket") {
      env.sfx("whoosh");
      await task.tween(300, (k) => springTo(rig, 1 - k * 0.2), ease.out);
      await task.tween(1300, (k, raw, dt) => {
        const h = Math.sin(raw * Math.PI);
        rig.lift.position.y = h * 2.6;
        rig.sway.rotation.y = raw * Math.PI * 2;
        springTo(rig, springy ? 1 + Math.sin(raw * Math.PI * 6) * 0.25 : 1);
        rig.feet.flame.scale.setScalar(0.4 + (raw < 0.7 ? 1.2 : 0.3) + Math.sin(raw * 80) * 0.15);
        puffAcc += dt;
        if (puffAcc > 0.05 && raw < 0.8) {
          puffAcc = 0;
          env.fx.sparkle(rig.lift.getWorldPosition(new THREE.Vector3()), { count: 3, colors: ["#ffb21e", "#fff3b0"], speed: 1.2, life: 0.6, size: 0.35 });
        }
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
      env.fx.sparkle(rig.head.snout.getWorldPosition(new THREE.Vector3()), { count: 20, colors: ["#ffb21e", "#ff6a2a", "#fff3b0"], speed: 2.5, life: 0.7 });
    } else env.sfx("pop");
    await task.tween(700, (k, raw) => {
      for (const e of rig.head?.ears ?? []) e.g.rotation.z = e.rest.z + Math.sin(raw * Math.PI * 6) * 0.35 * e.s * (1 - raw);
      if (rig.head) rig.neck.rotation.z = Math.sin(raw * Math.PI * 4) * 0.15 * (1 - raw);
    }, ease.linear);
    if (rig.head) rig.neck.rotation.z = 0;
  }

  // ---- the duck pulls the lever ------------------------------------------------------------------
  const duckSpot = { x: 5.3, z: 2.7, yaw: -0.45 };
  async function duckLever(task, duck) {
    const d = duck.group;
    const lx = MX + 2.95, lz = -1.0;
    await walk(task, duck, lx, 1.4, Math.PI);
    duck.play("jump");
    const hy = Math.max(0.5, 3.6 - duck.height * 0.98); // his top just under the handle
    await arc(task, d, new THREE.Vector3(lx, hy, lz + 0.6), 0.9, 450, ease.out);
    duck.play("hang");
    env.sfx("quack");
    await task.wait(300);
    task.finally(() => {
      if (!leverDown) setLever(0);
    });
    await task.tween(500, (k) => {
      setLever(k);
      d.position.y = hy - k * Math.min(0.9, hy - 0.1);
    }, ease.outBounce);
    leverDown = true;
    env.sfx("clunk");
    await task.wait(500);
    duck.play("fall");
    await arc(task, d, new THREE.Vector3(lx, 0, 1.4), 0.3, 400, ease.in);
    await task.wait(400);
    duck.play("jump");
    await task.wait(500);
    await walk(task, duck, duckSpot.x, duckSpot.z, duckSpot.yaw);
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
      if (wish) drop(wish.holder);
      wish = null;
      if (output) drop(output);
      output = null;
      clearMini();
      for (const p of extra) drop(p);
      extra.clear();
      for (const h of hoppers.values()) {
        clearDisplay(h);
        h.plate.scale.setScalar(0.001);
        h.pulse.stop();
      }
      staged = null;
      setLever(0);
      leverDown = false;
      hatchDoor.rotation.z = 0;
      shake.position.set(0, 0, 0);
      shake.scale.set(1, 1, 1);
    },
    update(dt, t) {
      for (const h of hoppers.values()) {
        h.pulse.update(dt);
        if (h.part) {
          h.part.rotation.y = 0.35 + Math.sin(t * 1.4 + h.x) * 0.5;
          h.part.position.y = Math.sin(t * 2.2 + h.x) * 0.06;
        }
      }
      for (const gpu of gpus) for (const b of gpu.blades) b.rotation.z += dt * 9;
      spark.led.material.emissiveIntensity = 1.2 + Math.sin(t * 3) * 0.8;
      workshop.update(t);
      sparkGlow.material.opacity = 0.35 + Math.sin(t * 1.5) * 0.12;
      const mt = blueprint.children[0];
      if (mt && !leverDown) mt.rotation.y = Math.sin(t * 1.1) * 0.5;
      if (wish) {
        wish.holder.rotation.z = Math.sin(t * 1.3) * 0.03;
        wish.part.rotation.y = Math.sin(t * 1.2) * 0.5;
      }
      if (output && !output.userData.busy) {
        const rig = output.userData.rig;
        if (rig.feet?.flame) rig.feet.flame.scale.setScalar(0.3 + Math.sin(t * 30) * 0.05);
      }
    },
    methods: { machineOrder, machineStage, machineFeed, machineRun },
    gags: { pull_lever: duckLever },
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
  function stocking(x, i) {
    const c = mat(STOCK[i % STOCK.length], { roughness: 0.75 });
    const band = mat(STOCK[i % STOCK.length] === "#fbf7f0" ? "#c42a33" : "#fbf7f0", { roughness: 0.75 });
    const s = group(src, { p: [x, 6.55, -4.0], r: [0, 0, (rnd() - 0.5) * 0.12] });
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
