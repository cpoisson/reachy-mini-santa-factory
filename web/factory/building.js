// Santa's factory-house: a cosy half-timbered workshop in the snow. Brick below, warm plaster and
// dark timbers above, a steep roof under a deep, rounded blanket of snow with icicles, warm
// mullioned windows, an arched double door with a wreath, two chimneys that smoke, string lights,
// a clock in the gable with brass gears beside it, a boiler with brass pipes and a little conveyor
// hatch where presents come out. Inside: one long workshop hall (wood floor, red runner, green
// walls above dark panelling, timber posts, rafters, pendant lamps, night windows).
//
// The inside is the volume of BOX (world.js): the workshops stand along its walls. The back half
// of the roof is two hatches that fold open for the take-off (setRoof).

import * as THREE from "three";
import { mat, mesh, group, G, batch, roundedBox } from "./mats.js";
import { BOX } from "./world.js";
import {
  plasterTexture, brickTexture, planksTexture, interiorWallTexture, warmWindowTexture, nightWindowTexture,
  rugTexture, clockFaceTexture, glowTexture, canvasTexture,
} from "./textures.js";
import { buildGarlands, buildBunting, buildBanner, buildElfOfTheMonth } from "./hall-decor.js";
import { buildCalendar, calendarLabels } from "./calendar.js";

export const HOUSE = { wall: 15, ridge: 29, out: BOX.hw + 0.8, eave: BOX.hw + 1.8, split: -12, front: BOX.front, back: BOX.back };
export const DOOR = { hw: 3.6, rise: 5.6 };
// the big arched doorway at the back of the sleigh hall, open on the night: the sleigh leaves by it
export const BACKDOOR = { hw: 6.2, rise: 5.2 };
const SLOPE = (HOUSE.ridge - HOUSE.wall) / HOUSE.out; // rise per unit of x
const EAVE_Y = HOUSE.wall - (HOUSE.eave - HOUSE.out) * SLOPE;
const ROOF_L = Math.hypot(HOUSE.eave, HOUSE.ridge - EAVE_Y);
const ROOF_A = Math.atan2(HOUSE.ridge - EAVE_Y, HOUSE.eave);
const ROOF_T = 0.7; // roof thickness
const OVER = 1.6; // roof overhang at the front and the back

// ---- palette ----------------------------------------------------------------------------------
const C = {
  timber: "#4a2c1d",
  timberLight: "#6b4129",
  stone: "#cdbb98",
  snow: "#f3f7ff",
  ice: "#d6ecff",
  green: "#2c6248",
  red: "#a3242c",
  gold: "#d9a441",
  brass: "#c9973f",
};

// A box whose UVs are in world units / `unit`, so a texture keeps its scale on any size.
function sizedBox(w, h, d, unit = 4) {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let i = 0; i < uv.count; i++) {
    const [a, b] = dims[Math.floor(i / 4)];
    uv.setXY(i, (uv.getX(i) * a) / unit, (uv.getY(i) * b) / unit);
  }
  return g;
}

function uvByWorld(geo, unit = 4, axes = ["x", "y"]) {
  const uv = geo.attributes.uv, p = geo.attributes.position;
  const get = { x: (i) => p.getX(i), y: (i) => p.getY(i), z: (i) => p.getZ(i) };
  for (let i = 0; i < uv.count; i++) uv.setXY(i, get[axes[0]](i) / unit, get[axes[1]](i) / unit);
  uv.needsUpdate = true;
  return geo;
}

function gableShape(door) {
  const X = HOUSE.out;
  const s = new THREE.Shape();
  s.moveTo(-X, 0);
  if (door) {
    s.lineTo(-door.hw, 0);
    s.lineTo(-door.hw, door.rise);
    s.absarc(0, door.rise, door.hw, Math.PI, 0, true);
    s.lineTo(door.hw, 0);
  }
  s.lineTo(X, 0);
  s.lineTo(X, HOUSE.wall);
  s.lineTo(0, HOUSE.ridge);
  s.lineTo(-X, HOUSE.wall);
  s.closePath();
  return s;
}

const tex = (t, rx = 1, ry = 1) => {
  const c = t.clone();
  c.wrapS = c.wrapT = THREE.RepeatWrapping;
  c.repeat.set(rx, ry);
  c.needsUpdate = true;
  return c;
};

// A soft cloud for the chimney smoke.
function smokeTexture() {
  return canvasTexture(64, 64, (g, w) => {
    const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    r.addColorStop(0, "rgba(255,255,255,0.9)");
    r.addColorStop(0.5, "rgba(255,255,255,0.45)");
    r.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = r;
    g.fillRect(0, 0, w, w);
  });
}

export function buildFactoryHouse(scene, { T = (k, d) => d } = {}) {
  const root = group(scene, { name: "factory-house" });
  const outside = group(root, { name: "house-outside" });
  const inside = group(root, { name: "house-inside" });

  const plaster = new THREE.MeshStandardMaterial({ map: tex(plasterTexture("#ecd2a2"), 1, 1), roughness: 0.92 });
  const brick = new THREE.MeshStandardMaterial({ map: tex(brickTexture([1, 1])), roughness: 0.9 });
  const timber = new THREE.MeshStandardMaterial({ map: tex(planksTexture(C.timber, [1, 1], "h", 3)), roughness: 0.8 });
  const timberIn = new THREE.MeshStandardMaterial({ map: tex(planksTexture("#5a3826", [1, 1], "h", 3)), roughness: 0.82 });
  const stone = mat(C.stone, { roughness: 0.85 });
  const snowM = mat(C.snow, { roughness: 0.82 });
  const iceM = mat(C.ice, { roughness: 0.12, metalness: 0.0, emissive: "#9cc8ff", emissiveIntensity: 0.25, transparent: true, opacity: 0.85 });
  const brass = mat(C.brass, { metalness: 0.75, roughness: 0.32 });
  const ironM = mat("#2b2522", { metalness: 0.4, roughness: 0.5 });
  const greenM = mat(C.green, { roughness: 0.65 });

  const B = batch(); // outside, static
  const I = batch(); // inside, static

  // ---- walls ---------------------------------------------------------------------------------------
  const depth = 0.8;
  const fg = uvByWorld(new THREE.ExtrudeGeometry(gableShape(DOOR), { depth, bevelEnabled: false, curveSegments: 24 }), 7);
  mesh(fg, plaster, { p: [0, 0, BOX.front - depth], shadow: false, receive: true, parent: outside });
  const bg = uvByWorld(new THREE.ExtrudeGeometry(gableShape(BACKDOOR), { depth, bevelEnabled: false, curveSegments: 24 }), 7);
  mesh(bg, plaster, { p: [0, 0, BOX.back - depth], shadow: false, receive: true, parent: outside });
  const L = BOX.front - BOX.back;
  const mid = (BOX.front + BOX.back) / 2;
  for (const s of [-1, 1]) B.add(sizedBox(depth, HOUSE.wall, L, 7), plaster, { p: [s * (BOX.hw + depth / 2), HOUSE.wall / 2, mid] });

  // brick base all round, cut for the door
  const BH = 3.0;
  const front = BOX.front + 0.12;
  for (const s of [-1, 1]) {
    const w = HOUSE.out - DOOR.hw - 0.9;
    B.add(sizedBox(w, BH, 0.3, 3), brick, { p: [s * (DOOR.hw + 0.9 + w / 2), BH / 2, front] });
    B.add(sizedBox(0.3, BH, L + 0.6, 3), brick, { p: [s * (HOUSE.out + 0.12), BH / 2, mid] });
  }
  for (const s of [-1, 1]) {
    const w = HOUSE.out + 0.3 - BACKDOOR.hw - 0.6;
    B.add(sizedBox(w, BH, 0.3, 3), brick, { p: [s * (BACKDOOR.hw + 0.6 + w / 2), BH / 2, BOX.back - depth - 0.12] });
  }

  // timber framing on the front: sill, floor beam, wall plate, posts, braces
  const TZ = BOX.front + 0.16;
  const beam = (x0, x1, y, t = 0.5) => B.add(sizedBox(Math.abs(x1 - x0), t, 0.32, 3), timber, { p: [(x0 + x1) / 2, y, TZ] });
  const post = (x, y0, y1, t = 0.55) => B.add(sizedBox(t, y1 - y0, 0.32, 3), timber, { p: [x, (y0 + y1) / 2, TZ + 0.01] });
  const X = HOUSE.out;
  for (const s of [-1, 1]) beam(s * (DOOR.hw + 1.0), s * X, BH + 0.25);
  beam(-X, X, 10.6, 0.6);
  beam(-X, X, HOUSE.wall, 0.65);
  for (const s of [-1, 1]) {
    post(s * (X - 0.3), BH, HOUSE.wall, 0.7);
    post(s * 11.6, BH, HOUSE.wall);
    post(s * 5.0, BH, HOUSE.wall);
    // braces on the upper storey, beside the windows
    for (const [x0, x1] of [[5.3, 6.4], [11.3, 10.2], [11.9, 13.0], [X - 0.6, X - 1.7]]) {
      const a = [s * x0, 10.9], b = [s * x1, 14.7];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      B.add(sizedBox(0.4, len, 0.3, 3), timber, { p: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, TZ], r: [0, 0, Math.atan2(-(b[0] - a[0]), b[1] - a[1])] });
    }
    // gable posts
    const gx = 9.2;
    post(s * gx, HOUSE.wall, HOUSE.ridge - gx * SLOPE - 0.2, 0.5);
  }
  // barge boards along the gable, under the roof edge
  for (const s of [-1, 1]) {
    const a = new THREE.Vector3(s * HOUSE.eave, EAVE_Y - 0.35, 0), b = new THREE.Vector3(0, HOUSE.ridge - 0.35, 0);
    const len = a.distanceTo(b);
    B.add(sizedBox(len + 0.4, 0.7, 0.35, 3), timber, { p: [(a.x + b.x) / 2, (a.y + b.y) / 2, BOX.front + OVER - 0.1], r: [0, 0, s * -ROOF_A] });
    B.add(sizedBox(len + 0.4, 0.7, 0.35, 3), timber, { p: [(a.x + b.x) / 2, (a.y + b.y) / 2, BOX.back - OVER + 0.1], r: [0, 0, s * -ROOF_A] });
  }

  // ---- the door ----------------------------------------------------------------------------------------
  // stone surround: jambs and an arch of voussoirs, a red keystone with a gold star
  const R0 = DOOR.hw + 0.05, R1 = DOOR.hw + 0.85;
  for (const s of [-1, 1]) B.add(sizedBox(0.8, DOOR.rise, 0.5, 3), stone, { p: [s * (R0 + 0.4), DOOR.rise / 2, BOX.front + 0.2] });
  for (let i = 0; i < 9; i++) {
    const a0 = (i / 9) * Math.PI, a1 = ((i + 1) / 9) * Math.PI;
    const sh = new THREE.Shape();
    sh.moveTo(Math.cos(a0) * R0, Math.sin(a0) * R0);
    sh.lineTo(Math.cos(a0) * R1, Math.sin(a0) * R1);
    sh.absarc(0, 0, R1, a0, a1, false);
    sh.lineTo(Math.cos(a1) * R0, Math.sin(a1) * R0);
    sh.absarc(0, 0, R0, a1, a0, true);
    const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.5, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 1, curveSegments: 4 });
    B.add(geo, i === 4 ? mat(C.red, { roughness: 0.6 }) : stone, { p: [0, DOOR.rise, BOX.front - 0.05] });
  }
  // the two leaves: red planks, iron straps, a warm round window, a gold knob
  const leafMat = new THREE.MeshStandardMaterial({ map: tex(planksTexture("#9c2630", [1, 1], "v", 4), 0.32, 0.32), roughness: 0.6 });
  const warmWin = (c = 2, r = 2, k = 2.4) => new THREE.MeshStandardMaterial({ color: "#3a2010", map: warmWindowTexture(c, r), emissive: "#ffffff", emissiveMap: warmWindowTexture(c, r), emissiveIntensity: k, roughness: 0.3 });
  const leaves = [-1, 1].map((side) => {
    const w = DOOR.hw;
    const s = new THREE.Shape();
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
    const geo = new THREE.ExtrudeGeometry(s, { depth: 0.3, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.06, bevelSegments: 2, curveSegments: 16 });
    const pivot = group(root, { p: [side * DOOR.hw, 0, BOX.front - 0.45] });
    mesh(geo, leafMat, { parent: pivot });
    const cx = -side * w * 0.5;
    for (const y of [1.6, 5.4]) mesh(G.box(), ironM, { p: [cx, y, 0.4], s: [w * 0.92, 0.22, 0.06], parent: pivot, shadow: false });
    const win = mesh(G.cyl(28), warmWin(2, 2, 2.2), { p: [cx, 6.9, 0.36], s: [0.75, 0.08, 0.75], r: [Math.PI / 2, 0, 0], parent: pivot, shadow: false });
    void win;
    mesh(G.torus(0.14, Math.PI * 2, 28), brass, { p: [cx, 6.9, 0.42], s: 0.8, parent: pivot, shadow: false });
    mesh(G.sphere(12), brass, { p: [-side * (w - 0.45), 3.7, 0.5], s: 0.2, parent: pivot, shadow: false });
    mesh(G.torus(0.2, Math.PI * 2, 16), brass, { p: [-side * (w - 0.45), 3.3, 0.5], s: 0.22, parent: pivot, shadow: false });
    return pivot;
  });
  // the wreath above the door, a red bow
  const wreath = group(outside, { p: [0, 12.6, BOX.front + 0.35] });
  {
    const leafy = mat("#245c3e", { roughness: 0.8, flatShading: true });
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      mesh(G.sphere(7), leafy, { p: [Math.cos(a) * 1.2, Math.sin(a) * 1.2, 0], s: [0.42, 0.42, 0.3], r: [0, 0, a], parent: wreath, shadow: false });
    }
    const berry = mat("#d22a34", { roughness: 0.35, emissive: "#600", emissiveIntensity: 0.2 });
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + 0.2;
      mesh(G.sphere(8), berry, { p: [Math.cos(a) * 1.25, Math.sin(a) * 1.25, 0.32], s: 0.14, parent: wreath, shadow: false });
    }
    const bowM = mat("#c22b35", { roughness: 0.5 });
    for (const s of [-1, 1]) mesh(G.sphere(12), bowM, { p: [s * 0.42, -1.2, 0.35], s: [0.45, 0.3, 0.18], r: [0, 0, s * 0.35], parent: wreath, shadow: false });
    mesh(G.sphere(10), bowM, { p: [0, -1.2, 0.42], s: 0.18, parent: wreath, shadow: false });
    for (const s of [-1, 1]) mesh(G.box(), bowM, { p: [s * 0.25, -1.75, 0.38], s: [0.18, 0.8, 0.05], r: [0, 0, s * 0.3], parent: wreath, shadow: false });
  }
  // lanterns either side of the door
  const lanterns = [];
  for (const s of [-1, 1]) {
    const l = group(outside, { p: [s * 6.0, 7.2, BOX.front + 0.35] });
    mesh(G.box(), ironM, { p: [-s * 0.0, 0.9, -0.1], s: [0.12, 0.12, 0.7], parent: l, shadow: false });
    mesh(G.cyl(4), ironM, { p: [0, 0.75, 0.25], s: [0.04, 0.35, 0.04], parent: l, shadow: false });
    mesh(G.cone(4), ironM, { p: [0, 0.55, 0.25], s: [0.42, 0.3, 0.42], r: [0, Math.PI / 4, 0], parent: l, shadow: false });
    mesh(G.box(), mat("#ffe3a8", { emissive: "#ffb456", emissiveIntensity: 3.2 }), { p: [0, 0.05, 0.25], s: [0.42, 0.7, 0.42], parent: l, shadow: false });
    for (const [x, z] of [[-0.23, 0.02], [0.23, 0.02], [-0.23, 0.48], [0.23, 0.48]]) mesh(G.box(), ironM, { p: [x, 0.05, z], s: [0.06, 0.76, 0.06], parent: l, shadow: false });
    mesh(G.box(), ironM, { p: [0, -0.35, 0.25], s: [0.5, 0.1, 0.5], parent: l, shadow: false });
    const light = new THREE.PointLight("#ffb35a", 18, 16, 1.6);
    light.position.set(0, 0, 1.2);
    l.add(light);
    lanterns.push(l);
  }

  // ---- windows -------------------------------------------------------------------------------------------
  const winMat = warmWin(2, 2, 2.4);
  const shutterM = new THREE.MeshStandardMaterial({ map: tex(planksTexture(C.green, [1, 1], "v", 3), 0.6, 0.6), roughness: 0.7 });
  function frontWindow(x, y, w, h, shutters = true) {
    const z = BOX.front + 0.05;
    B.add(G.plane(), winMat, { p: [x, y + h / 2, z + 0.02], s: [w, h, 1] });
    const f = 0.24;
    B.add(sizedBox(w + 2 * f, f, 0.3, 3), timber, { p: [x, y + h + f / 2, z + 0.14] });
    B.add(sizedBox(w + 2 * f + 0.3, 0.22, 0.6, 3), timber, { p: [x, y - 0.11, z + 0.25] });
    for (const s of [-1, 1]) B.add(sizedBox(f, h, 0.3, 3), timber, { p: [x + s * (w / 2 + f / 2), y + h / 2, z + 0.14] });
    // snow on the sill and on the lintel
    B.add(roundedBox(w + 0.7, 0.34, 0.75, 0.15), snowM, { p: [x, y + 0.12, z + 0.32] });
    B.add(roundedBox(w + 0.6, 0.26, 0.5, 0.12), snowM, { p: [x, y + h + f + 0.08, z + 0.2] });
    if (shutters)
      for (const s of [-1, 1]) {
        B.add(sizedBox(w * 0.5, h, 0.12, 2), shutterM, { p: [x + s * (w / 2 + f + w * 0.25 + 0.05), y + h / 2, z + 0.1] });
        B.add(sizedBox(w * 0.5 - 0.1, 0.12, 0.06, 2), timber, { p: [x + s * (w / 2 + f + w * 0.25 + 0.05), y + h * 0.3, z + 0.18] });
        B.add(sizedBox(w * 0.5 - 0.1, 0.12, 0.06, 2), timber, { p: [x + s * (w / 2 + f + w * 0.25 + 0.05), y + h * 0.7, z + 0.18] });
      }
  }
  for (const s of [-1, 1]) {
    frontWindow(s * 8.3, 4.0, 2.8, 3.8);
    frontWindow(s * 8.3, 11.4, 2.4, 2.8, false);
    frontWindow(s * 15.2, 11.4, 2.4, 2.8, false);
  }
  frontWindow(15.2, 4.0, 2.4, 3.8);
  // warm light on the snow under the windows and the door
  const pool = new THREE.MeshBasicMaterial({ map: glowTexture(), color: "#ffa850", transparent: true, opacity: 0.32, depthWrite: false, blending: THREE.AdditiveBlending });
  for (const x of [-8.3, 8.3, 15.2]) {
    const p = mesh(G.plane(), pool, { p: [x, 0.06, BOX.front + 2.6], s: [6.5, 5, 1], r: [-Math.PI / 2, 0, 0], parent: outside, shadow: false });
    p.renderOrder = 2;
  }

  // ---- the gable: clock, round window, gears, a star on top ----------------------------------------------
  const CLOCK_Y = 20.0;
  const clock = group(outside, { p: [0, CLOCK_Y, BOX.front + 0.2] });
  mesh(G.cyl(48), new THREE.MeshStandardMaterial({ map: clockFaceTexture(), roughness: 0.6, emissive: "#fff0d0", emissiveMap: clockFaceTexture(), emissiveIntensity: 0.35 }), { s: [2.6, 0.2, 2.6], r: [Math.PI / 2, Math.PI / 2, 0], parent: clock, shadow: false });
  mesh(G.torus(0.16, Math.PI * 2, 48), brass, { s: 2.72, p: [0, 0, 0.12], parent: clock, shadow: false });
  mesh(G.torus(0.12, Math.PI * 2, 48), mat("#7a4a2c", { roughness: 0.7 }), { s: 2.95, p: [0, 0, 0.04], parent: clock, shadow: false });
  const handM = mat("#2a1a12", { roughness: 0.5 });
  const hourHand = group(clock, { p: [0, 0, 0.2] });
  mesh(G.box(), handM, { p: [0, 0.6, 0], s: [0.22, 1.3, 0.06], parent: hourHand, shadow: false });
  const minHand = group(clock, { p: [0, 0, 0.26] });
  mesh(G.box(), handM, { p: [0, 0.95, 0], s: [0.14, 2.0, 0.06], parent: minHand, shadow: false });
  mesh(G.sphere(12), brass, { p: [0, 0, 0.3], s: 0.2, parent: clock, shadow: false });
  // a snow cap on the clock hood
  const hood = group(outside, { p: [0, CLOCK_Y + 3.15, BOX.front + 0.5] });
  mesh(roundedBox(4.2, 0.5, 1.4, 0.2), timber, { parent: hood, shadow: false });
  mesh(roundedBox(4.4, 0.45, 1.5, 0.2), snowM, { p: [0, 0.4, 0.05], parent: hood, shadow: false });
  // round attic window
  const attic = group(outside, { p: [0, 25.6, BOX.front + 0.1] });
  mesh(G.cyl(28), warmWin(2, 2, 2.0), { s: [0.95, 0.1, 0.95], r: [Math.PI / 2, 0, 0], parent: attic, shadow: false });
  mesh(G.torus(0.2, Math.PI * 2, 28), timber, { s: 1.0, p: [0, 0, 0.08], parent: attic, shadow: false });
  // brass gears turning beside the clock: the factory inside
  function gear(r, teeth) {
    const s = new THREE.Shape();
    const n = teeth * 2;
    for (let i = 0; i <= n * 2; i++) {
      const a = (i / (n * 2)) * Math.PI * 2;
      const tooth = Math.floor(i / 2) % 2 === 0;
      const rr = tooth ? r : r * 0.84;
      i === 0 ? s.moveTo(Math.cos(a) * rr, Math.sin(a) * rr) : s.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    const hole = new THREE.Path();
    hole.absarc(0, 0, r * 0.22, 0, Math.PI * 2, true);
    s.holes.push(hole);
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2;
      const h = new THREE.Path();
      h.absarc(Math.cos(a) * r * 0.52, Math.sin(a) * r * 0.52, r * 0.15, 0, Math.PI * 2, true);
      s.holes.push(h);
    }
    const geo = new THREE.ExtrudeGeometry(s, { depth: 0.3, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.05, bevelSegments: 2, curveSegments: 6 });
    const g = new THREE.Group();
    g.add(new THREE.Mesh(geo, brass));
    return g;
  }
  const gears = [
    { g: gear(2.0, 12), p: [-4.9, 18.4], speed: 0.25 },
    { g: gear(1.25, 8), p: [-5.0, 21.5], speed: -0.4 },
    { g: gear(1.5, 10), p: [4.8, 18.6], speed: -0.33 },
  ];
  for (const { g, p } of gears) {
    g.position.set(p[0], p[1], BOX.front + 0.12);
    outside.add(g);
  }
  // a gold star on the top of the gable
  const star = group(outside, { p: [0, HOUSE.ridge + 2.0, BOX.front + OVER + 0.1] });
  {
    const sh = new THREE.Shape();
    for (let i = 0; i <= 10; i++) {
      const a = Math.PI / 2 + (i / 10) * Math.PI * 2, r = i % 2 ? 0.45 : 1.05;
      i ? sh.lineTo(Math.cos(a) * r, Math.sin(a) * r) : sh.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.2, bevelEnabled: true, bevelThickness: 0.1, bevelSize: 0.08, bevelSegments: 2 }), mat("#ffd36a", { metalness: 0.6, roughness: 0.3, emissive: "#ffb21e", emissiveIntensity: 1.6 }), { parent: star, shadow: false });
    mesh(G.cyl(6), ironM, { p: [0, -1.2, 0], s: [0.06, 1.2, 0.06], parent: star, shadow: false });
  }

  // ---- the roof: fixed at the front, two hatches at the back -----------------------------------------------
  const roofTop = new THREE.MeshStandardMaterial({ map: tex(planksTexture("#6e2b22", [1, 1], "h", 6), 0.25, 0.25), roughness: 0.85 });
  const roofUnder = new THREE.MeshStandardMaterial({ map: tex(planksTexture("#4f3222", [1, 1], "v", 6), 0.18, 0.18), roughness: 0.9 });
  const fascia = timber;
  const icicleGeo = new THREE.ConeGeometry(0.13, 1, 5);
  icicleGeo.rotateX(Math.PI);
  icicleGeo.translate(0, -0.5, 0);
  // one roof panel, in its own frame: x up the slope from the eave, y out of the roof, z along
  // the house; returns the group (pivot at the eave).
  function roofPanel(parent, side, z0, z1, isHatch, seed) {
    const len = Math.abs(z0 - z1), zc = (z0 + z1) / 2;
    const pivot = group(parent, { p: [side * HOUSE.eave, EAVE_Y, zc], r: [0, side > 0 ? Math.PI : 0, ROOF_A] });
    // with side > 0 the panel is turned round y, so its local z runs the other way
    const P = batch();
    P.add(sizedBox(ROOF_L + 0.25, ROOF_T, len, 4), fascia, { p: [ROOF_L / 2, ROOF_T / 2, 0] });
    // rafters under the roof (inside)
    for (let z = -len / 2 + 1.5; z < len / 2 - 0.5; z += 4.3) P.add(sizedBox(ROOF_L - 1.2, 0.55, 0.4, 3), timberIn, { p: [ROOF_L / 2 + 0.6, -0.27, z] });
    // the deep snow: a rounded slab, a rounded lip at the eave
    P.add(roundedBox(ROOF_L - 0.2, 1.3, len + 0.5, 0.6, 2), snowM, { p: [ROOF_L / 2 + 0.25, ROOF_T + 0.4, 0] });
    P.add(new THREE.CylinderGeometry(0.62, 0.62, len - 0.4, 14, 1), snowM, { p: [0.35, ROOF_T + 0.15, 0], r: [Math.PI / 2, 0, 0] });
    const meshes = P.flush(pivot, { shadow: false, receive: true });
    void meshes;
    // the visible faces of the slab: tiles on top, planks underneath
    const slab = new THREE.Mesh(sizedBox(ROOF_L + 0.2, 0.05, len - 0.05, 4), roofUnder);
    slab.position.set(ROOF_L / 2, -0.02, 0);
    slab.receiveShadow = true;
    pivot.add(slab);
    void roofTop;
    // icicles along the eave
    const r = (() => {
      let s = seed;
      return () => ((s = (s * 16807) % 2147483647) / 2147483647);
    })();
    const n = Math.floor(len / 0.75);
    const ic = new THREE.InstancedMesh(icicleGeo, iceM, n);
    const d = new THREE.Object3D();
    for (let i = 0; i < n; i++) {
      // hang straight down whatever the panel's angle
      d.position.set(0.05, 0.1, -len / 2 + 0.4 + i * 0.75 + (r() - 0.5) * 0.3);
      d.rotation.set(0, 0, -ROOF_A);
      d.scale.set(0.8 + r() * 0.6, 0.35 + r() * r() * 1.6, 0.8 + r() * 0.6);
      d.updateMatrix();
      ic.setMatrixAt(i, d.matrix);
    }
    ic.rotation.z = 0;
    pivot.add(ic);
    return pivot;
  }
  const roof = group(root, { name: "roof" });
  const zFront = BOX.front + OVER, zBack = BOX.back - OVER;
  for (const s of [-1, 1]) roofPanel(roof, s, zFront, HOUSE.split, false, s > 0 ? 3 : 7);
  const hatches = [-1, 1].map((s) => ({ side: s, pivot: roofPanel(roof, s, HOUSE.split, zBack, true, s > 0 ? 11 : 13) }));
  // the ridge: a round snow cap over the fixed part
  mesh(new THREE.CylinderGeometry(1.05, 1.05, zFront - HOUSE.split, 16, 1), snowM, { p: [0, HOUSE.ridge + ROOF_T + 0.15, (zFront + HOUSE.split) / 2], r: [Math.PI / 2, 0, 0], parent: roof, shadow: false });
  // snow along the front gable edge (the verge), rounded
  for (const s of [-1, 1]) {
    const a = new THREE.Vector3(s * (HOUSE.eave + 0.1), EAVE_Y + ROOF_T + 0.3, 0), b = new THREE.Vector3(0, HOUSE.ridge + ROOF_T + 0.3, 0);
    const len = a.distanceTo(b);
    for (const z of [zFront + 0.05]) mesh(new THREE.CylinderGeometry(0.85, 0.85, len, 14, 1), snowM, { p: [(a.x + b.x) / 2, (a.y + b.y) / 2, z], r: [0, 0, Math.PI / 2 - s * ROOF_A], parent: roof, shadow: false });
  }

  function setRoof(k) {
    // the hatches fold up and lean outwards
    for (const h of hatches) h.pivot.rotation.z = ROOF_A + k * (Math.PI * 0.62);
  }
  setRoof(0);

  // ---- chimneys and their smoke -------------------------------------------------------------------------
  const smokeMat = new THREE.SpriteMaterial({ map: smokeTexture(), color: "#c9d3ea", transparent: true, opacity: 0.5, depthWrite: false });
  const chimneys = [[-9.5, 3.5], [9.0, -5.5]].map(([x, z]) => {
    const yRoof = HOUSE.ridge - Math.abs(x) * SLOPE + ROOF_T;
    const top = yRoof + 4.6;
    const c = group(outside, { p: [x, 0, z] });
    const h = top - (yRoof - 2);
    B.add(sizedBox(2.2, h, 2.2, 3), brick, { p: [x, yRoof - 2 + h / 2, z] });
    B.add(sizedBox(2.7, 0.5, 2.7, 3), stone, { p: [x, top + 0.25, z] });
    B.add(roundedBox(2.9, 0.6, 2.9, 0.25), snowM, { p: [x, top + 0.7, z] });
    B.add(roundedBox(2.6, 0.9, 1.6, 0.4), snowM, { p: [x + (x < 0 ? 0.25 : -0.25), yRoof + 0.2, z + 1.3] });
    const puffs = [];
    for (let i = 0; i < 7; i++) {
      const s = new THREE.Sprite(smokeMat.clone());
      s.position.set(0, top + 1, 0);
      c.add(s);
      puffs.push({ s, t: i / 7 });
    }
    return { group: c, top, puffs };
  });

  // ---- string lights along the gable and the floor beam ---------------------------------------------------
  const bulbs = [];
  const BULB = ["#ff4a4a", "#ffc93a", "#4ade80", "#5aa8ff", "#ff9a3a"];
  function strand(a, b, sag, n) {
    const A = new THREE.Vector3(...a), Bv = new THREE.Vector3(...b);
    const m = A.clone().lerp(Bv, 0.5);
    m.y -= sag;
    const curve = new THREE.QuadraticBezierCurve3(A, m, Bv);
    for (let i = 0; i < n; i++) bulbs.push(curve.getPoint((i + 0.5) / n));
    B.add(new THREE.TubeGeometry(curve, 16, 0.035, 4), ironM, {});
  }
  for (const s of [-1, 1]) {
    const a = [s * (HOUSE.eave - 0.3), EAVE_Y - 0.9, BOX.front + OVER - 0.05], b = [0, HOUSE.ridge - 0.85, BOX.front + OVER - 0.05];
    const steps = 5;
    for (let i = 0; i < steps; i++) {
      const p0 = a.map((v, j) => v + ((b[j] - v) * i) / steps), p1 = a.map((v, j) => v + ((b[j] - v) * (i + 1)) / steps);
      strand(p0, p1, 0.45, 6);
    }
  }
  const beamX = [-HOUSE.out + 0.3, -11.6, -5.0, 5.0, 11.6, HOUSE.out - 0.3];
  for (let i = 0; i < beamX.length - 1; i++) strand([beamX[i], 10.3, BOX.front + 0.45], [beamX[i + 1], 10.3, BOX.front + 0.45], i === 2 ? 0.25 : 0.7, i === 2 ? 9 : 6);
  const bulbMesh = new THREE.InstancedMesh(G.sphere(8), new THREE.MeshStandardMaterial({ color: "#ffffff", emissive: "#ffffff", emissiveIntensity: 2.6, roughness: 0.4 }), bulbs.length);
  const d = new THREE.Object3D();
  bulbs.forEach((p, i) => {
    d.position.copy(p).add(new THREE.Vector3(0, -0.12, 0));
    d.scale.set(0.13, 0.17, 0.13);
    d.updateMatrix();
    bulbMesh.setMatrixAt(i, d.matrix);
    bulbMesh.setColorAt(i, new THREE.Color(BULB[i % BULB.length]));
  });
  outside.add(bulbMesh);

  // ---- the boiler and its brass pipes (right), the presents hatch (left) -----------------------------------
  {
    const bx = HOUSE.out + 2.0, bz = BOX.front - 3.0;
    B.add(new THREE.CylinderGeometry(1.2, 1.3, 3.4, 20), mat("#7a2a26", { roughness: 0.5, metalness: 0.2 }), { p: [bx, 1.7, bz] });
    B.add(new THREE.SphereGeometry(1.2, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), brass, { p: [bx, 3.4, bz] });
    for (const y of [0.6, 2.6]) B.add(new THREE.TorusGeometry(1.26, 0.09, 8, 28), brass, { p: [bx, y, bz], r: [Math.PI / 2, 0, 0] });
    B.add(roundedBox(2.4, 0.5, 2.4, 0.22), snowM, { p: [bx, 4.55, bz] });
    // pipes: up from the boiler, along the wall, into the house
    const pipe = (pts, r = 0.16) => B.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, "catmullrom", 0.1), 40, r, 8), brass, {});
    pipe([[bx - 0.6, 3.0, bz + 0.6], [bx - 1.1, 3.6, bz + 1.2], [HOUSE.out + 0.35, 4.6, BOX.front - 0.8], [HOUSE.out + 0.35, 9.0, BOX.front - 0.8], [HOUSE.out + 0.1, 9.6, BOX.front - 1.6]]);
    pipe([[bx + 0.3, 3.8, bz - 0.4], [bx + 0.3, 6.0, bz - 0.4], [HOUSE.out + 0.35, 7.0, bz - 1.4], [HOUSE.out + 0.1, 7.0, bz - 3.0]], 0.12);
    B.add(new THREE.TorusGeometry(0.4, 0.07, 6, 16), mat("#b8242e", { roughness: 0.5 }), { p: [HOUSE.out + 0.5, 6.5, BOX.front - 0.8], r: [0, Math.PI / 2, 0] });
  }
  const steamAt = new THREE.Vector3(HOUSE.out + 2.0, 4.9, BOX.front - 3.0);
  const steam = [];
  for (let i = 0; i < 4; i++) {
    const s = new THREE.Sprite(smokeMat.clone());
    outside.add(s);
    steam.push({ s, t: i / 4 });
  }
  const hatchX = -15.2;
  const presents = [];
  {
    // an arched hatch, warm inside, a short belt coming out with presents on it
    const z = BOX.front + 0.06;
    const sh = new THREE.Shape();
    sh.moveTo(-1.4, 0);
    sh.lineTo(1.4, 0);
    sh.lineTo(1.4, 2.4);
    sh.absarc(0, 2.4, 1.4, 0, Math.PI, false);
    sh.closePath();
    B.add(new THREE.ShapeGeometry(sh, 12), mat("#ffbf6a", { emissive: "#ff9a3a", emissiveIntensity: 1.5 }), { p: [hatchX, 0.6, z + 0.02] });
    for (let i = 0; i < 7; i++) {
      const a0 = (i / 7) * Math.PI, a1 = ((i + 1) / 7) * Math.PI, R0b = 1.45, R1b = 1.95;
      const s2 = new THREE.Shape();
      s2.moveTo(Math.cos(a0) * R0b, Math.sin(a0) * R0b);
      s2.lineTo(Math.cos(a0) * R1b, Math.sin(a0) * R1b);
      s2.absarc(0, 0, R1b, a0, a1, false);
      s2.lineTo(Math.cos(a1) * R0b, Math.sin(a1) * R0b);
      s2.absarc(0, 0, R0b, a1, a0, true);
      B.add(new THREE.ExtrudeGeometry(s2, { depth: 0.3, bevelEnabled: false, curveSegments: 3 }), stone, { p: [hatchX, 3.0, z] });
    }
    for (const s of [-1, 1]) B.add(sizedBox(0.5, 2.4, 0.3, 3), stone, { p: [hatchX + s * 1.7, 1.8, z + 0.15] });
    // the belt
    B.add(sizedBox(2.4, 0.25, 3.6, 2), mat("#3a3230", { roughness: 0.7 }), { p: [hatchX, 1.15, z + 1.8] });
    for (const s of [-1, 1]) B.add(sizedBox(0.14, 0.4, 3.7, 2), brass, { p: [hatchX + s * 1.25, 1.2, z + 1.8] });
    for (const zz of [0.6, 3.2]) for (const s of [-1, 1]) B.add(sizedBox(0.16, 1.05, 0.16, 2), ironM, { p: [hatchX + s * 1.1, 0.5, z + zz] });
    const cols = ["#d63a3f", "#2f8f5a", "#e8b830", "#3f7fd6"];
    for (let i = 0; i < 3; i++) {
      const p = group(outside, { p: [hatchX, 1.27, z + 0.4 + i * 1.25] });
      const s = [0.75, 0.6, 0.85][i];
      mesh(roundedBox(s, s, s, 0.06), mat(cols[i], { roughness: 0.55 }), { p: [0, s / 2, 0], parent: p });
      mesh(G.box(), mat("#fff1c8", { roughness: 0.5 }), { p: [0, s / 2, 0], s: [s + 0.02, s + 0.02, 0.12], parent: p, shadow: false });
      mesh(G.box(), mat("#fff1c8", { roughness: 0.5 }), { p: [0, s / 2, 0], s: [0.12, s + 0.02, s + 0.02], parent: p, shadow: false });
      p.userData.s = s;
      presents.push(p);
    }
  }

  // ---- snow banks along the walls ---------------------------------------------------------------------------
  {
    const r = (() => {
      let s = 21;
      return () => ((s = (s * 16807) % 2147483647) / 2147483647);
    })();
    const bank = new THREE.SphereGeometry(1, 14, 8);
    for (let x = -HOUSE.out - 1; x < HOUSE.out + 1; x += 1.6) {
      if (Math.abs(x) < DOOR.hw + 1.6) continue;
      if (Math.abs(x - hatchX) < 1.8) continue;
      if (x > HOUSE.out - 0.5) continue;
      const s = 0.9 + r() * 0.7;
      B.add(bank, snowM, { p: [x, -0.15, BOX.front + 0.6], s: [s * 1.5, s * 0.8, s * 1.1] });
    }
    for (const s of [-1, 1]) for (let z = BOX.front; z > BOX.back; z -= 2.2) B.add(bank, snowM, { p: [s * (HOUSE.out + 0.5), -0.2, z], s: [1.2, 0.9 + r() * 0.6, 1.7] });
  }

  // ---- inside -----------------------------------------------------------------------------------------------------
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(BOX.hw * 2, L), new THREE.MeshStandardMaterial({ map: planksTexture("#7a5034", [7, 10], "v", 6), roughness: 0.72 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0.02, mid);
  floor.receiveShadow = true;
  inside.add(floor);
  const rug = mesh(G.plane(), new THREE.MeshStandardMaterial({ map: rugTexture([1, 9]), roughness: 0.95 }), { p: [0, 0.045, -6], s: [4.4, 34, 1], r: [-Math.PI / 2, 0, 0], shadow: false, receive: true, parent: inside });
  rug.name = "carpet";
  const wallIn = new THREE.MeshStandardMaterial({ map: interiorWallTexture([1, 1]), roughness: 0.9 });
  const wallTex = (n) => {
    const t = wallIn.map.clone();
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(n, 1);
    t.needsUpdate = true;
    return new THREE.MeshStandardMaterial({ map: t, roughness: 0.9 });
  };
  for (const s of [-1, 1]) {
    const w = mesh(G.plane(), wallTex(6), { p: [s * (BOX.hw - 0.01), HOUSE.wall / 2, mid], s: [L, HOUSE.wall, 1], r: [0, -s * Math.PI / 2, 0], shadow: false, receive: true, parent: inside });
    void w;
  }
  const gIn = (withDoor) => {
    const geo = new THREE.ShapeGeometry(gableShape(withDoor ? DOOR : BACKDOOR), 24);
    const uv = geo.attributes.uv, p = geo.attributes.position;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / 8.7, Math.min(p.getY(i), 15) / 15);
    return geo;
  };
  const frontIn = new THREE.Mesh(gIn(true), wallTex(1));
  frontIn.position.set(0, 0, BOX.front - depth - 0.02);
  frontIn.rotation.y = Math.PI;
  frontIn.scale.x = -1;
  frontIn.receiveShadow = true;
  inside.add(frontIn);
  const backIn = new THREE.Mesh(gIn(false), wallTex(1));
  backIn.position.set(0, 0, BOX.back + 0.02);
  backIn.receiveShadow = true;
  inside.add(backIn);
  // panelling, rails, posts and beams
  const panel = new THREE.MeshStandardMaterial({ map: tex(planksTexture("#4f2f20", [1, 1], "v", 4)), roughness: 0.75 });
  const WS = 3.2;
  for (const s of [-1, 1]) {
    const x = s * (BOX.hw - 0.16);
    I.add(sizedBox(0.3, WS, L, 2.4), panel, { p: [x, WS / 2, mid] });
    I.add(sizedBox(0.45, 0.22, L, 2.4), timberIn, { p: [s * (BOX.hw - 0.22), WS + 0.11, mid] });
    I.add(sizedBox(0.5, 0.5, L, 3), timberIn, { p: [s * (BOX.hw - 0.25), 9.6, mid] });
    I.add(sizedBox(0.7, 0.7, L, 3), timberIn, { p: [s * (BOX.hw - 0.35), HOUSE.wall - 0.35, mid] });
    for (let z = BOX.front - 0.6; z > BOX.back; z -= 8.65) I.add(sizedBox(0.55, HOUSE.wall - WS, 0.6, 3), timberIn, { p: [s * (BOX.hw - 0.27), (HOUSE.wall + WS) / 2, z] });
  }
  for (const z of [BOX.front - depth - 0.16, BOX.back + 0.16]) {
    const back = z < 0;
    for (const sx of [-1, 1]) {
      const x0 = back ? BACKDOOR.hw + 0.3 : DOOR.hw + 0.3, x1 = BOX.hw;
      I.add(sizedBox(x1 - x0, WS, 0.3, 2.4), panel, { p: [sx * (x0 + x1) / 2, WS / 2, z] });
      I.add(sizedBox(x1 - x0, 0.22, 0.45, 2.4), timberIn, { p: [sx * (x0 + x1) / 2, WS + 0.11, z + (back ? 0.08 : -0.08)] });
    }
    I.add(sizedBox(BOX.hw * 2, 0.7, 0.7, 3), timberIn, { p: [0, HOUSE.wall - 0.35, z + (back ? 0.2 : -0.2)] });
  }
  // two tie beams across the front of the hall
  for (const z of [6, -6]) I.add(sizedBox(BOX.hw * 2, 0.7, 0.6, 3), timberIn, { p: [0, HOUSE.wall - 0.35, z] });
  // night windows in the walls (between the workshops) and two tall ones behind the sleigh
  const nightMat = new THREE.MeshStandardMaterial({ color: "#1a2a55", map: nightWindowTexture(2, 3), emissive: "#ffffff", emissiveMap: nightWindowTexture(2, 3), emissiveIntensity: 0.55, roughness: 0.2 });
  function nightWindow(p, ry, w = 2.6, h = 4.2) {
    const base = new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(1, 1, 1));
    I.add(G.plane(), nightMat, { p: [0, 0, 0.01], s: [w, h, 1] }, base);
    const f = 0.26;
    I.add(sizedBox(w + 2 * f, f, 0.35, 3), timberIn, { p: [0, h / 2 + f / 2, 0.1] }, base);
    I.add(sizedBox(w + 2 * f + 0.4, 0.24, 0.6, 3), timberIn, { p: [0, -h / 2 - 0.12, 0.25] }, base);
    for (const s of [-1, 1]) I.add(sizedBox(f, h, 0.35, 3), timberIn, { p: [s * (w / 2 + f / 2), 0, 0.1] }, base);
    I.add(roundedBox(w + 0.2, 0.3, 0.45, 0.13), snowM, { p: [0, -h / 2 + 0.12, 0.05] }, base);
  }
  nightWindow([-BOX.hw + 0.02, 6.6, -7.0], Math.PI / 2);
  nightWindow([-BOX.hw + 0.02, 6.6, -33.5], Math.PI / 2);
  nightWindow([BOX.hw - 0.02, 6.6, 6.5], -Math.PI / 2);
  nightWindow([BOX.hw - 0.02, 6.6, -24.0], -Math.PI / 2);
  nightWindow([BOX.hw - 0.02, 6.6, -34.0], -Math.PI / 2);
  for (const x of [-11.5, 11.5]) nightWindow([x, 6.4, BOX.back + 0.03], 0, 3.0, 5.6);

  // pendant lamps over the workshops, each a warm light (the sleigh hall's pair hangs wide, clear of the crane)
  const lampShade = mat("#2f5a45", { roughness: 0.5, metalness: 0.2, side: THREE.DoubleSide });
  const bulbM = mat("#fff0c8", { emissive: "#ffc46e", emissiveIntensity: 4 });
  const hallLights = [];
  for (const [x, z, y, k] of [[-5.5, 4, 11.2, 45], [6.0, -7, 11.2, 45], [-5.5, -18, 11.2, 45], [-7.8, -30, 11.0, 42], [7.8, -30, 11.0, 42], [0, 8.5, 12.2, 25]]) {
    I.add(new THREE.CylinderGeometry(0.03, 0.03, HOUSE.wall - y, 4), ironM, { p: [x, (HOUSE.wall + y) / 2, z] });
    I.add(new THREE.ConeGeometry(1.0, 0.9, 20, 1, true), lampShade, { p: [x, y, z] });
    I.add(new THREE.SphereGeometry(0.3, 12, 8), bulbM, { p: [x, y - 0.35, z] });
    const l = new THREE.PointLight("#ffc27a", k, 30, 1.3);
    l.position.set(x, y - 0.8, z);
    inside.add(l);
    hallLights.push(l);
  }

  B.flush(outside, { shadow: false, receive: true });
  I.flush(inside, { shadow: false, receive: true });

  // ---- Christmas in the hall: garlands along the walls, bunting across, banners, the Elf of the month ----------
  const decor = group(inside, { name: "hall-christmas" });
  const POSTS = [];
  for (let z = BOX.front - 0.6; z > BOX.back; z -= 8.65) POSTS.push(z);
  const GY = 8.9, GX = BOX.hw - 0.62;
  buildGarlands(decor, [
    { points: [...POSTS, BOX.back + 0.8].map((z) => [-GX, GY, z]), out: [1, 0, 0] },
    { points: [...POSTS, BOX.back + 0.8].map((z) => [GX, GY, z]), out: [-1, 0, 0] },
    { points: [-GX, -11.5, -6.9, 6.9, 11.5, GX].map((x) => [x, 12.2, BOX.back + 0.5]), out: [0, 0, 1] },
    // on the front wall, either side of the door: the mail room sees the left one
    { points: [-GX, -11.5, -DOOR.hw - 1.2].map((x) => [x, 7.8, BOX.front - depth - 0.45]), out: [0, 0, -1] },
    { points: [DOOR.hw + 1.2, 11.5, GX].map((x) => [x, 7.8, BOX.front - depth - 0.45]), out: [0, 0, -1] },
  ], { sag: 0.85 });
  // two garlands down the hall, hung from the rafters in front of the wrap room (left) and the
  // machine room (right): they edge the top of the workshop's picture, a hang point over its sign
  const RUN = (x, zs) => zs.map((z) => [x, 8.3, z]);
  buildGarlands(decor, [
    { points: RUN(-6.6, [-4, -11, -18, -25]), out: [1, 0, 0] },
    { points: RUN(6.6, [9, 1, -7, -15]), out: [-1, 0, 0] },
  ], { sag: 1.25, ceiling: HOUSE.wall - 0.7 });
  buildBunting(decor, [0.5, -11.5, -21.5].map((z) => [[-BOX.hw + 0.4, 13.2, z], [BOX.hw - 0.4, 13.2, z], 1.8]));
  const PX = BOX.hw - 0.56;
  const BANNERS = [["#c8323c", "star"], ["#2a8a4e", "tree"], ["#2f5fb0", "heart"], ["#c8323c", "tree"], ["#2a8a4e", "star"]];
  POSTS.slice(1, 5).forEach((z, i) => {
    buildBanner(decor, [-PX, 13.6, z], Math.PI / 2, ...BANNERS[i % 5]);
    buildBanner(decor, [PX, 13.6, z], -Math.PI / 2, ...BANNERS[(i + 2) % 5]);
  });
  const elfOfMonth = buildElfOfTheMonth(decor, T("decorElfOfMonth", "Lutin du mois"), [-8.15, 6.0, BOX.back + 0.3], 0, { w: 2.0, h: 2.5 });
  // its twin on the right of the back door: the tear-off calendar, the days until Christmas
  const calendar = buildCalendar(decor, calendarLabels(T), [8.15, 6.2, BOX.back + 0.2], 0, { w: 1.8 });
  let calendarCheck = 0;

  // ---- the door light and its glow on the snow (the outside scene drives them) ---------------------------------
  // the light pours out of the open door onto the snow (a spot: it does not light the hall)
  const doorLight = new THREE.SpotLight("#ffb860", 0, 34, 0.75, 0.9, 1.3);
  doorLight.position.set(0, 6.5, BOX.front - 1.5);
  doorLight.target.position.set(0, 0, BOX.front + 12);
  root.add(doorLight, doorLight.target);
  const carpetGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(9, 16),
    new THREE.MeshBasicMaterial({ map: glowTexture(), color: "#ffb04a", transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }),
  );
  carpetGlow.rotation.x = -Math.PI / 2;
  carpetGlow.position.set(0, 0.07, BOX.front + 6);
  root.add(carpetGlow);
  const doorGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: "#ffc070", transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  doorGlow.scale.setScalar(9);
  doorGlow.position.set(0, 4.6, BOX.front + 0.6);
  root.add(doorGlow);

  // ---- the clock and the little life of the house ----------------------------------------------------------------
  let hour = 18, shown = 18;
  function setClock(h) {
    if (h == null || !Number.isFinite(Number(h))) return;
    hour = Number(h);
  }
  function update(dt, t) {
    if ((calendarCheck -= dt) < 0) {
      calendarCheck = 30; // past midnight, a new day
      calendar.refresh();
    }
    shown += (hour - shown) * Math.min(1, dt * 3);
    hourHand.rotation.z = -((shown % 12) / 12) * Math.PI * 2;
    minHand.rotation.z = -(shown % 1) * Math.PI * 2 - Math.sin(t * 0.5) * 0.02;
    for (const g of gears) g.g.rotation.z += dt * g.speed;
    for (const c of chimneys)
      for (const p of c.puffs) {
        p.t = (p.t + dt * 0.12) % 1;
        const k = p.t;
        p.s.position.set(Math.sin(k * 5 + c.top) * 0.6 + k * 2.5, c.top + 0.9 + k * 7, Math.cos(k * 4) * 0.4);
        p.s.scale.setScalar(1.0 + k * 3.2);
        p.s.material.opacity = Math.sin(Math.min(1, k * 4) * Math.PI * 0.5) * (1 - k) * 0.42;
      }
    for (const p of steam) {
      p.t = (p.t + dt * 0.35) % 1;
      p.s.position.copy(steamAt).add(new THREE.Vector3(p.t * 0.8, p.t * 3, 0));
      p.s.scale.setScalar(0.6 + p.t * 1.8);
      p.s.material.opacity = Math.sin(p.t * Math.PI) * 0.35;
    }
    presents.forEach((p, i) => {
      const z = BOX.front + 0.4 + ((i * 1.25 + t * 0.35) % 3.75);
      p.position.z = z;
      p.visible = z < BOX.front + 3.5;
      p.scale.setScalar(Math.min(1, (z - BOX.front - 0.2) * 3, (BOX.front + 3.6 - z) * 4));
    });
    lanterns.forEach((l, i) => (l.children.find((c) => c.isPointLight).intensity = 18 + Math.sin(t * 7 + i * 2) * 0.8 + Math.sin(t * 13 + i) * 0.5));
  }

  return { group: root, outside, inside, elfOfMonth, leaves, doorLight, doorGlow, carpetGlow, hallLights, setRoof, setClock, update, clockAt: clock.position };
}
