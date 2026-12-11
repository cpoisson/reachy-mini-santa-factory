// Outside: the snowy night, the firs, the skating rink, the snowmen, and the big door. Micro Duck
// arrives on ice skates (the slide_in gag) and skates loops on the rink while nobody plays.

import * as THREE from "three";
import { makeStage } from "./rail.js";
import { mat, mesh, group, G } from "./mats.js";
import { buildForest, buildGround, buildMounds, buildLampPost, buildSnowman, glowSprite } from "./props.js";
import { canvasTexture } from "./textures.js";
import { ease } from "./tasks.js";
import { turnTo } from "./kit.js";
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

// the rink, in the stage frame: an ellipse in front of the house, under the camera of the scene
const RINK = { rx: 11.5, rz: 5.4, z: -0.6 };
const SNOWMAN = { x: 13.7, z: 0.6 };
const RUN_UP = { x: -9.2, z: RINK.z + 1.3 }; // where the entrance starts when he is already on the ice
// where he waits once the door is open: the back of the rink, to the left of the camera's way in,
// looking at the door
const DOOR_WATCH = { x: -3.6, z: RINK.z - RINK.rz * 0.55 };

export function buildOutside(env) {
  const { world, box } = env;
  const stage = makeStage(world.scene, "outside", [0, 0, 30], 0);
  // low and close to the rink, so that Micro Duck and his skates read at title distance; the
  // house stands behind him, its gable under the title
  stage.cam = { pos: new THREE.Vector3(0, 4.4, 42.5), look: new THREE.Vector3(0, 5.6, 0) };
  const g = stage.group;
  buildGround(world.scene);
  buildForest(world.scene, forestSpots());
  const mounds = [];
  for (let i = 0; i < 110; i++) {
    const a = Math.random() * Math.PI * 2, d = 12 + Math.random() * 60;
    const x = Math.cos(a) * d, z = 30 + Math.sin(a) * d;
    if (Math.abs(x) < 8 && z < 60) continue;
    if (Math.abs(x) < BOX.hw + 3 && z < BOX.front + 3 && z > BOX.back - 3) continue; // never inside the house
    if ((x / (RINK.rx + 2)) ** 2 + ((z - 30 - RINK.z) / (RINK.rz + 2)) ** 2 < 1) continue; // nor on the rink
    mounds.push([x, z, 0.6 + Math.random() * 1.4]);
  }
  mounds.push([-8, 16, 1.6], [9, 15, 1.4], [-6, 44, 1.0], [7, 46, 1.2]);
  buildMounds(world.scene, mounds);

  // ---- the skating rink: a frozen pond with a snow rim, lanterns, and the traces of his blades ----
  const { rx: RX, rz: RZ, z: RZC } = RINK;
  const iceTex = canvasTexture(512, 256, (c, w, h) => {
    const r = c.createRadialGradient(w * 0.45, h * 0.4, 0, w / 2, h / 2, w * 0.55);
    r.addColorStop(0, "#eaf7ff");
    r.addColorStop(0.6, "#bfe0f6");
    r.addColorStop(1, "#8fbfe0");
    c.fillStyle = r;
    c.fillRect(0, 0, w, h);
    // a few fine cracks and frosty patches
    let seed = 3;
    const rr = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    c.strokeStyle = "rgba(255,255,255,0.55)";
    c.lineWidth = 1.2;
    for (let i = 0; i < 9; i++) {
      let x = rr() * w, y = rr() * h;
      c.beginPath();
      c.moveTo(x, y);
      for (let k = 0; k < 4; k++) c.lineTo((x += (rr() - 0.5) * 60), (y += (rr() - 0.5) * 30));
      c.stroke();
    }
    for (let i = 0; i < 14; i++) {
      const g2 = c.createRadialGradient(0, 0, 0, 0, 0, 1);
      g2.addColorStop(0, "rgba(255,255,255,0.35)");
      g2.addColorStop(1, "rgba(255,255,255,0)");
      c.save();
      c.translate(rr() * w, rr() * h);
      c.scale(20 + rr() * 40, 8 + rr() * 14);
      c.fillStyle = g2;
      c.fillRect(-1, -1, 2, 2);
      c.restore();
    }
  });
  const ice = mesh(G.circle(64), new THREE.MeshPhysicalMaterial({ map: iceTex, roughness: 0.04, metalness: 0.05, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 2.2 }), {
    p: [0, 0.03, RZC], s: [RX * 2, RZ * 2, 1], r: [-Math.PI / 2, 0, 0], parent: g, shadow: false, receive: true,
  });
  ice.name = "pond";
  // the traces of the blades, drawn as he skates and slowly fading
  const traceCanvas = document.createElement("canvas");
  traceCanvas.width = 1024;
  traceCanvas.height = 512;
  const tc = traceCanvas.getContext("2d");
  const traceTex = new THREE.CanvasTexture(traceCanvas);
  traceTex.colorSpace = THREE.SRGBColorSpace;
  mesh(G.circle(64), new THREE.MeshStandardMaterial({ map: traceTex, transparent: true, depthWrite: false, roughness: 0.6, emissive: "#9fc4e8", emissiveMap: traceTex, emissiveIntensity: 0.25 }), {
    p: [0, 0.045, RZC], s: [RX * 2, RZ * 2, 1], r: [-Math.PI / 2, 0, 0], parent: g, shadow: false, receive: true,
  });
  const toCanvas = (x, z) => [((x / (2 * RX)) + 0.5) * 1024, (0.5 + (z - RZC) / (2 * RZ)) * 512];
  const onIce = (x, z) => (x / RX) ** 2 + ((z - RZC) / RZ) ** 2 < 0.92;
  let traceDirty = false, fadeAcc = 0;
  function trace(a, b, wide) {
    if (!onIce(a.x, a.z) || !onIce(b.x, b.z)) return;
    const dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz);
    if (len < 1e-4) return;
    const nx = -dz / len, nz = dx / len;
    tc.lineCap = "round";
    if (wide) {
      tc.strokeStyle = "rgba(255,255,255,0.35)";
      tc.lineWidth = 34;
      tc.beginPath();
      tc.moveTo(...toCanvas(a.x, a.z));
      tc.lineTo(...toCanvas(b.x, b.z));
      tc.stroke();
    } else {
      tc.strokeStyle = "rgba(255,255,255,0.75)";
      tc.lineWidth = 5;
      for (const s of [-0.22, 0.22]) {
        tc.beginPath();
        tc.moveTo(...toCanvas(a.x + nx * s, a.z + nz * s));
        tc.lineTo(...toCanvas(b.x + nx * s, b.z + nz * s));
        tc.stroke();
      }
    }
    traceDirty = true;
  }
  function clearTraces() {
    tc.clearRect(0, 0, 1024, 512);
    traceDirty = true;
  }
  // the snow rim: a soft ring and lumps of snow all round
  const snowM = mat("#f4f8ff", { roughness: 0.95 });
  mesh(G.torus(0.05, Math.PI * 2, 64), snowM, { p: [0, 0.05, RZC], s: [RX + 0.15, RZ + 0.15, 7], r: [Math.PI / 2, 0, 0], parent: g, shadow: false, receive: true });
  for (let i = 0; i < 34; i++) {
    const a = (i / 34) * Math.PI * 2 + Math.sin(i * 7.1) * 0.05;
    const k = 1.06 + Math.abs(Math.sin(i * 3.3)) * 0.05;
    mesh(G.sphere(14), snowM, { p: [Math.cos(a) * RX * k, -0.05, RZC - Math.sin(a) * RZ * k], s: [0.7 + Math.abs(Math.sin(i * 1.7)) * 0.9, 0.18 + Math.abs(Math.sin(i * 2.3)) * 0.16, 0.5 + Math.abs(Math.cos(i * 2.9)) * 0.3], r: [0, -a, 0], parent: g, shadow: false, receive: true });
  }
  // little lanterns on posts round the rink
  const iron = mat("#22302a", { metalness: 0.5, roughness: 0.45 });
  const glass = mat("#ffe2a0", { emissive: "#ffb648", emissiveIntensity: 3, roughness: 0.3 });
  for (const a of [0.42, 1.12, 2.02, 2.72, -0.42, -2.72]) {
    const x = Math.cos(a) * RX * 1.16, z = RZC - Math.sin(a) * RZ * 1.2;
    const l = group(g, { p: [x, 0, z] });
    mesh(G.cyl(8), iron, { p: [0, 0.75, 0], s: [0.07, 1.5, 0.07], parent: l });
    mesh(G.box(), glass, { p: [0, 1.75, 0], s: [0.38, 0.46, 0.38], parent: l, shadow: false });
    mesh(G.cone(4), iron, { p: [0, 2.1, 0], s: [0.34, 0.26, 0.34], r: [0, Math.PI / 4, 0], parent: l });
    const glow = glowSprite("#ffc46e", 2.4, 0.55);
    glow.position.set(0, 1.75, 0);
    l.add(glow);
  }

  for (const [x, z] of [[-15.5, -6], [15.5, -6], [-10, 8.5], [10, 8.5]]) buildLampPost(g, [x, 0, z]);
  buildSnowman(g, [-14.2, 0, -2.2], "#2fa35a").rotation.y = 0.6;
  // the snowman at the end of the rink, the one Micro Duck slides into
  const snowman = buildSnowman(g, [SNOWMAN.x, 0, SNOWMAN.z], "#e5343a");
  snowman.rotation.y = -0.85;
  const smHat = snowman.userData.hat, smHead = snowman.userData.head;
  const hatHome = { p: smHat.position.clone(), q: smHat.quaternion.clone() };
  // on Micro Duck the hat sits on the top of his head (in the frame of duck.head, the centre of his
  // head), a bit smaller than on the snowman, cocked to one side; it is his head's child while it is
  // there, so it follows every bounce
  const HAT_ON = { p: new THREE.Vector3(0.04, 0.3, 0.02), q: new THREE.Quaternion().setFromEuler(new THREE.Euler(0.22, 0.5, -0.26)), s: 0.62 };
  let elfHat = null; // his own elf hat, hidden while the top hat sits on him
  function hatBack() {
    if (elfHat !== null) env.duck.hat.visible = elfHat;
    elfHat = null;
    smHead.add(smHat);
    smHat.position.copy(hatHome.p);
    smHat.quaternion.copy(hatHome.q);
    smHat.scale.setScalar(1);
    snowman.rotation.z = 0;
    smHead.rotation.set(0, 0, 0);
  }

  let doorOpen = false, doorK = 0;
  function setDoor(k) {
    doorK = k;
    box.leaves[0].rotation.y = -1.75 * k;
    box.leaves[1].rotation.y = 1.75 * k;
    box.doorLight.intensity = 140 * k;
    box.doorGlow.material.opacity = 0.75 * k;
    box.carpetGlow.material.opacity = 0.7 * k;
  }

  let watchDoor = false; // the door opened in front of him: he skates over to look at it
  // the door opens from where it is (a closing door opens again), never with a jump
  async function openDoor(task, quick = false) {
    if (doorOpen && doorK >= 1) return;
    const k0 = doorK;
    doorOpen = true;
    watchDoor = !quick;
    env.sfx("clunk");
    if (!quick && k0 <= 0) {
      // the door wobbles before it opens
      await task.tween(350, (k, raw) => {
        box.leaves[0].rotation.y = -Math.sin(raw * Math.PI * 4) * 0.04;
        box.leaves[1].rotation.y = Math.sin(raw * Math.PI * 4) * 0.04;
      }, ease.linear);
    }
    env.sfx("bells");
    await task.tween(quick ? 600 * (1 - k0) + 100 : 1700, (k) => setDoor(k0 + (1 - k0) * k), quick ? ease.inOut : ease.outBack);
    if (!quick) env.fx.sparkle(new THREE.Vector3(0, 4.5, BOX.front + 1.5), { count: 70, colors: ["#ffd27a", "#fff3c4"], speed: 5, radius: 2.5, life: 1.6 });
  }
  // with a task, the door swings shut; without, it is shut at once
  async function closeDoor(task) {
    doorOpen = false;
    watchDoor = false;
    if (!task) return setDoor(0);
    const k0 = doorK;
    if (k0 <= 0) return;
    await task.tween(1100 * k0 + 100, (k) => setDoor(k0 * (1 - k)), ease.inOut);
    env.sfx("clunk");
  }

  const duckSpot = { x: 2.6, z: 3.4, yaw: -0.3 };
  // ---- the skating entrance (slide_in): a proud glide, a too-ambitious pirouette, a windmill, a
  // held beat, then a belly slide across the whole rink into the snowman, whose hat lands on him
  let busy = false;
  const v = new THREE.Vector3(), w = new THREE.Vector3();
  const glide = (task, duck, x, z, ms, easing = ease.linear, spin = 0) => {
    const d = duck.group, from = d.position.clone(), to = new THREE.Vector3(x, 0, z), y0 = d.rotation.y;
    return task.tween(ms, (k) => {
      d.position.lerpVectors(from, to, k);
      if (spin) d.rotation.y = y0 + spin * k;
    }, easing);
  };
  async function slideIn(task, duck) {
    const d = duck.group;
    busy = true;
    camWant = 1;
    if (camK < 0.01) followX = THREE.MathUtils.clamp(d.position.x, FOLLOW[0], FOLLOW[1]);
    task.finally(() => {
      busy = false;
      camWant = 0;
      hatBack();
    });
    hatBack();
    duck.setSkates(true);
    d.rotation.x = d.rotation.z = 0;
    d.position.y = 0;
    // 0. from wherever he skates, a run-up to the left end of the rink (no jump: he is seen all
    // the way); from off the rink, he comes in from the snow on the left
    const start = new THREE.Vector3(RUN_UP.x, 0, RUN_UP.z);
    duck.play("skate");
    if (Math.abs(d.position.x) > RX + 3 || !d.visible) {
      d.position.set(-17, 0, RZC + 1.4);
      d.rotation.y = Math.PI / 2;
    } else if (d.position.distanceTo(start) > 0.3) {
      const from = d.position.clone(), dist = from.distanceTo(start), y0 = d.rotation.y;
      let dy = Math.atan2(start.x - from.x, start.z - from.z) - y0;
      dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      let dy2 = Math.PI / 2 - (y0 + dy);
      dy2 = Math.atan2(Math.sin(dy2), Math.cos(dy2));
      await task.tween(Math.max(700, (dist / 6) * 1000), (k, raw) => {
        d.position.lerpVectors(from, start, k);
        // a wide curve: off the way he faces, towards the run-up, then round to face the rink
        d.position.z += Math.sin(raw * Math.PI) * Math.min(1.6, dist * 0.12);
        d.rotation.y = y0 + dy * Math.min(1, raw * 4) + dy2 * THREE.MathUtils.smoothstep(raw, 0.6, 1);
      }, ease.inOut);
      d.rotation.y = Math.PI / 2;
    }
    clearTraces();
    // 1. glides in, chin up
    env.sfx("whoosh");
    const inMs = THREE.MathUtils.clamp((Math.abs(-4.6 - d.position.x) / 12.4) * 1300, 500, 1300);
    await glide(task, duck, -4.6, RZC + 1.2, inMs, ease.out);
    // 2. the crouch before the pirouette
    duck.play("spin");
    await glide(task, duck, -2.2, RZC + 0.4, 380, ease.inOut, -0.4);
    // 3. the pirouette, two and a half turns, a bit too many
    env.sfx("whoosh");
    await glide(task, duck, -0.8, RZC, 900, ease.inOut, Math.PI * 5);
    // 4. off balance: the windmill
    env.sfx("boing");
    duck.play("windmill");
    await glide(task, duck, 0.4, RZC - 0.2, 700, ease.linear, -0.6);
    // 5. the held beat: frozen, leaning back, a look at the children
    duck.play("teeter");
    await turnTo(task, d, 0.25, 150);
    await task.wait(300);
    // 6. down on his belly, and across the whole rink
    duck.play("belly");
    env.sfx("slide");
    await turnTo(task, d, Math.PI / 2, 160);
    const stop = SNOWMAN.x - 5.1;
    await glide(task, duck, stop, SNOWMAN.z - 0.3, 1300, (k) => 1 - (1 - k) ** 1.6);
    // 7. bump: the snowman wobbles, his hat falls on Micro Duck
    env.sfx("puff");
    env.fx.puff(stage.world(SNOWMAN.x - 1.2, 1.6, SNOWMAN.z - 0.6), { count: 10, size: 0.35, rise: 1.6, spread: 1.4, life: 0.9 });
    // he bounces back a little, flat on the ice, squashed
    glide(task, duck, stop - 0.8, SNOWMAN.z - 0.3, 300, ease.out).catch(() => {});
    g.attach(smHat);
    const p0 = smHat.position.clone(), q0 = smHat.quaternion.clone(), s0 = smHat.scale.x;
    const gq = new THREE.Quaternion(), hq = new THREE.Quaternion(), hs = new THREE.Vector3();
    await task.tween(480, (k, raw) => {
      snowman.rotation.z = Math.sin(raw * Math.PI * 5) * 0.08 * (1 - raw);
      smHead.rotation.z = Math.sin(raw * Math.PI * 4) * 0.18 * (1 - raw);
      // towards where it will sit on his head, wherever his head is now
      duck.head.updateWorldMatrix(true, false);
      duck.head.localToWorld(v.copy(HAT_ON.p));
      g.worldToLocal(v);
      duck.head.getWorldQuaternion(hq).multiply(HAT_ON.q).premultiply(g.getWorldQuaternion(gq).invert());
      duck.head.getWorldScale(hs);
      w.lerpVectors(p0, v, k);
      w.y += Math.sin(k * Math.PI) * 1.6;
      smHat.position.copy(w);
      smHat.quaternion.slerpQuaternions(q0, hq, k);
      smHat.rotateY((1 - k) * raw * 6);
      smHat.scale.setScalar(s0 + (HAT_ON.s * hs.x - s0) * k);
      if (k > 0.85 && elfHat === null) {
        elfHat = duck.hat.visible; // the top hat knocks his elf hat away for a moment
        duck.hat.visible = false;
      }
    }, ease.in);
    duck.head.add(smHat);
    smHat.position.copy(HAT_ON.p);
    smHat.quaternion.copy(HAT_ON.q);
    smHat.scale.setScalar(HAT_ON.s);
    env.sfx("boing");
    await task.wait(600);
    // 8. he pops out, the hat flies back home, he shakes the snow off and bows
    env.sfx("pop");
    env.fx.puff(stage.world(d.position.x + 1, 0.6, d.position.z), { count: 14, size: 0.5, rise: 1.2, spread: 1.4, life: 0.9 });
    g.attach(smHat);
    if (elfHat !== null) duck.hat.visible = elfHat;
    elfHat = null;
    const h0 = smHat.position.clone(), hq0 = smHat.quaternion.clone(), hs0 = smHat.scale.x;
    smHead.updateWorldMatrix(true, false);
    const homeAt = g.worldToLocal(smHead.localToWorld(hatHome.p.clone()));
    const homeQ = smHead.getWorldQuaternion(new THREE.Quaternion()).multiply(hatHome.q).premultiply(g.getWorldQuaternion(gq).invert());
    duck.play("jump");
    const yJump = d.rotation.y;
    await task.tween(600, (k) => {
      d.rotation.y = yJump * (1 - k); // he turns to face the children as he pops out
      smHat.position.lerpVectors(h0, homeAt, k);
      smHat.position.y += Math.sin(k * Math.PI) * 2.2;
      smHat.quaternion.slerpQuaternions(hq0, homeQ, k);
      smHat.scale.setScalar(hs0 + (1 - hs0) * k);
    }, ease.inOut);
    hatBack();
    env.sfx("quack");
    await duck.play("quack");
    env.sfx("ding");
    await duck.play("bow");
    camWant = 0;
    duck.play("idle");
  }

  // ---- during the entrance the camera comes down onto the ice and follows him, close enough to see
  // his skates; as he slides towards the snowman it turns to take the snowman in too -----------------
  const FOLLOW = [-9, 11];
  let camWant = 0, camK = 0, followX = FOLLOW[0];
  const camPos = new THREE.Vector3(), camLook = new THREE.Vector3();
  function shot(dt) {
    if ([...env.tasks.live].some((t) => t.tag === "ride")) {
      camK = 0; // the rail has the camera
      return;
    }
    if (camWant === 0 && camK === 0) return;
    camK += (camWant - camK) * Math.min(1, dt * 2.2);
    if (camWant === 0 && camK < 0.004) camK = 0;
    const d = duck.group;
    const x = d.parent === g ? d.position.x : 0;
    const near = THREE.MathUtils.smoothstep(x, 0, SNOWMAN.x - 5.1);
    const want = THREE.MathUtils.clamp(x + (SNOWMAN.x - 1.5 - x) * 0.5 * near, FOLLOW[0], FOLLOW[1]);
    followX += (want - followX) * Math.min(1, dt * 4);
    camPos.copy(stage.world(followX * 0.8, 2.6 + near * 0.3, RZC + 8.5 + near * 0.6));
    camLook.copy(stage.world(followX, 1.7 - near * 0.3, RZC - 0.4));
    world.camera.position.lerpVectors(stage.cam.pos, camPos, camK);
    world.look.lerpVectors(stage.cam.look, camLook, camK);
  }

  // ---- while nobody plays: small loops on the rink, a wobble now and then; the loop stays in the
  // middle of the title shot, clear of the Go button on the right ---------------------------------------
  const duck = env.duck;
  const lastPos = new THREE.Vector3();
  let theta = 0, wobbleIn = 6, wobbleLeft = 0, wasLooping = false, hadLast = false;
  const loopAt = (th, out) => out.set(-1 + Math.sin(th) * 6.4, 0, RZC - 0.6 + Math.sin(th) * Math.cos(th) * 2.2);
  const target = new THREE.Vector3(), vel = new THREE.Vector3();
  const duckBusy = () => [...env.tasks.live].some((t) => t.tag === "duck" || t.tag === "hat");
  function idleSkate(dt) {
    const d = duck.group;
    const here = d.parent === g && d.visible;
    const free = here && !busy && !duckBusy();
    if (free && doorOpen && watchDoor) {
      wasLooping = false;
      toDoor(dt);
      return;
    }
    const loop = free && !doorOpen;
    if (!loop) {
      if (wasLooping && free) duck.play("idle");
      wasLooping = false;
      return;
    }
    if (!wasLooping) {
      // start the loop where he stands
      let best = 0, bd = Infinity;
      for (let i = 0; i < 64; i++) {
        const th = (i / 64) * Math.PI * 2, dd = loopAt(th, target).distanceTo(d.position);
        if (dd < bd) (bd = dd), (best = th);
      }
      theta = best;
      wasLooping = true;
      vel.set(0, 0, 0);
    }
    wobbleIn -= dt;
    if (wobbleLeft > 0) {
      wobbleLeft -= dt;
      if (wobbleLeft <= 0) duck.play("skate");
    } else if (wobbleIn <= 0) {
      wobbleIn = 7 + Math.random() * 5;
      wobbleLeft = 0.9;
      duck.play("windmill");
    } else if (duck.mode !== "skate") duck.play("skate");
    const speed = wobbleLeft > 0 ? 1.4 : 2.8;
    theta += (dt * speed) / 8.5;
    loopAt(theta + 0.35, target);
    vel.copy(target).sub(d.position).setY(0);
    const dist = vel.length();
    if (dist > 1e-3) {
      vel.multiplyScalar(Math.min(dist, speed * dt) / dist);
      d.position.add(vel);
      const yaw = Math.atan2(vel.x, vel.z);
      let dy = yaw - d.rotation.y;
      dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      d.rotation.y += dy * Math.min(1, dt * 6);
    }
  }

  // the door is open: he skates to the back of the rink, then stands and looks at it
  const watchAt = new THREE.Vector3(DOOR_WATCH.x, 0, DOOR_WATCH.z);
  function toDoor(dt) {
    const d = duck.group;
    vel.copy(watchAt).sub(d.position).setY(0);
    const dist = vel.length();
    let yaw = Math.PI * 0.92; // towards the door, a little towards the children too
    if (dist > 0.08) {
      if (duck.mode !== "skate") duck.play("skate");
      vel.multiplyScalar(Math.min(dist, 2.6 * Math.min(1, dist + 0.3) * dt) / dist);
      d.position.add(vel);
      if (dist > 0.5) yaw = Math.atan2(vel.x, vel.z);
    } else if (duck.mode === "skate") duck.play("idle");
    let dy = yaw - d.rotation.y;
    dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    d.rotation.y += dy * Math.min(1, dt * 5);
  }

  function update(dt) {
    idleSkate(dt);
    shot(dt);
    const d = duck.group;
    if (d.parent === g && d.visible) {
      if (hadLast && d.position.distanceTo(lastPos) < 1.5) trace(lastPos, d.position, duck.mode === "belly");
      lastPos.copy(d.position);
      hadLast = true;
    } else hadLast = false;
    fadeAcc += dt;
    if (fadeAcc > 0.4) {
      fadeAcc = 0;
      tc.globalCompositeOperation = "destination-out";
      tc.fillStyle = "rgba(0,0,0,0.035)";
      tc.fillRect(0, 0, 1024, 512);
      tc.globalCompositeOperation = "source-over";
      traceDirty = true;
    }
    if (traceDirty) {
      traceTex.needsUpdate = true;
      traceDirty = false;
    }
  }

  return {
    id: "outside",
    stage,
    host: null,
    duckSpot,
    keepDuck: true, // a reset or a cut gag leaves him where he is on the ice: the loop takes him on
    pickables: [],
    highlight() {},
    clear() {},
    update,
    isDoorOpen: () => doorOpen && doorK >= 1,
    isDoorAjar: () => doorK > 0.02,
    openDoorQuick: (task) => openDoor(task, true),
    closeDoor,
    methods: { openDoor: (task) => openDoor(task) },
    gags: { slide_in: slideIn },
  };
}
