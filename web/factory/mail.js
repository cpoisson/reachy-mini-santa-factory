// Mail sorting with Madame Tampon: letters come along the belt, each with a seal; they fly into
// the bag with the same seal (or bounce off the wrong one).

import * as THREE from "three";
import { makeStage } from "./rail.js";
import { mat, mesh, group, G } from "./mats.js";
import { badge, buildShelves, buildDatasetPile, buildHubBoard, buildGarland, buildBaubles } from "./props.js";
import { envelopeTexture, labelTexture, canvasTexture, duckLetterTexture } from "./textures.js";
import { createTampon } from "./hosts.js";
import { ease } from "./tasks.js";
import { arc, walk, pulser, drop } from "./kit.js";

const BELT_Y = 3.3, BELT_Z = -1.6, WAIT_X = 0;

export function buildMail(env) {
  const { world, picks, T } = env;
  const stage = makeStage(world.scene, "mail", [-9, 0, 4], 90);
  const g = stage.group;

  // ---- decor -------------------------------------------------------------------------------
  const shelfLabels = [1, 2, 3, 4, 5, 6].map((i) => T(`shelf${i}`, ["Modèle ourson", "Modèle fusée", "Modèle petit train", "Modèle canard géant", "Petits modèles", "Très grands modèles"][i - 1]));
  buildShelves(g, shelfLabels, { p: [-4.6, 0, -8.2], w: 7, rows: 3, title: T("decorModels", "Modèles") });
  buildHubBoard(g, T("decorHub", "Hub"), T("decorHubBoard", "Livraisons de la nuit"), picks, [4.2, 6.2, -8.85]);
  buildDatasetPile(g, T("decorDatasets", "Datasets"), [-7.4, 0, -3.6], 0.5);
  buildDatasetPile(g, T("decorDatasets", "Datasets"), [7.6, 0, -5.2], -0.4);
  buildGarland(g, [-8, 10.5, -8.6], [8, 10.5, -8.6], 1.4, 18);
  buildBaubles(g, [
    [-5, 9, -3, 0, 0.55], [-1.5, 10, -5, 1, 0.65], [2.5, 9.4, -2.5, 2, 0.5], [6, 10.2, -4, 0, 0.6], [-7, 11, 1, 2, 0.5],
  ]);
  const sign = new THREE.Mesh(G.plane(), new THREE.MeshStandardMaterial({ map: labelTexture(T("decorMail", "Courrier"), { bg: "#e5343a", fg: "#fff8e6", border: "#ffd21e" }), roughness: 0.6 }));
  sign.scale.set(4, 1, 1);
  sign.position.set(-5.2, 5.0, BELT_Z - 0.2);
  g.add(sign);

  // the belt
  const beltTex = canvasTexture(64, 64, (c, w, h) => {
    c.fillStyle = "#4a4f5c";
    c.fillRect(0, 0, w, h);
    c.fillStyle = "#5c6272";
    c.fillRect(0, 0, w / 2, h);
  }, { repeat: [24, 1] });
  const belt = mesh(G.box(), [mat("#3a3f4a"), mat("#3a3f4a"), new THREE.MeshStandardMaterial({ map: beltTex, roughness: 0.7 }), mat("#3a3f4a"), mat("#3a3f4a"), mat("#3a3f4a")], {
    p: [-5, BELT_Y - 0.15, BELT_Z],
    s: [13, 0.3, 1.7],
    parent: g,
    receive: true,
  });
  void belt;
  for (const x of [-11, -6, -1, 1.2]) for (const z of [-0.7, 0.7]) mesh(G.cyl(8), mat("#c9953f"), { p: [x, BELT_Y / 2 - 0.2, BELT_Z + z], s: [0.12, BELT_Y - 0.3, 0.12], parent: g });
  mesh(G.box(), mat("#e5343a"), { p: [-5, BELT_Y - 0.05, BELT_Z + 0.9], s: [13, 0.2, 0.12], parent: g });
  mesh(G.box(), mat("#e5343a"), { p: [-5, BELT_Y - 0.05, BELT_Z - 0.9], s: [13, 0.2, 0.12], parent: g });

  // ---- the three bags -------------------------------------------------------------------------
  const bags = new Map();
  const pickables = [];
  picks.forEach((p, i) => {
    const x = (i - (picks.length - 1) / 2) * 3.9;
    const bag = group(g, { p: [x, 0, 1.6], name: `bag:${p.id}` });
    const inner = group(bag);
    const cloth = mat(p.color, { roughness: 0.85 });
    mesh(G.sphere(20), cloth, { p: [0, 1.25, 0], s: [1.3, 1.3, 1.1], parent: inner, receive: true });
    mesh(G.cyl(20, 1.25), cloth, { p: [0, 2.45, 0], s: [0.95, 0.6, 0.8], parent: inner });
    mesh(G.torus(0.18, Math.PI * 2, 24), mat("#fff6d8"), { p: [0, 2.75, 0], s: [0.95, 0.8, 1], r: [Math.PI / 2, 0, 0], parent: inner });
    mesh(G.cyl(20), mat("#2a1a12", { roughness: 1 }), { p: [0, 2.77, 0], s: [0.9, 0.02, 0.76], parent: inner, shadow: false });
    badge(p, 1.45, inner, [0, 1.3, 1.12], [-0.1, 0, 0]);
    inner.userData.pick = p.id;
    bag.userData.pick = p.id;
    const pl = pulser(inner, "#fff2a8", 4, 1.4);
    bags.set(p.id, { group: bag, inner, pulse: pl, x });
    pickables.push(bag);
  });

  // ---- Madame Tampon ------------------------------------------------------------------------
  const host = createTampon();
  host.group.position.set(6.6, 0, -2.2);
  host.group.rotation.y = -0.6;
  host.group.scale.setScalar(1.15);
  g.add(host.group);

  // ---- letters --------------------------------------------------------------------------------
  const letters = new Set();
  let waiting = null;
  const envTex = envelopeTexture();
  function makeLetter(pickId) {
    const p = env.pickById(pickId);
    const L = group(g, { name: "letter" });
    const paper = new THREE.MeshStandardMaterial({ map: envTex, roughness: 0.7 });
    mesh(G.box(), [mat("#fff6e4"), mat("#fff6e4"), mat("#fff6e4"), mat("#fff6e4"), paper, paper], { s: [2.2, 1.5, 0.06], parent: L });
    if (p) badge(p, 1.15, L, [0, -0.04, 0.05]);
    L.rotation.x = -0.35;
    L.userData.pick = pickId;
    letters.add(L);
    return L;
  }
  function removeLetter(L) {
    letters.delete(L);
    if (waiting === L) waiting = null;
    drop(L);
  }

  async function pushOff(task, L) {
    await arc(task, L, new THREE.Vector3(-14, BELT_Y + 0.85, BELT_Z), 1.5, 700, ease.in, [0, 0, 3]);
    removeLetter(L);
  }

  async function mailLetter(task, pickId) {
    if (waiting) {
      const old = waiting;
      waiting = null;
      env.tasks.run("mail:push", (t) => pushOff(t, old));
    }
    const L = makeLetter(pickId);
    L.position.set(-11.5, BELT_Y + 0.85, BELT_Z);
    waiting = L;
    task.finally(() => {
      if (letters.has(L)) L.position.set(WAIT_X, BELT_Y + 0.85, BELT_Z);
    });
    env.sfx("whoosh");
    await task.tween(1300, (k) => {
      L.position.x = -11.5 + (WAIT_X + 11.5) * k;
      L.position.y = BELT_Y + 0.85 + Math.abs(Math.sin(k * 14)) * 0.05;
      beltTex.offset.x -= 0.01;
    }, ease.out);
    host.stamp(task, 0).catch(() => {});
    await task.wait(200);
    env.sfx("stamp");
    env.fx.puff(stage.world(WAIT_X, BELT_Y + 1.2, BELT_Z + 0.3), { count: 5, size: 0.25, rise: 0.6, life: 0.6 });
    await task.wait(250);
  }

  async function mailSort(task, pickId, ok) {
    const bag = bags.get(pickId);
    let L = waiting;
    if (!L) {
      L = makeLetter(pickId);
      L.position.set(WAIT_X, BELT_Y + 0.85, BELT_Z);
      L.scale.setScalar(0.01);
      await task.tween(200, (k) => L.scale.setScalar(Math.max(0.01, k)));
    }
    if (!bag) return;
    if (ok) waiting = null;
    const home = new THREE.Vector3(WAIT_X, BELT_Y + 0.85, BELT_Z);
    task.finally(() => {
      if (!letters.has(L)) return;
      if (ok) removeLetter(L);
      else {
        L.position.copy(home);
        L.rotation.set(-0.35, 0, 0);
      }
    });
    env.sfx("whoosh");
    const above = new THREE.Vector3(bag.x, 3.7, 1.6);
    await arc(task, L, above, 1.6, 650, ease.inOut, [0, 0, ok ? Math.PI * 2 : Math.PI]);
    if (ok) {
      await task.tween(260, (k) => {
        L.position.y = 3.7 - k * 1.6;
        L.scale.setScalar(1 - k * 0.7);
      }, ease.in);
      removeLetter(L);
      env.sfx("pop");
      bag.pulse.trigger("ok");
      env.fx.sparkle(stage.world(bag.x, 3.0, 1.6), { count: 30, color: env.pickById(pickId)?.color, speed: 3, life: 0.9 });
      env.sfx("ding");
      await task.wait(350);
    } else {
      env.sfx("boing");
      bag.pulse.trigger("bad");
      await arc(task, L, home, 1.4, 650, ease.inOut, [0, 0, -Math.PI]);
      L.rotation.set(-0.35, 0, 0);
      waiting = L;
    }
  }

  // ---- the duck falls into the bag ---------------------------------------------------------------
  const duckSpot = { x: -5.2, z: 3.8, yaw: 0.45 };
  async function fallInBag(task, duck) {
    const mid = bags.get(picks[1]?.id) ?? [...bags.values()][0];
    const d = duck.group;
    task.finally(() => {
      d.rotation.set(0, d.rotation.y, 0);
    });
    await walk(task, duck, mid.x - 0.4, 3.6, Math.PI);
    duck.play("jump");
    env.sfx("quack");
    await arc(task, d, new THREE.Vector3(mid.x, 3.2, 1.6), 1.6, 500, ease.out);
    duck.play("fall");
    await task.tween(300, (k) => {
      d.rotation.x = k * Math.PI;
      d.position.y = 3.2 + k * 0.4;
    });
    await task.tween(250, (k) => (d.position.y = 3.6 - k * 1.2), ease.in);
    env.sfx("pop");
    mid.pulse.trigger("bad");
    duck.play("hang");
    await task.wait(1400);
    mid.pulse.trigger("ok");
    env.sfx("boing");
    duck.play("jump");
    await task.tween(250, (k) => {
      d.position.y = 2.4 + k * 1.4;
      d.rotation.x = Math.PI * (1 - k);
    });
    d.rotation.x = 0;
    await arc(task, d, new THREE.Vector3(mid.x - 0.4, 0, 3.6), 0.6, 500, ease.in);
    duck.play("fall");
    await task.wait(500);
    await walk(task, duck, duckSpot.x, duckSpot.z, duckSpot.yaw);
  }

  // ---- story gag: Micro Duck climbs out of a bag with a mystery letter stuck on his head ------
  let stuck = null;
  function stickLetter(duck) {
    if (stuck) return;
    const paper = mat("#fff3d6", { roughness: 0.8 });
    const front = new THREE.MeshStandardMaterial({ map: duckLetterTexture(), roughness: 0.75 });
    stuck = mesh(G.box(), [paper, paper, paper, paper, front, paper], { p: [0.04, 0.3, 0.24], s: [0.8, 0.56, 0.02], r: [-0.7, 0, 0.3], parent: duck.head, name: "duck-letter" });
  }
  function unstickLetter() {
    if (!stuck) return;
    stuck.removeFromParent();
    stuck.material[4].map?.dispose();
    stuck.material[4].dispose();
    stuck = null;
  }
  async function letterGag(task, duck) {
    const mid = bags.get(picks[1]?.id) ?? [...bags.values()][0];
    const d = duck.group;
    task.finally(() => {
      d.rotation.set(0, d.rotation.y, 0);
      mid.inner.rotation.set(0, 0, 0);
    });
    // hidden at the bottom of the bag, the letter already on his head
    stickLetter(duck);
    const low = Math.min(0.45, 2.5 - duck.height); // all of him inside the bag
    d.position.set(mid.x, low, 1.6);
    d.rotation.set(0, 0, 0);
    duck.play("climb");
    env.sfx("paper");
    await task.tween(700, (k) => (mid.inner.rotation.z = Math.sin(k * Math.PI * 5) * 0.08 * (1 - k)));
    env.sfx("boing");
    mid.pulse.trigger("hint");
    await task.tween(900, (k) => {
      d.position.y = low + (2.55 - low) * k;
      mid.inner.rotation.z = Math.sin(k * Math.PI * 6) * 0.05;
    }, ease.outBack);
    env.fx.sparkle(stage.world(mid.x, 4.4, 1.8), { count: 24, colors: ["#fff6c8", "#ffd21e", "#e5343a"], speed: 2.5, life: 1 });
    duck.play("quack");
    env.sfx("quack");
    await task.wait(900);
    duck.play("jump");
    await arc(task, d, new THREE.Vector3(mid.x - 0.6, 0, 3.8), 1.2, 600, ease.inOut);
    env.sfx("pop");
    duck.play("wave");
    await task.wait(900);
    await walk(task, duck, duckSpot.x, duckSpot.z, duckSpot.yaw);
  }

  return {
    id: "mail",
    stage,
    host,
    duckSpot,
    pickables,
    highlight(id, kind) {
      bags.get(id)?.pulse.trigger(kind);
    },
    clear() {
      for (const L of [...letters]) removeLetter(L);
      waiting = null;
      for (const b of bags.values()) {
        b.pulse.stop();
        b.inner.rotation.set(0, 0, 0);
      }
      unstickLetter();
    },
    update(dt) {
      for (const b of bags.values()) b.pulse.update(dt);
      if (waiting) waiting.rotation.z = Math.sin(world.time * 3) * 0.04;
    },
    methods: { mailLetter, mailSort },
    gags: { fall_in_bag: fallInBag, letter: letterGag },
  };
}
