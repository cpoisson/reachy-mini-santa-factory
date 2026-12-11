// The hosts of the workshops: Madame Tampon (six-armed postal robot), Boulon (the elf engineer),
// the penguin wrappers, Comète (the reindeer in charge of loading) and Santa (seen from behind).
// Each host: { group, play(mood, task) → Promise, update(dt, t) }. Moods: hello, happy, giggle,
// think, cheer. Simple, round, smiling, with a small idle animation.

import * as THREE from "three";
import { mat, mesh, group, G, addFace, blinker, lathe, roundedBox, contactShadow } from "./mats.js";
import { sealGeometry } from "./seals.js";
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
  // hold(true): the scene drives the arms itself (the idle sway leaves them alone)
  const hold = (on) => {
    busy = !!on;
    if (!on) restArms();
  };
  return { group: rig.root, play, update, rig, hold };
}

const toon = (c, o = {}) => mat(c, { rim: true, roughness: 0.6, ...o });

function arm(parent, side, p, len, color, rest = 0.25, hand = null, thick = 0.17) {
  const pivot = group(parent, { p });
  mesh(G.sphere(12), toon(color), { s: len * thick * 1.15, parent: pivot });
  mesh(G.capsule(1), toon(color), { p: [0, -len / 2, 0], s: [len * thick, len * 0.36, len * thick], parent: pivot });
  const h = mesh(G.sphere(14), toon(hand ?? color), { p: [0, -len, 0], s: [len * 0.22, len * 0.24, len * 0.2], parent: pivot });
  return { pivot, side, rest, hand: h };
}

// ---- Madame Tampon ---------------------------------------------------------------------------
// A round postal robot: a blue bell of a body on little wheels, a cream letterbox plate on her
// front, a big friendly head under a postal cap, a little antenna, and six slim arms fanned out on
// her sides (three a side, high, middle, low), white-gloved, each hand holding a rubber stamp.

// a slim arm: a tapered sleeve from the shoulder, a golden cuff, a white glove; `hand` sits at the
// end, to hold things. It hangs along -y from its pivot and turns about z like the other arms.
function sleeveArm(parent, side, p, len, rest, restX, color) {
  const pivot = group(parent, { p });
  mesh(G.sphere(14), toon(color), { s: 0.17, parent: pivot });
  mesh(G.capsule(1), toon(color), { p: [0, -len * 0.42, 0], s: [0.105, len * 0.3, 0.105], parent: pivot });
  mesh(G.torus(0.45, Math.PI * 2, 16), toon("#e0b04a", { metalness: 0.5, roughness: 0.35 }), { p: [0, -len * 0.8, 0], s: 0.105, r: [Math.PI / 2, 0, 0], parent: pivot });
  const hand = group(pivot, { p: [0, -len, 0] });
  mesh(G.sphere(14), toon("#fbf7ee", { roughness: 0.5 }), { s: [0.155, 0.145, 0.14], parent: hand });
  mesh(G.sphere(10), toon("#fbf7ee", { roughness: 0.5 }), { p: [-side * 0.11, 0.04, 0.06], s: [0.06, 0.075, 0.06], r: [0, 0, side * 0.5], parent: hand });
  return { pivot, side, rest, restX, hand };
}

export function createTampon() {
  const root = new THREE.Group();
  root.name = "tampon";
  contactShadow(root, 2.6, 2.2, 0.6);
  const hop = group(root);
  const body = group(hop);
  const blue = "#3f6fd0", navy = "#22325e", cream = "#f6ecd8";
  // base and wheels
  mesh(lathe([[0.0, 0.12], [0.78, 0.14], [0.86, 0.32], [0.7, 0.48], [0.0, 0.5]]), toon(navy), { parent: body });
  for (const x of [-0.5, 0.5]) mesh(G.torus(0.45, Math.PI * 2, 16), toon("#2a2a33", { roughness: 0.5 }), { p: [x, 0.18, 0.42], s: 0.17, r: [0, Math.PI / 2, 0], parent: body });
  // the bell body
  mesh(lathe([[0.6, 0.4], [0.92, 0.7], [1.02, 1.25], [0.96, 1.85], [0.74, 2.3], [0.42, 2.52], [0.0, 2.58]], 28), toon(blue, { roughness: 0.45 }), { parent: body });
  // the letterbox plate stands proud of the round body (its back corners in it, its face in front)
  const belly = group(body, { p: [0, 1.22, 0.93], r: [-0.06, 0, 0] });
  mesh(roundedBox(0.84, 0.74, 0.2, 0.08), toon(cream), { parent: belly });
  mesh(roundedBox(0.54, 0.09, 0.06, 0.03), toon("#2a2030"), { p: [0, 0.19, 0.09], parent: belly, shadow: false });
  mesh(sealGeometry("heart", 1, 0.05), toon("#e5343a"), { p: [0, -0.11, 0.1], s: 0.28, parent: belly, shadow: false });
  mesh(G.torus(0.25, Math.PI * 2, 24), toon("#e0b04a", { metalness: 0.5, roughness: 0.35 }), { p: [0, 2.48, 0], s: [0.46, 0.46, 0.4], r: [Math.PI / 2, 0, 0], parent: body });
  // head
  const head = group(body, { p: [0, 3.08, 0] });
  mesh(G.sphere(24), toon(cream, { roughness: 0.4 }), { s: [0.72, 0.64, 0.66], parent: head });
  const face = addFace(head, 0.66, { eyeY: 0.06, eyeSize: 0.17, spread: 0.36, smileY: -0.34, smile: 0.22, open: true });
  // postal cap: crown, red band, visor, golden envelope badge
  const cap = group(head, { p: [0, 0.5, -0.02], r: [-0.12, 0, 0] });
  mesh(lathe([[0.56, 0.0], [0.6, 0.18], [0.66, 0.34], [0.5, 0.42], [0.0, 0.44]]), toon(navy), { parent: cap });
  mesh(G.cyl(24), toon("#d0303a"), { p: [0, 0.1, 0], s: [0.585, 0.12, 0.585], parent: cap });
  mesh(new THREE.CylinderGeometry(1, 1, 1, 20, 1, false, -Math.PI / 2, Math.PI), toon("#141c36", { roughness: 0.35 }), { p: [0, 0.02, 0.35], s: [0.5, 0.05, 0.42], parent: cap });
  mesh(roundedBox(0.24, 0.17, 0.06, 0.02), toon("#f2c14e", { metalness: 0.5, roughness: 0.3 }), { p: [0, 0.24, 0.6], r: [-0.2, 0, 0], parent: cap });
  // antenna
  mesh(G.cyl(6), toon("#8a93a3"), { p: [0.32, 0.56, -0.2], s: [0.025, 0.36, 0.025], r: [0, 0, -0.3], parent: head });
  const bulb = mesh(G.sphere(10), mat("#ffe27a", { emissive: "#ffb000", emissiveIntensity: 2.2 }), { p: [0.38, 0.75, -0.2], s: 0.08, parent: head, shadow: false });
  // six arms, three a side, fanned out: the high one raised, the middle one out, the low one down;
  // each white glove holds a stamp (wooden handle, coloured pad)
  const arms = [];
  const padCols = ["#e5343a", "#2fa35a", "#ffd21e"];
  const FAN = [{ y: 2.0, x: 0.84, z: 0.1, rest: 2.35, rx: 0.1 }, { y: 1.58, x: 0.94, z: 0.2, rest: 1.3, rx: -0.4 }, { y: 1.12, x: 0.94, z: 0.25, rest: 0.55, rx: -0.55 }];
  for (const side of [-1, 1])
    FAN.forEach((f, i) => {
      const a = sleeveArm(body, side, [side * f.x, f.y, f.z], 0.6, f.rest, f.rx, "#5e8ee6");
      const stamp = group(a.hand);
      mesh(G.cyl(10), toon("#a8693a"), { p: [0, -0.15, 0], s: [0.04, 0.2, 0.04], parent: stamp, shadow: false });
      mesh(G.sphere(10), toon("#a8693a"), { p: [0, 0.12, 0], s: 0.065, parent: stamp, shadow: false });
      mesh(roundedBox(0.26, 0.09, 0.26, 0.03), toon(padCols[i]), { p: [0, -0.28, 0], parent: stamp, shadow: false });
      arms.push(a);
    });
  const r = makeRig({ root, hop, body, head, arms, eyes: face.eyes, wave: 3, idle: (dt, t) => (bulb.material.emissiveIntensity = 1.6 + Math.sin(t * 4) * 0.8) });
  // stamp(i): one arm of her right side comes down on the letter
  r.stamp = (task, i = 0) => {
    const right = arms.filter((a) => a.side > 0);
    const a = right[i % right.length];
    return task.tween(420, (k, raw) => {
      const d = Math.sin(raw * Math.PI);
      a.pivot.rotation.x = -d * 1.4;
    }, ease.linear);
  };
  return r;
}

// ---- Boulon, the elf engineer ------------------------------------------------------------------
// A chibi elf: a big head with pointed ears and ginger tufts, a bent red hat with goggles, a green
// tunic with a golden belt, striped legs, curly shoes, a wrench. `o`: the same elf in other colours
// for the extras ({ tunic, hat, hair, stripe }; `plain`: no goggles and no wrench).
export function createBoulon(o = {}) {
  const root = new THREE.Group();
  root.name = "boulon";
  contactShadow(root, 1.7, 1.4, 0.6);
  const hop = group(root);
  const body = group(hop);
  const green = o.tunic ?? "#2f8f57", skin = "#f6cfa6";
  const hatC = o.hat ?? "#d22f38", hair = o.hair ?? "#c8642a", stripe = o.stripe ?? "#d33a3f";
  // legs and shoes
  for (const x of [-0.17, 0.17]) {
    const leg = group(body, { p: [x, 0, 0] });
    mesh(G.cyl(10), toon("#f4ece0"), { p: [0, 0.3, 0], s: [0.09, 0.42, 0.09], parent: leg });
    for (const y of [0.18, 0.34]) mesh(G.cyl(10), toon(stripe), { p: [0, y, 0], s: [0.095, 0.07, 0.095], parent: leg });
    mesh(G.sphere(12), toon("#6b3a22"), { p: [0, 0.07, 0.08], s: [0.14, 0.1, 0.22], parent: leg });
    mesh(G.cone(8), toon("#6b3a22"), { p: [0, 0.15, 0.3], s: [0.05, 0.16, 0.05], r: [-0.9, 0, 0], parent: leg });
    mesh(G.sphere(8), toon("#ffd21e", { metalness: 0.5, roughness: 0.3 }), { p: [0, 0.23, 0.36], s: 0.04, parent: leg, shadow: false });
  }
  // tunic, belt, collar
  mesh(lathe([[0.1, 0.46], [0.6, 0.48], [0.56, 0.7], [0.46, 1.0], [0.36, 1.3], [0.22, 1.48], [0.0, 1.5]], 24), toon(green), { parent: body });
  mesh(G.torus(0.3, Math.PI * 2, 24), toon("#5c3a20"), { p: [0, 0.86, 0], s: [0.45, 0.45, 0.44], r: [Math.PI / 2, 0, 0], parent: body });
  mesh(roundedBox(0.22, 0.17, 0.08, 0.03), toon("#f2c14e", { metalness: 0.6, roughness: 0.3 }), { p: [0, 0.86, 0.48], parent: body });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    mesh(G.sphere(8), toon("#f6efe2"), { p: [Math.cos(a) * 0.28, 1.47, Math.sin(a) * 0.28], s: [0.12, 0.09, 0.12], parent: body });
  }
  // the head
  const head = group(body, { p: [0, 2.0, 0.02] });
  mesh(G.sphere(24), toon(skin, { roughness: 0.55 }), { s: [0.6, 0.56, 0.56], parent: head });
  const face = addFace(head, 0.56, { eyeY: 0.02, eyeSize: 0.17, spread: 0.37, smileY: -0.38, smile: 0.2, open: true });
  mesh(G.sphere(12), toon("#f2a184"), { p: [0, -0.12, 0.56], s: [0.1, 0.085, 0.08], parent: head });
  for (const s of [-1, 1]) {
    mesh(G.cone(12), toon(skin), { p: [s * 0.6, 0.06, -0.02], s: [0.11, 0.42, 0.13], r: [0, 0, -s * 1.15], parent: head });
    for (const [y, z] of [[0.18, 0.12], [0.05, 0.2]]) mesh(G.sphere(8), toon(hair), { p: [s * 0.52, y, z - 0.25], s: [0.12, 0.14, 0.12], parent: head });
  }
  // the hat, bent, with goggles on the brim
  const hat = group(head, { p: [0, 0.34, -0.02], r: [-0.15, 0, 0.1] });
  mesh(G.cyl(20, 0.62), toon(hatC), { p: [0, 0.3, 0], s: [0.56, 0.6, 0.56], parent: hat });
  const tip = group(hat, { p: [0, 0.58, 0], r: [0.1, 0, -0.75] });
  mesh(G.cone(16), toon(hatC), { p: [0, 0.28, 0], s: [0.34, 0.58, 0.34], parent: tip });
  mesh(G.sphere(12), toon("#f6efe2"), { p: [0, 0.6, 0], s: 0.13, parent: tip });
  mesh(G.torus(0.4, Math.PI * 2, 24), toon("#f6efe2"), { p: [0, 0.02, 0], s: [0.6, 0.6, 0.6], r: [Math.PI / 2, 0, 0], parent: hat });
  for (const s of o.plain ? [] : [-1, 1]) {
    mesh(G.torus(0.28, Math.PI * 2, 18), toon("#b98a3e", { metalness: 0.6, roughness: 0.3 }), { p: [s * 0.2, 0.2, 0.5], s: 0.14, r: [0.35, 0, 0], parent: hat });
    mesh(G.cyl(16), mat("#8fd8ff", { roughness: 0.05, metalness: 0.2, emissive: "#2a6a90", emissiveIntensity: 0.5 }), { p: [s * 0.2, 0.2, 0.5], s: [0.12, 0.03, 0.12], r: [Math.PI / 2 + 0.35, 0, 0], parent: hat });
  }
  if (!o.plain) mesh(G.torus(0.2, Math.PI, 12), toon("#5c3a20"), { p: [0, 0.2, 0.5], s: [0.08, 0.06, 0.06], r: [0.35, 0, 0], parent: hat });
  const arms = [arm(body, 1, [0.36, 1.32, 0], 0.62, green, 0.35, skin), arm(body, -1, [-0.36, 1.32, 0], 0.62, green, 0.35, skin)];
  if (o.plain) return makeRig({ root, hop, body, head, arms, eyes: face.eyes });
  // a wrench in the left hand
  const wrench = group(arms[1].hand, { p: [0, -0.05, 0.08] });
  const steel = toon("#aab3bd", { metalness: 0.7, roughness: 0.3 });
  mesh(roundedBox(0.08, 0.6, 0.05, 0.02), steel, { p: [0, -0.28, 0], parent: wrench });
  mesh(G.torus(0.35, Math.PI * 1.4, 12), steel, { s: 0.11, p: [0, -0.62, 0], r: [0, 0, -Math.PI * 0.2], parent: wrench });
  return makeRig({ root, hop, body, head, arms, eyes: face.eyes });
}

// ---- the penguins -------------------------------------------------------------------------------
// One egg each: a navy back, a white belly and face, big eyes, an orange beak, a knitted scarf.
export function createPenguin(scarf = "#e5343a") {
  const root = new THREE.Group();
  contactShadow(root, 1.4, 1.2, 0.6);
  const hop = group(root);
  const body = group(hop);
  const navy = "#1e2945", white = "#f7f4ee";
  mesh(lathe([[0.05, 0.1], [0.5, 0.18], [0.64, 0.55], [0.6, 1.05], [0.5, 1.42], [0.3, 1.7], [0.0, 1.78]], 28), toon(navy, { roughness: 0.45 }), { parent: body });
  mesh(G.sphere(20), toon(white, { roughness: 0.55 }), { p: [0, 0.66, 0.24], s: [0.5, 0.56, 0.42], parent: body });
  const head = group(body, { p: [0, 1.36, 0.02] });
  for (const s of [-1, 1]) mesh(G.sphere(16), toon(white, { roughness: 0.55 }), { p: [s * 0.14, 0.02, 0.27], s: [0.24, 0.27, 0.22], parent: head });
  const faceAt = group(head, { p: [0, 0, 0.06] });
  const face = addFace(faceAt, 0.44, { eyeY: 0.08, spread: 0.32, eyeSize: 0.19, smile: 0.0001, cheeks: true });
  face.smile.visible = false;
  const beak = group(head, { p: [0, -0.12, 0.47] });
  mesh(G.cone(12), toon("#ff9a1e"), { p: [0, 0.02, 0.08], s: [0.1, 0.2, 0.07], r: [Math.PI / 2, 0, 0], parent: beak });
  mesh(G.sphere(10), toon("#ff9a1e"), { p: [0, -0.03, 0], s: [0.1, 0.05, 0.08], parent: beak });
  // the scarf, with a tail
  const sc = toon(scarf, { roughness: 0.85 });
  mesh(G.torus(0.42, Math.PI * 2, 24), sc, { p: [0, 1.08, 0.0], s: [0.56, 0.56, 0.5], r: [Math.PI / 2 + 0.08, 0, 0], parent: body });
  mesh(roundedBox(0.18, 0.46, 0.08, 0.04), sc, { p: [0.26, 0.86, 0.5], r: [0.2, 0, 0.25], parent: body });
  for (const x of [-0.22, 0.22]) mesh(G.sphere(12), toon("#ff9a1e"), { p: [x, 0.06, 0.26], s: [0.17, 0.06, 0.24], parent: body });
  const arms = [-1, 1].map((side) => {
    const pivot = group(body, { p: [side * 0.58, 1.02, 0] });
    mesh(G.sphere(14), toon(navy, { roughness: 0.45 }), { p: [0, -0.34, 0], s: [0.09, 0.42, 0.22], r: [0, 0, side * 0.1], parent: pivot });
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
  const deer = buildReindeer({ color: "#a8693d", scarf: "#2fa35a", nose: mat("#e5343a", { emissive: "#c01828", emissiveIntensity: 0.8, roughness: 0.3 }) });
  const root = new THREE.Group();
  root.name = "comete";
  contactShadow(root, 2.0, 2.4, 0.55);
  const hop = group(root);
  hop.add(deer.group);
  // a golden bell on the scarf and a little red cap
  mesh(G.sphere(12), toon("#f2c14e", { metalness: 0.6, roughness: 0.3 }), { p: [0, -0.05, 0.36], s: 0.1, parent: deer.neck });
  const cap = group(deer.head, { p: [0, 0.32, 0.0], r: [-0.15, 0, 0.12] });
  mesh(lathe([[0.26, 0], [0.25, 0.16], [0.18, 0.24], [0, 0.26]]), toon("#d22f38"), { parent: cap });
  mesh(new THREE.CylinderGeometry(1, 1, 1, 16, 1, false, -Math.PI / 2, Math.PI), toon("#d22f38"), { p: [0, 0.02, 0.15], s: [0.24, 0.03, 0.22], parent: cap });
  mesh(G.sphere(8), toon("#f6efe2"), { p: [0, 0.27, 0], s: 0.06, parent: cap });
  const rig = makeRig({ root, hop, body: deer.group, head: deer.head, arms: [], eyes: deer.eyes });
  rig.legs = deer.legs;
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

// ---- Santa -------------------------------------------------------------------------------------------
// Round and warm: a red coat with white fur, a black belt, a big soft beard, rosy cheeks, a hat
// with a pompom. Seated in the sleigh (seen from behind) or standing in the finale.
export function createSanta() {
  const root = new THREE.Group();
  root.name = "santa";
  contactShadow(root, 2.4, 2.0, 0.6);
  const hop = group(root);
  const body = group(hop);
  const red = "#c42a33", fur = "#fbf7f0", skin = "#f6cfa6";
  for (const x of [-0.36, 0.36]) {
    mesh(G.cyl(12), toon(red), { p: [x, 0.32, 0], s: [0.22, 0.4, 0.22], parent: body });
    mesh(G.sphere(14), toon("#231a18", { roughness: 0.4 }), { p: [x, 0.12, 0.1], s: [0.27, 0.16, 0.36], parent: body });
  }
  mesh(lathe([[0.3, 0.42], [0.92, 0.5], [1.06, 0.95], [1.02, 1.45], [0.84, 1.88], [0.5, 2.08], [0.0, 2.12]], 32), toon(red), { parent: body });
  mesh(G.torus(0.2, Math.PI * 2, 32), toon(fur, { roughness: 0.9 }), { p: [0, 0.52, 0], s: [0.94, 0.94, 0.9], r: [Math.PI / 2, 0, 0], parent: body });
  mesh(roundedBox(0.3, 1.3, 0.16, 0.08), toon(fur, { roughness: 0.9 }), { p: [0, 1.12, 0.98], r: [-0.12, 0, 0], parent: body });
  mesh(G.torus(0.14, Math.PI * 2, 32), toon("#231a18", { roughness: 0.4 }), { p: [0, 1.0, 0], s: [1.06, 1.06, 1.3], r: [Math.PI / 2, 0, 0], parent: body });
  const buckle = group(body, { p: [0, 1.0, 1.05], r: [-0.05, 0, 0] });
  mesh(roundedBox(0.36, 0.3, 0.06, 0.03), toon("#f2c14e", { metalness: 0.6, roughness: 0.3 }), { parent: buckle });
  mesh(roundedBox(0.22, 0.16, 0.08, 0.02), toon("#231a18"), { parent: buckle });
  const head = group(body, { p: [0, 2.45, 0.05] });
  mesh(G.sphere(24), toon(skin, { roughness: 0.55 }), { s: [0.52, 0.5, 0.5], parent: head });
  const face = addFace(head, 0.5, { eyeY: 0.18, eyeSize: 0.15, spread: 0.34, smile: 0.0001, cheeks: true });
  face.smile.visible = false;
  // the beard and the moustache
  const beardM = toon(fur, { roughness: 0.95 });
  mesh(G.sphere(20), beardM, { p: [0, -0.32, 0.18], s: [0.52, 0.5, 0.38], parent: head });
  mesh(G.sphere(16), beardM, { p: [0, -0.62, 0.22], s: [0.36, 0.3, 0.26], parent: head });
  for (const s of [-1, 1]) {
    mesh(G.sphere(14), beardM, { p: [s * 0.36, -0.2, 0.12], s: [0.24, 0.3, 0.26], parent: head });
    mesh(G.sphere(12), beardM, { p: [s * 0.15, -0.08, 0.46], s: [0.19, 0.1, 0.1], r: [0, 0, s * -0.3], parent: head });
    mesh(roundedBox(0.2, 0.06, 0.05, 0.02), beardM, { p: [s * 0.17, 0.33, 0.44], r: [0, 0, s * -0.15], parent: head });
  }
  mesh(G.sphere(12), toon("#f2a184"), { p: [0, 0.02, 0.5], s: [0.1, 0.09, 0.08], parent: head });
  // the hat
  const hat = group(head, { p: [0, 0.32, -0.02], r: [-0.1, 0, 0], name: "santa-hat" });
  mesh(G.cyl(20, 0.6), toon(red), { p: [0, 0.22, 0], s: [0.5, 0.44, 0.5], parent: hat });
  const tip = group(hat, { p: [0, 0.42, 0], r: [-0.5, 0, -0.35] });
  mesh(G.cone(16), toon(red), { p: [0, 0.26, 0], s: [0.3, 0.55, 0.3], parent: tip });
  mesh(G.sphere(12), toon(fur, { roughness: 0.95 }), { p: [0, 0.56, 0], s: 0.15, parent: tip });
  mesh(G.torus(0.42, Math.PI * 2, 24), toon(fur, { roughness: 0.95 }), { s: [0.54, 0.54, 0.54], r: [Math.PI / 2, 0, 0], parent: hat });
  const arms = [-1, 1].map((side) => {
    const a = arm(body, side, [side * 0.92, 1.72, 0], 0.95, red, 0.45, "#2a5a40", 0.2);
    mesh(G.torus(0.4, Math.PI * 2, 16), toon(fur, { roughness: 0.95 }), { p: [0, -0.8, 0], s: 0.19, r: [Math.PI / 2, 0, 0], parent: a.pivot });
    return a;
  });
  return makeRig({ root, hop, body, head, arms, eyes: face.eyes });
}

export { bow };
