// The hosts of the workshops: Madame Tampon (six-armed postal robot), Boulon (the elf engineer),
// the penguin wrappers, Comète (the reindeer in charge of loading) and Santa (seen from behind).
// Each host: { group, play(mood, task) → Promise, update(dt, t) }. Moods: hello, happy, giggle,
// think, cheer. Simple, round, smiling, with a small idle animation.

import * as THREE from "three";
import { mat, mesh, group, G, gold, white, black, addFace, blinker } from "./mats.js";
import { buildReindeer, bow } from "./props.js";
import { ease } from "./tasks.js";

export const MOODS = ["hello", "happy", "giggle", "think", "cheer"];

// A rig: root (placed by the scene) > hop (jumps) > body (squash) > head, arms.
// arms: [{ pivot, side, rest: number }] rotate around z (side * angle raises the arm outwards).
function makeRig(rig) {
  const blink = blinker(rig.eyes ?? []);
  const phase = Math.random() * 10;
  let busy = false;
  const restArms = () => rig.arms.forEach((a) => a.pivot.rotation.set(a.restX ?? 0, 0, a.side * a.rest));

  function update(dt, t) {
    blink.update(dt);
    if (busy) return;
    const b = Math.sin(t * 2.2 + phase);
    rig.body.scale.set(1 - b * 0.012, 1 + b * 0.02, 1 - b * 0.012);
    if (rig.head) rig.head.rotation.z = Math.sin(t * 0.9 + phase) * 0.06;
    rig.arms.forEach((a, i) => (a.pivot.rotation.z = a.side * (a.rest + Math.sin(t * 1.8 + i + phase) * 0.06)));
    rig.idle?.(dt, t);
  }

  async function play(mood, task) {
    busy = true;
    task.finally(() => {
      busy = false;
      rig.hop.position.y = 0;
      rig.hop.rotation.set(0, 0, 0);
      rig.body.scale.setScalar(1);
      if (rig.head) rig.head.rotation.set(0, 0, 0);
      restArms();
    });
    const arms = rig.arms;
    const wavers = arms.filter((a) => a.side > 0).slice(0, rig.wave ?? 1);
    switch (MOODS.includes(mood) ? mood : "happy") {
      case "hello":
        await task.tween(1600, (k, raw) => {
          const up = Math.min(1, raw * 5, (1 - raw) * 5);
          for (const a of wavers) a.pivot.rotation.z = a.side * (a.rest + up * (2.4 + Math.sin(raw * 30) * 0.35));
          if (rig.head) rig.head.rotation.z = up * 0.15;
          rig.hop.position.y = Math.abs(Math.sin(raw * Math.PI * 2)) * 0.08;
        }, ease.linear);
        break;
      case "happy":
        await task.tween(1100, (k, raw) => {
          const s = Math.abs(Math.sin(raw * Math.PI * 2));
          rig.hop.position.y = s * 0.35;
          rig.body.scale.set(1 + (1 - s) * 0.06, 1 - (1 - s) * 0.06 + s * 0.05, 1);
          for (const a of arms) a.pivot.rotation.z = a.side * (a.rest + s * 0.9);
        }, ease.linear);
        break;
      case "giggle":
        await task.tween(1300, (k, raw) => {
          const env = Math.sin(raw * Math.PI);
          rig.hop.rotation.z = Math.sin(raw * 40) * 0.09 * env;
          rig.body.scale.y = 1 + Math.sin(raw * 50) * 0.03 * env;
          if (rig.head) rig.head.rotation.z = Math.sin(raw * 24) * 0.15 * env;
        }, ease.linear);
        break;
      case "think":
        await task.tween(1700, (k, raw) => {
          const up = Math.min(1, raw * 4, (1 - raw) * 4);
          if (rig.head) rig.head.rotation.set(up * 0.15, up * 0.2, up * 0.22);
          const a = wavers[0];
          if (a) {
            a.pivot.rotation.z = a.side * (a.rest + up * 1.1);
            a.pivot.rotation.x = -up * 1.3;
          }
        }, ease.linear);
        break;
      case "cheer":
        await task.tween(1500, (k, raw) => {
          const up = Math.min(1, raw * 6, (1 - raw) * 6);
          const s = Math.abs(Math.sin(raw * Math.PI * 3));
          rig.hop.position.y = s * 0.6 * up;
          rig.hop.rotation.y = Math.sin(raw * Math.PI * 2) * 0.3;
          for (const a of arms) a.pivot.rotation.z = a.side * (a.rest + up * (2.5 + Math.sin(raw * 25) * 0.2));
        }, ease.linear);
        break;
    }
  }
  restArms();
  return { group: rig.root, play, update, rig };
}

function arm(parent, side, p, len, color, rest = 0.25, hand = null) {
  const pivot = group(parent, { p });
  mesh(G.capsule(1), mat(color), { p: [0, -len / 2, 0], s: [len * 0.16, len * 0.35, len * 0.16], parent: pivot });
  const h = mesh(G.sphere(10), mat(hand ?? color), { p: [0, -len, 0], s: len * 0.2, parent: pivot });
  return { pivot, side, rest, hand: h };
}

// ---- Madame Tampon ---------------------------------------------------------------------------
export function createTampon() {
  const root = new THREE.Group();
  root.name = "tampon";
  const hop = group(root);
  const body = group(hop);
  const blue = "#4f8fe8", light = "#d9e8ff";
  mesh(G.capsule(1.0), mat(blue, { roughness: 0.4, metalness: 0.15 }), { p: [0, 1.6, 0], s: [0.85, 0.75, 0.75], parent: body });
  mesh(G.box(), mat("#1d2a44"), { p: [0, 1.85, 0.74], s: [0.8, 0.1, 0.05], parent: body });
  mesh(G.sphere(12), mat("#e5343a"), { p: [0, 1.3, 0.72], s: [0.28, 0.28, 0.1], parent: body });
  mesh(G.cyl(16), mat("#2c3e66"), { p: [0, 0.35, 0], s: [0.6, 0.35, 0.6], parent: body });
  for (const x of [-0.35, 0.35]) mesh(G.sphere(10), black(), { p: [x, 0.12, 0.2], s: [0.2, 0.14, 0.26], parent: body });
  const head = group(body, { p: [0, 3.05, 0] });
  mesh(G.sphere(20), mat(light, { roughness: 0.35 }), { s: [0.62, 0.55, 0.58], parent: head });
  const face = addFace(head, 0.58, { eyeY: 0.12, smileY: -0.25 });
  // postal cap
  mesh(G.cyl(18), mat("#2c3e66"), { p: [0, 0.48, 0], s: [0.55, 0.3, 0.55], parent: head });
  mesh(G.cyl(18), mat("#e5343a"), { p: [0, 0.4, 0], s: [0.57, 0.08, 0.57], parent: head });
  mesh(G.box(), mat("#2c3e66"), { p: [0, 0.36, 0.5], s: [0.6, 0.05, 0.35], parent: head });
  seal(head);
  // six arms with stamps
  const arms = [];
  for (const side of [-1, 1])
    for (let i = 0; i < 3; i++) {
      const a = arm(body, side, [side * 0.78, 2.35 - i * 0.42, 0.05 + i * 0.05], 0.85, blue, 0.35 + i * 0.25, "#c9d8f0");
      const stamp = group(a.hand, { p: [0, -0.9, 0] });
      mesh(G.cyl(10), mat("#a8693a"), { p: [0, 0.6, 0], s: [0.25, 1.4, 0.25], parent: stamp, shadow: false });
      mesh(G.cyl(12), mat(["#e5343a", "#2fa35a", "#ffd21e"][i]), { p: [0, -0.2, 0], s: [0.7, 0.4, 0.7], parent: stamp, shadow: false });
      arms.push(a);
    }
  function seal(h) {
    mesh(G.sphere(8), mat("#ffd21e", { emissive: "#ffb000", emissiveIntensity: 0.6 }), { p: [0, 0.75, 0], s: 0.1, parent: h });
    mesh(G.cyl(6), mat("#888"), { p: [0, 0.65, 0], s: [0.02, 0.15, 0.02], parent: h });
  }
  const r = makeRig({ root, hop, body, head, arms, eyes: face.eyes, wave: 3 });
  // stamp(i): one arm comes down on the letter
  r.stamp = (task, i = 0) => {
    const a = arms[3 + (i % 3)];
    return task.tween(420, (k, raw) => {
      const d = Math.sin(raw * Math.PI);
      a.pivot.rotation.x = -d * 1.4;
    }, ease.linear);
  };
  return r;
}

// ---- Boulon, the elf engineer ------------------------------------------------------------------
export function createBoulon() {
  const root = new THREE.Group();
  root.name = "boulon";
  const hop = group(root);
  const body = group(hop);
  const green = "#2fa35a", skin = "#f6d3b0";
  mesh(G.cone(16), mat(green), { p: [0, 0.95, 0], s: [0.62, 1.4, 0.55], parent: body });
  mesh(G.cyl(16), mat("#5c3a20"), { p: [0, 0.6, 0], s: [0.52, 0.14, 0.47], parent: body });
  mesh(G.box(), gold(), { p: [0, 0.6, 0.47], s: [0.18, 0.14, 0.04], parent: body });
  for (const x of [-0.2, 0.2]) {
    mesh(G.cyl(8), mat("#e5343a"), { p: [x, 0.15, 0], s: [0.1, 0.3, 0.1], parent: body });
    mesh(G.sphere(10), mat("#5c3a20"), { p: [x, 0.05, 0.12], s: [0.14, 0.1, 0.24], parent: body });
  }
  mesh(G.torus(0.4, Math.PI * 2, 16), mat("#fbf7f0"), { p: [0, 1.62, 0], s: [0.3, 0.3, 0.35], r: [Math.PI / 2, 0, 0], parent: body });
  const head = group(body, { p: [0, 2.05, 0] });
  mesh(G.sphere(20), mat(skin), { s: 0.48, parent: head });
  const face = addFace(head, 0.48, { eyeY: 0.1, smileY: -0.3 });
  mesh(G.sphere(10), mat("#f3a98a"), { p: [0, -0.05, 0.47], s: 0.09, parent: head });
  for (const s of [-1, 1]) mesh(G.cone(10), mat(skin), { p: [s * 0.5, 0.05, 0], s: [0.1, 0.35, 0.12], r: [0, 0, -s * 1.2], parent: head });
  const hat = group(head, { p: [0, 0.3, 0], r: [-0.15, 0, 0.12] });
  mesh(G.cone(16), mat("#e5343a"), { p: [0, 0.45, 0], s: [0.46, 1.0, 0.46], parent: hat });
  mesh(G.torus(0.4, Math.PI * 2, 16), white(), { p: [0, 0, 0], s: [0.45, 0.45, 0.4], r: [Math.PI / 2, 0, 0], parent: hat });
  mesh(G.sphere(10), white(), { p: [0, 0.98, 0], s: 0.13, parent: hat });
  // goggles on the hat
  for (const s of [-1, 1]) {
    mesh(G.torus(0.25, Math.PI * 2, 16), mat("#8a5a2b"), { p: [s * 0.17, 0.2, 0.37], s: 0.12, r: [0.3, 0, 0], parent: hat });
    mesh(G.cyl(12), mat("#9fe0ff", { roughness: 0.1, metalness: 0.3 }), { p: [s * 0.17, 0.2, 0.37], s: [0.11, 0.02, 0.11], r: [Math.PI / 2 + 0.3, 0, 0], parent: hat });
  }
  const arms = [arm(body, 1, [0.35, 1.5, 0], 0.7, green, 0.35, skin), arm(body, -1, [-0.35, 1.5, 0], 0.7, green, 0.35, skin)];
  // a wrench in the left hand
  const wrench = group(arms[1].hand, { p: [0, -0.4, 0.1] });
  mesh(G.box(), mat("#9aa3ad", { metalness: 0.6, roughness: 0.3 }), { s: [0.08, 0.6, 0.05], parent: wrench, p: [0, -0.2, 0] });
  mesh(G.torus(0.3, Math.PI * 1.5, 12), mat("#9aa3ad", { metalness: 0.6, roughness: 0.3 }), { s: 0.12, p: [0, -0.55, 0], parent: wrench });
  return makeRig({ root, hop, body, head, arms, eyes: face.eyes });
}

// ---- the penguins -------------------------------------------------------------------------------
export function createPenguin(scarf = "#e5343a") {
  const root = new THREE.Group();
  const hop = group(root);
  const body = group(hop);
  mesh(G.sphere(18), mat("#22283a"), { p: [0, 0.85, 0], s: [0.6, 0.8, 0.55], parent: body });
  mesh(G.sphere(16), white(), { p: [0, 0.78, 0.2], s: [0.45, 0.62, 0.4], parent: body });
  const head = group(body, { p: [0, 1.75, 0] });
  mesh(G.sphere(16), mat("#22283a"), { s: 0.42, parent: head });
  mesh(G.sphere(14), white(), { p: [0, -0.05, 0.2], s: [0.32, 0.28, 0.25], parent: head });
  const face = addFace(head, 0.42, { eyeY: 0.12, spread: 0.3, smileY: -0.42, smile: 0.0001, cheeks: true });
  face.smile.visible = false;
  mesh(G.cone(10), mat("#ff9a1e"), { p: [0, -0.05, 0.47], s: [0.09, 0.22, 0.07], r: [Math.PI / 2, 0, 0], parent: head });
  mesh(G.torus(0.35, Math.PI * 2, 14), mat(scarf), { p: [0, 1.45, 0], s: [0.4, 0.4, 0.42], r: [Math.PI / 2, 0, 0], parent: body });
  for (const x of [-0.2, 0.2]) mesh(G.sphere(10), mat("#ff9a1e"), { p: [x, 0.05, 0.2], s: [0.16, 0.06, 0.24], parent: body });
  const arms = [-1, 1].map((side) => {
    const pivot = group(body, { p: [side * 0.55, 1.2, 0] });
    mesh(G.sphere(12), mat("#22283a"), { p: [0, -0.35, 0], s: [0.1, 0.42, 0.22], parent: pivot });
    return { pivot, side, rest: 0.25 };
  });
  return makeRig({ root, hop, body, head, arms, eyes: face.eyes });
}

export function createPenguins(colors) {
  const root = new THREE.Group();
  root.name = "penguins";
  const list = colors.map((c) => createPenguin(c));
  return {
    group: root,
    list,
    async play(mood, task) {
      await Promise.all(
        list.map(async (p, i) => {
          await task.wait(i * 120);
          await p.play(mood, task);
        }),
      );
    },
    update(dt, t) {
      for (const p of list) p.update(dt, t);
    },
  };
}

// ---- Comète, the reindeer in charge of loading ---------------------------------------------------
export function createComete() {
  const deer = buildReindeer({ color: "#b07040", scarf: "#2fa35a", nose: mat("#e5343a", { emissive: "#b01020", emissiveIntensity: 0.4 }) });
  const root = new THREE.Group();
  root.name = "comete";
  const hop = group(root);
  hop.add(deer.group);
  // a golden badge and a little cap
  mesh(G.cyl(12), gold(), { p: [0, 0.1, 0.36], s: [0.08, 0.02, 0.08], r: [Math.PI / 2, 0, 0], parent: deer.neck });
  const cap = group(deer.head, { p: [0, 0.3, 0.05] });
  mesh(G.cyl(14), mat("#e5343a"), { s: [0.26, 0.18, 0.26], parent: cap });
  mesh(G.box(), mat("#e5343a"), { p: [0, -0.06, 0.24], s: [0.3, 0.03, 0.18], parent: cap });
  const rig = makeRig({ root, hop, body: deer.group, head: deer.head, arms: [], eyes: deer.eyes });
  const basePlay = rig.play;
  rig.play = async (mood, task) => {
    task.finally(() => deer.legs.forEach((l) => (l.rotation.x = 0)));
    const prance = task.every((t) => deer.legs.forEach((l, i) => (l.rotation.x = Math.sin(t * 14 + i * 1.6) * 0.35)));
    if (mood === "hello")
      await task.tween(1400, (k, raw) => {
        const up = Math.min(1, raw * 4, (1 - raw) * 4);
        deer.head.rotation.x = Math.sin(raw * 18) * 0.25 * up;
      }, ease.linear);
    else await basePlay(mood, task);
    prance();
    deer.head.rotation.set(0, 0, 0);
  };
  return rig;
}

// ---- Santa, seated, seen from behind --------------------------------------------------------------
export function createSanta() {
  const root = new THREE.Group();
  root.name = "santa";
  const hop = group(root);
  const body = group(hop);
  const red = mat("#c8202c", { roughness: 0.6 });
  mesh(G.sphere(20), red, { p: [0, 1.0, 0], s: [0.95, 1.0, 0.85], parent: body });
  mesh(G.torus(0.3, Math.PI * 2, 20), white(), { p: [0, 0.55, 0], s: [0.85, 0.85, 0.8], r: [Math.PI / 2, 0, 0], parent: body });
  mesh(G.torus(0.25, Math.PI * 2, 20), mat("#2a1a14"), { p: [0, 0.85, 0], s: [0.93, 0.93, 0.85], r: [Math.PI / 2, 0, 0], parent: body });
  const head = group(body, { p: [0, 2.05, 0] });
  mesh(G.sphere(16), mat("#f6d3b0"), { s: 0.5, parent: head });
  mesh(G.sphere(16), white(), { p: [0, -0.18, 0.12], s: [0.55, 0.5, 0.45], parent: head });
  const hat = group(head, { p: [0, 0.32, 0], r: [0.4, 0, 0] });
  mesh(G.cone(16), red, { p: [0, 0.4, 0], s: [0.45, 0.9, 0.45], parent: hat });
  mesh(G.torus(0.4, Math.PI * 2, 16), white(), { s: [0.45, 0.45, 0.4], r: [Math.PI / 2, 0, 0], parent: hat });
  mesh(G.sphere(10), white(), { p: [0, 0.88, 0], s: 0.15, parent: hat });
  const arms = [-1, 1].map((side) => {
    const a = arm(body, side, [side * 0.85, 1.5, 0], 0.9, "#c8202c", 0.5, "#2a1a14");
    mesh(G.torus(0.35, Math.PI * 2, 12), white(), { p: [0, -0.75, 0], s: 0.17, r: [Math.PI / 2, 0, 0], parent: a.pivot });
    return a;
  });
  return makeRig({ root, hop, body, head, arms });
}

export { bow };
