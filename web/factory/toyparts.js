// The nine parts of the toy inventor (content/toys.json): three heads (bear, rabbit, dragon), three
// bodies (spots, stripes, spring), three feet (wheels, rocket, flippers). Every part shares the
// same attachment points, so that any head, body and feet make one round, smiling toy:
//
//   feet: from y = 0 to FEET_TOP; body: from FEET_TOP to NECK; head: from NECK up.
//
// buildPart(slot, id) → { group, rig } with the part's origin at its own bottom;
// buildToy3({ head, body, feet }) → the whole toy, its origin on the ground, with userData.rig
// (the moving bits used by the show-off).

import * as THREE from "three";
import { mat, mesh, group, G, addFace, lathe, roundedBox } from "./mats.js";
import { canvasTexture } from "./textures.js";

export const FEET_TOP = 0.5;
export const BODY_H = 0.95;
export const NECK = FEET_TOP + BODY_H;
export const PART_IDS = { head: ["bear", "rabbit", "dragon"], body: ["spots", "stripes", "spring"], feet: ["wheels", "rocket", "flippers"] };

const T = (c, o = {}) => mat(c, { rim: 0.6, roughness: 0.55, ...o });
const dark = () => mat("#2a2124", { roughness: 0.4 });

let spotsTex = null, stripesTex = null;
function spotsMaterial() {
  if (!spotsTex) {
    spotsTex = canvasTexture(256, 128, (c, w, h) => {
      c.fillStyle = "#fff4e2";
      c.fillRect(0, 0, w, h);
      c.fillStyle = "#e5343a";
      for (let row = 0; row < 4; row++)
        for (let col = 0; col < 6; col++) {
          const x = (col + (row % 2) * 0.5) * (w / 6), y = (row + 0.5) * (h / 4);
          c.beginPath();
          c.arc(x, y, 11, 0, Math.PI * 2);
          c.fill();
          if (x < 12) {
            c.beginPath();
            c.arc(x + w, y, 11, 0, Math.PI * 2);
            c.fill();
          }
        }
    });
  }
  return new THREE.MeshStandardMaterial({ map: spotsTex, roughness: 0.5 });
}
function stripesMaterial() {
  if (!stripesTex) {
    stripesTex = canvasTexture(64, 128, (c, w, h) => {
      for (let i = 0; i < 8; i++) {
        c.fillStyle = i % 2 ? "#fff4e2" : "#2fa35a";
        c.fillRect(0, (i * h) / 8, w, h / 8);
      }
    });
  }
  return new THREE.MeshStandardMaterial({ map: stripesTex, roughness: 0.5 });
}

// ---- heads ------------------------------------------------------------------------------------------
const HEAD_R = 0.45, HEAD_Y = 0.42;
function head(id) {
  const g = new THREE.Group();
  const core = group(g, { p: [0, HEAD_Y, 0] });
  const rig = { ears: [], core };
  if (id === "rabbit") {
    const fur = T("#f6f0e6"), pink = T("#ffb3c1");
    mesh(G.sphere(22), fur, { s: [HEAD_R, HEAD_R * 0.95, HEAD_R * 0.95], parent: core });
    addFace(core, HEAD_R, { eyeY: 0.14, spread: 0.36, eyeSize: 0.17, smileY: -0.3, smile: 0.16, iris: "#3a2a40" });
    mesh(G.sphere(10), pink, { p: [0, -0.02, HEAD_R * 0.97], s: [0.07, 0.05, 0.05], parent: core, shadow: false });
    for (const s of [-1, 1]) mesh(roundedBox(0.07, 0.09, 0.03, 0.01), mat("#ffffff"), { p: [s * 0.04, -0.2, HEAD_R * 0.86], parent: core, shadow: false });
    for (const s of [-1, 1]) {
      const ear = group(core, { p: [s * 0.17, HEAD_R * 0.8, -0.04], r: [-0.12, 0, -s * 0.18] });
      mesh(G.capsule(2.4), fur, { p: [0, 0.38, 0], s: [0.11, 0.11, 0.08], parent: ear });
      mesh(G.capsule(2.2), pink, { p: [0, 0.38, 0.05], s: [0.06, 0.09, 0.04], parent: ear, shadow: false });
      rig.ears.push({ g: ear, s, rest: ear.rotation.clone() });
    }
    // a green bow between the ears
    const bowM = T("#2fa35a");
    for (const s of [-1, 1]) mesh(G.sphere(10), bowM, { p: [s * 0.09, HEAD_R * 0.9, 0.12], s: [0.09, 0.06, 0.05], r: [0, 0, s * 0.4], parent: core, shadow: false });
    mesh(G.sphere(8), bowM, { p: [0, HEAD_R * 0.9, 0.14], s: 0.045, parent: core, shadow: false });
  } else if (id === "dragon") {
    const scale = T("#43b85c"), belly = T("#fff0a8"), spike = T("#ff8a1e");
    mesh(G.sphere(22), scale, { s: [HEAD_R, HEAD_R * 0.92, HEAD_R * 0.96], parent: core });
    addFace(core, HEAD_R, { eyeY: 0.24, spread: 0.38, eyeSize: 0.17, smileY: -0.4, smile: 0.2, iris: "#2a3a1c" });
    const snout = group(core, { p: [0, -0.1, 0.3] });
    mesh(G.sphere(16), belly, { s: [0.26, 0.17, 0.2], parent: snout });
    for (const s of [-1, 1]) mesh(G.sphere(6), dark(), { p: [s * 0.08, 0.06, 0.18], s: 0.028, parent: snout, shadow: false });
    mesh(G.torus(0.25, Math.PI, 12), mat("#8a3a20"), { p: [0, -0.05, 0.19], s: [0.1, 0.07, 0.07], r: [0, 0, Math.PI], parent: snout, shadow: false });
    rig.snout = snout;
    for (const s of [-1, 1]) {
      const horn = group(core, { p: [s * 0.2, HEAD_R * 0.78, -0.08], r: [-0.45, 0, -s * 0.3] });
      mesh(G.cone(10), T("#fff3cc"), { p: [0, 0.12, 0], s: [0.07, 0.26, 0.07], parent: horn });
      const fin = group(core, { p: [s * HEAD_R * 0.92, 0.06, -0.05], r: [0, 0, -s * 1.1] });
      mesh(G.cone(4), spike, { p: [0, 0.1, 0], s: [0.1, 0.22, 0.03], parent: fin });
      rig.ears.push({ g: fin, s, rest: fin.rotation.clone() });
    }
    for (let i = 0; i < 3; i++) mesh(G.cone(6), spike, { p: [0, HEAD_R * 0.82 - i * 0.16, -0.18 - i * 0.14], s: [0.06, 0.16, 0.06], r: [-0.6 - i * 0.35, 0, 0], parent: core });
  } else {
    // bear (default)
    const fur = T("#b8763f"), light = T("#f1d3a8"), inner = T("#e8a07a");
    mesh(G.sphere(22), fur, { s: [HEAD_R * 1.04, HEAD_R * 0.95, HEAD_R * 0.97], parent: core });
    addFace(core, HEAD_R, { eyeY: 0.2, spread: 0.34, eyeSize: 0.15, smileY: -0.42, smile: 0.16 });
    mesh(G.sphere(14), light, { p: [0, -0.1, HEAD_R * 0.8], s: [0.18, 0.13, 0.12], parent: core });
    mesh(G.sphere(10), dark(), { p: [0, -0.05, HEAD_R * 0.98], s: [0.07, 0.05, 0.05], parent: core, shadow: false });
    for (const s of [-1, 1]) {
      const ear = group(core, { p: [s * 0.3, HEAD_R * 0.72, -0.02] });
      mesh(G.sphere(12), fur, { s: [0.15, 0.15, 0.09], parent: ear });
      mesh(G.sphere(10), inner, { p: [0, 0, 0.05], s: [0.09, 0.09, 0.05], parent: ear, shadow: false });
      rig.ears.push({ g: ear, s, rest: ear.rotation.clone() });
    }
    // a little red bow on one ear
    const bowM = T("#e5343a");
    for (const s of [-1, 1]) mesh(G.sphere(10), bowM, { p: [0.36 + s * 0.08, HEAD_R * 0.88, 0.06], s: [0.08, 0.055, 0.045], r: [0, 0, s * 0.5], parent: core, shadow: false });
  }
  return { group: g, rig };
}

// ---- bodies -------------------------------------------------------------------------------------------
const barrel = () => lathe([[0.0, 0.0], [0.36, 0.0], [0.46, 0.12], [0.5, 0.45], [0.46, 0.8], [0.34, 0.95], [0.0, 0.95]], 32);
let barrelGeo = null, coilGeo = null;
function body(id) {
  const g = new THREE.Group();
  const rig = { squash: group(g), arms: [] };
  const sq = rig.squash;
  let armColor = "#fff4e2", armY = 0.62, armX = 0.46;
  if (id === "spring") {
    if (!coilGeo) {
      const pts = [];
      for (let i = 0; i <= 120; i++) {
        const a = (i / 120) * Math.PI * 2 * 5;
        pts.push(new THREE.Vector3(Math.cos(a) * 0.32, 0.14 + (i / 120) * 0.62, Math.sin(a) * 0.32));
      }
      coilGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 240, 0.055, 8);
    }
    const gold = mat("#e5343a", { metalness: 0.3, roughness: 0.3 }); // a red coil: it reads on every colour
    const plate = T("#ffd21e");
    const coil = group(sq);
    mesh(coilGeo, gold, { parent: coil });
    mesh(roundedBox(0.84, 0.16, 0.84, 0.07), plate, { p: [0, 0.08, 0], parent: sq });
    mesh(roundedBox(0.84, 0.18, 0.84, 0.07), plate, { p: [0, BODY_H - 0.09, 0], parent: sq });
    for (const s of [-1, 1]) mesh(G.sphere(8), T("#2f6fd6"), { p: [s * 0.26, BODY_H - 0.09, 0.42], s: 0.05, parent: sq, shadow: false });
    rig.coil = coil;
    armColor = "#ffd21e";
    armY = BODY_H - 0.1;
    armX = 0.44;
  } else {
    if (!barrelGeo) barrelGeo = barrel();
    mesh(barrelGeo, id === "stripes" ? stripesMaterial() : spotsMaterial(), { parent: sq, receive: true });
    mesh(G.torus(0.2, Math.PI * 2, 24), T(id === "stripes" ? "#e5343a" : "#2fa35a"), { p: [0, BODY_H - 0.03, 0], s: [0.36, 0.36, 0.3], r: [Math.PI / 2, 0, 0], parent: sq });
    if (id === "stripes") for (const y of [0.32, 0.6]) mesh(G.sphere(8), T("#ffd21e", { metalness: 0.4, roughness: 0.3 }), { p: [0, y, 0.5], s: 0.055, parent: sq, shadow: false });
    armColor = id === "stripes" ? "#2fa35a" : "#e5343a";
  }
  for (const s of [-1, 1]) {
    const arm = group(sq, { p: [s * armX, armY, 0], r: [0, 0, s * 0.7] });
    mesh(G.capsule(1.2), T(armColor), { p: [0, -0.16, 0], s: 0.075, parent: arm });
    mesh(G.sphere(12), T("#fff4e2"), { p: [0, -0.32, 0], s: 0.1, parent: arm });
    rig.arms.push({ g: arm, s });
  }
  return { group: g, rig };
}

// ---- feet --------------------------------------------------------------------------------------------
function feet(id) {
  const g = new THREE.Group();
  const rig = { wheels: [], flippers: [] };
  if (id === "rocket") {
    const shell = T("#e8edf2", { metalness: 0.3, roughness: 0.35 }), fin = T("#e5343a");
    mesh(lathe([[0.0, 0.12], [0.3, 0.12], [0.38, 0.24], [0.4, 0.4], [0.38, FEET_TOP], [0.0, FEET_TOP]], 28), shell, { parent: g });
    mesh(lathe([[0.12, -0.02], [0.24, 0.0], [0.26, 0.14], [0.14, 0.14]], 20), dark(), { parent: g });
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + Math.PI / 6;
      const f = group(g, { p: [Math.sin(a) * 0.36, 0.2, Math.cos(a) * 0.36], r: [0, a, 0] });
      mesh(roundedBox(0.05, 0.32, 0.28, 0.02), fin, { p: [0, 0, 0.06], r: [-0.3, 0, 0], parent: f });
    }
    mesh(G.torus(0.15, Math.PI * 2, 24), T("#e5343a"), { p: [0, 0.4, 0], s: [0.4, 0.4, 0.3], r: [Math.PI / 2, 0, 0], parent: g });
    const flame = group(g, { p: [0, 0, 0], name: "flame" });
    mesh(G.cone(14), mat("#ffb21e", { emissive: "#ff7a00", emissiveIntensity: 2.2 }), { p: [0, -0.24, 0], s: [0.17, 0.48, 0.17], r: [Math.PI, 0, 0], parent: flame, shadow: false });
    mesh(G.cone(12), mat("#fff3b0", { emissive: "#ffe07a", emissiveIntensity: 2.5 }), { p: [0, -0.16, 0], s: [0.09, 0.3, 0.09], r: [Math.PI, 0, 0], parent: flame, shadow: false });
    flame.scale.setScalar(0.35);
    rig.flame = flame;
  } else if (id === "flippers") {
    const leg = T("#ff9a1e"), flip = T("#ff7a1e");
    mesh(roundedBox(0.66, 0.16, 0.5, 0.07), T("#ffd21e"), { p: [0, FEET_TOP - 0.08, 0], parent: g });
    for (const s of [-1, 1]) {
      const f = group(g, { p: [s * 0.2, 0, 0] });
      mesh(G.cyl(10), leg, { p: [0, 0.25, 0], s: [0.07, 0.4, 0.07], parent: f });
      const pad = group(f, { p: [0, 0.04, 0.12] });
      const shape = new THREE.Shape();
      shape.moveTo(0, -0.12);
      shape.quadraticCurveTo(0.24, 0.1, 0.2, 0.34);
      shape.quadraticCurveTo(0.1, 0.28, 0, 0.36);
      shape.quadraticCurveTo(-0.1, 0.28, -0.2, 0.34);
      shape.quadraticCurveTo(-0.24, 0.1, 0, -0.12);
      const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 2 });
      mesh(geo, flip, { r: [Math.PI / 2, 0, 0], p: [0, 0.03, 0], s: 1.25, parent: pad });
      rig.flippers.push({ g: f, pad, s });
    }
  } else {
    // wheels (default)
    const red = T("#2f6fd6"), tyre = mat("#2a2628", { roughness: 0.6 }), hub = T("#ffd21e", { metalness: 0.4, roughness: 0.3 });
    mesh(roundedBox(0.86, 0.2, 0.74, 0.08), red, { p: [0, FEET_TOP - 0.1, 0], parent: g });
    for (const x of [-1, 1])
      for (const z of [-1, 1]) {
        const w = group(g, { p: [x * 0.44, 0.2, z * 0.26] });
        const spin = group(w);
        mesh(G.cyl(18), tyre, { s: [0.2, 0.12, 0.2], r: [0, 0, Math.PI / 2], parent: spin });
        mesh(G.cyl(12), hub, { p: [x * 0.065, 0, 0], s: [0.1, 0.02, 0.1], r: [0, 0, Math.PI / 2], parent: spin, shadow: false });
        mesh(G.box(), hub, { p: [x * 0.07, 0, 0], s: [0.01, 0.16, 0.03], parent: spin, shadow: false });
        rig.wheels.push(spin);
      }
  }
  return { group: g, rig };
}

export function buildPart(slot, id) {
  const p = slot === "head" ? head(id) : slot === "body" ? body(id) : feet(id);
  p.group.name = `part:${slot}:${id}`;
  p.group.traverse((m) => {
    if (m.isMesh && m.castShadow !== false && !m.material.emissiveIntensity) m.castShadow = true;
  });
  p.group.userData.part = { slot, id };
  return p;
}

// The whole toy: feet, then the body on them, then the head. Missing parts are left out.
export function buildToy3(ids = {}) {
  const g = new THREE.Group();
  g.name = "invented-toy";
  const lift = group(g); // hops and rockets
  const sway = group(lift); // waddles and rolls
  const rig = { lift, sway, ids: { ...ids } };
  if (ids.feet) {
    const f = buildPart("feet", ids.feet);
    sway.add(f.group);
    rig.feet = f.rig;
  }
  const top = group(sway, { p: [0, FEET_TOP, 0] }); // everything above the feet
  rig.top = top;
  if (ids.body) {
    const b = buildPart("body", ids.body);
    top.add(b.group);
    rig.body = b.rig;
  }
  const neck = group(top, { p: [0, BODY_H, 0] });
  rig.neck = neck;
  if (ids.head) {
    const h = buildPart("head", ids.head);
    neck.add(h.group);
    rig.head = h.rig;
  }
  g.userData.rig = rig;
  return g;
}

// Brings the spring of a body to `k` (1 at rest): the coil and the plates follow, the head rides on top.
export function springTo(rig, k) {
  if (!rig) return;
  if (rig.body?.coil) {
    rig.body.squash.scale.y = k;
    if (rig.neck) rig.neck.position.y = BODY_H * k;
  } else if (rig.body) {
    rig.body.squash.scale.set(1 + (1 - k) * 0.5, k, 1 + (1 - k) * 0.5);
    if (rig.neck) rig.neck.position.y = BODY_H * k;
  }
}
