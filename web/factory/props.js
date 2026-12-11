// The decor: the toy box, the snowy outside, shelves, bags, the Hub, the machine room, baubles,
// the toys, the presents, the sleigh and the houses. Low-poly, rounded, smiling.

import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { mat, mesh, group, G, gold, white, black, addFace, rand } from "./mats.js";
import {
  toyBoxFaceTexture, wallpaperTexture, woodTexture, snowTexture, labelTexture, hubTexture, grilleTexture,
  baubleTexture, badgeTexture, glowTexture, stripesTexture, paperTexture,
} from "./textures.js";
import { sealGeometry } from "./seals.js";
import { BOX } from "./world.js";

const DOOR = { hw: 3.6, rise: 5.6 }; // half width, height where the arch starts (arch radius = hw)

function normalizeUV(geo, x0, x1, y0, y1) {
  const uv = geo.attributes.uv, p = geo.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (p.getX(i) - x0) / (x1 - x0), (p.getY(i) - y0) / (y1 - y0));
  uv.needsUpdate = true;
}

function frontWallShape() {
  const s = new THREE.Shape();
  s.moveTo(-BOX.hw, 0);
  s.lineTo(-DOOR.hw, 0);
  s.lineTo(-DOOR.hw, DOOR.rise);
  s.absarc(0, DOOR.rise, DOOR.hw, Math.PI, 0, true);
  s.lineTo(DOOR.hw, 0);
  s.lineTo(BOX.hw, 0);
  s.lineTo(BOX.hw, BOX.h);
  s.lineTo(-BOX.hw, BOX.h);
  s.closePath();
  return s;
}

export function glowSprite(color, size, opacity = 0.8) {
  const s = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: glowTexture(), color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending }),
  );
  s.scale.setScalar(size);
  return s;
}

// A flat badge (white disc + seal of the pick) facing +z.
export function badge(pick, size, parent, p = [0, 0, 0], r) {
  const m = new THREE.Mesh(G.circle(40), new THREE.MeshStandardMaterial({ map: badgeTexture(pick), roughness: 0.5, transparent: true, alphaTest: 0.3 }));
  m.scale.setScalar(size);
  m.position.set(...p);
  if (r) m.rotation.set(...r);
  if (parent) parent.add(m);
  return m;
}

// An embossed 3D seal in the colour of the pick.
export function seal3d(pick, size, parent, p = [0, 0, 0], depth = 0.12) {
  const m = mesh(sealGeometry(pick.seal, 1, depth), mat(pick.color, { roughness: 0.4 }), { s: size, p, parent });
  return m;
}

export function bow(color, size = 1, parent, p = [0, 0, 0]) {
  const b = group(parent, { p, s: size });
  const m = mat(color, { roughness: 0.45 });
  mesh(G.torus(0.32, Math.PI * 2, 18), m, { p: [-0.32, 0.18, 0], s: [0.34, 0.24, 0.3], r: [0, 0.5, 0.35], parent: b });
  mesh(G.torus(0.32, Math.PI * 2, 18), m, { p: [0.32, 0.18, 0], s: [0.34, 0.24, 0.3], r: [0, -0.5, -0.35], parent: b });
  mesh(G.sphere(10), m, { p: [0, 0.14, 0], s: 0.14, parent: b });
  mesh(G.box(), m, { p: [-0.18, -0.08, 0.02], s: [0.08, 0.36, 0.05], r: [0, 0, 0.4], parent: b });
  mesh(G.box(), m, { p: [0.18, -0.08, 0.02], s: [0.08, 0.36, 0.05], r: [0, 0, -0.4], parent: b });
  return b;
}

// Ribbons crossing a box of size (w, h, d) centred on the origin, plus a bow on top.
export function ribbonBox(parent, w, h, d, color = "#e5343a", bowSize = 1) {
  const m = mat(color, { roughness: 0.45 });
  const t = 0.1 * Math.min(w, d);
  mesh(G.box(), m, { s: [w + 0.04, h + 0.04, t], parent });
  mesh(G.box(), m, { s: [t, h + 0.04, d + 0.04], parent });
  return bow(color, bowSize, parent, [0, h / 2 + 0.12 * bowSize, 0]);
}

// ---- the toy box -------------------------------------------------------------------
export function buildToyBox(scene) {
  const root = group(scene, { name: "toybox" });
  const yellow = mat("#ffcb2b", { roughness: 0.55 });
  const red = mat("#e5343a", { roughness: 0.5 });
  const green = mat("#2fa35a", { roughness: 0.55 });
  const wall = new THREE.MeshStandardMaterial({ map: wallpaperTexture(), roughness: 0.8 });
  const snowM = mat("#f6faff", { roughness: 0.9 });

  // front wall with the arched door opening
  const depth = 0.8;
  const fg = new THREE.ExtrudeGeometry(frontWallShape(), { depth, bevelEnabled: false, curveSegments: 24 });
  normalizeUV(fg, -BOX.hw, BOX.hw, 0, BOX.h);
  const faceMat = new THREE.MeshStandardMaterial({ map: toyBoxFaceTexture(), roughness: 0.55 });
  const front = mesh(fg, [faceMat, yellow], { p: [0, 0, BOX.front - depth], shadow: false, receive: true, parent: root });
  front.name = "front";
  const inner = new THREE.ShapeGeometry(frontWallShape(), 24);
  normalizeUV(inner, -BOX.hw, BOX.hw, 0, BOX.h);
  mesh(inner, wall, { p: [0, 0, BOX.front - depth - 0.02], r: [0, Math.PI, 0], s: [-1, 1, 1], shadow: false, receive: true, parent: root });

  // side and back walls: yellow outside, wallpaper inside
  const L = BOX.front - BOX.back;
  const mid = (BOX.front + BOX.back) / 2;
  const sideMats = (insideSign) => {
    const m = [yellow, yellow, yellow, yellow, yellow, yellow];
    m[insideSign > 0 ? 0 : 1] = wall;
    return m;
  };
  mesh(new THREE.BoxGeometry(depth, BOX.h, L), sideMats(1), { p: [-BOX.hw - depth / 2, BOX.h / 2, mid], shadow: false, receive: true, parent: root });
  mesh(new THREE.BoxGeometry(depth, BOX.h, L), sideMats(-1), { p: [BOX.hw + depth / 2, BOX.h / 2, mid], shadow: false, receive: true, parent: root });
  const backMats = [yellow, yellow, yellow, yellow, wall, yellow];
  mesh(new THREE.BoxGeometry(BOX.hw * 2 + depth * 2, BOX.h, depth), backMats, { p: [0, BOX.h / 2, BOX.back - depth / 2], shadow: false, receive: true, parent: root });

  // floor
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(BOX.hw * 2, L), new THREE.MeshStandardMaterial({ map: woodTexture([8, 12]), roughness: 0.75 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0.02, mid);
  floor.receiveShadow = true;
  root.add(floor);
  // a red carpet down the aisle
  const carpet = mesh(G.box(), mat("#c42a33", { roughness: 0.95 }), { p: [0, 0.04, mid + 2], s: [4.2, 0.04, L - 6], shadow: false, receive: true, parent: root });
  carpet.name = "carpet";

  // corner posts and edge bands
  for (const x of [-1, 1])
    for (const z of [BOX.front, BOX.back]) {
      mesh(G.cyl(16), red, { p: [x * (BOX.hw + 0.2), BOX.h / 2, z + (z === BOX.front ? 0.2 : -0.6)], s: [1.1, BOX.h + 0.6, 1.1], parent: root, shadow: false });
      mesh(G.sphere(14), gold(), { p: [x * (BOX.hw + 0.2), BOX.h + 0.6, z + (z === BOX.front ? 0.2 : -0.6)], s: 1.3, parent: root, shadow: false });
    }
  mesh(G.cyl(12), green, { p: [0, BOX.h, BOX.front + 0.1], s: [0.6, BOX.hw * 2, 0.6], r: [0, 0, Math.PI / 2], parent: root, shadow: false });
  mesh(G.cyl(12), green, { p: [0, 0.4, BOX.front + 0.1], s: [0.5, BOX.hw * 2, 0.5], r: [0, 0, Math.PI / 2], parent: root, shadow: false });
  for (const x of [-1, 1]) mesh(G.cyl(12), green, { p: [x * (BOX.hw + 0.4), BOX.h, mid], s: [0.6, L, 0.6], r: [Math.PI / 2, 0, 0], parent: root, shadow: false });
  // snow on the top edges
  for (const x of [-1, 1]) mesh(G.rbox(0.3), snowM, { p: [x * (BOX.hw + 0.4), BOX.h + 0.55, mid], s: [1.6, 0.6, L], parent: root, shadow: false });
  mesh(G.rbox(0.3), snowM, { p: [0, BOX.h + 0.55, BOX.front], s: [BOX.hw * 2 + 1.6, 0.6, 1.4], parent: root, shadow: false });

  // 3D eyes on the front (blink)
  const eyes = [-1, 1].map((s) => {
    const e = group(root, { p: [s * 7.5, 15.4, BOX.front + 0.05] });
    mesh(G.sphere(20), mat("#ffffff", { roughness: 0.3 }), { s: [2.1, 2.3, 0.9], parent: e, shadow: false });
    const pupil = mesh(G.sphere(16), black(), { p: [s * -0.25, -0.2, 0.75], s: [1.15, 1.3, 0.5], parent: e, shadow: false });
    mesh(G.sphere(10), mat("#ffffff", { basic: true }), { p: [s * -0.25 + 0.42, 0.35, 1.15], s: 0.36, parent: e, shadow: false });
    return { group: e, pupil };
  });

  // the wreath between the smile and the door
  const wreath = group(root, { p: [0, 10.6, BOX.front + 0.35] });
  mesh(G.torus(0.42, Math.PI * 2, 20), mat("#1f7a43", { roughness: 0.8 }), { s: 1.05, parent: wreath, shadow: false });
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    mesh(G.sphere(8), red, { p: [Math.cos(a) * 1.05, Math.sin(a) * 1.05, 0.38], s: 0.17, parent: wreath, shadow: false });
  }
  bow("#e5343a", 1.1, wreath, [0, -1.0, 0.4]);

  // the door: two arched leaves hinged on the sides
  const leafMat = mat("#c8252f", { roughness: 0.5 });
  const leaves = [-1, 1].map((side) => {
    const s = new THREE.Shape();
    const w = DOOR.hw;
    if (side < 0) {
      s.moveTo(0, 0);
      s.lineTo(w, 0);
      s.lineTo(w, DOOR.rise + w);
      s.absarc(w, DOOR.rise, w, Math.PI / 2, Math.PI, false);
      s.closePath();
    } else {
      s.moveTo(0, 0);
      s.lineTo(0, DOOR.rise);
      s.absarc(-w, DOOR.rise, w, 0, Math.PI / 2, false);
      s.lineTo(-w, 0);
      s.closePath();
    }
    const geo = new THREE.ExtrudeGeometry(s, { depth: 0.3, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.08, bevelSegments: 2, curveSegments: 16 });
    const pivot = group(root, { p: [side * DOOR.hw, 0, BOX.front - 0.45] });
    mesh(geo, leafMat, { p: [0, 0, 0], parent: pivot });
    const cx = -side * w * 0.5;
    // round window with warm light, gold knob, green panel
    mesh(G.cyl(24), mat("#ffe2a0", { emissive: "#ffb347", emissiveIntensity: 0.9 }), { p: [cx, 6.2, 0.36], s: [0.85, 0.1, 0.85], r: [Math.PI / 2, 0, 0], parent: pivot, shadow: false });
    mesh(G.torus(0.14, Math.PI * 2, 24), gold(), { p: [cx, 6.2, 0.4], s: 0.9, parent: pivot, shadow: false });
    mesh(G.rbox(0.2), mat("#1f7a43"), { p: [cx, 2.4, 0.36], s: [w * 0.66, 2.8, 0.14], parent: pivot, shadow: false });
    mesh(G.sphere(10), gold(), { p: [-side * (w - 0.5), 4, 0.5], s: 0.26, parent: pivot, shadow: false });
    return pivot;
  });

  // warm light that pours out of the door
  const doorLight = new THREE.PointLight("#ffb860", 0, 40, 1.6);
  doorLight.position.set(0, 4, BOX.front - 2);
  root.add(doorLight);
  const carpetGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(9, 16),
    new THREE.MeshBasicMaterial({ map: glowTexture(), color: "#ffb04a", transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }),
  );
  carpetGlow.rotation.x = -Math.PI / 2;
  carpetGlow.position.set(0, 0.06, BOX.front + 6);
  root.add(carpetGlow);
  const doorGlow = glowSprite("#ffc070", 9, 0);
  doorGlow.position.set(0, 4.6, BOX.front + 0.6);
  root.add(doorGlow);

  // the lid: hinged at the back, half open, snow on top
  const lid = group(root, { p: [0, BOX.h, BOX.back - depth] });
  const LL = L + depth * 2 + 0.6;
  const lidTop = mat("#ffcb2b", { roughness: 0.55 });
  const lidUnder = new THREE.MeshStandardMaterial({ map: woodTexture([4, 6]), roughness: 0.8 });
  mesh(new THREE.BoxGeometry(BOX.hw * 2 + 2.4, 1, LL), [lidTop, lidTop, lidTop, lidUnder, lidTop, lidTop], {
    p: [0, 0.5, LL / 2],
    parent: lid,
    shadow: false,
  });
  mesh(G.cyl(12), red, { p: [0, 0.5, LL + 0.1], s: [0.75, BOX.hw * 2 + 2.6, 0.75], r: [0, 0, Math.PI / 2], parent: lid, shadow: false });
  for (const x of [-1, 1]) mesh(G.cyl(12), red, { p: [x * (BOX.hw + 1.25), 0.5, LL / 2], s: [0.6, LL, 0.6], r: [Math.PI / 2, 0, 0], parent: lid, shadow: false });
  mesh(G.rbox(0.4), snowM, { p: [0, 1.25, LL / 2 + 1], s: [BOX.hw * 2 - 1, 0.7, LL - 4], parent: lid, shadow: false });
  for (let i = 0; i < 14; i++)
    mesh(G.sphere(10), snowM, { p: [rand(-15, 15), 1.4, rand(4, LL - 4)], s: [rand(1.2, 2.6), rand(0.4, 0.8), rand(1.2, 2.6)], parent: lid, shadow: false });
  const LID_REST = 0.2;
  lid.rotation.x = -LID_REST;

  // toys peeking out of the gap under the lid
  const peek = group(root, { p: [0, BOX.h - 1, BOX.front - 3.2] });
  const teddy = buildToy("teddy");
  teddy.scale.setScalar(3.6);
  teddy.position.set(-8, 0.4, 0);
  teddy.rotation.set(0.1, 0.25, 0.08);
  peek.add(teddy);
  const rocket = buildToy("rocket");
  rocket.scale.setScalar(4);
  rocket.position.set(7.5, 0.6, -0.4);
  rocket.rotation.set(0, 0, -0.35);
  peek.add(rocket);
  const ball = mesh(G.sphere(20), new THREE.MeshStandardMaterial({ map: stripesTexture("#e5343a", "#fff3dc", 8), roughness: 0.4 }), { p: [1.5, 1.2, 0.5], s: 2.2, parent: peek });
  ball.rotation.set(0.3, 0.2, 0.6);
  const cane = candyCane(3.2);
  cane.position.set(-2.6, 0, 0.6);
  cane.rotation.set(0, 0, 0.25);
  peek.add(cane);
  const duckToy = buildToy("giant_rubber_duck");
  duckToy.scale.setScalar(1.9);
  duckToy.position.set(12.4, 0.8, 0.3);
  duckToy.rotation.y = -0.4;
  peek.add(duckToy);

  // warm interior lights
  const hallLights = [
    [0, 13, 0],
    [0, 13, -24],
  ].map((p) => {
    const l = new THREE.PointLight("#ffc890", 90, 46, 1.4);
    l.position.set(...p);
    root.add(l);
    return l;
  });

  return { group: root, leaves, lid, LID_REST, doorLight, doorGlow, carpetGlow, eyes, peek, hallLights };
}

export function candyCane(h = 2) {
  const g = new THREE.Group();
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, h * 0.75, 0),
    new THREE.Vector3(0.1 * h, h * 0.95, 0),
    new THREE.Vector3(0.3 * h, h * 0.98, 0),
    new THREE.Vector3(0.4 * h, h * 0.8, 0),
  ]);
  const tex = stripesTexture("#e5343a", "#fffaf0", 10).clone();
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 1);
  tex.rotation = 0.6;
  tex.needsUpdate = true;
  const m = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, h * 0.07, 10), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.35 }));
  m.castShadow = true;
  g.add(m);
  return g;
}

// ---- outside ---------------------------------------------------------------------------
export function firGeometry() {
  const parts = [];
  const add = (geo, color, y) => {
    geo.translate(0, y, 0);
    const c = new THREE.Color(color);
    const n = geo.attributes.position.count;
    const cols = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) cols.set([c.r, c.g, c.b], i * 3);
    geo.setAttribute("color", new THREE.BufferAttribute(cols, 3));
    parts.push(geo.index ? geo.toNonIndexed() : geo);
  };
  add(new THREE.CylinderGeometry(0.25, 0.32, 1.2, 7), "#6b4226", 0.6);
  const layers = [
    [2.2, 2.6, 2.2],
    [1.75, 2.3, 3.6],
    [1.25, 2.0, 4.9],
    [0.75, 1.6, 6.0],
  ];
  for (const [r, h, y] of layers) {
    add(new THREE.ConeGeometry(r, h, 8), "#1e6b46", y);
    add(new THREE.ConeGeometry(r * 0.82, h * 0.42, 8), "#f4f8ff", y + h * 0.33);
  }
  const g = mergeGeometries(parts);
  g.computeVertexNormals();
  return g;
}

export function buildForest(scene, spots) {
  const geo = firGeometry();
  const m = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, flatShading: true }), spots.length);
  const d = new THREE.Object3D();
  spots.forEach(([x, z, s], i) => {
    d.position.set(x, 0, z);
    d.rotation.y = Math.random() * 6;
    d.scale.setScalar(s);
    d.updateMatrix();
    m.setMatrixAt(i, d.matrix);
  });
  m.castShadow = true;
  m.receiveShadow = true;
  scene.add(m);
  return m;
}

export function buildGround(scene) {
  const geo = new THREE.PlaneGeometry(700, 700, 70, 70);
  geo.rotateX(-Math.PI / 2);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    const nearBox = Math.abs(x) < 30 && z > -60 && z < 60;
    const nearFlight = Math.abs(x) < 30 && z < -60 && z > -260;
    if (!nearBox && !nearFlight) p.setY(i, Math.sin(x * 0.07) * Math.cos(z * 0.06) * 2.2 + Math.random() * 0.6 - 0.4);
  }
  geo.computeVertexNormals();
  const ground = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: snowTexture(), color: "#eef4ff", roughness: 0.95 }));
  ground.receiveShadow = true;
  scene.add(ground);
  return ground;
}

export function buildMounds(scene, spots) {
  const m = new THREE.InstancedMesh(G.sphere(14), mat("#f4f8ff", { roughness: 0.95 }), spots.length);
  const d = new THREE.Object3D();
  spots.forEach(([x, z, s], i) => {
    d.position.set(x, -s * 0.35, z);
    d.scale.set(s * 1.6, s, s * 1.3);
    d.rotation.y = Math.random() * 3;
    d.updateMatrix();
    m.setMatrixAt(i, d.matrix);
  });
  m.receiveShadow = true;
  m.castShadow = true;
  scene.add(m);
  return m;
}

export function buildLampPost(parent, p) {
  const g = group(parent, { p });
  mesh(G.cyl(10), mat("#24563c"), { p: [0, 2, 0], s: [0.14, 4, 0.14], parent: g });
  mesh(G.cyl(10), mat("#24563c"), { p: [0, 0.2, 0], s: [0.35, 0.4, 0.35], parent: g });
  mesh(G.sphere(14), mat("#fff1c4", { emissive: "#ffc060", emissiveIntensity: 1.6 }), { p: [0, 4.3, 0], s: 0.42, parent: g, shadow: false });
  mesh(G.cone(12), mat("#e5343a"), { p: [0, 4.85, 0], s: [0.55, 0.5, 0.55], parent: g });
  mesh(G.cone(12), mat("#f6faff"), { p: [0, 5.05, 0], s: [0.4, 0.25, 0.4], parent: g, shadow: false });
  const glow = glowSprite("#ffb050", 3.2, 0.7);
  glow.position.set(0, 4.3, 0);
  g.add(glow);
  // a candy-cane stripe on the post
  mesh(G.torus(0.25, Math.PI * 2, 12), mat("#e5343a"), { p: [0, 3.3, 0], s: [0.16, 0.16, 0.16], r: [Math.PI / 2, 0, 0], parent: g, shadow: false });
  return g;
}

export function buildSnowman(parent, p, scarfColor = "#e5343a") {
  const g = group(parent, { p });
  const snow = mat("#fbfdff", { roughness: 0.9 });
  mesh(G.sphere(18), snow, { p: [0, 1.1, 0], s: 1.25, parent: g });
  mesh(G.sphere(18), snow, { p: [0, 2.75, 0], s: 0.9, parent: g });
  const head = group(g, { p: [0, 4.05, 0] });
  mesh(G.sphere(18), snow, { s: 0.68, parent: head });
  addFace(head, 0.68, { cheeks: true, eyeSize: 0.12 });
  mesh(G.cone(10), mat("#ff8a1e"), { p: [0, -0.02, 0.82], s: [0.1, 0.5, 0.1], r: [Math.PI / 2, 0, 0], parent: head });
  mesh(G.cyl(16), mat("#2a2a35"), { p: [0, 0.62, 0], s: [0.5, 0.65, 0.5], parent: head });
  mesh(G.cyl(16), mat("#2a2a35"), { p: [0, 0.32, 0], s: [0.75, 0.06, 0.75], parent: head });
  mesh(G.cyl(16), mat("#e5343a"), { p: [0, 0.42, 0], s: [0.52, 0.14, 0.52], parent: head });
  mesh(G.torus(0.35, Math.PI * 2, 20), mat(scarfColor), { p: [0, 3.5, 0], s: [0.72, 0.72, 0.8], r: [Math.PI / 2, 0, 0], parent: g });
  mesh(G.box(), mat(scarfColor), { p: [0.35, 3.0, 0.62], s: [0.3, 0.9, 0.12], r: [0.1, 0, 0.2], parent: g });
  for (const y of [2.5, 2.9, 3.3]) mesh(G.sphere(8), black(), { p: [0, y - 0.1, 0.86], s: 0.09, parent: g });
  return g;
}

// ---- inside decor ----------------------------------------------------------------------------
// Shelves of boxes labelled like models.
export function buildShelves(parent, labels, o = {}) {
  const g = group(parent, { p: o.p ?? [0, 0, 0], r: o.r });
  const wood = mat("#a8693a", { roughness: 0.8 });
  const W = o.w ?? 7, rows = o.rows ?? 3, H = 2.2;
  for (const x of [-W / 2, W / 2]) mesh(G.box(), wood, { p: [x, (rows * H) / 2, 0], s: [0.25, rows * H + 0.3, 1.4], parent: g, receive: true });
  const colors = ["#e5343a", "#2fa35a", "#ffd21e", "#5ab4e5", "#ff8fc8", "#f39a3c"];
  let k = o.offset ?? 0;
  for (let r = 0; r < rows; r++) {
    mesh(G.box(), wood, { p: [0, r * H + 0.1, 0], s: [W, 0.2, 1.4], parent: g, receive: true });
    let x = -W / 2 + 0.3;
    while (x < W / 2 - 1.2) {
      const bw = rand(1.1, 1.7);
      const bh = rand(1.2, 1.8);
      if (x + bw > W / 2 - 0.2) break;
      const c = colors[k % colors.length];
      const b = group(g, { p: [x + bw / 2, r * H + 0.2 + bh / 2, 0] });
      mesh(G.rbox(0.08), mat(c, { roughness: 0.6 }), { s: [bw, bh, 1.1], parent: b, receive: true });
      if (k % 2 === 0) ribbonBox(b, bw, bh, 1.1, c === "#ffd21e" ? "#e5343a" : "#ffd21e", 0.5);
      else {
        const text = labels[k % labels.length];
        const lab = new THREE.Mesh(G.plane(), new THREE.MeshStandardMaterial({ map: labelTexture(text, { w: 256, h: 96, size: 0.5 }), roughness: 0.7 }));
        lab.scale.set(bw * 0.9, bw * 0.34, 1);
        lab.position.set(0, 0, 0.56);
        b.add(lab);
      }
      k++;
      x += bw + 0.15;
    }
  }
  mesh(G.box(), wood, { p: [0, rows * H + 0.1, 0], s: [W, 0.2, 1.4], parent: g });
  if (o.title) {
    const t = new THREE.Mesh(G.plane(), new THREE.MeshStandardMaterial({ map: labelTexture(o.title, { w: 512, h: 128, bg: "#2fa35a", fg: "#fffaf0", border: "#ffd21e" }), roughness: 0.7 }));
    t.scale.set(W * 0.7, W * 0.175, 1);
    t.position.set(0, rows * H + 1.1, 0.1);
    g.add(t);
  }
  return g;
}

// A pile of letter sacks labelled "datasets".
export function buildDatasetPile(parent, label, p, r = 0) {
  const g = group(parent, { p, r: [0, r, 0] });
  const burlap = mat("#c9a26b", { roughness: 0.95 });
  const spots = [[-1.3, 0, 0, 1], [1.2, 0, 0.2, 1.05], [0, 0, -0.9, 0.95], [0, 1.55, -0.2, 0.85]];
  for (const [x, y, z, s] of spots) {
    const sack = group(g, { p: [x, y, z], s });
    mesh(G.sphere(14), burlap, { p: [0, 0.95, 0], s: [1.05, 1.0, 0.95], parent: sack });
    mesh(G.cyl(10), burlap, { p: [0, 1.95, 0], s: [0.35, 0.4, 0.35], parent: sack });
    mesh(G.torus(0.3, Math.PI * 2, 14), mat("#e5343a"), { p: [0, 1.85, 0], s: [0.38, 0.38, 0.38], r: [Math.PI / 2, 0, 0], parent: sack });
    for (let i = 0; i < 3; i++) {
      const env = mesh(G.box(), mat("#fff6e4"), { p: [rand(-0.2, 0.2), 2.2 + i * 0.05, rand(-0.1, 0.1)], s: [0.5, 0.36, 0.03], r: [rand(-0.5, 0.5), rand(-1, 1), rand(-0.4, 0.4)], parent: sack });
      env.castShadow = false;
    }
  }
  const lab = new THREE.Mesh(G.plane(), new THREE.MeshStandardMaterial({ map: labelTexture(label, { w: 512, h: 128, bg: "#fff4dc", border: "#8a5a2b" }), roughness: 0.8 }));
  lab.scale.set(2.4, 0.6, 1);
  lab.position.set(0, 1.0, 1.05);
  lab.rotation.x = -0.1;
  g.add(lab);
  return g;
}

export function buildHubBoard(parent, title, subtitle, picks, p, r = 0) {
  const g = group(parent, { p, r: [0, r, 0] });
  const board = new THREE.Mesh(G.plane(), new THREE.MeshStandardMaterial({ map: hubTexture(title, subtitle, picks), roughness: 0.75, emissive: "#ffffff", emissiveIntensity: 0.08 }));
  board.scale.set(6.4, 4, 1);
  g.add(board);
  // fairy lights along the top
  for (let i = 0; i < 9; i++) {
    const x = -3 + i * 0.75;
    const c = ["#ff5a5a", "#ffd21e", "#5ae08a"][i % 3];
    mesh(G.sphere(8), mat(c, { emissive: c, emissiveIntensity: 1.4 }), { p: [x, 2.1 - Math.sin((i / 8) * Math.PI) * 0.25, 0.1], s: 0.11, parent: g, shadow: false });
  }
  return g;
}

// ---- the machine room: GPUs and the small golden machine, gift-wrapped --------------------------
function fan(parent, p, r) {
  const f = group(parent, { p });
  mesh(G.cyl(20), mat("#2b2f36"), { s: [r, 0.06, r], r: [Math.PI / 2, 0, 0], parent: f, shadow: false });
  const blades = group(f, { p: [0, 0, 0.05] });
  for (let i = 0; i < 7; i++) {
    const b = mesh(G.box(), mat("#5a6270"), { s: [r * 0.85, r * 0.26, 0.02], parent: blades, shadow: false });
    b.geometry = G.box();
    b.position.set(Math.cos((i / 7) * Math.PI * 2) * r * 0.42, Math.sin((i / 7) * Math.PI * 2) * r * 0.42, 0);
    b.rotation.set(0.4, 0, (i / 7) * Math.PI * 2);
  }
  mesh(G.cyl(12), mat("#8a93a3"), { p: [0, 0, 0.08], s: [r * 0.25, 0.05, r * 0.25], r: [Math.PI / 2, 0, 0], parent: f, shadow: false });
  // tinsel around the fan
  mesh(G.torus(0.12, Math.PI * 2, 28), mat("#ffd84a", { metalness: 0.7, roughness: 0.25, emissive: "#a07010", emissiveIntensity: 0.3 }), { p: [0, 0, 0.1], s: r * 1.02, parent: f, shadow: false });
  return blades;
}

// A happy face on a flat front (eyes with a shine, rosy cheeks, a big smile), `size` ≈ face width.
export function flatFace(parent, p, size = 1) {
  const f = group(parent, { p, s: size });
  for (const side of [-1, 1]) {
    const e = group(f, { p: [side * 0.26, 0.12, 0] });
    mesh(G.sphere(12), mat("#1d1d2b"), { s: [0.1, 0.13, 0.05], parent: e, shadow: false });
    mesh(G.sphere(8), mat("#ffffff", { basic: true }), { p: [0.035, 0.05, 0.04], s: 0.035, parent: e, shadow: false });
    mesh(G.sphere(10), mat("#ff8f8f", { roughness: 0.8 }), { p: [side * 0.42, -0.06, 0], s: [0.1, 0.06, 0.02], parent: f, shadow: false });
  }
  mesh(G.torus(0.22, Math.PI, 16), mat("#1d1d2b"), { p: [0, -0.02, 0], s: [0.2, 0.17, 0.06], r: [0, 0, Math.PI], parent: f, shadow: false });
  return f;
}

export function buildGpu(parent, p, r = 0) {
  const g = group(parent, { p, r: [0, r, 0] });
  mesh(G.rbox(0.06), mat("#3a3f48", { metalness: 0.3, roughness: 0.4 }), { s: [3.2, 1.1, 0.6], parent: g });
  mesh(G.box(), mat("#6cd18a", { emissive: "#2fa35a", emissiveIntensity: 0.9 }), { p: [0, 0.57, 0.15], s: [2.8, 0.05, 0.05], parent: g, shadow: false });
  const blades = [-0.8, 0.8].map((x) => fan(g, [x, 0, 0.31], 0.45));
  // red ribbons and a bow
  const red = mat("#e5343a", { roughness: 0.45 });
  mesh(G.box(), red, { p: [0, 0, 0], s: [0.18, 1.16, 0.66], parent: g });
  mesh(G.box(), red, { p: [0, 0, 0], s: [3.26, 0.16, 0.66], parent: g });
  bow("#e5343a", 0.9, g, [0, 0.72, 0.05]);
  // a friendly face between the fans, and green tinsel along the top
  const plate = mesh(G.rbox(0.2), mat("#fff3d6", { roughness: 0.6 }), { p: [0, 0.18, 0.34], s: [0.62, 0.5, 0.05], parent: g, shadow: false });
  void plate;
  flatFace(g, [0, 0.18, 0.37], 0.62);
  mesh(G.torus(0.2, Math.PI * 2, 10), mat("#3fd06a", { metalness: 0.5, roughness: 0.3, emissive: "#0f6a30", emissiveIntensity: 0.4 }), { p: [0, 0.62, 0.25], s: [1.55, 0.12, 0.12], r: [0, Math.PI / 2, 0], parent: g, shadow: false });
  return { group: g, blades };
}

export function buildSpark(parent, p, r = 0) {
  const g = group(parent, { p, r: [0, r, 0] });
  const goldBody = new THREE.MeshStandardMaterial({ color: "#f3c54e", metalness: 0.75, roughness: 0.28 });
  mesh(G.rbox(0.12), goldBody, { s: [1.5, 0.55, 1.5], parent: g });
  const front = new THREE.Mesh(G.plane(), new THREE.MeshStandardMaterial({ map: grilleTexture(), metalness: 0.6, roughness: 0.35 }));
  front.scale.set(1.36, 0.42, 1);
  front.position.set(0, 0, 0.76);
  g.add(front);
  const led = mesh(G.sphere(8), mat("#7dffb0", { emissive: "#3fe080", emissiveIntensity: 2 }), { p: [0.55, -0.12, 0.78], s: 0.045, parent: g, shadow: false });
  ribbonBox(g, 1.5, 0.55, 1.5, "#e5343a", 0.8);
  flatFace(g, [-0.36, 0.02, 0.79], 0.5);
  // two small bows on the front corners, like a present
  bow("#e5343a", 0.35, g, [0.62, 0.3, 0.72]);
  bow("#2fa35a", 0.3, g, [-0.66, 0.3, 0.72]);
  return { group: g, led };
}

// ---- baubles and garlands ----------------------------------------------------------------------
export function buildBaubles(parent, spots) {
  // spots: [x, y, z, colorIndex, size]
  const colors = ["#e5343a", "#2fa35a", "#ffc21e"];
  const out = [];
  colors.forEach((c, ci) => {
    const list = spots.filter((s) => s[3] === ci);
    if (!list.length) return;
    const m = new THREE.InstancedMesh(G.sphere(16), new THREE.MeshStandardMaterial({ map: baubleTexture(c), roughness: 0.25, metalness: 0.15 }), list.length);
    const caps = new THREE.InstancedMesh(G.cyl(10), gold(), list.length);
    const strings = new THREE.InstancedMesh(G.cyl(4), mat("#e8d7b0"), list.length);
    const d = new THREE.Object3D();
    list.forEach(([x, y, z, , s, yaw], i) => {
      d.position.set(x, y, z);
      d.rotation.set(0, yaw ?? 0, 0);
      d.scale.setScalar(s);
      d.updateMatrix();
      m.setMatrixAt(i, d.matrix);
      d.position.set(x, y + s * 1.02, z);
      d.scale.set(s * 0.3, s * 0.25, s * 0.3);
      d.updateMatrix();
      caps.setMatrixAt(i, d.matrix);
      const len = 20 - (y + s);
      d.position.set(x, y + s + len / 2, z);
      d.scale.set(0.03, len, 0.03);
      d.updateMatrix();
      strings.setMatrixAt(i, d.matrix);
    });
    m.castShadow = true;
    parent.add(m, caps, strings);
    out.push(m);
  });
  return out;
}

export function buildGarland(parent, a, b, sag = 1.2, lights = 14) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
  const mid = A.clone().lerp(B, 0.5);
  mid.y -= sag;
  const curve = new THREE.QuadraticBezierCurve3(A, mid, B);
  const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 30, 0.22, 7), mat("#1f7a43", { roughness: 0.9, flatShading: true }));
  parent.add(tube);
  const bulbs = new THREE.InstancedMesh(G.sphere(8), new THREE.MeshStandardMaterial({ color: "#ffffff", emissive: "#ffffff", emissiveIntensity: 1.3, roughness: 0.3 }), lights);
  const d = new THREE.Object3D();
  const cols = ["#ff5050", "#ffd21e", "#5ae08a", "#7ab8ff"];
  for (let i = 0; i < lights; i++) {
    const p = curve.getPoint((i + 0.5) / lights);
    d.position.set(p.x, p.y - 0.25, p.z);
    d.scale.setScalar(0.13);
    d.updateMatrix();
    bulbs.setMatrixAt(i, d.matrix);
    bulbs.setColorAt(i, new THREE.Color(cols[i % cols.length]));
  }
  parent.add(bulbs);
  return { tube, bulbs };
}

// ---- toys (the machine's output) ----------------------------------------------------------------
export function buildToy(id) {
  const g = new THREE.Group();
  g.name = `toy:${id}`;
  const red = mat("#e5343a"), green = mat("#2fa35a"), yellow = mat("#ffd21e"), dark = mat("#3a3a40");
  const wheel = (p) => mesh(G.cyl(14), yellow, { p, s: [0.18, 0.1, 0.18], r: [0, 0, Math.PI / 2], parent: g });
  const teddy = () => {
    const brown = mat("#c8884c"), dk = mat("#a86a35"), muzzle = mat("#f1d3a8");
    mesh(G.sphere(16), brown, { p: [0, 0.32, 0], s: [0.3, 0.32, 0.26], parent: g });
    const head = group(g, { p: [0, 0.78, 0.02] });
    mesh(G.sphere(16), brown, { s: 0.25, parent: head });
    for (const s of [-1, 1]) mesh(G.sphere(10), dk, { p: [s * 0.19, 0.18, 0], s: 0.09, parent: head });
    mesh(G.sphere(10), muzzle, { p: [0, -0.06, 0.2], s: [0.11, 0.08, 0.07], parent: head });
    mesh(G.sphere(6), black(), { p: [0, -0.03, 0.27], s: 0.03, parent: head });
    addFace(head, 0.25, { eyeY: 0.22, spread: 0.33, smileY: -0.38, smile: 0.18, cheeks: false });
    for (const s of [-1, 1]) {
      mesh(G.sphere(10), brown, { p: [s * 0.28, 0.42, 0.05], s: [0.09, 0.15, 0.09], r: [0, 0, s * 0.6], parent: g });
      mesh(G.sphere(10), brown, { p: [s * 0.15, 0.06, 0.12], s: [0.1, 0.08, 0.14], parent: g });
    }
    mesh(G.torus(0.3, Math.PI * 2, 14), red, { p: [0, 0.58, 0], s: [0.17, 0.17, 0.2], r: [Math.PI / 2, 0, 0], parent: g });
    return head;
  };
  switch (id) {
    case "train":
      mesh(G.rbox(0.1), red, { p: [-0.1, 0.3, 0], s: [0.8, 0.3, 0.45], parent: g });
      mesh(G.rbox(0.1), green, { p: [0.25, 0.58, 0], s: [0.35, 0.5, 0.45], parent: g });
      mesh(G.cyl(12), dark, { p: [-0.35, 0.6, 0], s: [0.08, 0.3, 0.08], parent: g });
      for (const x of [-0.35, 0, 0.3]) for (const z of [-0.25, 0.25]) wheel([x, 0.15, z]);
      break;
    case "teddy":
      teddy();
      break;
    case "teddy_with_propeller": {
      const head = teddy();
      mesh(G.cyl(8), dark, { p: [0, 0.3, 0], s: [0.02, 0.12, 0.02], parent: head });
      const prop = group(head, { p: [0, 0.37, 0], name: "propeller" });
      mesh(G.box(), red, { p: [0.2, 0, 0], s: [0.4, 0.02, 0.08], parent: prop });
      mesh(G.box(), yellow, { p: [-0.2, 0, 0], s: [0.4, 0.02, 0.08], parent: prop });
      g.userData.spin = prop;
      break;
    }
    case "robot": {
      const grey = mat("#8fa8bd", { metalness: 0.3, roughness: 0.4 });
      mesh(G.rbox(0.1), grey, { p: [0, 0.38, 0], s: [0.5, 0.5, 0.36], parent: g });
      const head = group(g, { p: [0, 0.82, 0] });
      mesh(G.rbox(0.1), mat("#b4c8d8", { metalness: 0.2, roughness: 0.4 }), { s: [0.42, 0.34, 0.34], parent: head });
      for (const s of [-1, 1]) mesh(G.sphere(10), mat("#ffd21e", { emissive: "#ffb000", emissiveIntensity: 0.8 }), { p: [s * 0.1, 0.03, 0.17], s: 0.055, parent: head });
      mesh(G.torus(0.25, Math.PI, 12), black(), { p: [0, -0.07, 0.17], s: 0.07, r: [0, 0, Math.PI], parent: head });
      mesh(G.cyl(8), dark, { p: [0, 0.24, 0], s: [0.02, 0.15, 0.02], parent: head });
      mesh(G.sphere(8), red, { p: [0, 0.33, 0], s: 0.05, parent: head });
      mesh(G.box(), red, { p: [0, 0.4, 0.19], s: [0.2, 0.12, 0.02], parent: g });
      for (const s of [-1, 1]) {
        mesh(G.capsule(0.6), grey, { p: [s * 0.32, 0.4, 0], s: 0.06, r: [0, 0, s * 0.3], parent: g });
        mesh(G.cyl(10), dark, { p: [s * 0.12, 0.06, 0], s: [0.08, 0.14, 0.08], parent: g });
      }
      break;
    }
    case "rocket": {
      const body = mat("#f4f1ea");
      mesh(G.cyl(16), body, { p: [0, 0.45, 0], s: [0.18, 0.6, 0.18], parent: g });
      mesh(G.cone(16), red, { p: [0, 0.9, 0], s: [0.18, 0.32, 0.18], parent: g });
      mesh(G.sphere(12), mat("#5ab4e5", { roughness: 0.2 }), { p: [0, 0.55, 0.16], s: [0.07, 0.07, 0.04], parent: g });
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        mesh(G.box(), red, { p: [Math.cos(a) * 0.2, 0.2, Math.sin(a) * 0.2], s: [0.16, 0.24, 0.03], r: [0, -a, 0], parent: g });
      }
      mesh(G.cone(12), mat("#ffb21e", { emissive: "#ff7a00", emissiveIntensity: 0.8 }), { p: [0, 0.08, 0], s: [0.12, 0.2, 0.12], r: [Math.PI, 0, 0], parent: g, shadow: false });
      break;
    }
    case "drum":
      mesh(G.cyl(20), red, { p: [0, 0.3, 0], s: [0.38, 0.42, 0.38], parent: g });
      mesh(G.cyl(20), mat("#fff3dc"), { p: [0, 0.52, 0], s: [0.37, 0.03, 0.37], parent: g });
      for (const y of [0.1, 0.5]) mesh(G.torus(0.12, Math.PI * 2, 24), yellow, { p: [0, y, 0], s: 0.38, r: [Math.PI / 2, 0, 0], parent: g });
      for (const s of [-1, 1]) {
        mesh(G.cyl(6), mat("#c8884c"), { p: [s * 0.15, 0.66, 0.05], s: [0.02, 0.4, 0.02], r: [0.3, 0, s * 0.9], parent: g });
        mesh(G.sphere(8), mat("#fff3dc"), { p: [s * 0.32, 0.78, 0.1], s: 0.045, parent: g });
      }
      break;
    case "kite": {
      const sh = new THREE.Shape();
      sh.moveTo(0, 0.5);
      sh.lineTo(0.32, 0.1);
      sh.lineTo(0, -0.4);
      sh.lineTo(-0.32, 0.1);
      sh.closePath();
      mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.04, bevelEnabled: false }), green, { p: [0, 0.75, 0], parent: g });
      mesh(G.box(), yellow, { p: [0, 0.8, 0.045], s: [0.03, 0.9, 0.01], parent: g });
      mesh(G.box(), yellow, { p: [0, 0.85, 0.045], s: [0.64, 0.03, 0.01], parent: g });
      for (let i = 0; i < 4; i++) mesh(G.sphere(8), i % 2 ? red : yellow, { p: [Math.sin(i) * 0.08, 0.28 - i * 0.1, 0.02], s: 0.045, parent: g });
      break;
    }
    case "car":
      mesh(G.rbox(0.12), red, { p: [0, 0.26, 0], s: [0.9, 0.26, 0.48], parent: g });
      mesh(G.rbox(0.12), red, { p: [-0.05, 0.46, 0], s: [0.46, 0.24, 0.44], parent: g });
      mesh(G.box(), mat("#bfe4ff", { roughness: 0.15 }), { p: [0.15, 0.46, 0], s: [0.06, 0.16, 0.38], parent: g });
      for (const x of [-0.28, 0.28]) for (const z of [-0.25, 0.25]) mesh(G.cyl(14), dark, { p: [x, 0.13, z], s: [0.13, 0.08, 0.13], r: [Math.PI / 2, 0, 0], parent: g });
      break;
    case "doll": {
      mesh(G.cone(16), red, { p: [0, 0.3, 0], s: [0.3, 0.6, 0.3], parent: g });
      const head = group(g, { p: [0, 0.76, 0] });
      mesh(G.sphere(14), mat("#f6d3b0"), { s: 0.18, parent: head });
      mesh(G.sphere(14, 0.5), yellow, { p: [0, 0.04, -0.02], s: [0.2, 0.18, 0.2], parent: head });
      addFace(head, 0.18, { eyeY: 0.0, smileY: -0.35 });
      mesh(G.sphere(8), yellow, { p: [-0.18, -0.05, -0.02], s: [0.06, 0.12, 0.06], parent: head });
      mesh(G.sphere(8), yellow, { p: [0.18, -0.05, -0.02], s: [0.06, 0.12, 0.06], parent: head });
      break;
    }
    case "giant_rubber_duck": {
      mesh(G.sphere(18), yellow, { p: [0, 0.34, 0], s: [0.44, 0.34, 0.36], parent: g });
      const head = group(g, { p: [0.22, 0.78, 0] });
      mesh(G.sphere(16), yellow, { s: 0.24, parent: head });
      mesh(G.sphere(12), mat("#ff8a1e"), { p: [0.22, -0.03, 0], s: [0.14, 0.05, 0.12], parent: head });
      for (const s of [-1, 1]) mesh(G.sphere(8), black(), { p: [0.13, 0.08, s * 0.14], s: 0.035, parent: head });
      mesh(G.sphere(10), yellow, { p: [-0.4, 0.5, 0], s: [0.12, 0.08, 0.1], r: [0, 0, 0.6], parent: g });
      g.scale.setScalar(1.5);
      break;
    }
    case "sock_with_wheels":
      mesh(G.capsule(1.2), green, { p: [-0.12, 0.6, 0], s: 0.17, parent: g });
      mesh(G.capsule(1), green, { p: [0.08, 0.27, 0], s: 0.17, r: [0, 0, Math.PI / 2], parent: g });
      mesh(G.cyl(14), mat("#fff3dc"), { p: [-0.12, 0.98, 0], s: [0.18, 0.12, 0.18], parent: g });
      for (const x of [-0.12, 0.3]) for (const z of [-0.18, 0.18]) mesh(G.cyl(12), dark, { p: [x, 0.1, z], s: [0.1, 0.06, 0.1], r: [Math.PI / 2, 0, 0], parent: g });
      break;
    case "square_ball":
      mesh(G.rbox(0.18), red, { p: [0, 0.35, 0], s: 0.6, parent: g });
      mesh(G.box(), mat("#fff3dc"), { p: [0, 0.35, 0], s: [0.62, 0.08, 0.62], parent: g });
      mesh(G.box(), mat("#fff3dc"), { p: [0, 0.35, 0], s: [0.08, 0.62, 0.62], parent: g });
      break;
    default:
      mesh(G.rbox(0.1), red, { p: [0, 0.3, 0], s: 0.6, parent: g });
      ribbonBox(group(g, { p: [0, 0.3, 0] }), 0.6, 0.6, 0.6, "#ffd21e", 0.5);
  }
  g.traverse((o) => {
    if (o.isMesh) o.castShadow = true;
  });
  return g;
}

// ---- presents -----------------------------------------------------------------------------------
const PRESENT_COLORS = ["#5ab4e5", "#ff8fc8", "#9b6be0", "#f39a3c", "#3fc1b0"];
export function buildPresent(size, i = 0, dotsTex) {
  const s = [0.62, 0.86, 1.1][Math.max(0, Math.min(2, size - 1))];
  const color = PRESENT_COLORS[i % PRESENT_COLORS.length];
  const g = new THREE.Group();
  const side = mat(color, { roughness: 0.55 });
  const front = dotsTex ? new THREE.MeshStandardMaterial({ map: dotsTex(size, color), roughness: 0.55 }) : side;
  mesh(G.box(), [side, side, side, side, front, front], { s, parent: g });
  ribbonBox(g, s, s, s, "#fff3c4", s * 0.8);
  g.userData.size = s;
  return g;
}

export function buildWrappedBox(pick, s = 0.6) {
  const g = new THREE.Group();
  const m = new THREE.MeshStandardMaterial({ map: paperTexture(pick), roughness: 0.5 });
  mesh(G.box(), m, { s, parent: g });
  ribbonBox(g, s, s, s, "#fff3c4", s * 0.7);
  return g;
}

// ---- the sleigh -----------------------------------------------------------------------------------
export function buildSleigh(picks) {
  const root = new THREE.Group();
  root.name = "sleigh";
  const tilt = group(root, { name: "tilt" });
  const red = mat("#d42a35", { roughness: 0.45 });
  const goldM = gold();
  // runners
  for (const s of [-1, 1]) {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(s * 1.45, 0.15, 2.6),
      new THREE.Vector3(s * 1.45, 0.1, 1),
      new THREE.Vector3(s * 1.45, 0.1, -2),
      new THREE.Vector3(s * 1.45, 0.35, -3.1),
      new THREE.Vector3(s * 1.45, 1.0, -3.4),
      new THREE.Vector3(s * 1.45, 1.4, -2.9),
    ]);
    mesh(new THREE.TubeGeometry(curve, 40, 0.11, 8), goldM, { parent: tilt });
    for (const z of [-1.6, 0.2, 1.8]) mesh(G.cyl(8), goldM, { p: [s * 1.45, 0.45, z], s: [0.07, 0.7, 0.07], parent: tilt });
  }
  // body
  mesh(G.rbox(0.18), red, { p: [0, 1.15, 0], s: [3.2, 0.8, 4.6], parent: tilt, receive: true });
  for (const s of [-1, 1]) mesh(G.rbox(0.12), red, { p: [s * 1.55, 1.8, -0.2], s: [0.22, 0.9, 4.0], parent: tilt });
  mesh(G.rbox(0.16), red, { p: [0, 1.75, 2.2], s: [3.2, 0.9, 0.3], parent: tilt });
  mesh(G.rbox(0.2), red, { p: [0, 2.0, -2.35], s: [3.2, 1.3, 0.3], r: [0.25, 0, 0], parent: tilt });
  // gold trims
  mesh(G.cyl(10), goldM, { p: [0, 2.22, 2.2], s: [0.1, 3.3, 0.1], r: [0, 0, Math.PI / 2], parent: tilt });
  mesh(G.cyl(10), goldM, { p: [0, 2.68, -2.55], s: [0.1, 3.3, 0.1], r: [0, 0, Math.PI / 2], parent: tilt });
  for (const s of [-1, 1]) mesh(G.cyl(10), goldM, { p: [s * 1.62, 2.26, -0.2], s: [0.08, 4.0, 0.08], r: [Math.PI / 2, 0, 0], parent: tilt });
  // the inside floor (wood)
  mesh(G.box(), mat("#b87a45"), { p: [0, 1.56, 0], s: [2.9, 0.05, 4.2], parent: tilt, receive: true, shadow: false });
  // flags: left = the first pick (red), right = the last (yellow)
  const flags = [];
  [["left", picks[0]], ["right", picks[picks.length - 1]]].forEach(([side, pick]) => {
    if (!pick) return;
    const s = side === "left" ? -1 : 1;
    const f = group(tilt, { p: [s * 1.6, 2.3, 2.3], name: `flag:${side}` });
    mesh(G.cyl(8), goldM, { p: [0, 1.0, 0], s: [0.06, 2.0, 0.06], parent: f });
    const cloth = group(f, { p: [0, 1.6, 0] });
    mesh(G.circle(32), mat(pick.color, { side: THREE.DoubleSide }), { s: 1.35, parent: cloth, p: [0, 0, 0.02] });
    badge(pick, 0.95, cloth, [0, 0, 0.06]);
    f.userData.pick = pick.id;
    flags.push(f);
  });
  // the balance level: a smiling bubble at the back
  const level = group(tilt, { p: [0, 1.75, 2.4] });
  mesh(G.rbox(0.15), mat("#fff6e0"), { s: [1.3, 0.42, 0.12], parent: level });
  const bubble = mesh(G.sphere(12), mat("#7fe08e", { emissive: "#2fa35a", emissiveIntensity: 0.5 }), { p: [0, 0, 0.08], s: [0.16, 0.16, 0.06], parent: level, shadow: false });
  // load slots
  const slots = { left: [], right: [] };
  for (const [side, s] of [["left", -1], ["right", 1]])
    for (const z of [1.35, 0.25])
      for (const x of [0.5, 1.1]) slots[side].push({ x: s * x, z, h: 1.6, items: [] });
  return { group: root, tilt, flags, slots, bubble, level };
}

// A reindeer: brown, round, antlers, scarf.
export function buildReindeer(o = {}) {
  const g = new THREE.Group();
  const brown = mat(o.color ?? "#a0643a"), light = mat("#e8cfa8"), dark = mat("#5c3a20");
  const body = group(g, { p: [0, 1.25, 0], name: "body" });
  mesh(G.capsule(1.1), brown, { s: [0.5, 0.5, 0.5], r: [Math.PI / 2, 0, 0], parent: body });
  mesh(G.sphere(12), light, { p: [0, -0.15, 0.2], s: [0.38, 0.3, 0.6], parent: body });
  const legs = [];
  for (const x of [-0.25, 0.25])
    for (const z of [-0.45, 0.45]) {
      const leg = group(g, { p: [x, 1.0, z] });
      mesh(G.cyl(8), brown, { p: [0, -0.45, 0], s: [0.1, 0.9, 0.1], parent: leg });
      mesh(G.cyl(8), dark, { p: [0, -0.92, 0], s: [0.12, 0.12, 0.12], parent: leg });
      legs.push(leg);
    }
  const neck = group(g, { p: [0, 1.5, 0.6] });
  mesh(G.cyl(10), brown, { p: [0, 0.3, 0.05], s: [0.2, 0.6, 0.2], r: [0.35, 0, 0], parent: neck });
  const head = group(neck, { p: [0, 0.72, 0.2], name: "head" });
  mesh(G.sphere(16), brown, { s: [0.34, 0.32, 0.36], parent: head });
  mesh(G.sphere(12), light, { p: [0, -0.1, 0.3], s: [0.22, 0.17, 0.2], parent: head });
  mesh(G.sphere(10), o.nose ?? dark, { p: [0, -0.04, 0.48], s: 0.08, parent: head });
  const face = addFace(head, 0.34, { eyeY: 0.25, spread: 0.42, smileY: -0.45, smile: 0.18, cheeks: true });
  for (const s of [-1, 1]) {
    mesh(G.sphere(8), brown, { p: [s * 0.32, 0.18, -0.05], s: [0.16, 0.07, 0.08], r: [0, 0, s * 0.5], parent: head });
    const antler = group(head, { p: [s * 0.15, 0.3, -0.05], r: [0, 0, -s * 0.35] });
    const am = mat("#d9b27c");
    mesh(G.cyl(6), am, { p: [0, 0.3, 0], s: [0.04, 0.6, 0.04], parent: antler });
    mesh(G.cyl(6), am, { p: [s * 0.12, 0.42, 0], s: [0.035, 0.3, 0.035], r: [0, 0, -s * 0.9], parent: antler });
    mesh(G.cyl(6), am, { p: [-s * 0.08, 0.5, 0], s: [0.03, 0.25, 0.03], r: [0, 0, s * 0.8], parent: antler });
  }
  mesh(G.torus(0.35, Math.PI * 2, 16), mat(o.scarf ?? "#e5343a"), { p: [0, 0.1, 0.05], s: [0.24, 0.24, 0.3], r: [Math.PI / 2 - 0.35, 0, 0], parent: neck });
  mesh(G.sphere(8), light, { p: [0, 1.45, -0.62], s: 0.12, parent: g });
  g.traverse((m) => {
    if (m.isMesh) m.castShadow = true;
  });
  return { group: g, head, neck, legs, body, eyes: face.eyes };
}

// A house for the flight: walls, a snowy roof, lit windows, a big chimney in the pick colour.
export function buildHouse(pick) {
  const g = new THREE.Group();
  const walls = mat(["#f1d8b0", "#d9a77a", "#e9c9a0"][Math.floor(Math.random() * 3)]);
  mesh(G.box(), walls, { p: [0, 2, 0], s: [5, 4, 4], parent: g, receive: true });
  const roofShape = new THREE.Shape();
  roofShape.moveTo(-3, 0);
  roofShape.lineTo(0, 2.6);
  roofShape.lineTo(3, 0);
  roofShape.closePath();
  const roof = new THREE.ExtrudeGeometry(roofShape, { depth: 4.6, bevelEnabled: false });
  roof.translate(0, 0, -2.3);
  mesh(roof, mat("#b0453a"), { p: [0, 4, 0], parent: g });
  const snowRoof = new THREE.ExtrudeGeometry(roofShape, { depth: 4.8, bevelEnabled: false });
  snowRoof.translate(0, 0, -2.4);
  mesh(snowRoof, mat("#f6faff", { roughness: 0.95 }), { p: [0, 4.25, 0], s: [1.02, 1.0, 1], parent: g, shadow: false });
  const winOn = mat("#ffd27a", { emissive: "#ffae3a", emissiveIntensity: 0 });
  const windows = [];
  for (const x of [-1.4, 1.4]) {
    const w = mesh(G.box(), winOn.clone(), { p: [x, 2.2, 2.02], s: [1.0, 1.1, 0.06], parent: g, shadow: false });
    windows.push(w);
    mesh(G.box(), mat("#6b3d1e"), { p: [x, 2.2, 2.06], s: [1.08, 0.08, 0.05], parent: g, shadow: false });
  }
  mesh(G.box(), mat("#7a3e22"), { p: [0, 1.0, 2.03], s: [1.0, 2.0, 0.06], parent: g, shadow: false });
  const wreath = mesh(G.torus(0.35, Math.PI * 2, 14), mat("#1f7a43"), { p: [0, 1.6, 2.1], s: 0.3, parent: g, shadow: false });
  void wreath;
  // the chimney
  const chimney = group(g, { p: [1.3, 5.6, 0], name: "chimney" });
  mesh(G.box(), mat(pick.color, { roughness: 0.5 }), { p: [0, 0.6, 0], s: [1.7, 3.0, 1.7], parent: chimney });
  mesh(G.box(), mat("#f6faff"), { p: [0, 2.2, 0], s: [2.0, 0.35, 2.0], parent: chimney, shadow: false });
  mesh(G.box(), mat("#2a1a14", { roughness: 1 }), { p: [0, 2.38, 0], s: [1.3, 0.05, 1.3], parent: chimney, shadow: false });
  badge(pick, 1.35, chimney, [0, 0.6, 0.87]);
  // the same seal, big, floating over the chimney and tilted up to the sleigh: easy to read from the sky
  const sky = badge(pick, 2.4, chimney, [0, 4.3, 0.4], [-0.75, 0, 0]);
  sky.name = "sky-seal";
  const top = badge(pick, 1.1, chimney, [0, 2.42, 0], [-Math.PI / 2, 0, 0]);
  void top;
  chimney.userData.pick = pick.id;
  g.traverse((m) => {
    if (m.isMesh && m.castShadow !== false) m.castShadow = true;
  });
  return { group: g, chimney, windows };
}

export function buildDecoHouse() {
  const g = new THREE.Group();
  mesh(G.box(), mat(["#f1d8b0", "#d9a77a", "#c9d6e6"][Math.floor(Math.random() * 3)]), { p: [0, 1.5, 0], s: [3.4, 3, 3], parent: g, shadow: false });
  const roofShape = new THREE.Shape();
  roofShape.moveTo(-2.1, 0);
  roofShape.lineTo(0, 1.8);
  roofShape.lineTo(2.1, 0);
  roofShape.closePath();
  const roof = new THREE.ExtrudeGeometry(roofShape, { depth: 3.4, bevelEnabled: false });
  roof.translate(0, 0, -1.7);
  mesh(roof, mat("#f6faff", { roughness: 0.95 }), { p: [0, 3, 0], parent: g, shadow: false });
  for (const x of [-0.8, 0.8]) mesh(G.box(), mat("#ffd27a", { emissive: "#ffae3a", emissiveIntensity: 1.2 }), { p: [x, 1.6, 1.52], s: [0.7, 0.8, 0.05], parent: g, shadow: false });
  return g;
}
