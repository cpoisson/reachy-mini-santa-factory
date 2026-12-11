// Merry Christmas: everyone in front of the door, fireworks, the sleigh crossing the moon.

import * as THREE from "three";
import { makeStage } from "./rail.js";
import { mat, mesh, group, G, white } from "./mats.js";
import { createTampon, createBoulon, createPenguins, createComete, createSanta } from "./hosts.js";
import { loadReachy, setJoint } from "./models.js";
import { ease } from "./tasks.js";

export function buildFinale(env) {
  const { world, picks } = env;
  const stage = makeStage(world.scene, "finale", [0, 0, 17.5], 0);
  stage.cam = { pos: new THREE.Vector3(0, 5.4, 33.5), look: new THREE.Vector3(0, 3.9, 12) }; // the whole cast, feet included, the door and the lit windows
  const g = stage.group;

  const cast = [];
  const add = (host, x, z, yaw = 0, s = 1) => {
    host.group.position.set(x, 0, z);
    host.group.rotation.y = yaw;
    host.group.scale.setScalar(s);
    g.add(host.group);
    cast.push(host);
    return host;
  };
  add(createTampon(), -8.4, 0, 0.4);
  add(createBoulon(), -5.4, 1.2, 0.25, 1.1);
  // Santa in the middle of everyone, the tallest: he reads Micro Duck's letter and gives the hat
  const santa = add(createSanta(), -2.3, 0.2, 0.25, 1.3);
  const peng = createPenguins(picks.map((p) => p.color));
  peng.list.forEach((p, i) => {
    p.group.position.set(2.2 + i * 1.5, 0, 1.4 + (i % 2) * 0.5);
    p.group.scale.setScalar(0.95);
    peng.group.add(p.group);
  });
  g.add(peng.group);
  cast.push(peng);
  add(createComete(), 9.2, 0.4, -0.5, 1.2);
  g.visible = true;

  // a small Reachy Mini in the crowd, with a Santa hat: he turns and waves his antennas
  const reachy = { group: group(g, { p: [7.0, 0, 2.6], r: [0, -0.3, 0] }), model: null };
  loadReachy()
    .then((m) => {
      if (!m) return;
      m.group.traverse((o) => {
        if (o.isMesh) o.castShadow = true;
      });
      const k = 2.0 / m.height; // about 2 units tall, like a penguin with its hat
      m.group.scale.setScalar(k);
      m.group.updateMatrixWorld(true);
      const top = new THREE.Box3().setFromObject(m.group).max.y;
      const body = m.joints.yaw_body ?? m.group;
      const hat = new THREE.Group();
      const q = body.getWorldQuaternion(new THREE.Quaternion()).invert();
      hat.position.copy(body.worldToLocal(new THREE.Vector3(0, top - 0.12, 0)));
      hat.quaternion.copy(q);
      hat.scale.setScalar(1 / body.getWorldScale(new THREE.Vector3()).x);
      body.add(hat);
      const tip = group(hat, { r: [0.35, 0, -0.15] });
      mesh(G.cone(16), mat("#c8202c", { roughness: 0.6 }), { p: [0, 0.38, 0], s: [0.46, 0.75, 0.46], parent: tip });
      mesh(G.torus(0.4, Math.PI * 2, 16), white(), { p: [0, 0.02, 0], s: [0.5, 0.5, 0.45], r: [Math.PI / 2, 0, 0], parent: tip });
      mesh(G.sphere(10), white(), { p: [0, 0.8, 0], s: 0.13, parent: tip });
      reachy.group.add(m.group);
      reachy.model = m;
    })
    .catch(() => {});
  cast.push({
    play: (mood, task) => task.wait(900),
    update: (dt, t) => {
      const m = reachy.model;
      if (!m) return;
      setJoint(m, "yaw_body", Math.sin(t * 0.9) * 0.45);
      setJoint(m, "right_antenna", Math.sin(t * 6) * 0.5);
      setJoint(m, "left_antenna", -Math.sin(t * 6 + 0.8) * 0.5);
    },
  });

  // the sleigh's silhouette crossing the sky in front of the moon
  const sil = group(world.scene, { name: "silhouette" });
  const ink = new THREE.MeshBasicMaterial({ color: "#10162e", fog: false });
  mesh(G.rbox(0.2), ink, { s: [3.4, 1.2, 1], parent: sil, shadow: false });
  mesh(G.sphere(10), ink, { p: [0.4, 1.1, 0], s: [0.7, 0.8, 0.5], parent: sil, shadow: false });
  mesh(G.cone(8), ink, { p: [0.3, 2.1, 0], s: [0.4, 0.8, 0.3], r: [0, 0, 0.4], parent: sil, shadow: false });
  for (let i = 0; i < 3; i++) {
    const d = group(sil, { p: [3.2 + i * 2.2, 0.6 + i * 0.4, 0] });
    mesh(G.capsule(1), ink, { s: [0.35, 0.5, 0.35], r: [0, 0, Math.PI / 2], parent: d, shadow: false });
    mesh(G.sphere(8), ink, { p: [0.8, 0.5, 0], s: 0.3, parent: d, shadow: false });
    for (const x of [-0.4, 0.4]) mesh(G.cyl(4), ink, { p: [x, -0.5, 0], s: [0.07, 0.7, 0.07], r: [0, 0, x], parent: d, shadow: false });
    mesh(G.cyl(4), ink, { p: [0.95, 0.95, 0], s: [0.05, 0.6, 0.05], r: [0, 0, -0.6], parent: d, shadow: false });
  }
  sil.scale.setScalar(2.4);
  sil.visible = false;

  async function finale(task, text) {
    env.hud.showFinale(text);
    task.finally(() => {
      env.hud.showFinale(null);
      sil.visible = false;
    });
    env.sfx("tada");
    // the cast cheers and waves, in turn
    const party = env.tasks.run("finale:cast", async (t) => {
      let i = 0;
      while (!t.aborted) {
        await Promise.all(cast.map((c, j) => c.play(["cheer", "hello", "happy"][(i + j) % 3], t)));
        await t.wait(200);
        i++;
      }
    });
    task.finally(() => env.tasks.abort("finale:cast"));
    void party;
    sil.visible = true;
    const t0 = performance.now();
    let next = 0;
    await task.tween(12000, (k, raw, dt) => {
      // the silhouette: from left to right, high in the sky
      sil.position.set(-130 + 260 * raw, 70 + Math.sin(raw * Math.PI) * 20, -110);
      next -= dt;
      if (next <= 0 && raw < 0.92) {
        next = 0.55 + Math.random() * 0.6;
        const p = new THREE.Vector3((Math.random() - 0.5) * 34, 16 + Math.random() * 12, 2 + Math.random() * 10);
        const c = picks[(Math.random() * picks.length) | 0]?.color ?? "#ffd21e";
        env.fx.firework(p, [c, "#fff6c8", "#ffffff"]);
        env.sfx("firework");
        world.flash?.(c);
      }
    }, ease.linear);
    void t0;
  }

  return {
    id: "finale",
    stage,
    host: {
      group: g,
      play: (mood, task) => Promise.all(cast.map((c) => c.play(mood, task))),
      update: (dt, t) => cast.forEach((c) => c.update(dt, t)),
    },
    duckSpot: { x: 0, z: 4.2, yaw: 0 },
    duckScale: 1.15,
    pickables: [],
    highlight() {},
    santa,
    clear() {
      sil.visible = false;
    },
    update() {},
    methods: { finale },
    gags: {},
  };
}
