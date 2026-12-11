// The present machine with Boulon: the order letter, three hoppers, the lever, the toy that
// comes out; behind the glass, the machine room with its gift-wrapped GPUs and the small golden
// machine.

import * as THREE from "three";
import { makeStage } from "./rail.js";
import { mat, mesh, group, G, gold, addFace, roundedBox, contactShadow, lathe } from "./mats.js";
import { badge, buildToy, buildGpu, buildSpark, buildGarland, buildBaubles, glowSprite, hangingSign } from "./props.js";
import { labelTexture, orderTexture } from "./textures.js";
import { createBoulon } from "./hosts.js";
import { ease } from "./tasks.js";
import { arc, walk, pulser, drop, scaleTo } from "./kit.js";

const MX = -0.9; // machine centre x
const HOP_Y = 4.0;

export function buildMachine(env) {
  const { world, picks, T, toys } = env;
  const stage = makeStage(world.scene, "machine", [9, 0, -7], -90, [0, 4.9, 10], [0, 2.7, -1.6]);
  const g = stage.group;

  // ---- machine room behind the glass -----------------------------------------------------------
  const room = group(g, { p: [0, 0, -6.6] });
  mesh(G.box(), mat("#1c2338"), { p: [0, 0.05, 0], s: [16, 0.1, 4.6], parent: room, receive: true, shadow: false });
  mesh(G.box(), mat("#1a2236", { roughness: 0.9 }), { p: [0, 3.4, -2.25], s: [16, 6.8, 0.1], parent: room, receive: true, shadow: false });
  const rack = mat("#3a4258", { metalness: 0.4, roughness: 0.45 });
  // the two GPUs stand left of the machine, where nothing hides them
  const RX = -6.7;
  for (const x of [RX - 1.9, RX + 1.9]) mesh(G.box(), rack, { p: [x, 2.4, -0.6], s: [0.2, 4.8, 1.2], parent: room });
  for (const y of [1.2, 3.0]) mesh(G.box(), rack, { p: [RX, y, -0.6], s: [3.8, 0.15, 1.2], parent: room });
  const gpus = [buildGpu(room, [RX, 1.85, -0.5]), buildGpu(room, [RX, 3.65, -0.5])];
  gpus.forEach((gp) => gp.group.scale.setScalar(1.08));
  const roomLight = new THREE.PointLight("#8fc8ff", 26, 14, 1.5);
  roomLight.position.set(RX + 1, 4.5, 1.5);
  room.add(roomLight);
  // the small golden DGX Spark, out in front on its own gift pedestal, glowing, right of Boulon
  const ped = group(g, { p: [6.5, 0, -0.9], r: [0, -0.45, 0] });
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
  // the room's name on a plate above the glass, over the GPUs
  hangingSign(g, T("decorMachineRoom", "Les grosses machines qui réfléchissent"), { p: [RX + 0.2, 7.05, -4.2], w: 5.6, h: 0.72, bg: "#1d2f4f", fg: "#d6ecff" });
  // the glass and its frame
  const glass = new THREE.Mesh(G.plane(), new THREE.MeshStandardMaterial({ color: "#bfe4ff", transparent: true, opacity: 0.12, roughness: 0.05, metalness: 0.3, depthWrite: false }));
  glass.scale.set(16, 6.4, 1);
  glass.position.set(0, 3.4, -4.3);
  g.add(glass);
  const frame = mat("#5a3826", { roughness: 0.75 });
  for (const x of [-8, -2.7, 2.7, 8]) mesh(G.box(), frame, { p: [x, 3.4, -4.3], s: [0.3, 6.6, 0.3], parent: g });
  mesh(G.box(), frame, { p: [0, 6.7, -4.3], s: [16.3, 0.3, 0.3], parent: g });
  mesh(G.box(), frame, { p: [0, 0.2, -4.3], s: [16.3, 0.4, 0.3], parent: g });
  // a wall above, with shelves of toys
  buildBaubles(g, [[-6, 10, -1, 1, 0.55], [-2, 10.8, 1, 2, 0.6], [3.5, 10.2, -1.5, 0, 0.55], [7, 11, 1.5, 1, 0.5]]);

  // ---- the machine -------------------------------------------------------------------------------
  const machine = group(g, { p: [MX, 0, -1.4] });
  const shake = group(machine);
  const red = mat("#c42a33", { roughness: 0.42, rim: 0.5 });
  contactShadow(machine, 6.4, 4.0, 0.6);
  mesh(roundedBox(4.6, 3.2, 2.6, 0.35), red, { p: [0, 1.6, 0], parent: shake, receive: true });
  mesh(roundedBox(4.8, 0.5, 2.8, 0.18), mat("#2c6248", { roughness: 0.5 }), { p: [0, 3.35, 0], parent: shake });
  for (const x of [-2.32, 2.32]) mesh(roundedBox(0.12, 2.6, 2.0, 0.05), mat("#e3b45a", { metalness: 0.6, roughness: 0.3 }), { p: [x, 1.65, 0], parent: shake });
  // two little gauges on the front
  for (const x of [-1.75, 1.75]) {
    mesh(G.cyl(20), mat("#fbf4e4", { roughness: 0.4 }), { p: [x, 2.6, 1.31], s: [0.3, 0.05, 0.3], r: [Math.PI / 2, 0, 0], parent: shake, shadow: false });
    mesh(G.torus(0.16, Math.PI * 2, 20), gold(), { p: [x, 2.6, 1.34], s: 0.32, parent: shake, shadow: false });
    mesh(G.box(), mat("#c42a33"), { p: [x + 0.06, 2.65, 1.36], s: [0.03, 0.2, 0.02], r: [0, 0, -0.6], parent: shake, shadow: false });
  }
  for (const x of [-2.1, 2.1]) mesh(G.sphere(12), gold(), { p: [x, 3.35, 1.3], s: 0.22, parent: shake });
  for (const x of [-1.6, 1.6]) mesh(G.cyl(12), mat("#3a3f4a"), { p: [x, 0.2, 0.9], s: [0.35, 0.4, 0.35], parent: shake });
  // the smiling porthole where the parts gather
  const port = group(shake, { p: [0, 1.8, 1.32] });
  mesh(G.cyl(28), mat("#1d2f52", { roughness: 0.15, metalness: 0.2 }), { s: [1.05, 0.06, 1.05], r: [Math.PI / 2, 0, 0], parent: port, shadow: false });
  mesh(G.torus(0.13, Math.PI * 2, 32), gold(), { s: 1.08, parent: port, shadow: false });
  const portFace = group(port, { p: [0, 0, 0.04] });
  addFace(portFace, 0.95, { eyeY: 0.38, smileY: 0.1, smile: 0.32, mouth: "#ffd21e", cheeks: false }).group.position.z = -0.92;
  const slots = [-0.5, 0, 0.5].map((x) => new THREE.Vector3(x, -0.45, 0.15));
  let parts = [];
  // chimneys
  const chimneys = [-1.4, 1.5].map((x) => {
    mesh(G.cyl(12), mat("#c9953f", { metalness: 0.5, roughness: 0.35 }), { p: [x, 4.4, -0.9], s: [0.28, 1.6, 0.28], parent: shake });
    mesh(G.cyl(12), mat("#c9953f", { metalness: 0.5, roughness: 0.35 }), { p: [x, 5.25, -0.9], s: [0.4, 0.2, 0.4], parent: shake });
    return new THREE.Vector3(MX + x, 5.5, -2.3);
  });
  // hoppers, one per pick
  const hoppers = new Map();
  const pickables = [];
  picks.forEach((p, i) => {
    const x = (i - (picks.length - 1) / 2) * 1.6;
    const h = group(shake, { p: [x, HOP_Y, 0.3], name: `hopper:${p.id}` });
    const inner = group(h);
    mesh(G.cyl(20, 1.6), mat(p.color, { roughness: 0.45 }), { p: [0, 0.4, 0], s: [0.5, 1.0, 0.5], parent: inner });
    mesh(G.torus(0.12, Math.PI * 2, 24), mat("#fff6d8"), { p: [0, 0.9, 0], s: 0.8, r: [Math.PI / 2, 0, 0], parent: inner });
    badge(p, 0.78, inner, [0, 0.45, 0.8], [-0.25, 0, 0]);
    inner.userData.pick = p.id;
    h.userData.pick = p.id;
    hoppers.set(p.id, { group: h, inner, x: MX + x, pulse: pulser(inner, "#fff2a8", 2.6, 0.5) });
    pickables.push(h);
  });
  // the lever
  const lever = group(shake, { p: [2.55, 2.2, 0.4] });
  mesh(G.cyl(14), mat("#3a3f4a"), { s: [0.35, 0.3, 0.35], r: [0, 0, Math.PI / 2], parent: lever });
  const arm = group(lever);
  mesh(G.cyl(8), mat("#c9953f", { metalness: 0.5 }), { p: [0.3, 0.7, 0], s: [0.07, 1.4, 0.07], parent: arm });
  mesh(G.sphere(16), red, { p: [0.3, 1.45, 0], s: 0.28, parent: arm });
  let leverDown = false;
  const setLever = (k) => (arm.rotation.x = k * 1.25);
  // the chute and its tray
  mesh(G.box(), mat("#c9953f", { metalness: 0.4, roughness: 0.4 }), { p: [-3.2, 1.2, -0.6], s: [1.4, 0.12, 1.4], r: [0, 0, 0.45], parent: shake });
  const tray = group(g, { p: [-4.6, 0, 0.6] });
  contactShadow(tray, 3.0, 3.0, 0.55);
  mesh(lathe([[0.0, 0.0], [1.0, 0.02], [1.12, 0.35], [1.18, 0.7], [1.0, 0.7], [0.95, 0.4], [0.0, 0.38]], 28), mat("#8a5a36", { roughness: 0.7 }), { parent: tray, receive: true });
  mesh(G.torus(0.1, Math.PI * 2, 28), mat("#c42a33"), { p: [0, 0.72, 0], s: 1.1, r: [Math.PI / 2, 0, 0], parent: tray });
  // the sign
  hangingSign(g, T("decorMachine", "Machine à cadeaux"), { p: [4.7, 6.5, -2.4], w: 3.9, top: 14.3, r: [0, -0.15, 0] });

  // the order board
  const board = group(g, { p: [-6.6, 0, -0.5], r: [0, 0.45, 0] });
  contactShadow(board, 2.6, 1.4, 0.45);
  for (const x of [-0.9, 0.9]) mesh(G.cyl(8), mat("#6b4129"), { p: [x, 1.6, -0.1], s: [0.08, 3.4, 0.08], r: [-0.1, 0, 0], parent: board });
  mesh(G.cyl(8), mat("#6b4129"), { p: [0, 1.5, -0.5], s: [0.07, 3.0, 0.07], r: [0.3, 0, 0], parent: board });
  mesh(roundedBox(2.5, 2.9, 0.1, 0.04), mat("#5a3826", { roughness: 0.8 }), { p: [0, 3.0, -0.06], parent: board });
  let order = null;

  // ---- Boulon --------------------------------------------------------------------------------------
  const host = createBoulon();
  host.group.position.set(3.9, 0, 0.6);
  host.group.rotation.y = -0.5;
  g.add(host.group);

  let output = null;
  const extra = new Set();

  async function machineOrder(task, toyId) {
    if (order) {
      const old = order;
      order = null;
      env.tasks.run("machine:order-out", async (t) => {
        t.finally(() => drop(old));
        await t.tween(300, (k) => old.scale.setScalar(Math.max(0.001, 1 - k)), ease.in);
      });
    }
    clearParts();
    if (toyId == null) return;
    const toy = toys.find((t) => t.id === toyId);
    const tex = orderTexture(toyId, toy?.steps ?? [], env.pickById);
    const m = new THREE.Mesh(G.plane(), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 }));
    m.scale.set(2.2, 2.57, 1);
    const holder = group(board, { p: [0, 3.0, 0.04] });
    holder.add(m);
    holder.scale.setScalar(0.001);
    order = holder;
    holder.userData.tex = tex;
    task.finally(() => holder.scale.setScalar(1));
    env.sfx("paper");
    await task.tween(550, (k) => {
      holder.scale.setScalar(Math.max(0.001, k));
      holder.rotation.z = (1 - k) * 0.6;
    }, ease.outBack);
  }

  function clearParts() {
    for (const p of parts) drop(p);
    parts = [];
  }

  async function machineFeed(task, pickId) {
    const hop = hoppers.get(pickId);
    const p = env.pickById(pickId);
    if (!hop || !p) return;
    const part = group(g, { p: [hop.x, 9, -1.1] });
    mesh(G.rbox(0.25), mat(p.color, { roughness: 0.4 }), { s: 0.55, parent: part });
    badge(p, 0.45, part, [0, 0, 0.29]);
    extra.add(part);
    task.finally(() => {
      extra.delete(part);
      drop(part);
    });
    await task.tween(550, (k, raw) => {
      part.position.y = 9 - (9 - (HOP_Y + 0.6)) * k;
      part.rotation.z = raw * 3;
    }, ease.in);
    env.sfx("clunk");
    hop.pulse.trigger("ok");
    await task.tween(200, (k) => part.scale.setScalar(Math.max(0.001, 1 - k)));
    // a small copy appears in the porthole
    if (parts.length >= 3) drop(parts.shift());
    const mini = mesh(G.sphere(14), mat(p.color, { roughness: 0.3, emissive: p.color, emissiveIntensity: 0.25 }), { s: 0.01, parent: port, shadow: false });
    parts.push(mini);
    parts.forEach((m, i) => m.position.copy(slots[i]));
    await task.tween(300, (k) => mini.scale.setScalar(0.2 * k + 0.001), ease.outBack);
  }

  async function pullLever(task) {
    if (leverDown) return;
    env.sfx("clunk");
    await task.tween(350, (k) => setLever(k), ease.outBack);
    leverDown = true;
  }

  async function machineRun(task, toyId) {
    if (output) {
      drop(output);
      output = null;
    }
    task.finally(() => {
      shake.position.set(0, 0, 0);
      shake.scale.set(1, 1, 1);
      setLever(0);
      leverDown = false;
      clearParts();
    });
    await pullLever(task);
    env.sfx("machine");
    let nextPuff = 0;
    await task.tween(1700, (k, raw, dt) => {
      const a = Math.sin(raw * Math.PI) * 0.08;
      shake.position.x = Math.sin(raw * 70) * a;
      shake.scale.set(1 + Math.sin(raw * 40) * a * 0.5, 1 - Math.sin(raw * 40) * a * 0.5, 1);
      parts.forEach((m, i) => m.position.set(Math.cos(raw * 20 + i * 2.1) * 0.5, Math.sin(raw * 20 + i * 2.1) * 0.5, 0.15));
      nextPuff -= dt;
      if (nextPuff <= 0) {
        nextPuff = 0.22;
        const c = chimneys[(Math.random() * 2) | 0];
        env.fx.puff(stage.world(c.x, c.y, c.z + 1.4), { count: 3, size: 0.4, rise: 2.2, life: 1.2 });
      }
    }, ease.linear);
    env.sfx("puff");
    clearParts();
    shake.position.set(0, 0, 0);
    shake.scale.set(1, 1, 1);
    const toy = buildToy(toyId);
    toy.scale.setScalar(0.01);
    toy.position.set(-2.6, 2.0, -0.6);
    g.add(toy);
    output = toy;
    await task.tween(250, (k) => toy.scale.setScalar(1.7 * k + 0.01), ease.outBack);
    await arc(task, toy, new THREE.Vector3(-4.6, 0.72, 0.6), 0.6, 500, ease.in);
    env.sfx("pop");
    env.sfx("tada");
    env.fx.sparkle(stage.world(-4.6, 1.8, 0.6), { count: 60, colors: ["#ffd21e", "#fff6c8", "#ff8fc8"], speed: 4, life: 1.2 });
    env.fx.confetti(stage.world(-4.6, 1.2, 0.6), { count: 50, speed: 5 });
    await task.tween(400, (k) => setLever(1 - k));
    leverDown = false;
  }

  // ---- the duck pulls the lever ------------------------------------------------------------------
  const duckSpot = { x: -2.8, z: 3.0, yaw: 0.3 };
  async function duckLever(task, duck) {
    const d = duck.group;
    const lx = MX + 2.85, lz = -1.0;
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
      if (order) drop(order);
      order = null;
      if (output) drop(output);
      output = null;
      clearParts();
      for (const p of extra) drop(p);
      extra.clear();
      setLever(0);
      leverDown = false;
      for (const h of hoppers.values()) h.pulse.stop();
    },
    update(dt, t) {
      for (const h of hoppers.values()) h.pulse.update(dt);
      for (const gpu of gpus) for (const b of gpu.blades) b.rotation.z += dt * 9;
      spark.led.material.emissiveIntensity = 1.2 + Math.sin(t * 3) * 0.8;
      sparkGlow.material.opacity = 0.35 + Math.sin(t * 1.5) * 0.12;
      const spin = output?.userData.spin;
      if (spin) spin.rotation.y += dt * 14;
      if (output) output.rotation.y = Math.sin(t * 1.2) * 0.4;
      if (order) order.rotation.z = Math.sin(t * 1.3) * 0.02;
    },
    methods: { machineOrder, machineFeed, machineRun },
    gags: { pull_lever: duckLever },
  };
}
