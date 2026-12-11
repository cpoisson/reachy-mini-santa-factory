// Outside: the snowy night, the firs, the frozen pond, the snowman, and the big door.

import * as THREE from "three";
import { makeStage } from "./rail.js";
import { mat, mesh, G } from "./mats.js";
import { buildForest, buildGround, buildMounds, buildLampPost, buildSnowman } from "./props.js";
import { ease } from "./tasks.js";
import { arc, walk, turnTo } from "./kit.js";
import { BOX } from "./world.js";

function forestSpots() {
  const out = [];
  let seed = 7;
  const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 260 && out.length < 150; i++) {
    const a = r() * Math.PI * 2;
    const d = 26 + r() * 110;
    const x = Math.cos(a) * d, z = Math.sin(a) * d * 1.4 - 30;
    if (Math.abs(x) < 24 && z > -46 && z < 18) continue; // the box
    if (Math.abs(x) < 13 && z > 12 && z < 70) continue; // the way to the door
    if (Math.abs(x) < 9 && z < -46) continue; // under the flight
    out.push([x, z, 0.8 + r() * 0.9]);
  }
  // a few close ones to frame the door
  out.push([-17, 24, 1.1], [17.5, 26, 1.25], [-21, 36, 1.4], [22, 40, 1.2], [-14, 44, 0.9], [15, 50, 1.0]);
  return out;
}

export function buildOutside(env) {
  const { world, box } = env;
  const stage = makeStage(world.scene, "outside", [0, 0, 30], 0);
  stage.cam = { pos: new THREE.Vector3(0, 6, 56), look: new THREE.Vector3(0, 12.5, 0) };
  const g = stage.group;
  buildGround(world.scene);
  buildForest(world.scene, forestSpots());
  const mounds = [];
  for (let i = 0; i < 110; i++) {
    const a = Math.random() * Math.PI * 2, d = 12 + Math.random() * 60;
    const x = Math.cos(a) * d, z = 30 + Math.sin(a) * d;
    if (Math.abs(x) < 8 && z < 60) continue;
    if (Math.abs(x) < BOX.hw + 3 && z < BOX.front + 3 && z > BOX.back - 3) continue; // never inside the house
    mounds.push([x, z, 0.6 + Math.random() * 1.4]);
  }
  mounds.push([-8, 16, 1.6], [9, 15, 1.4], [-6, 44, 1.0], [7, 46, 1.2]);
  buildMounds(world.scene, mounds);

  // the frozen pond
  const pond = mesh(G.cyl(40), new THREE.MeshStandardMaterial({ color: "#bfe6ff", roughness: 0.08, metalness: 0.2 }), {
    p: [0, 0.02, 4],
    s: [6.5, 0.08, 3.6],
    parent: g,
    shadow: false,
    receive: true,
  });
  pond.name = "pond";
  mesh(G.torus(0.35, Math.PI * 2, 40), mat("#f4f8ff", { roughness: 0.95 }), { p: [0, 0.05, 4], s: [6.6, 3.7, 0.6], r: [Math.PI / 2, 0, 0], parent: g, shadow: false });
  for (let i = 0; i < 5; i++)
    mesh(G.box(), mat("#e6f6ff", { roughness: 0.1 }), { p: [-3 + i * 1.6, 0.075, 4 + Math.sin(i) * 1.2], s: [1.2, 0.01, 0.05], r: [0, i, 0], parent: g, shadow: false });

  for (const [x, z] of [[-14.5, -4], [14.5, -4], [-9, 10], [9, 10]]) buildLampPost(g, [x, 0, z]);
  buildSnowman(g, [-11, 0, 3], "#2fa35a").rotation.y = 0.5;
  buildSnowman(g, [12, 0, 6], "#e5343a").rotation.y = -0.6;

  let doorOpen = false;
  function setDoor(k) {
    box.leaves[0].rotation.y = -1.75 * k;
    box.leaves[1].rotation.y = 1.75 * k;
    box.doorLight.intensity = 140 * k;
    box.doorGlow.material.opacity = 0.75 * k;
    box.carpetGlow.material.opacity = 0.7 * k;
  }

  async function openDoor(task, quick = false) {
    if (doorOpen) return;
    doorOpen = true;
    env.sfx("clunk");
    if (!quick) {
      // the door wobbles before it opens
      await task.tween(350, (k, raw) => {
        box.leaves[0].rotation.y = -Math.sin(raw * Math.PI * 4) * 0.04;
        box.leaves[1].rotation.y = Math.sin(raw * Math.PI * 4) * 0.04;
      }, ease.linear);
    }
    task.finally(() => setDoor(1));
    env.sfx("bells");
    await task.tween(quick ? 600 : 1700, (k) => setDoor(k), quick ? ease.inOut : ease.outBack);
    if (!quick) env.fx.sparkle(new THREE.Vector3(0, 4.5, BOX.front + 1.5), { count: 70, colors: ["#ffd27a", "#fff3c4"], speed: 5, radius: 2.5, life: 1.6 });
  }
  function closeDoor() {
    doorOpen = false;
    setDoor(0);
  }

  const duckSpot = { x: 2.6, z: 7.5, yaw: -0.3 };
  async function slideIn(task, duck) {
    const d = duck.group;
    d.position.set(-15, 0, 5);
    d.rotation.y = Math.PI / 2;
    await walk(task, duck, -7.2, 4.6, null, 3.4);
    env.sfx("slide");
    duck.play("slide");
    const from = d.position.clone();
    const to = new THREE.Vector3(2.4, 0.02, 4.2);
    await task.tween(1800, (k, raw) => {
      d.position.lerpVectors(from, to, k);
      d.rotation.y = Math.PI / 2 + raw * Math.PI * 2;
    }, ease.out);
    env.sfx("quack");
    duck.play("fall");
    await task.wait(700);
    duck.play("jump");
    await task.wait(650);
    await walk(task, duck, duckSpot.x, duckSpot.z, duckSpot.yaw);
    await duck.play("wave");
  }

  return {
    id: "outside",
    stage,
    host: null,
    duckSpot,
    pickables: [],
    highlight() {},
    clear() {},
    update() {},
    isDoorOpen: () => doorOpen,
    openDoorQuick: (task) => openDoor(task, true),
    closeDoor,
    methods: { openDoor: (task) => openDoor(task) },
    gags: { slide_in: slideIn },
  };
}
