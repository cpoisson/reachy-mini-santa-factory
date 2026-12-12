// Christmas in the long hall: fir garlands with bows and lights draped along the walls, strings of
// bunting across the hall, cloth banners on the timber posts, and the "Elf of the month" frame with
// Micro Duck's portrait. The workshops stand along the walls (building.js), so the garlands frame
// every one of them. Everything is instanced or merged: a few draw calls for the whole hall.

import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { mat, mesh, group, G, roundedBox } from "./mats.js";
import { bow } from "./props.js";
import { sealGeometry } from "./seals.js";
import { bannerTexture, duckPortraitTexture, plaqueTexture } from "./textures.js";
import { paintDuckPortrait } from "./duck-portrait.js";

const BULBS = ["#ff5050", "#ffd21e", "#5ae08a", "#7ab8ff"];
const FLAGS = ["#e5343a", "#2fa35a", "#ffc21e", "#fbf7f0"];

// A hanging curve from a to b, `sag` low in the middle (a parabola, close enough to a chain).
function drape(a, b, sag) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
  return { at: (t) => A.clone().lerp(B, t).setY(A.y + (B.y - A.y) * t - 4 * sag * t * (1 - t)), A, B };
}

// Fir garlands: one swag between each pair of hang points, thick with tufts, a string of lights
// along it and a red bow on each hang point. `runs`: [[point, point, ...], ...], `out`: the
// direction away from the wall (the bulbs and bows sit a little in front).
export function buildGarlands(parent, runs, { sag = 0.8, tuftsPerUnit = 7, bulbsPerUnit = 1.6, bows = true, ceiling = null } = {}) {
  const tufts = [], bulbs = [], knots = [], cords = [];
  for (const { points, out } of runs) {
    // hung in the middle of the hall: a thin cord from each hang point up to the rafters
    if (ceiling != null) for (const [x, y, z] of points) cords.push([x, y, z]);
    const o = new THREE.Vector3(...out);
    for (let i = 0; i + 1 < points.length; i++) {
      const d = drape(points[i], points[i + 1], sag);
      const len = d.A.distanceTo(d.B) + sag;
      const nt = Math.round(len * tuftsPerUnit), nb = Math.max(3, Math.round(len * bulbsPerUnit));
      for (let k = 0; k < nt; k++) {
        const t = (k + 0.5) / nt, p = d.at(t);
        const thick = 0.75 + 0.25 * Math.sin(t * Math.PI); // fuller in the middle
        tufts.push({ p, s: (0.2 + ((k * 7) % 5) * 0.025) * thick, r: k * 2.39, dark: k % 3 === 0 });
      }
      for (let k = 0; k < nb; k++) bulbs.push({ p: d.at((k + 0.5) / nb).add(o.clone().multiplyScalar(0.18)).setY(d.at((k + 0.5) / nb).y - 0.2), c: BULBS[(i + k) % 4] });
      knots.push(d.A.clone().add(o.clone().multiplyScalar(0.2)));
      if (i + 2 === points.length) knots.push(d.B.clone().add(o.clone().multiplyScalar(0.2)));
    }
    if (bows) for (const k of knots.splice(0)) {
      const b = bow("#d42a33", 0.62, parent, k.toArray());
      b.rotation.y = Math.atan2(o.x, o.z);
    }
  }
  const d = new THREE.Object3D();
  const fir = (dark) => tufts.filter((t) => t.dark === dark);
  for (const [list, color] of [[fir(false), "#2f8a4c"], [fir(true), "#1f6a3a"]]) {
    const m = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), mat(color, { roughness: 0.9, flatShading: true }), list.length);
    list.forEach((t, i) => {
      d.position.copy(t.p);
      d.rotation.set(t.r, t.r * 0.7, t.r * 1.3);
      d.scale.set(t.s * 1.2, t.s, t.s * 1.1);
      d.updateMatrix();
      m.setMatrixAt(i, d.matrix);
    });
    parent.add(m);
  }
  const lights = new THREE.InstancedMesh(G.sphere(8), new THREE.MeshStandardMaterial({ color: "#ffffff", emissive: "#ffffff", emissiveIntensity: 1.3, roughness: 0.3 }), bulbs.length);
  bulbs.forEach((b, i) => {
    d.position.copy(b.p);
    d.rotation.set(0, 0, 0);
    d.scale.set(0.09, 0.12, 0.09);
    d.updateMatrix();
    lights.setMatrixAt(i, d.matrix);
    lights.setColorAt(i, new THREE.Color(b.c));
  });
  parent.add(lights);
  if (cords.length) {
    const m = new THREE.InstancedMesh(G.cyl(4), mat("#e8d7b0", { roughness: 0.9 }), cords.length);
    cords.forEach(([x, y, z], i) => {
      d.position.set(x, (y + ceiling) / 2, z);
      d.rotation.set(0, 0, 0);
      d.scale.set(0.025, ceiling - y, 0.025);
      d.updateMatrix();
      m.setMatrixAt(i, d.matrix);
    });
    parent.add(m);
  }
  return { lights };
}

// Strings of bunting: little triangular flags in red, green, gold and white on a cord.
export function buildBunting(parent, strings, { sag = 1.2, spacing = 0.75, size = 0.55 } = {}) {
  const tri = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-0.5, 0, 0), new THREE.Vector3(0.5, 0, 0), new THREE.Vector3(0, -1.1, 0)]);
  tri.computeVertexNormals();
  const flags = FLAGS.map(() => []), cords = [];
  for (const [a, b, s = sag] of strings) {
    const d = drape(a, b, s);
    const n = Math.max(2, Math.round(d.A.distanceTo(d.B) / spacing));
    const pts = [];
    for (let k = 0; k <= 24; k++) pts.push(d.at(k / 24));
    cords.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.025, 4));
    for (let k = 0; k < n; k++) {
      const t = (k + 0.5) / n, p = d.at(t), q = d.at(Math.min(1, t + 0.01));
      flags[k % FLAGS.length].push({ p, yaw: Math.atan2(-(q.z - p.z), q.x - p.x), tilt: Math.atan2(q.y - p.y, Math.hypot(q.x - p.x, q.z - p.z)), wob: Math.sin(k * 1.7) * 0.12 });
    }
  }
  const d = new THREE.Object3D();
  flags.forEach((list, ci) => {
    const m = new THREE.InstancedMesh(tri, mat(FLAGS[ci], { roughness: 0.8, side: THREE.DoubleSide }), list.length);
    list.forEach((f, i) => {
      d.position.copy(f.p);
      d.rotation.set(f.wob, f.yaw, f.tilt, "YXZ");
      d.scale.setScalar(size);
      d.updateMatrix();
      m.setMatrixAt(i, d.matrix);
    });
    parent.add(m);
  });
  parent.add(new THREE.Mesh(mergeGeometries(cords), mat("#e8d7b0", { roughness: 0.9 })));
}

// A cloth banner on a gold rod, hung on a wall or a post: `p` is the middle of the rod.
export function buildBanner(parent, p, ry, color, seal, { w = 1.5, h = 3 } = {}) {
  const g = group(parent, { p, r: [0, ry, 0] });
  const cloth = mesh(G.plane(), new THREE.MeshStandardMaterial({ map: bannerTexture(color, seal), transparent: true, alphaTest: 0.5, roughness: 0.85, side: THREE.DoubleSide }), { p: [0, -h / 2 - 0.06, 0.02], s: [w, h, 1], parent: g, shadow: false });
  const brass = mat("#e0b04a", { metalness: 0.6, roughness: 0.3 });
  mesh(G.cyl(10), brass, { s: [0.05, w + 0.4, 0.05], r: [0, 0, Math.PI / 2], parent: g, shadow: false });
  for (const s of [-1, 1]) mesh(G.sphere(10), brass, { p: [s * (w / 2 + 0.22), 0, 0], s: 0.09, parent: g, shadow: false });
  // two gold tassels at the points of the swallowtail
  for (const s of [-1, 1]) mesh(G.cone(8), brass, { p: [s * (w / 2 - 0.06), -h - 0.2, 0.03], s: [0.07, 0.24, 0.07], r: [Math.PI, 0, 0], parent: g, shadow: false });
  return { group: g, cloth };
}

// "Elf of the month": a carved gold frame, Micro Duck's portrait, a brass plaque with the caption,
// a sprig of holly on the top corner. `p` is the middle of the picture, on the wall.
export function buildElfOfTheMonth(parent, caption, p, ry, { w = 2.4, h = 3.0 } = {}) {
  const g = group(parent, { p, r: [0, ry, 0], name: "elf-of-the-month" });
  const goldM = mat("#e2ae44", { metalness: 0.65, roughness: 0.3 });
  const darkGold = mat("#a8761e", { metalness: 0.6, roughness: 0.4 });
  const portrait = duckPortraitTexture();
  paintDuckPortrait(portrait); // the real duck, from his model, when it is loaded
  mesh(G.plane(), new THREE.MeshStandardMaterial({ map: portrait, roughness: 0.6, emissive: "#ffffff", emissiveMap: portrait, emissiveIntensity: 0.18 }), { p: [0, 0, 0.08], s: [w, h, 1], parent: g, shadow: false });
  // the frame: four rounded bars, an inner moulding, little gold knobs at the corners
  const f = 0.28;
  for (const [x, y, bw, bh] of [[0, h / 2 + f / 2, w + 2 * f, f], [0, -h / 2 - f / 2, w + 2 * f, f], [-w / 2 - f / 2, 0, f, h], [w / 2 + f / 2, 0, f, h]]) {
    mesh(roundedBox(bw, bh, 0.22, 0.08), goldM, { p: [x, y, 0.1], parent: g });
  }
  for (const [x, y, bw, bh] of [[0, h / 2 + 0.03, w + 0.06, 0.06], [0, -h / 2 - 0.03, w + 0.06, 0.06], [-w / 2 - 0.03, 0, 0.06, h], [w / 2 + 0.03, 0, 0.06, h]]) {
    mesh(G.box(), darkGold, { p: [x, y, 0.14], s: [bw, bh, 0.06], parent: g, shadow: false });
  }
  for (const x of [-1, 1]) for (const y of [-1, 1]) mesh(G.sphere(12), goldM, { p: [x * (w / 2 + f / 2), y * (h / 2 + f / 2), 0.24], s: 0.16, parent: g, shadow: false });
  // a gold star on the top of the frame
  mesh(sealGeometry("star", 1, 0.2), goldM, { p: [0, h / 2 + f + 0.32, 0.12], s: 0.55, parent: g, shadow: false });
  // the plaque under the frame
  const plaque = plaqueTexture(caption);
  const pw = w * 1.05, ph = pw / 4.8, py = -h / 2 - f - ph / 2 - 0.16;
  mesh(roundedBox(pw + 0.1, ph + 0.06, 0.1, 0.04), darkGold, { p: [0, py, 0.06], parent: g });
  mesh(G.plane(), new THREE.MeshStandardMaterial({ map: plaque, roughness: 0.4, metalness: 0.3, emissive: "#ffffff", emissiveMap: plaque, emissiveIntensity: 0.15 }), { p: [0, py, 0.115], s: [pw, ph, 1], parent: g, shadow: false });
  // holly on the top left corner: three leaves and berries
  const holly = group(g, { p: [-w / 2 - f / 2, h / 2 + f / 2, 0.3] });
  const leaf = mat("#1f7a43", { roughness: 0.6 });
  for (const a of [0.5, 1.6, 2.7]) mesh(G.sphere(10), leaf, { p: [Math.cos(a) * 0.26, Math.sin(a) * 0.2, 0], s: [0.26, 0.11, 0.05], r: [0, 0, a], parent: holly, shadow: false });
  for (const [x, y] of [[0, 0.05], [0.1, -0.06], [-0.1, -0.05]]) mesh(G.sphere(10), mat("#d42a33", { roughness: 0.35 }), { p: [x, y, 0.06], s: 0.08, parent: holly, shadow: false });
  return g;
}
