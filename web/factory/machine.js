// The present machine with Boulon: the toy inventor. The three hoppers show the three parts of a
// slot (head, body, feet) on their pick colours; a chosen part drops in and the porthole shows the
// toy growing on its blueprint; the lever, a drumroll, and the toy slides down the ramp and shows
// off. The order letter on the easel wishes one part. Behind the glass, the machine room with its
// gift-wrapped GPUs and the small golden machine.

import * as THREE from "three";
import { makeStage } from "./rail.js";
import { mat, mesh, group, G, gold, addFace, roundedBox, contactShadow } from "./mats.js";
import { badge, buildGpu, buildSpark, buildGarland, buildBaubles, glowSprite, hangingSign } from "./props.js";
import { canvasTexture, stripesTexture } from "./textures.js";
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
  // the two GPUs stand right of the machine, above Boulon: the left of the room stays dark and
  // empty, a clean background for the finished toy on its rug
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
  hangingSign(g, T("decorMachineRoom", "Les grosses machines qui réfléchissent"), { p: [RX + 0.2, 7.05, -4.2], w: 5.6, h: 0.72, bg: "#1d2f4f", fg: "#d6ecff" });
  const glass = new THREE.Mesh(G.plane(), new THREE.MeshStandardMaterial({ color: "#bfe4ff", transparent: true, opacity: 0.12, roughness: 0.05, metalness: 0.3, depthWrite: false }));
  glass.scale.set(16, 6.4, 1);
  glass.position.set(0, 3.4, -4.3);
  g.add(glass);
  const frame = mat("#5a3826", { roughness: 0.75 });
  for (const x of [-8, -2.7, 2.7, 8]) mesh(G.box(), frame, { p: [x, 3.4, -4.3], s: [0.3, 6.6, 0.3], parent: g });
  mesh(G.box(), frame, { p: [0, 6.7, -4.3], s: [16.3, 0.3, 0.3], parent: g });
  mesh(G.box(), frame, { p: [0, 0.2, -4.3], s: [16.3, 0.4, 0.3], parent: g });
  buildBaubles(g, [[-6, 10, -1, 1, 0.55], [-2, 10.8, 1, 2, 0.6], [3.5, 10.2, -1.5, 0, 0.55], [7, 11, 1.5, 1, 0.5]]);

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
