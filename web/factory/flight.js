// Take-off and delivery with Santa: the magic gauge fills, the lid opens, the sleigh rises into
// the night; houses pass under it, each with a chimney of one colour, and presents fall in.

import * as THREE from "three";
import { makeStage } from "./rail.js";
import { mat, mesh, group, G, clamp } from "./mats.js";
import { buildHouse, buildDecoHouse, buildWrappedBox, firGeometry, glowSprite, smokeStep } from "./props.js";
import { buildLandTile, buildTower, buildHills, buildFlightSky, LOOP } from "./village.js";
import { snowTexture } from "./textures.js";
import { ease } from "./tasks.js";
import { arc, arcTo, drop } from "./kit.js";
import { SLEIGH_HOME } from "./sleigh.js";

const CRUISE = new THREE.Vector3(0, 14, -61); // sleigh, in the sleigh stage frame
// the camera rides low behind the sleigh: the sleigh in the upper half, the house ahead and to the
// left, its chimney in the middle of the screen (above the buttons), the moon and the aurora on top
const CAM_OFF = new THREE.Vector3(0, 3.2, 15);
const LOOK_OFF = new THREE.Vector3(0, -4.6, -13);
const UNDER = -16;
// in the air the team flies higher and wider ahead of the sleigh, so the camera behind sees it
function teamPos(d, i, k, t) {
  const s = i ? 1 : -1;
  d.group.position.set(s * (1.7 + 2.6 * k), k * (4.0 + Math.sin(t * 2 + i) * 0.25), -6.4 - 1.6 * k);
} // where a house waits, ahead of the sleigh
const HOUSE_X = -7.5; // and to its left, so that the sleigh never hides it
const SPEED = 9; // units per second of the scrolling ground

export function buildFlight(env) {
  const { world, box } = env;
  const S = env.shared.sleigh;
  const sl = S.sl;
  const g = S.stage.group; // same frame as the sleigh
  const stage = { group: g, cam: null, world: S.stage.world };
  stage.cam = { pos: S.stage.world(0, 6.8, 11.6), look: S.stage.world(0, 2.0, -3.4) };

  // the air: houses come along local z; the ground scrolls
  const air = group(g, { p: [CRUISE.x, 0, CRUISE.z] });
  const groundTex = snowTexture().clone();
  groundTex.needsUpdate = true;
  groundTex.repeat.set(8, 20);
  const ground = mesh(G.plane(), new THREE.MeshStandardMaterial({ map: groundTex, color: "#eef4ff", roughness: 0.95 }), { s: [90, 190, 1], r: [-Math.PI / 2, 0, 0], p: [0, 0.08, -45], parent: air, shadow: false, receive: true });
  void ground;
  // the land scrolls in two identical tiles; everything else is placed in phase with them
  const TILE0 = 45;
  const tiles = [buildLandTile(), buildLandTile()];
  tiles.forEach((t, i) => {
    t.position.z = TILE0 - i * LOOP;
    air.add(t);
  });
  const roadX = (z) => 11 + Math.sin(((z - TILE0) / LOOP) * Math.PI * 4) * 4.5;
  const riverX = (z) => -21 + Math.sin(((z - TILE0) / LOOP) * Math.PI * 6 + 1) * 4;
  const deco = [];
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 18; i++) {
    const z = -140 + i * (LOOP / 18);
    const side = i % 3;
    const h = buildDecoHouse({ w: 3.2 + rnd() * 1.2 });
    // along the road on both sides, or across the river
    const x = side === 0 ? roadX(z) - 4.6 : side === 1 ? roadX(z) + 4.8 : riverX(z) - 7 - rnd() * 3;
    h.position.set(x, 0, z);
    h.rotation.y = (side === 1 ? -Math.PI / 2 : side === 0 ? Math.PI / 2 : 0) + (rnd() - 0.5) * 0.3;
    air.add(h);
    deco.push(h);
  }
  const tower = buildTower();
  tower.position.set(27, 0, -60);
  tower.rotation.y = -0.4;
  air.add(tower);
  deco.push(tower);
  const hills = buildHills(air);
  const sky = buildFlightSky();
  world.scene.add(sky.group);
  const NF = 96;
  const firMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
  const firs = new THREE.InstancedMesh(firGeometry(), firMat, NF);
  const firPos = [];
  const free = (x, z) => Math.abs(x - roadX(z)) > 4 && Math.abs(x - riverX(z)) > 5.2 && Math.abs(x - HOUSE_X) > 5 && deco.every((h) => Math.hypot(h.position.x - x, h.position.z - z) > 4.5);
  for (let tries = 0; firPos.length < NF && tries < 2000; tries++) {
    const x = (rnd() - 0.5) * 90, z = TILE0 - rnd() * LOOP;
    if (free(x, z)) firPos.push(new THREE.Vector3(x, 0, z));
  }
  const tint = new THREE.Color();
  firPos.forEach((p, i) => firs.setColorAt(i, tint.setHSL(0, 0, 0.82 + (i % 5) * 0.05)));
  air.add(firs);
  const dummy = new THREE.Object3D();
  function layoutFirs() {
    firPos.forEach((p, i) => {
      dummy.position.copy(p);
      dummy.scale.setScalar(0.7 + (i % 7) * 0.12);
      dummy.rotation.y = i * 1.3;
      dummy.updateMatrix();
      firs.setMatrixAt(i, dummy.matrix);
    });
    firs.count = firPos.length;
    firs.instanceMatrix.needsUpdate = true;
  }
  layoutFirs();

  let airborne = false;
  let charge = 0;
  let sparkleAcc = 0;
  const houses = new Set();
  const drops = new Set();
  let current = null; // the house under the sleigh now

  function home() {
    airborne = false;
    sl.group.position.copy(SLEIGH_HOME);
    sl.group.rotation.set(0, 0, 0);
    box.setRoof(0);
  }

  function sleighWorld(v = new THREE.Vector3()) {
    return v.copy(sl.group.position).applyMatrix4(g.matrixWorld);
  }

  async function takeoff(task) {
    if (airborne) return;
    S.setHarness(true);
    S.santa.group.visible = true;
    const cam = world.camera;
    const c0 = cam.position.clone(), l0 = world.look.clone();
    task.finally(() => {
      airborne = true;
      box.setRoof(1);
      sl.group.position.copy(CRUISE);
      sl.group.rotation.set(0, 0, 0);
      const w = sleighWorld();
      cam.position.copy(w).add(CAM_OFF);
      world.look.copy(w).add(LOOK_OFF);
    });
    env.sfx("bells");
    env.sfx("whoosh");
    board();
    await task.tween(1400, (k) => box.setRoof(k), ease.outBack);
    // up through the open roof, over the back gable, then down to the cruise
    const path = new THREE.CatmullRomCurve3([
      SLEIGH_HOME.clone(),
      new THREE.Vector3(0, 7, -2.5),
      new THREE.Vector3(0, 25, -5),
      new THREE.Vector3(0, 35, -14),
      new THREE.Vector3(0, 30, -34),
      CRUISE.clone(),
    ]);
    const lookStart = new THREE.Vector3(0, -2, -14);
    const w = new THREE.Vector3(), desired = new THREE.Vector3(), lookD = new THREE.Vector3(), off = new THREE.Vector3();
    env.sfx("whoosh");
    await task.tween(3800, (k, raw) => {
      sl.group.position.copy(path.getPoint(k));
      sl.group.rotation.x = Math.sin(raw * Math.PI) * 0.35;
      S.deer.forEach((d, i) => {
        d.legs.forEach((l, j) => (l.rotation.x = Math.sin(raw * 40 + j * 1.6 + i) * 0.5));
        teamPos(d, i, k, 0);
      });
      S.aimReins();
      sleighWorld(w);
      desired.copy(w).add(CAM_OFF);
      off.copy(lookStart).lerp(LOOK_OFF, k);
      lookD.copy(w).add(off);
      const b = Math.min(1, raw / 0.3);
      cam.position.copy(c0).lerp(desired, b);
      world.look.copy(l0).lerp(lookD, b);
      if (Math.random() < 0.6) env.fx.sparkle(w.clone().add(new THREE.Vector3((Math.random() - 0.5) * 3, 0.4, 2.4)), { count: 2, colors: ["#ffd21e", "#fff6c8"], speed: 0.5, life: 1.2, size: 0.4 });
    }, ease.inOutCubic);
    airborne = true;
    charge = 0;
  }

  // Micro Duck hops aboard, on the back of the sleigh, facing us, his scarf in the wind
  const ABOARD = new THREE.Vector3(0.95, 1.6, 1.05);
  function board() {
    const duck = env.duck;
    const d = duck?.group;
    if (!d || !d.visible || d.parent !== g) return;
    env.tasks.run("flight:board", async (t) => {
      t.finally(() => {
        if (d.parent !== sl.tilt) sl.tilt.attach(d);
        d.position.copy(ABOARD);
        d.rotation.set(0, 0, 0);
        d.scale.setScalar(0.8);
        duck.play("ride");
      });
      duck.play("jump");
      sl.tilt.attach(d);
      await arc(t, d, ABOARD, 2, 700, ease.inOut);
      d.scale.setScalar(0.8);
    });
  }

  function flightCharge(ratio) {
    const r = clamp(Number(ratio) || 0);
    if (r > charge + 0.001) env.fx.sparkle(sleighWorld().add(new THREE.Vector3(0, 1.2, 0)), { count: 10, colors: ["#ffd21e", "#fff6c8", "#ff8fc8"], speed: 2.5, radius: 1.6, life: 0.9 });
    charge = r;
  }

  async function flightHouse(task, pickId, windowMs) {
    const p = env.pickById(pickId);
    const ms = Math.max(1500, Number(windowMs) || 5000);
    if (!p) return task.wait(ms);
    const h = buildHouse(p);
    h.group.position.set(HOUSE_X, 0, -80);
    air.add(h.group);
    houses.add(h);
    h.group.userData.house = h;
    task.finally(() => {
      houses.delete(h);
      if (current === h) current = null;
      drop(h.group);
    });
    const arrive = Math.min(1300, ms * 0.3), leave = Math.min(1000, ms * 0.25), stay = ms - arrive - leave;
    current = h;
    await task.tween(arrive, (k) => (h.group.position.z = -80 + (80 + UNDER) * k), ease.out);
    await task.tween(stay, (k) => (h.group.position.z = UNDER + k * 3), ease.linear);
    if (current === h) current = null;
    await task.tween(leave, (k) => (h.group.position.z = UNDER + 3 + 50 * k), ease.in);
  }

  async function flightDrop(task, pickId, ok) {
    const p = env.pickById(pickId) ?? env.picks[0];
    const present = buildWrappedBox(p, 0.9);
    present.position.copy(sl.group.position).add(new THREE.Vector3(0, 1.0, 0.6));
    g.add(present);
    drops.add(present);
    const house = current;
    task.finally(() => {
      drops.delete(present);
      drop(present);
    });
    env.sfx("whoosh");
    const tmp = new THREE.Vector3();
    if (house && ok) {
      const top = (v) => house.chimney.localToWorld(v.set(0, 3.2, 0)).applyMatrix4(new THREE.Matrix4().copy(g.matrixWorld).invert());
      await arcTo(task, present, top, 1.0, 750, ease.in);
      await task.tween(250, (k) => {
        top(tmp);
        present.position.copy(tmp).setY(tmp.y - k * 1.2);
        present.scale.setScalar(1 - k * 0.6);
      });
      drops.delete(present);
      drop(present);
      env.sfx("ding");
      house.windows.forEach((w) => (w.material.emissiveIntensity = 1.6));
      env.fx.sparkle(house.chimney.localToWorld(new THREE.Vector3(0, 3, 0)), { count: 50, colors: ["#ffd21e", "#fff6c8", p.color], speed: 4, up: 2, life: 1.3 });
      env.fx.puff(house.chimney.localToWorld(new THREE.Vector3(0, 3, 0)), { count: 6, size: 0.5, rise: 2.5, life: 1.4 });
      return;
    }
    if (house) {
      // on the roof, then softly into the snow, and it goes away with the house
      const roof = (v) => house.group.localToWorld(v.set(-1.6, 5.4, 0.6)).applyMatrix4(new THREE.Matrix4().copy(g.matrixWorld).invert());
      await arcTo(task, present, roof, 1.0, 750, ease.in);
      env.sfx("boing");
      house.group.attach(present);
      await arc(task, present, new THREE.Vector3(-4.2, 0.5, 1.2), 1.2, 700, ease.in, [0, 1, 2]);
      env.sfx("puff");
      env.fx.puff(house.group.localToWorld(new THREE.Vector3(-4.2, 0.4, 1.2)), { count: 8, size: 0.5, rise: 0.8, spread: 1.2 });
      await task.wait(300);
      return;
    }
    await arc(task, present, present.position.clone().setY(0.5).add(new THREE.Vector3(0, 0, -4)), 0.5, 1100, ease.in);
    env.sfx("puff");
    env.fx.puff(stage.world(present.position.x, 0.5, present.position.z), { count: 8, size: 0.5, rise: 0.8 });
    await task.wait(200);
  }

  // ---- the duck rides along --------------------------------------------------------------------
  const duckSpot = { x: -4.6, z: 2.4, yaw: 0.5 };
  async function ride(task, duck) {
    const d = duck.group;
    duck.play("jump");
    env.sfx("quack");
    sl.tilt.attach(d);
    await arc(task, d, ABOARD, 2, 800, ease.inOut);
    d.rotation.set(0, 0, 0);
    await duck.play("ride");
    await task.wait(1200);
    // stays in the sleigh until the next gag
    task.finally(() => {});
    return "stay";
  }

  // ---- story gag: Micro Duck quacks and his spark flies into the magic gauge ------------------
  async function spark(task, duck) {
    if (!duck.group.visible) return;
    duck.play("quack");
    env.sfx("quack");
    await task.wait(300);
    const from = duck.head.getWorldPosition(new THREE.Vector3());
    env.fx.sparkle(from, { count: 40, colors: ["#fff6c8", "#ffd21e", "#ff8fc8"], speed: 3, life: 0.9 });
    const p = from.clone().project(world.camera);
    const box = world.renderer.domElement.getBoundingClientRect();
    env.sfx("whoosh");
    env.hud.spark(((p.x + 1) / 2) * box.width, ((1 - p.y) / 2) * box.height, 900);
    await task.wait(900);
    env.sfx("ding");
    env.fx.sparkle(sleighWorld().add(new THREE.Vector3(0, 1.4, 0)), { count: 30, colors: ["#ffd21e", "#fff6c8"], speed: 3, radius: 1.4, life: 1 });
    await task.wait(400);
  }

  return {
    id: "flight",
    stage,
    host: S.santa,
    duckSpot,
    get pickables() {
      return current ? [current.chimney] : [];
    },
    highlight(id, kind) {
      if (kind === "hint" && current && current.chimney.userData.pick === id) env.fx.sparkle(current.chimney.localToWorld(new THREE.Vector3(0, 3, 0)), { count: 30, color: "#fff6c8", speed: 2, life: 1 });
    },
    clear() {
      for (const h of houses) drop(h.group);
      houses.clear();
      current = null;
      for (const p of drops) drop(p);
      drops.clear();
      charge = 0;
    },
    enter() {
      S.setHarness(true);
      S.santa.group.visible = true;
      if (!airborne) home();
    },
    leave() {
      home();
      S.santa.group.visible = false;
    },
    get airborne() {
      return airborne;
    },
    update(dt, t) {
      sky.group.visible = hills.visible = airborne;
      if (airborne) sky.update(t, world.camera);
      if (airborne) {
        const step = SPEED * dt;
        groundTex.offset.y += (step / 190) * 20;
        for (const h of deco) {
          h.position.z += step;
          if (h.position.z > 45) h.position.z -= LOOP;
          if (h.userData.smoke) smokeStep(h.userData.smoke, dt);
        }
        for (const t of tiles) {
          t.position.z += step;
          if (t.position.z > TILE0 + LOOP) t.position.z -= 2 * LOOP;
        }
        for (const p of firPos) {
          p.z += step;
          if (p.z > 45) p.z -= LOOP;
        }
        layoutFirs();
        for (const h of houses) smokeStep(h.smoke, dt);
        sl.group.position.y = CRUISE.y + Math.sin(t * 1.6) * 0.3;
        sl.group.rotation.z = Math.sin(t * 0.9) * 0.04;
        S.deer.forEach((d, i) => {
          teamPos(d, i, 1, t);
          d.legs.forEach((l, j) => (l.rotation.x = Math.sin(t * 9 + j * 1.6 + i) * 0.5));
        });
        S.aimReins();
        sparkleAcc += dt;
        if (sparkleAcc > 0.08) {
          sparkleAcc = 0;
          env.fx.sparkle(sleighWorld().add(new THREE.Vector3((Math.random() - 0.5) * 3, 0.3, 2.6)), { count: 1, colors: ["#ffd21e", "#fff6c8"], speed: 0.4, life: 1.4, size: 0.45 });
        }
      } else if (charge > 0) {
        sl.group.position.y = SLEIGH_HOME.y + charge * 0.5 + Math.sin(t * 8) * 0.05 * charge;
        sparkleAcc += dt * charge;
        if (sparkleAcc > 0.05) {
          sparkleAcc = 0;
          env.fx.sparkle(sleighWorld().add(new THREE.Vector3((Math.random() - 0.5) * 4, Math.random() * 2, (Math.random() - 0.5) * 5)), { count: 1, colors: ["#ffd21e", "#fff6c8"], speed: 0.6, life: 1, size: 0.4 });
        }
      } else if (!airborne && sl.group.position.y !== SLEIGH_HOME.y) {
        sl.group.position.y = SLEIGH_HOME.y;
      }
    },
    methods: { takeoff, flightHouse, flightDrop },
    sync: { flightCharge },
    gags: { ride, spark },
  };
}
