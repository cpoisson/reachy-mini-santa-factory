// Mail sorting with Madame Tampon: letters come along the belt, each with a seal; they fly into
// the bag with the same seal (or bounce off the wrong one).

import * as THREE from "three";
import { makeStage } from "./rail.js";
import { mat, mesh, group, G, lathe, roundedBox, contactShadow } from "./mats.js";
import { badge, buildShelves, buildDatasetPile, buildHubBoard, buildBaubles, hangingSign } from "./props.js";
import { envelopeTexture, labelTexture, canvasTexture, duckLetterTexture } from "./textures.js";
import { createTampon } from "./hosts.js";
import { ease } from "./tasks.js";
import { arc, walk, pulser, drop } from "./kit.js";

const BELT_Y = 3.3, BELT_Z = -1.6, WAIT_X = 0;

export function buildMail(env) {
  const { world, picks, T } = env;
  const stage = makeStage(world.scene, "mail", [-9, 0, 4], 90, [0, 6.2, 12.6], [0, 1.4, -1.6]);
  const g = stage.group;

  // ---- decor -------------------------------------------------------------------------------
  const shelfLabels = [1, 2, 3, 4, 5, 6].map((i) => T(`shelf${i}`, ["Modèle ourson", "Modèle fusée", "Modèle petit train", "Modèle canard géant", "Petits modèles", "Très grands modèles"][i - 1]));
  buildShelves(g, shelfLabels, { p: [-4.4, 0, -8.15], w: 7, rows: 3, title: T("decorModels", "Modèles") });
  buildHubBoard(g, T("decorHub", "Hub"), T("decorHubBoard", "Livraisons de la nuit"), picks, [4.6, 5.2, -8.7]);
  buildDatasetPile(g, T("decorDatasets", "Datasets"), [-8.2, 0, -4.2], 0.5);
  buildDatasetPile(g, T("decorDatasets", "Datasets"), [9.0, 0, -6.0], -0.4);
  buildBaubles(g, [[-2.5, 9.2, -6, 0, 0.5], [1.0, 9.8, -7, 1, 0.55], [8, 9.4, -4, 2, 0.5]], 14.3);
  hangingSign(g, T("decorMail", "Courrier"), { p: [-7.6, 6.3, -2.6], w: 3.8, top: 14.3, r: [0, 0.25, 0] });

  // the sorting belt: a dark rubber belt on rollers, a red frame with brass trims, iron legs
  const beltTex = canvasTexture(64, 64, (c, w, h) => {
    c.fillStyle = "#3a3436";
    c.fillRect(0, 0, w, h);
    c.fillStyle = "#4a4446";
    c.fillRect(0, 0, w / 2, h);
  }, { repeat: [24, 1] });
  const BX0 = -11.5, BX1 = 1.6, BL = BX1 - BX0, BC = (BX0 + BX1) / 2;
  mesh(G.box(), [mat("#2a2628"), mat("#2a2628"), new THREE.MeshStandardMaterial({ map: beltTex, roughness: 0.75 }), mat("#2a2628"), mat("#2a2628"), mat("#2a2628")], {
    p: [BC, BELT_Y - 0.12, BELT_Z], s: [BL, 0.24, 1.5], parent: g, receive: true,
  });
  const frameM = mat("#a3242c", { roughness: 0.5, metalness: 0.1 });
  const brassM = mat("#c9973f", { metalness: 0.75, roughness: 0.32 });
  for (const z of [-0.85, 0.85]) {
    mesh(roundedBox(BL + 0.4, 0.42, 0.22, 0.08), frameM, { p: [BC, BELT_Y - 0.16, BELT_Z + z], parent: g });
    mesh(G.cyl(8), brassM, { p: [BC, BELT_Y + 0.08, BELT_Z + z], s: [0.05, BL + 0.4, 0.05], r: [0, 0, Math.PI / 2], parent: g, shadow: false });
  }
  for (const x of [BX0 - 0.1, BX1 + 0.1]) mesh(G.cyl(16), mat("#3a3436"), { p: [x, BELT_Y - 0.12, BELT_Z], s: [0.18, 1.6, 0.18], r: [Math.PI / 2, 0, 0], parent: g });
  for (const x of [-10.6, -6, -1.4, 1.0]) for (const z of [-0.7, 0.7]) mesh(G.cyl(8), mat("#2b2522", { metalness: 0.4, roughness: 0.5 }), { p: [x, (BELT_Y - 0.3) / 2, BELT_Z + z], s: [0.1, BELT_Y - 0.3, 0.1], parent: g });

  // ---- the three bags -------------------------------------------------------------------------
  // cloth sacks, open at the top, tied with a rope, the seal of the pick sewn on the front
  const sackGeo = lathe([[0.05, 0.0], [0.95, 0.12], [1.32, 0.7], [1.38, 1.35], [1.18, 1.95], [0.78, 2.35], [0.68, 2.5], [0.86, 2.72], [1.0, 2.86]], 32);
  {
    const p = sackGeo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const a = Math.atan2(z, x);
      const k = 1 + Math.sin(a * 7 + y * 2.2) * 0.025 * Math.min(1, y) + (y > 2.6 ? Math.sin(a * 9) * 0.05 : 0);
      p.setXYZ(i, x * k, y + (y > 2.6 ? Math.sin(a * 5) * 0.06 : 0), z * k);
    }
    sackGeo.computeVertexNormals();
  }
  const bags = new Map();
  const pickables = [];
  picks.forEach((p, i) => {
    const x = (i - (picks.length - 1) / 2) * 3.8;
    const bag = group(g, { p: [x, 0, 1.6], name: `bag:${p.id}` });
    contactShadow(bag, 3.4, 3.0, 0.6);
    const inner = group(bag);
    const cloth = mat(p.color, { roughness: 0.92, rim: 0.7, side: THREE.DoubleSide });
    mesh(sackGeo, cloth, { parent: inner, receive: true });
    mesh(G.cyl(24), mat("#1e1410", { roughness: 1 }), { p: [0, 2.55, 0], s: [0.7, 0.02, 0.7], parent: inner, shadow: false });
    mesh(G.torus(0.22, Math.PI * 2, 28), mat("#d9b98a", { roughness: 0.9 }), { p: [0, 2.46, 0], s: [0.78, 0.78, 0.9], r: [Math.PI / 2, 0, 0], parent: inner });
    mesh(G.cyl(32), mat("#fbf4e4", { roughness: 0.8 }), { p: [0, 1.32, 1.36], s: [0.78, 0.06, 0.78], r: [Math.PI / 2 - 0.08, 0, 0], parent: inner });
    badge(p, 1.42, inner, [0, 1.32, 1.42], [-0.08, 0, 0]);
    inner.userData.pick = p.id;
    bag.userData.pick = p.id;
    const pl = pulser(inner, "#fff2a8", 4, 1.4);
    bags.set(p.id, { group: bag, inner, pulse: pl, x });
    pickables.push(bag);
  });

  // ---- Madame Tampon ------------------------------------------------------------------------
  const host = createTampon();
  host.group.position.set(6.9, 0, -1.6);
  host.group.rotation.y = -0.55;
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
