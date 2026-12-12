// The beats of the Story on screen (docs/specs/story.md): the mystery letter that travels in Micro
// Duck's beak and what happens to it in each workshop, the hosts' worries (a thought bubble), the
// badges they give him, the badges lighting up at the take-off and in front of Santa.
// Everything here is Story only: `factory.setStory(state)` and `factory.storyBeat(name, arg)`.
// The scenes are not changed: the beats only add their own props to a stage, for their own time.

import * as THREE from "three";
import { mat, mesh, group, G, gold } from "./mats.js";
import { canvasTexture, duckLetterTexture } from "./textures.js";
import { glowSprite, buildWrappedBox } from "./props.js";
import { drawDuckFoot } from "./seals.js";
import { ease } from "./tasks.js";
import { arc, arcTo, walk, drop, scaleTo, turnTo } from "./kit.js";
import { BADGE_IDS } from "./badges.js";
import { holdInBeak, BEAK_LETTER } from "./duck.js";

const BALANCE = { x: -5.3, z: 1.5 }; // where Comète's balance stands, in the sleigh stage: the open floor, front left
const MACHINE_X = -0.6; // the present machine's centre, in its stage (machine.js)
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// ---- textures ---------------------------------------------------------------------------------
const INK = "#3a2414";

// What worries the host, as a picture: a lost letter, a coughing machine, a teapot wrapped by
// mistake, a clock near midnight. `solved` adds a big green tick.
function drawWorry(g, scene) {
  g.save();
  g.translate(128, 112);
  g.lineJoin = g.lineCap = "round";
  const mark = (ch, x, y, color = "#e5343a", size = 92) => {
    g.font = `900 ${size}px "Arial Rounded MT Bold", "Helvetica Rounded", Arial, sans-serif`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.lineWidth = 10;
    g.strokeStyle = "#fff";
    g.strokeText(ch, x, y);
    g.fillStyle = color;
    g.fillText(ch, x, y);
  };
  if (scene === "mail") {
    // an envelope with a duck-foot seal... no: a plain lost letter, and a question mark
    g.rotate(-0.12);
    g.fillStyle = "#fff3d6";
    g.strokeStyle = "#b98b4a";
    g.lineWidth = 6;
    g.beginPath();
    g.roundRect(-78, -34, 104, 72, 8);
    g.fill();
    g.stroke();
    g.beginPath();
    g.moveTo(-74, -28);
    g.lineTo(-26, 8);
    g.lineTo(22, -28);
    g.stroke();
    g.rotate(0.12);
    mark("?", 58, -6);
  } else if (scene === "machine") {
    // a cog that coughs: three little puffs, and a question mark
    g.fillStyle = "#f2c14a";
    g.strokeStyle = "#8a5a12";
    g.lineWidth = 6;
    g.beginPath();
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2, r = i % 2 ? 34 : 46;
      g.lineTo(-30 + Math.cos(a) * r, 4 + Math.sin(a) * r);
    }
    g.closePath();
    g.fill();
    g.stroke();
    g.fillStyle = "#8a5a12";
    g.beginPath();
    g.arc(-30, 4, 13, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#b9c0cc";
    for (const [x, y, r] of [[18, -40, 9], [34, -54, 12], [8, -58, 7]]) {
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
    }
    mark("?", 62, 10);
  } else if (scene === "wrap") {
    // wrapped too fast, without a look: a parcel with a teapot's spout and handle sticking out
    g.fillStyle = "#f6f1e6";
    g.strokeStyle = "#3d6fc4";
    g.lineWidth = 7;
    g.beginPath(); // the spout, on the right
    g.moveTo(8, 28);
    g.quadraticCurveTo(50, 24, 46, -6);
    g.lineTo(66, -14);
    g.quadraticCurveTo(70, 44, 8, 50);
    g.closePath();
    g.fill();
    g.stroke();
    g.lineWidth = 12; // the handle, on the left
    g.beginPath();
    g.arc(-84, 14, 22, Math.PI * 0.5, Math.PI * 1.5);
    g.stroke();
    g.fillStyle = "#e5343a"; // the parcel
    g.strokeStyle = INK;
    g.lineWidth = 6;
    g.beginPath();
    g.rect(-84, -26, 96, 82);
    g.fill();
    g.stroke();
    g.fillStyle = "#ffd21e"; // its ribbon and its bow
    g.fillRect(-44, -23, 16, 76);
    g.fillRect(-81, 6, 90, 16);
    for (const s of [-1, 1]) {
      g.beginPath();
      g.ellipse(-36 + s * 18, -38, 18, 11, s * -0.4, 0, Math.PI * 2);
      g.fill();
      g.stroke();
    }
    g.strokeStyle = "#b9c0cc"; // a little steam
    g.lineWidth = 6;
    for (const x of [52, 68]) {
      g.beginPath();
      g.moveTo(x, -26);
      g.quadraticCurveTo(x + 10, -38, x, -50);
      g.stroke();
    }
    mark("?", 62, -62, "#e5343a", 64);
  } else {
    // a clock at five to midnight, and an exclamation mark
    g.fillStyle = "#fff6e0";
    g.strokeStyle = "#b8222b";
    g.lineWidth = 8;
    g.beginPath();
    g.arc(-26, 2, 48, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.strokeStyle = INK;
    g.lineWidth = 5;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      g.beginPath();
      g.moveTo(-26 + Math.sin(a) * 36, 2 - Math.cos(a) * 36);
      g.lineTo(-26 + Math.sin(a) * 41, 2 - Math.cos(a) * 41);
      g.stroke();
    }
    g.lineWidth = 8;
    g.beginPath();
    g.moveTo(-26, 2);
    g.lineTo(-26, -20); // the hour hand: nearly twelve
    g.stroke();
    g.strokeStyle = "#e5343a";
    g.lineWidth = 6;
    g.beginPath();
    g.moveTo(-26, 2);
    g.lineTo(-26 - 16, 2 - 28); // the minute hand: five to
    g.stroke();
    mark("!", 58, 0);
  }
  g.restore();
}

function bubbleTexture(scene, solved) {
  return canvasTexture(256, 256, (g) => {
    // a thought bubble: a soft cloud, two little circles going down to the host
    g.fillStyle = "#ffffff";
    g.strokeStyle = INK;
    g.lineWidth = 5;
    const blobs = [[128, 112, 92, 70], [62, 96, 46, 44], [194, 98, 46, 46], [92, 60, 48, 40], [164, 58, 50, 40], [98, 160, 50, 34], [164, 160, 48, 34]];
    g.beginPath();
    for (const [x, y, rx, ry] of blobs) {
      g.moveTo(x + rx + 3, y);
      g.ellipse(x, y, rx + 3, ry + 3, 0, 0, Math.PI * 2);
    }
    g.fillStyle = INK;
    g.fill();
    g.beginPath();
    for (const [x, y, rx, ry] of blobs) {
      g.moveTo(x + rx, y);
      g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    }
    g.fillStyle = "#ffffff";
    g.fill();
    for (const [x, y, r] of [[52, 214, 14], [26, 240, 8]]) {
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fillStyle = "#ffffff";
      g.fill();
      g.stroke();
    }
    g.save();
    g.translate(128, 112);
    g.scale(0.92, 0.92);
    g.translate(-128, -112);
    if (solved) g.globalAlpha = 0.45;
    drawWorry(g, scene);
    g.restore();
    if (solved) {
      g.lineCap = g.lineJoin = "round";
      g.strokeStyle = "#ffffff";
      g.lineWidth = 34;
      const tick = () => {
        g.beginPath();
        g.moveTo(74, 116);
        g.lineTo(114, 154);
        g.lineTo(188, 66);
        g.stroke();
      };
      tick();
      g.strokeStyle = "#2fa35a";
      g.lineWidth = 22;
      tick();
    }
  });
}

function heartTexture() {
  return canvasTexture(128, 128, (g) => {
    g.translate(64, 66);
    g.shadowColor = "#ff5c93";
    g.shadowBlur = 16;
    g.fillStyle = "#ffc2d6";
    g.beginPath();
    g.moveTo(0, 38);
    g.bezierCurveTo(-34, 14, -48, -6, -44, -24);
    g.bezierCurveTo(-40, -44, -12, -48, 0, -28);
    g.bezierCurveTo(12, -48, 40, -44, 44, -24);
    g.bezierCurveTo(48, -6, 34, 14, 0, 38);
    g.fill();
    g.fill();
  });
}

// the back of the mystery letter: plain paper, the duck foot printed small in a corner
function letterBackTexture() {
  return canvasTexture(256, 180, (g, w, h) => {
    g.fillStyle = "#fff3d6";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "#e2c48e";
    g.lineWidth = 6;
    g.strokeRect(3, 3, w - 6, h - 6);
    g.strokeStyle = "#d9b98a";
    g.lineWidth = 5;
    g.lineCap = "round";
    for (const [y, x1] of [[70, 200], [100, 176], [130, 150]]) {
      g.beginPath();
      g.moveTo(40, y);
      g.lineTo(x1, y);
      g.stroke();
    }
    g.fillStyle = "#e5343a";
    g.beginPath();
    g.arc(206, 44, 26, 0, Math.PI * 2);
    g.fill();
    drawDuckFoot(g, 206, 44, 36, "#ffd0a0");
  });
}

export function createStoryBeats(env, S) {
  const { world, fx, hud, duck, sfx } = env;
  const st = { carried: false, flying: false };

  // ---- world helpers ------------------------------------------------------------------------------
  const tmp = new THREE.Vector3();
  /** A point of the world, in pixels of the factory root (where the HUD lives). */
  function toScreen(w) {
    const r = world.renderer.domElement.getBoundingClientRect();
    tmp.copy(w).project(world.camera);
    return { x: ((tmp.x + 1) / 2) * r.width, y: ((1 - tmp.y) / 2) * r.height };
  }
  /** The head of the host of a scene (the middle penguin), in the world; null with no host. */
  function hostHead(id) {
    const h = id === "finale" ? S.finale.santa : S[id]?.host;
    if (!h) return null;
    const one = h.list ? h.list[Math.floor(h.list.length / 2)] : h;
    const part = one.rig?.head ?? one.group;
    return part ? part.getWorldPosition(V(0, 0, 0)) : null;
  }
  const duckHead = () => duck.head.getWorldPosition(V(0, 0, 0));
  const hostPlay = (id, mood, who = S[id]?.host) => {
    if (!who) return;
    env.tasks.abort("host");
    env.tasks.run("host", (t) => who.play(mood, t));
  };

  // ---- the mystery letter -----------------------------------------------------------------------------
  // In Micro Duck's beak from the mail to Santa (the mail scene puts its own there while he is in it),
  // and a bigger one that flies about during a beat.
  const paper = mat("#fff3d6", { roughness: 0.8 });
  const frontMap = duckLetterTexture();
  const front = new THREE.MeshStandardMaterial({ map: frontMap, roughness: 0.75 });
  const back = new THREE.MeshStandardMaterial({ map: letterBackTexture(), roughness: 0.75 });
  const carried = holdInBeak(duck, mesh(G.box(), [paper, paper, paper, paper, front, paper], { s: [BEAK_LETTER.w, BEAK_LETTER.h, BEAK_LETTER.d], name: "story-letter" }));
  carried.visible = false;
  const L = group(null, { name: "mystery-letter" });
  const sheet = mesh(G.box(), [paper, paper, paper, paper, front, back], { s: [1.3, 0.91, 0.03], parent: L });
  const halo = glowSprite("#ffd98a", 3.2, 0.55);
  halo.position.z = -0.1;
  L.add(halo);
  L.visible = false;

  // where the letter in his beak is, its size and its turn, in the frame of `stage`
  const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), sv = V(0, 0, 0);
  const inBeak = (stage, out = V(0, 0, 0)) => {
    carried.updateWorldMatrix(true, false);
    return stage.group.worldToLocal(carried.getWorldPosition(out));
  };
  const beakTurn = (stage, out) => carried.getWorldQuaternion(out).premultiply(stage.group.getWorldQuaternion(qa).invert());
  const beakScale = () => carried.getWorldScale(sv).x / 1.3; // the flying sheet is 1.3 wide

  /** The letter leaves his beak: the flying one appears there, in the frame of `stage`. */
  function takeLetter(stage) {
    stage.group.add(L);
    inBeak(stage, L.position);
    beakTurn(stage, L.quaternion);
    L.scale.setScalar(beakScale());
    L.visible = true;
    st.flying = true;
  }
  /** And comes back into it. */
  async function giveBack(task, stage, { h = 1.4, ms = 600, easing = ease.inOut } = {}) {
    const from = L.scale.x;
    const q0 = L.quaternion.clone();
    await Promise.all([
      arcTo(task, L, (v) => inBeak(stage, v), h, ms, easing),
      task.tween(ms, (k) => {
        L.scale.setScalar(from + (beakScale() - from) * k);
        L.quaternion.slerpQuaternions(q0, beakTurn(stage, qb), k);
      }),
    ]);
    landed();
  }
  function landed() {
    L.visible = false;
    drop(L);
    st.flying = false;
  }

  // ---- the thought bubble ---------------------------------------------------------------------------------
  const bubbleMaps = new Map();
  const bubbleMap = (scene, solved) => {
    const key = `${scene}:${solved ? 1 : 0}`;
    if (!bubbleMaps.has(key)) bubbleMaps.set(key, bubbleTexture(scene, solved));
    return bubbleMaps.get(key);
  };
  const bubble = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false, depthWrite: false, fog: false }));
  bubble.renderOrder = 50;
  bubble.visible = false;
  world.scene.add(bubble);
  const BUBBLE = 3.3;
  const BUBBLE_AT = { mail: [2.5, 0.2], machine: [1.6, 1.7], wrap: [2.2, 1.9], sleigh: [-1.2, 2.5] }; // right and up from the head
  async function showBubble(task, id, solved, holdMs) {
    const head = hostHead(id);
    if (!head) return task.wait(holdMs);
    const [dx, dy] = BUBBLE_AT[id] ?? [1.6, 1.8];
    const right = V(0, 0, 0).setFromMatrixColumn(world.camera.matrixWorld, 0);
    const at = head.clone().addScaledVector(right, dx).add(V(0, dy, 0));
    bubble.material.map = bubbleMap(id, solved);
    bubble.material.needsUpdate = true;
    bubble.position.copy(at);
    bubble.scale.setScalar(0.01);
    bubble.visible = true;
    task.finally(() => (bubble.visible = false));
    sfx(solved ? "ding" : "pop");
    await task.tween(320, (k) => bubble.scale.setScalar(Math.max(0.01, BUBBLE * k)), ease.outBack);
    await task.tween(holdMs, (k, raw) => {
      bubble.position.y = at.y + Math.sin(raw * holdMs * 0.004) * 0.08;
      bubble.scale.setScalar(BUBBLE * (1 + Math.sin(raw * holdMs * 0.006) * 0.03));
    }, ease.linear);
    await task.tween(220, (k) => bubble.scale.setScalar(Math.max(0.01, BUBBLE * (1 - k))), ease.in);
    bubble.visible = false;
  }

  // ---- the beats ---------------------------------------------------------------------------------------------

  // The host worries: a thought bubble with what is wrong.
  async function worry(task, id) {
    hostPlay(id, "think");
    await showBubble(task, id, false, 2700);
  }

  // The worry is solved (the same bubble, ticked), and the host gives Micro Duck a badge: it pops
  // up big over the host, hops to Micro Duck, then goes to its place on the tray.
  async function badge(task, id, badgeId) {
    hostPlay(id, "cheer");
    await showBubble(task, id, true, 850);
    const head = hostHead(id);
    const from = head ? toScreen(head.add(V(0, 1.5, 0))) : null;
    const box = world.renderer.domElement.getBoundingClientRect();
    const seen = (p) => p && p.x > box.width * 0.06 && p.x < box.width * 0.86 && p.y > box.height * 0.1 && p.y < box.height * 0.9;
    let via = duck.group.visible && duck.group.parent ? toScreen(duckHead().add(V(0, 1.3, 0))) : null;
    if (!seen(via)) via = from; // Micro Duck is out of the picture: the badge goes straight to the tray
    if (from) from.y = Math.max(from.y, box.height * 0.2);
    sfx("tada");
    const cheer = env.tasks.run("story:cheer", async (t) => {
      await t.wait(1800);
      sfx("ding");
      if (duck.group.visible) await duck.play("cheer");
    });
    await hud.awardBadge(badgeId, from, via);
    task.check();
    sfx(badgeId === "bell" ? "bells" : "ding");
    await cheer;
  }

  // machine: Boulon feeds the mystery letter to the machine, as an order. Micro Duck waits by the
  // lever for the signal, this time. The machine thinks hard and makes no toy: a little heart of
  // smoke comes out, and the letter pops back.
  const heart = new THREE.Sprite(new THREE.SpriteMaterial({ map: heartTexture(), transparent: true, depthWrite: false, opacity: 0, fog: false }));
  heart.visible = false;
  async function letterMachine(task) {
    const s = S.machine, stage = s.stage, sp = s.duckSpot;
    const slot = V(MACHINE_X, 1.55, 0.15); // the round window on the front
    task.finally(() => {
      landed();
      heart.visible = false;
      drop(heart);
    });
    takeLetter(stage);
    hostPlay("machine", "think");
    sfx("whoosh");
    const walking = walk(task, duck, 2.7, 1.9, Math.PI * 0.85); // next to the lever, and no touching
    walking.catch(() => {});
    const s0 = L.scale.x;
    await Promise.all([
      arc(task, L, V(MACHINE_X, 2.3, 1.6), 1.8, 750, ease.inOut, [0, Math.PI * 2, 0]),
      task.tween(750, (k) => L.scale.setScalar(s0 + (1.1 - s0) * k)),
    ]);
    await task.wait(250);
    await task.tween(320, (k) => {
      L.position.lerpVectors(V(MACHINE_X, 2.3, 1.6), slot, k);
      L.scale.setScalar(1.1 - 0.9 * k);
    }, ease.in);
    L.visible = false;
    sfx("clunk");
    await walking;
    await task.wait(350); // he waits...
    hostPlay("machine", "hello"); // ...for Boulon's signal
    await task.wait(400);
    duck.play("jump");
    sfx("machine");
    for (let i = 0; i < 3; i++) {
      fx.puff(stage.world(MACHINE_X - 1.2 + i * 1.2, 4.0, -1.3), { count: 7, size: 0.55, rise: 1.8, life: 1.1 });
      fx.sparkle(stage.world(MACHINE_X, 1.6, 0.4), { count: 10, colors: ["#ffd21e", "#fff6c8"], speed: 2.2, life: 0.6 });
      await task.wait(340);
    }
    // no toy: a heart of smoke rises from the hatch
    stage.group.add(heart);
    heart.visible = true;
    sfx("puff");
    fx.puff(stage.world(MACHINE_X - 2.9, 1.2, 0.5), { count: 5, size: 0.4, rise: 1 });
    const rising = env.tasks.run("story:heart", async (t) => {
      t.finally(() => {
        heart.visible = false;
        drop(heart);
      });
      await t.tween(2300, (k, raw) => {
        heart.position.set(MACHINE_X - 2.9 + Math.sin(raw * 7) * 0.18, 1.3 + raw * 3.6, 0.7);
        heart.scale.setScalar(0.8 + raw * 2.6);
        heart.material.opacity = Math.min(1, raw * 6) * Math.min(1, (1 - raw) * 2.2);
      }, ease.out);
    });
    void rising;
    await task.wait(1250);
    // and the letter comes back out, untouched
    L.position.copy(slot);
    L.scale.setScalar(0.2);
    L.rotation.set(0, 0, 0);
    L.visible = true;
    sfx("boing");
    await Promise.all([
      arc(task, L, V(MACHINE_X + 1.2, 2.6, 1.5), 0.6, 380, ease.out),
      task.tween(380, (k) => L.scale.setScalar(0.2 + 0.9 * k), ease.outBack),
    ]);
    await giveBack(task, stage, { h: 1.0, ms: 520 });
    sfx("pop");
    duck.play("jump");
    await task.wait(350);
    await walk(task, duck, sp.x, sp.z, sp.yaw);
  }

  // wrap: the penguins wrap everything, the mystery letter too. Three parcels land on the three
  // places; Micro Duck checks them one by one, a hop on each: the flat one is the letter.
  async function letterWrap(task) {
    const s = S.wrap, stage = s.stage, g = stage.group, sp = s.duckSpot;
    const picks = env.picks;
    const flat = 2; // the last one he checks
    const SPOTS = (s.places ?? [{ x: -4.3, y: 0.5, z: 2 }, { x: 0, y: 0.5, z: 2 }, { x: 4.3, y: 0.5, z: 2 }]).map((p) => V(p.x, p.y, p.z));
    const parcels = [];
    task.finally(() => {
      landed();
      for (const p of parcels) drop(p);
    });
    const mid = s.host.list?.[1];
    takeLetter(stage);
    sfx("whoosh");
    if (mid) hostPlay("wrap", "happy", mid);
    const hands = V(0, 4.4, -3.6); // over the middle penguin
    const s0 = L.scale.x;
    await Promise.all([
      arc(task, L, hands, 1.4, 650, ease.inOut, [0, Math.PI * 2, 0]),
      task.tween(650, (k) => L.scale.setScalar(s0 + (1 - s0) * k)),
    ]);
    // wrapped by mistake, with two other parcels
    sfx("paper");
    fx.sparkle(stage.world(hands.x, hands.y, hands.z), { count: 30, colors: ["#ffd21e", "#fff6c8", "#2fa35a"], speed: 3, life: 0.7 });
    L.visible = false;
    for (let i = 0; i < SPOTS.length; i++) {
      const p = buildWrappedBox(picks[i % picks.length] ?? picks[0], 1);
      const size = i === flat ? V(1.9, 0.36, 1.4) : V(1.3, 1.3, 1.3); // the letter makes a flat parcel
      p.userData.size = size;
      p.scale.copy(size).multiplyScalar(0.3);
      p.position.copy(hands).add(V((i - 1) * 0.5, 0, 0));
      g.add(p);
      parcels.push(p);
    }
    sfx("bow");
    await task.wait(200);
    await Promise.all(parcels.map(async (p, i) => {
      await task.wait(i * 130);
      sfx("whoosh");
      const size = p.userData.size;
      await Promise.all([
        arc(task, p, V(SPOTS[i].x, SPOTS[i].y + size.y / 2, SPOTS[i].z), 2.6, 620, ease.in, [Math.PI * 2, 0, 0]),
        task.tween(620, (k) => p.scale.copy(size).multiplyScalar(0.3 + 0.7 * k)),
      ]);
      p.rotation.set(0, (i - 1) * 0.2, 0);
      sfx("clunk");
    }));
    // one by one: a hop on each parcel, a look, and on to the next
    const d = duck.group;
    await walk(task, duck, SPOTS[0].x - 2.0, SPOTS[0].z + 0.4, Math.PI / 2, 5);
    for (let i = 0; i < SPOTS.length; i++) {
      const p = parcels[i], size = p.userData.size;
      duck.play("jump");
      await arc(task, d, V(SPOTS[i].x, SPOTS[i].y + size.y, SPOTS[i].z), 1.3, i ? 520 : 380, ease.inOut);
      sfx("clunk");
      if (i === flat) break;
      await turnTo(task, d, 0, 160);
      await task.tween(420, (k, raw) => {
        const q = Math.sin(raw * Math.PI);
        p.scale.set(size.x * (1 + q * 0.12), size.y * (1 - q * 0.22), size.z * (1 + q * 0.12));
        d.position.y = SPOTS[i].y + size.y * (1 - q * 0.22);
      }, ease.linear);
      await turnTo(task, d, Math.PI / 2, 160);
    }
    // the last one: the paper pops, the letter is back
    const p = parcels[flat], at = SPOTS[flat];
    sfx("pop");
    sfx("quack");
    fx.confetti(stage.world(at.x, at.y + 0.6, at.z), { count: 110, colors: [picks[flat % picks.length]?.color ?? "#2fa35a", "#ffffff", "#ffd21e"], speed: 6 });
    drop(p);
    task.tween(160, (k) => (d.position.y = at.y + p.userData.size.y * (1 - k)), ease.in).catch(() => {});
    L.position.copy(at).setY(at.y + 0.3);
    L.rotation.set(-0.5, 0, 0);
    L.scale.setScalar(0.9);
    L.visible = true;
    await arc(task, L, V(at.x - 1.6, 3.6, at.z + 0.6), 0.4, 420, ease.out, [0.5, Math.PI * 2, 0]);
    await turnTo(task, d, 0, 180);
    await task.wait(250);
    await giveBack(task, stage, { h: 0.5, ms: 450 });
    duck.play("cheer");
    for (const q of parcels.filter((x) => x !== p)) env.tasks.run("story:parcel", async (t) => {
      t.finally(() => drop(q));
      await scaleTo(t, q, 0.01, 260, ease.in);
    });
    await task.wait(700);
    await arc(task, d, V(at.x - 1.8, 0, at.z + 1.6), 0.8, 380, ease.inOut);
    await walk(task, duck, sp.x, sp.z, sp.yaw, 5);
  }

  // sleigh: Comète weighs the mystery letter against a feather. Lighter than the feather... then
  // the scale slams down: heavy as a very big wish. The letter is tossed up and Micro Duck catches
  // it in his beak, gently.
  const brass = gold();
  function buildBalance() {
    const b = group(null, { name: "balance" });
    mesh(G.cyl(20), brass, { p: [0, 0.07, 0], s: [0.55, 0.14, 0.55], parent: b });
    mesh(G.cyl(12), brass, { p: [0, 0.95, 0], s: [0.07, 1.7, 0.07], parent: b });
    mesh(G.sphere(12), mat("#e5343a", { roughness: 0.4 }), { p: [0, 1.86, 0], s: 0.14, parent: b });
    const beam = group(b, { p: [0, 1.72, 0] });
    mesh(G.box(), brass, { s: [2.7, 0.09, 0.09], parent: beam });
    const pans = [-1, 1].map((side) => {
      const hang = group(beam, { p: [side * 1.3, 0, 0] });
      for (const x of [-0.34, 0.34]) mesh(G.box(), mat("#7a5a2a"), { p: [x * 0.5, -0.36, 0], s: [0.025, 0.74, 0.025], r: [0, 0, x * 0.9], parent: hang, shadow: false });
      mesh(G.cyl(24), brass, { p: [0, -0.74, 0], s: [0.5, 0.06, 0.5], parent: hang });
      return hang;
    });
    return { group: b, beam, left: pans[0], right: pans[1] };
  }
  function buildFeather() {
    const f = group(null, { name: "feather" });
    const white = mat("#ffffff", { roughness: 0.9, emissive: "#8899bb", emissiveIntensity: 0.25 });
    // a quill and its barbs, slanted on each side: a feather also from the back of the room
    const blue = mat("#7fb2ff", { roughness: 0.8, emissive: "#3b6bd0", emissiveIntensity: 0.3 });
    mesh(G.box(), mat("#f0b429", { roughness: 0.5 }), { p: [0, -0.1, 0], s: [0.04, 1.25, 0.05], parent: f, shadow: false });
    for (let i = 0; i < 7; i++) {
      const y = -0.28 + i * 0.13, w = 0.3 - Math.abs(i - 2.5) * 0.045;
      for (const side of [-1, 1]) mesh(G.box(), i % 2 ? blue : white, { p: [side * w * 0.42, y + w * 0.3, 0], s: [w, 0.1, 0.03], r: [0, 0, side * 0.6], parent: f, shadow: false });
    }
    f.scale.setScalar(1.25);
    return f;
  }
  async function letterSleigh(task) {
    const s = S.sleigh, stage = s.stage, g = stage.group, sp = s.duckSpot;
    const bal = buildBalance(), feather = buildFeather();
    const K = 1.4;
    const tilt = (a) => {
      bal.beam.rotation.z = -a; // a < 0: the letter's side (the right one) goes up
      bal.left.rotation.z = bal.right.rotation.z = a; // the pans hang straight
    };
    task.finally(() => {
      landed();
      drop(bal.group);
      drop(feather);
    });
    bal.group.position.set(BALANCE.x, 0, BALANCE.z);
    bal.group.scale.setScalar(0.01);
    g.add(bal.group);
    bal.left.add(feather);
    feather.position.set(0, -0.3, 0.05);
    feather.rotation.set(-0.25, 0, 0.6); // standing in the pan, seen from the room
    hostPlay("sleigh", "think");
    sfx("ding");
    const aside = walk(task, duck, BALANCE.x + 3.3, BALANCE.z + 1.0, -0.6); // he steps aside to watch
    aside.catch(() => {});
    await scaleTo(task, bal.group, K, 320);
    // the letter flies over the sleigh to the left pan
    takeLetter(stage);
    sfx("whoosh");
    const pan = () => g.worldToLocal(bal.right.localToWorld(V(0, -0.5, 0.1)));
    const s0 = L.scale.x, r0 = L.rotation.clone();
    await Promise.all([
      arcTo(task, L, (v) => v.copy(pan()), 2.6, 950, ease.inOut),
      task.tween(950, (k, raw) => {
        L.scale.setScalar(s0 + (0.85 - s0) * k);
        L.rotation.set(r0.x + (-0.5 - r0.x) * k, r0.y * (1 - k) + raw * Math.PI * 2, r0.z * (1 - k));
      }),
    ]);
    await aside;
    L.rotation.set(-0.5, 0, 0);
    const follow = task.every(() => {
      if (L.parent === g && st.weighing) L.position.copy(pan());
    });
    st.weighing = true;
    task.finally(() => (st.weighing = false));
    // light as a feather: its side goes up
    sfx("ding");
    await task.tween(650, (k) => tilt(-0.3 * k), ease.outBack);
    await task.wait(750);
    // ...and heavy as a very big wish
    await task.tween(240, (k) => tilt(-0.3 + 0.72 * k), ease.in);
    sfx("clunk");
    sfx("bells");
    fx.puff(stage.world(...pan().toArray()), { count: 8, size: 0.4, rise: 0.8, spread: 1.6 });
    fx.sparkle(stage.world(...pan().toArray()), { count: 40, colors: ["#ffd21e", "#fff6c8", "#e5343a"], speed: 4, life: 1 });
    hostPlay("sleigh", "giggle");
    // the feather is thrown up and floats down
    g.attach(feather);
    const f0 = feather.position.clone();
    env.tasks.run("story:feather", async (t) => {
      t.finally(() => drop(feather));
      await t.tween(2600, (k, raw) => {
        const up = raw < 0.2 ? ease.out(raw / 0.2) : 1 - ((raw - 0.2) / 0.8) * 0.75;
        feather.position.set(f0.x + Math.sin(raw * 9) * 0.5 + raw * 1.2, f0.y + up * 2.6, f0.z + raw * 1.2);
        feather.rotation.z = 0.6 + Math.sin(raw * 9) * 0.7;
      }, ease.linear);
    });
    await task.tween(650, (k, raw) => tilt(0.42 + Math.sin(raw * 18) * 0.04 * (1 - raw)), ease.linear);
    // the scale springs back and tosses the letter: Micro Duck is under it, and catches it softly
    st.weighing = false;
    follow();
    sfx("boing");
    const running = walk(task, duck, BALANCE.x + 2.9, BALANCE.z + 0.9, 0, 3.4);
    running.catch(() => {});
    task.tween(380, (k) => tilt(0.42 * (1 - k)), ease.outBack).catch(() => {});
    await giveBack(task, stage, { h: 3.4, ms: 1750, easing: ease.out });
    await running;
    sfx("ding");
    fx.sparkle(inBeak(stage).applyMatrix4(stage.group.matrixWorld), { count: 20, colors: ["#fff6c8", "#ffd21e"], speed: 1.6, life: 0.9 });
    env.tasks.run("story:balance", async (t) => {
      t.finally(() => drop(bal.group));
      await t.wait(250);
      await scaleTo(t, bal.group, 0.01, 260, ease.in);
    });
    await task.wait(450);
    await walk(task, duck, sp.x, sp.z, sp.yaw);
  }

  // flight: one of the four badges lights up on the tray and sends its spark into the slingshot's
  // elastic (S.flight.sling), or into the gauge when there is no elastic on screen.
  async function recall(task, badgeId) {
    const at = hud.badgeAt(badgeId);
    hud.lightBadge(badgeId);
    sfx("ding");
    if (duck.group.visible && badgeId === "ribbon") duck.play("wiggle");
    const sling = S.flight?.sling;
    const to = sling?.screenPoint() ?? null;
    if (at) await hud.spark(at.x, at.y, 750, to);
    else await task.wait(750);
    if (at && to) sling.spark();
    task.check();
    await task.wait(200);
  }

  // finale: Santa counts the badges, one, two, three, four; each sends a spark to Micro Duck.
  async function honor(task) {
    if (S.finale.santa) env.tasks.run("santa:honor", (t) => S.finale.santa.play("happy", t));
    for (const id of BADGE_IDS) {
      const at = hud.badgeAt(id);
      hud.lightBadge(id);
      sfx("ding");
      if (at && duck.group.visible) hud.spark(at.x, at.y, 600, toScreen(duckHead().add(V(0, 0.4, 0))));
      await task.wait(560);
    }
    await task.wait(200);
    if (duck.group.visible) {
      fx.sparkle(duckHead().add(V(0, 0.4, 0)), { count: 60, colors: ["#ffd21e", "#fff6c8", "#2fa35a", "#e5343a"], speed: 3, up: 1, life: 1.2 });
      duck.play("cheer");
    }
    sfx("tada");
    await task.wait(700);
  }

  const BEATS = {
    worry: { run: (task, id) => worry(task, id) },
    badge: { run: (task, id, arg) => badge(task, id, String(arg ?? BADGE_IDS[0])) },
    letter_machine: { scene: "machine", duck: true, run: letterMachine },
    letter_wrap: { scene: "wrap", duck: true, run: letterWrap },
    letter_sleigh: { scene: "sleigh", duck: true, run: letterSleigh },
    recall: { run: (task, id, arg) => recall(task, String(arg ?? BADGE_IDS[0])) },
    honor: { run: (task) => honor(task) },
  };

  return {
    /** The beat of that name, or null: `{ scene?, duck?, run(task, sceneId, arg) }`. */
    beat: (name) => BEATS[name] ?? null,
    /** `{ letter, badges }` or null: the tray, and the letter on Micro Duck's head. */
    setStory(state) {
      const was = st.carried;
      st.carried = Boolean(state?.letter);
      if (was && !st.carried && carried.visible) {
        fx.sparkle(duckHead().add(V(0, 0.4, 0)), { count: 26, colors: ["#fff6c8", "#ffd21e"], speed: 2, life: 0.8 });
        sfx("paper");
      }
      hud.setStory(state ?? null);
    },
    update() {
      // the mail scene puts its own letter in his beak while he is there: never two
      carried.visible = st.carried && !st.flying && !duck.beak.children.some((c) => c.name === "duck-letter");
    },
    get carried() {
      return st.carried;
    },
  };
}
