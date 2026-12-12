// Reachy's desk: the promo's main set, rendered once at 1920x1080 for shoot.mjs.
// Christmas Eve, late evening, the factory's front office: a wooden room, a window on the snowy
// factory-house, fairy lights, a little tree; Reachy Mini (Santa hat, red scarf) on his desk with
// his foreman's things, beside a chunky wooden TV that shows a real frame of the game.
//
// Reachy Mini model: Copyright Pollen Robotics, CC BY-NC-SA 4.0, adapted (see index.html and
// web/assets/README.md).
//
// Units: metres, the desk top at y = 0, the camera looking towards -z.
// URL: ?shot=wide|close (the two framings), or ?cam=x,y,z,lx,ly,lz,fov to try one.

import * as THREE from "three";
import { loadReachy, setJoint } from "../../web/factory/models.js";
import { mat, mesh, group, G, roundedBox, addRim, gold, lathe, contactShadow } from "../../web/factory/mats.js";
import { glowSprite, bow, firGeometry, buildBaubles } from "../../web/factory/props.js";
import { canvasTexture, planksTexture, clockFaceTexture, glowTexture, FONT_FUN, paperTexture } from "../../web/factory/textures.js";
import { createPost } from "../../web/factory/post.js";
import { mergeVertices, toCreasedNormals } from "three/addons/utils/BufferGeometryUtils.js";

const W = 1920, H = 1080;
const params = new URLSearchParams(location.search);
const num = (k, d) => (params.has(k) ? Number(params.get(k)) : d);
const SHOTS = {
  // Reachy and the TV share the frame, the window and its lights behind them
  wide: { pos: [-0.05, 0.34, 1.58], look: [0.0, 0.25, -0.25], fov: 34 },
  // Reachy, his hat and his logbook; the TV's edge glowing on the right
  close: { pos: [-0.06, 0.32, 0.9], look: [-0.3, 0.14, 0.15], fov: 33 },
};
const shot = params.has("cam")
  ? (([x, y, z, lx, ly, lz, fov]) => ({ pos: [x, y, z], look: [lx, ly, lz], fov: fov ?? 34 }))(params.get("cam").split(",").map(Number))
  : SHOTS[params.get("shot") ?? "wide"];
const TV_FRAME = params.get("tv") ?? "sling-full";

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(W, H);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color("#120c0a");
const camera = new THREE.PerspectiveCamera(shot.fov, W / H, 0.02, 30);
camera.position.set(...shot.pos);
camera.lookAt(...shot.look);

const loadTex = (file) =>
  new THREE.TextureLoader().loadAsync(new URL(file, import.meta.url).href).then((t) => ((t.colorSpace = THREE.SRGBColorSpace), (t.anisotropy = 8), t));

// ---- the room -------------------------------------------------------------------------------
const WALL_Z = -0.95, FLOOR_Y = -0.76;
const WIN = { x0: -1.02, x1: -0.08, y0: 0.1, y1: 0.86 }; // the window's opening in the back wall
const wood = (base, repeat, dir = "v") => {
  const t = planksTexture(base, repeat, dir, 6).clone();
  t.needsUpdate = true;
  return t;
};
const wallM = new THREE.MeshStandardMaterial({ map: wood("#8a5a38", [5, 1.4], "v"), roughness: 0.85 });
function wallPiece(x0, x1, y0, y1) {
  // no shadows on the wall: the TV's would read as a ghost of it
  const m = mesh(G.box(), wallM, { p: [(x0 + x1) / 2, (y0 + y1) / 2, WALL_Z - 0.03], s: [x1 - x0, y1 - y0, 0.06], parent: scene });
  m.castShadow = false;
  return m;
}
wallPiece(-3, WIN.x0, FLOOR_Y, 2.2);
wallPiece(WIN.x1, 3, FLOOR_Y, 2.2);
wallPiece(WIN.x0, WIN.x1, FLOOR_Y, WIN.y0);
wallPiece(WIN.x0, WIN.x1, WIN.y1, 2.2);
// a darker skirting and a picture rail, so the wall reads as a room
const trimM = mat("#4a2c1a", { roughness: 0.7 });
mesh(G.box(), trimM, { p: [0, 1.35, WALL_Z + 0.01], s: [6, 0.04, 0.03], parent: scene });
// the floor, seen only in the far corner
mesh(G.box(), new THREE.MeshStandardMaterial({ map: wood("#5d3a24", [6, 6], "h"), roughness: 0.8 }), { p: [0, FLOOR_Y - 0.02, 0], s: [6, 0.04, 4], parent: scene, receive: true });

// the window: a deep wooden frame, a cross of mullions, a sill
const frameM = mat("#f1e6d2", { roughness: 0.6 });
const FD = 0.09, FT = 0.045;
const wcx = (WIN.x0 + WIN.x1) / 2, wcy = (WIN.y0 + WIN.y1) / 2, ww = WIN.x1 - WIN.x0, wh = WIN.y1 - WIN.y0;
mesh(G.box(), frameM, { p: [wcx, WIN.y1 + FT / 2, WALL_Z], s: [ww + FT * 2, FT, FD], parent: scene });
mesh(G.box(), frameM, { p: [WIN.x0 - FT / 2, wcy, WALL_Z], s: [FT, wh, FD], parent: scene });
mesh(G.box(), frameM, { p: [WIN.x1 + FT / 2, wcy, WALL_Z], s: [FT, wh, FD], parent: scene });
mesh(G.box(), frameM, { p: [wcx, WIN.y0 - 0.02, WALL_Z + 0.04], s: [ww + 0.16, 0.04, 0.16], parent: scene, receive: true });
mesh(G.box(), frameM, { p: [wcx, wcy + 0.08, WALL_Z - 0.01], s: [ww, 0.025, 0.03], parent: scene });
mesh(G.box(), frameM, { p: [wcx, wcy, WALL_Z - 0.01], s: [0.025, wh, 0.03], parent: scene });
// a little snow piled in the corners of the panes, outside
const snowM = mat("#eef4ff", { roughness: 0.9 });
for (const [x, s] of [[WIN.x0 + 0.06, 1], [wcx - 0.05, 0.8], [wcx + 0.06, 0.9], [WIN.x1 - 0.06, 1.1]])
  mesh(G.sphere(12), snowM, { p: [x, WIN.y0 + 0.005, WALL_Z - 0.06], s: [0.07 * s, 0.025 * s, 0.03], parent: scene });

// through the window: the factory-house in the snow, a real frame of the game, far behind
let backdrop;
async function buildBackdrop() {
  const tex = await loadTex("./frames/outside.png");
  // crop: the house and its lit windows, without the clock of the game's corner
  tex.repeat.set(0.8, 0.84);
  tex.offset.set(0.03, 0.06);
  const d = 3.2, w = 3.6;
  backdrop = mesh(G.plane(), new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(0.78, 0.8, 0.95) }), {
    p: [wcx - 0.05, wcy + 0.05, WALL_Z - d], s: [w, w * (0.84 * 1080) / (0.8 * 1920), 1], parent: scene, shadow: false,
  });
  backdrop.userData.keep = true;
  // the snow falling between the window and the house
  const n = 520, pos = new Float32Array(n * 3);
  let seed = 11;
  const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < n; i++) pos.set([wcx + (r() - 0.5) * 2.4, wcy + (r() - 0.5) * 1.6, WALL_Z - 0.15 - r() * 2.2], i * 3);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const snow = new THREE.Points(g, new THREE.PointsMaterial({ map: glowTexture(), size: 0.035, color: "#e8f0ff", transparent: true, opacity: 0.9, depthWrite: false }));
  snow.userData.keep = true;
  snow.userData.base = pos.slice();
  SNOW = snow;
  scene.add(snow);
}

let SNOW = null;
// warm fairy lights along the window frame, on a dark wire that sags between its hooks
function fairyLights() {
  const pts = [];
  const add = (a, b, sag, n) => {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
    const mid = A.clone().lerp(B, 0.5).add(new THREE.Vector3(0, -sag, 0));
    const c = new THREE.QuadraticBezierCurve3(A, mid, B);
    mesh(new THREE.TubeGeometry(c, 24, 0.0025, 5), mat("#2a3a24"), { parent: scene, shadow: false });
    for (let i = 0; i < n; i++) pts.push(c.getPoint((i + 0.5) / n));
  };
  const z = WALL_Z + 0.06, top = WIN.y1 + FT + 0.015, l = WIN.x0 - FT - 0.02, rr = WIN.x1 + FT + 0.02;
  add([l, top, z], [wcx, top, z], 0.05, 9);
  add([wcx, top, z], [rr, top, z], 0.05, 9);
  add([l, top, z], [l - 0.01, WIN.y0 + 0.05, z], 0.0, 9);
  add([rr, top, z], [rr + 0.01, WIN.y0 + 0.05, z], 0.0, 9);
  const cols = ["#ffd28a", "#ffb35c", "#fff0c8", "#ff9a5a"];
  pts.forEach((p, i) => {
    const c = new THREE.Color(cols[i % cols.length]);
    mesh(G.sphere(8), new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 6 }), { p: [p.x, p.y - 0.012, p.z], s: [0.008, 0.012, 0.008], parent: scene, shadow: false });
    const s = glowSprite(c, 0.07, 0.55);
    s.position.set(p.x, p.y - 0.012, p.z + 0.005);
    scene.add(s);
  });
  for (const x of [l, wcx, rr]) {
    const L = new THREE.PointLight("#ffb46a", 0.35, 1.6, 2);
    L.position.set(x, top - 0.05, z + 0.08);
    scene.add(L);
  }
}

// the little tree in the corner: a game fir without its snow, baubles, a star, warm lights
function tree() {
  const geo = firGeometry();
  const col = geo.attributes.color;
  for (let i = 0; i < col.count; i++) if (col.getX(i) > 0.8) col.setXYZ(i, 0.16, 0.42, 0.27);
  const g = group(scene, { p: [-0.98, 0.075, -0.36], s: 0.047 });
  mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }), { parent: g, receive: true });
  mesh(G.cyl(16, 1.15), mat("#b8242e", { roughness: 0.5 }), { p: [0, -0.6, 0], s: [0.9, 2.2, 0.9], parent: g });
  const spots = [];
  let seed = 5;
  const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (const [y, rad] of [[2.3, 1.95], [3.6, 1.55], [4.8, 1.1], [5.9, 0.65]])
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2 + r();
      spots.push([Math.cos(a) * rad, y, Math.sin(a) * rad, k % 3, 0.2, a]);
    }
  buildBaubles(g, spots.map((s) => s.slice()), 0).forEach(() => {});
  // the star
  const star = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2, rr = i % 2 ? 0.22 : 0.5;
    star[i ? "lineTo" : "moveTo"](Math.sin(a) * rr, Math.cos(a) * rr);
  }
  const sg = new THREE.ExtrudeGeometry(star, { depth: 0.12, bevelEnabled: false });
  sg.translate(0, 0, -0.06);
  mesh(sg, mat("#ffd84a", { emissive: "#ffb21e", emissiveIntensity: 1.6 }), { p: [0, 7.25, 0], r: [0, 0.6, 0], parent: g });
  // little warm bulbs in the branches
  for (let i = 0; i < 26; i++) {
    const y = 1.9 + r() * 4.4, rad = (2.3 - (y - 1.9) * 0.36) * 0.98, a = r() * Math.PI * 2;
    const c = new THREE.Color(i % 2 ? "#ffcf7a" : "#fff1c8");
    mesh(G.sphere(6), new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 5 }), { p: [Math.cos(a) * rad, y, Math.sin(a) * rad], s: 0.08, parent: g, shadow: false });
  }
  const L = new THREE.PointLight("#ffbe73", 0.35, 1.2, 2);
  L.position.set(-1.0, 0.2, -0.2);
  scene.add(L);
}

// ---- the desk ---------------------------------------------------------------------------------
const DESK = { x0: -1.3, x1: 1.2, z0: -0.62, z1: 0.42 };
function desk() {
  const top = new THREE.MeshStandardMaterial({ map: deskGrain(), roughness: 0.5 });
  mesh(G.box(), top, { s: [DESK.x1 - DESK.x0, 0.05, DESK.z1 - DESK.z0],
    p: [(DESK.x0 + DESK.x1) / 2, -0.025, (DESK.z0 + DESK.z1) / 2], parent: scene, receive: true,
  });
  const body = mat("#6e4428", { roughness: 0.7 });
  mesh(G.box(), body, { p: [(DESK.x0 + DESK.x1) / 2, -0.38, DESK.z0 + 0.06], s: [DESK.x1 - DESK.x0 - 0.06, 0.66, 0.04], parent: scene, receive: true });
  for (const x of [DESK.x0 + 0.05, DESK.x1 - 0.05]) mesh(G.box(), body, { p: [x, -0.4, (DESK.z0 + DESK.z1) / 2], s: [0.06, 0.72, DESK.z1 - DESK.z0 - 0.04], parent: scene, receive: true });
}

// a solid wooden desktop: one warm board, a soft long grain, a few knots, no planks
function deskGrain() {
  return canvasTexture(2048, 1024, (g, w, h) => {
    const base = g.createLinearGradient(0, 0, 0, h);
    base.addColorStop(0, "#b0703f");
    base.addColorStop(0.5, "#bb7b47");
    base.addColorStop(1, "#a8683b");
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    let seed = 17;
    const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    // long, gently waving grain lines along the board
    for (let i = 0; i < 180; i++) {
      const y0 = r() * h, amp = 4 + r() * 14, f = 0.6 + r() * 1.6, ph = r() * 6;
      g.strokeStyle = r() < 0.6 ? `rgba(90, 45, 18, ${0.1 + r() * 0.16})` : `rgba(215, 155, 100, ${0.06 + r() * 0.1})`;
      g.lineWidth = 1 + r() * 3;
      g.beginPath();
      for (let x = 0; x <= w; x += 16) {
        const y = y0 + Math.sin((x / w) * Math.PI * 2 * f + ph) * amp;
        x ? g.lineTo(x, y) : g.moveTo(x, y);
      }
      g.stroke();
    }
    // two soft knots
    for (const [x, y] of [[w * 0.27, h * 0.62], [w * 0.78, h * 0.3]]) {
      const k = g.createRadialGradient(x, y, 2, x, y, 40);
      k.addColorStop(0, "rgba(80, 40, 18, 0.45)");
      k.addColorStop(1, "rgba(80, 40, 18, 0)");
      g.fillStyle = k;
      g.beginPath();
      g.ellipse(x, y, 60, 22, 0, 0, Math.PI * 2);
      g.fill();
    }
  });
}

// the desk lamp: a heavy brass foot, a jointed arm, a green shade, a warm bulb
function lamp() {
  const g = group(scene, { p: [-0.8, 0, -0.46], r: [0, 2.1, 0] });
  const brass = mat("#c99a3e", { metalness: 0.6, roughness: 0.35 });
  mesh(G.cyl(24), brass, { p: [0, 0.012, 0], s: [0.075, 0.024, 0.075], parent: g });
  const a1 = group(g, { p: [0, 0.024, 0], r: [0, 0, -0.25] });
  mesh(G.cyl(10), brass, { p: [0, 0.16, 0], s: [0.009, 0.32, 0.009], parent: a1 });
  const a2 = group(a1, { p: [0, 0.32, 0], r: [0, 0, 1.6] });
  mesh(G.sphere(10), brass, { s: 0.016, parent: a2 });
  mesh(G.cyl(10), brass, { p: [0, 0.13, 0], s: [0.008, 0.26, 0.008], parent: a2 });
  const head = group(a2, { p: [0, 0.26, 0], r: [0, 0, -1.0] });
  const shade = lathe([[0.02, 0], [0.04, -0.03], [0.085, -0.1], [0.086, -0.105]].map(([x, y]) => new THREE.Vector2(x, y)), 28);
  mesh(shade, new THREE.MeshStandardMaterial({ color: "#2f6b4a", roughness: 0.4, side: THREE.DoubleSide }), { parent: head, shadow: false });
  const bulbM = new THREE.MeshStandardMaterial({ color: "#fff3d6", emissive: "#ffd79a", emissiveIntensity: 9 });
  mesh(G.sphere(14), bulbM, { p: [0, -0.07, 0], s: 0.028, parent: head, shadow: false });
  scene.updateMatrixWorld(true);
  const bulb = new THREE.Vector3(0, -0.07, 0).applyMatrix4(head.matrixWorld);
  const spot = new THREE.SpotLight("#ffc27a", 3.2, 3, 0.95, 0.65, 2);
  spot.position.copy(bulb);
  spot.target.position.set(-0.4, 0.05, 0.18);
  spot.castShadow = true;
  spot.shadow.mapSize.set(2048, 2048);
  spot.shadow.bias = -0.0004;
  spot.shadow.radius = 4;
  scene.add(spot, spot.target);
  const glow = new THREE.PointLight("#ffcf8f", 0.25, 1, 2);
  glow.position.copy(bulb).add(new THREE.Vector3(0, 0.05, 0));
  scene.add(glow);
  const halo = glowSprite("#ffd9a0", 0.22, 0.5);
  halo.position.copy(bulb);
  scene.add(halo);
}

// A box with rounded corners in its front view (radius r) and slightly softened edges.
function slab(w, h, d, r) {
  const b = Math.min(0.006, d / 4), iw = w / 2 - b, ih = h / 2 - b, rr = Math.max(0.001, Math.min(r, iw, ih) - b);
  const sh = new THREE.Shape();
  sh.moveTo(-iw + rr, -ih);
  sh.lineTo(iw - rr, -ih);
  sh.absarc(iw - rr, -ih + rr, rr, -Math.PI / 2, 0);
  sh.lineTo(iw, ih - rr);
  sh.absarc(iw - rr, ih - rr, rr, 0, Math.PI / 2);
  sh.lineTo(-iw + rr, ih);
  sh.absarc(-iw + rr, ih - rr, rr, Math.PI / 2, Math.PI);
  sh.lineTo(-iw, -ih + rr);
  sh.absarc(-iw + rr, -ih + rr, rr, Math.PI, Math.PI * 1.5);
  const geo = new THREE.ExtrudeGeometry(sh, { depth: d - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 2, curveSegments: 10 });
  geo.translate(0, 0, -(d - 2 * b) / 2);
  geo.computeVertexNormals();
  return geo;
}

// the TV: a big chunky wooden cabinet with rounded corners, the game on its screen (cropped of
// the game's clock), a knob panel on the right, standing on a plinth
async function tv() {
  const tex = await loadTex(`./frames/${TV_FRAME}.png`);
  const crop = 0.88; // the game's width kept: its clock, in the right corner, is cut
  tex.repeat.set(crop, 1);
  const g = group(scene, { p: [num("tvx", 0.42), 0, num("tvz", -0.44)], r: [0, num("tvr", -0.2), 0] });
  const sw = num("tvw", 0.72), sh = sw / ((crop * 1920) / 1080);
  const pw = 0.15, Wt = sw + 0.16 + pw, Ht = sh + 0.17, Dt = 0.36;
  const case_ = mat("#8a532f", { roughness: 0.42 });
  // it stands on a low wooden plinth resting on the desk, its shadow under it
  const BASE = 0.035;
  mesh(slab(Wt * 0.9, BASE, Dt * 0.92, 0.02), mat("#5e3820", { roughness: 0.5 }), { p: [0, BASE / 2, 0], parent: g, receive: true });
  contactShadow(g, Wt * 1.05, Dt * 1.3, 0.6, 0.002);
  mesh(slab(Wt, Ht, Dt, 0.07), case_, { p: [0, BASE + Ht / 2, 0], parent: g, receive: true });
  const sx = -Wt / 2 + 0.08 + sw / 2, sy = BASE + Ht / 2, px = Wt / 2 - pw / 2 - 0.03;
  // the bezel, set into the front; the screen flush with it
  mesh(slab(sw + 0.05, sh + 0.05, 0.01, 0.045), mat("#2a1d16", { roughness: 0.4 }), { p: [sx, sy, Dt / 2], parent: g });
  // the screen: a rounded rectangle, as an old tube's
  const rs = new THREE.Shape(), rc = 0.035;
  const hw = sw / 2, hh = sh / 2;
  rs.moveTo(-hw + rc, -hh);
  rs.lineTo(hw - rc, -hh);
  rs.quadraticCurveTo(hw, -hh, hw, -hh + rc);
  rs.lineTo(hw, hh - rc);
  rs.quadraticCurveTo(hw, hh, hw - rc, hh);
  rs.lineTo(-hw + rc, hh);
  rs.quadraticCurveTo(-hw, hh, -hw, hh - rc);
  rs.lineTo(-hw, -hh + rc);
  rs.quadraticCurveTo(-hw, -hh, -hw + rc, -hh);
  const sg = new THREE.ShapeGeometry(rs, 8), suv = sg.attributes.uv, spos = sg.attributes.position;
  for (let i = 0; i < suv.count; i++) suv.setXY(i, spos.getX(i) / sw + 0.5, spos.getY(i) / sh + 0.5);
  const screen = mesh(sg, new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(1.3, 1.3, 1.3) }), { p: [sx, sy, Dt / 2 + 0.0052], parent: g, shadow: false });
  screen.userData.keep = true;
  const panel = mat("#d9c39a", { roughness: 0.5 });
  mesh(roundedBox(pw - 0.03, sh + 0.04, 0.012, 0.006, 2), panel, { p: [px, sy, Dt / 2 + 0.002], parent: g });
  for (const y of [sy + sh * 0.25, sy]) {
    mesh(G.cyl(18), mat("#3a2414", { roughness: 0.35 }), { p: [px, y, Dt / 2 + 0.02], s: [0.036, 0.03, 0.036], r: [Math.PI / 2, 0, 0], parent: g });
    mesh(G.box(), gold(), { p: [px, y + 0.016, Dt / 2 + 0.036], s: [0.005, 0.026, 0.003], parent: g });
  }
  for (let i = 0; i < 5; i++) mesh(G.box(), mat("#3a2414"), { p: [px, sy - sh * 0.22 - i * 0.016, Dt / 2 + 0.009], s: [0.08, 0.005, 0.002], parent: g, shadow: false });
  // the screen's blue-ish glow on whatever is in front of it, Reachy first
  scene.updateMatrixWorld(true);
  const front = new THREE.Vector3(sx, sy, Dt / 2 + 0.35).applyMatrix4(g.matrixWorld);
  const L = new THREE.PointLight("#8fb2ff", num("tvLight", 0.9), 2.5, 2);
  L.position.copy(front);
  L.userData.keep = true;
  scene.add(L);
  // for the film: the screen's middle and facing, its size, and what it shows
  const c = new THREE.Vector3(sx, sy, Dt / 2 + 0.0052).applyMatrix4(g.matrixWorld);
  const n = new THREE.Vector3(0, 0, 1).applyQuaternion(g.quaternion);
  TV = { screen, light: L, lightBase: L.intensity, center: c, normal: n, w: sw, h: sh, crop, tex };
  info.tv = { center: c.toArray(), normal: n.toArray(), w: sw, h: sh };
}
let TV = null;

// ---- his foreman's things --------------------------------------------------------------------
// the logbook, open: "Incidents : Micro Duck" in his best handwriting, a list that goes on
function pageTexture(side) {
  return canvasTexture(1024, 1400, (g, w, h) => {
    g.fillStyle = "#efe2c2";
    g.fillRect(0, 0, w, h);
    const grd = side ? g.createLinearGradient(0, 0, w * 0.18, 0) : g.createLinearGradient(w, 0, w * 0.82, 0);
    grd.addColorStop(0, "rgba(120, 80, 40, 0.28)");
    grd.addColorStop(1, "rgba(120, 80, 40, 0)");
    g.fillStyle = grd;
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "rgba(90, 130, 190, 0.35)";
    g.lineWidth = 3;
    for (let y = 320; y < h - 60; y += 92) {
      g.beginPath();
      g.moveTo(60, y);
      g.lineTo(w - 60, y);
      g.stroke();
    }
    g.fillStyle = "#24164f";
    g.strokeStyle = "#24164f";
    g.lineCap = "round";
    const scribble = (x, y, len, seed) => {
      g.lineWidth = 6;
      g.beginPath();
      g.moveTo(x, y);
      for (let k = 0; k < len; k += 14) g.lineTo(x + k, y - 12 - Math.abs(Math.sin(k * 0.13 + seed)) * 22 + (k % 28 ? 0 : 10));
      g.stroke();
    };
    if (!side) {
      g.textAlign = "center";
      g.font = `bold 150px ${FONT_FUN}`;
      g.fillText("Incidents:", w / 2, 160);
      g.font = `bold 140px ${FONT_FUN}`;
      g.fillStyle = "#b0141e";
      g.fillText("Micro Duck", w / 2, 290);
      g.fillStyle = "#24164f";
      g.textAlign = "left";
      g.font = `bold 64px ${FONT_FUN}`;
      for (let i = 0; i < 9; i++) {
        const y = 400 + i * 92;
        scribble(90, y, 640 + ((i * 137) % 220), i);
      }
    } else {
      g.textAlign = "left";
      g.font = `bold 64px ${FONT_FUN}`;
      for (let i = 0; i < 10; i++) {
        const y = 200 + i * 92;
        scribble(70, y, 600 + ((i * 89) % 260), i + 3);
      }
      // a small star in the margin, for the good days
      g.fillStyle = "#e0a21a";
      g.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2, r = i % 2 ? 28 : 64;
        g.lineTo(860 + Math.sin(a) * r, 1240 - Math.cos(a) * r);
      }
      g.fill();
    }
  });
}
function logbook() {
  const g = group(scene, { p: [-0.56, 0, 0.3], r: [0, 0.2, 0] });
  const pw = 0.15, ph = 0.205;
  mesh(roundedBox(pw * 2 + 0.024, 0.008, ph + 0.016, 0.003, 2), mat("#7d1f26", { roughness: 0.6 }), { p: [0, 0.004, 0], parent: g, receive: true });
  // the pages: a thin stack each side, tipped up a little at the spine
  const block = mat("#efe3c6", { roughness: 0.9 });
  for (const s of [-1, 1]) {
    const side = group(g, { p: [0, 0.008, 0], r: [0, 0, s * -0.07] });
    mesh(G.box(), block, { p: [s * (pw / 2 + 0.002), 0.006, 0], s: [pw, 0.012, ph], parent: side, receive: true });
    mesh(G.plane(), new THREE.MeshStandardMaterial({ map: pageTexture(s > 0 ? 1 : 0), roughness: 0.9 }), {
      p: [s * (pw / 2 + 0.002), 0.0125, 0], s: [pw, ph, 1], r: [-Math.PI / 2, 0, 0], parent: side, receive: true,
    });
  }
  // a red ribbon bookmark and his pencil
  mesh(G.box(), mat("#c0262f"), { p: [0.02, 0.022, ph / 2 + 0.03], s: [0.008, 0.001, 0.07], r: [0, 0.3, 0], parent: g });
  const pencil = group(g, { p: [0.21, 0.006, 0.02], r: [0, 0.35, Math.PI / 2] });
  mesh(G.cyl(6), mat("#f2b83a"), { s: [0.0045, 0.15, 0.0045], parent: pencil });
  mesh(G.cone(6), mat("#e8c9a0"), { p: [0, -0.087, 0], s: [0.0045, 0.024, 0.0045], r: [Math.PI, 0, 0], parent: pencil });
  mesh(G.cyl(8), mat("#e88aa0"), { p: [0, 0.08, 0], s: [0.005, 0.012, 0.005], parent: pencil });
}

// a mug of hot cocoa, marshmallows on top, a curl of steam
// Santa's snack, where the cocoa was: a plate of Christmas cookies (a gingerbread man, an iced
// star, a round one with sprinkles) and a glass of milk
function snack() {
  const g = group(scene, { p: [num("snackX", -0.05), 0, num("snackZ", 0.23)], r: [0, 0.3, 0] });
  // the plate: white, a red rim, a soft dish
  const plate = lathe([[0.001, 0], [0.05, 0], [0.068, 0.008], [0.075, 0.011], [0.072, 0.012], [0.062, 0.006], [0.001, 0.005]].map(([x, y]) => new THREE.Vector2(x, y)), 40);
  mesh(plate, mat("#fbf7f0", { roughness: 0.3 }), { parent: g, receive: true });
  mesh(G.torus(0.06, Math.PI * 2, 40), mat("#d8303a", { roughness: 0.35 }), { p: [0, 0.0105, 0], s: [0.0715, 0.0715, 0.0715], r: [Math.PI / 2, 0, 0], parent: g, shadow: false });
  const dough = mat("#c98b4a", { roughness: 0.8 }), icing = mat("#fff8ee", { roughness: 0.6 });
  const flat = (shape, depth) => new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: 0.0012, bevelSize: 0.0012, bevelSegments: 2, curveSegments: 10 });
  // the gingerbread man
  {
    const sh = new THREE.Shape();
    sh.absarc(0, 0.022, 0.009, 0, Math.PI * 2);
    const body = new THREE.Shape();
    body.moveTo(-0.007, 0.013); body.lineTo(-0.02, 0.01); body.quadraticCurveTo(-0.024, 0.004, -0.019, 0.002); body.lineTo(-0.008, 0.003);
    body.lineTo(-0.016, -0.02); body.quadraticCurveTo(-0.012, -0.026, -0.006, -0.021); body.lineTo(0, -0.01);
    body.lineTo(0.006, -0.021); body.quadraticCurveTo(0.012, -0.026, 0.016, -0.02); body.lineTo(0.008, 0.003);
    body.lineTo(0.019, 0.002); body.quadraticCurveTo(0.024, 0.004, 0.02, 0.01); body.lineTo(0.007, 0.013); body.closePath();
    const man = group(g, { p: [-0.018, 0.012, 0.012], r: [-Math.PI / 2, 0, 0.4] });
    mesh(flat(sh, 0.004), dough, { parent: man });
    mesh(flat(body, 0.004), dough, { parent: man });
    for (const [x, y] of [[-0.003, 0.024], [0.003, 0.024], [0, 0.006], [0, -0.001]]) mesh(G.sphere(8), icing, { p: [x, y, 0.0055], s: 0.0016, parent: man, shadow: false });
    mesh(G.torus(0.25, Math.PI, 12), icing, { p: [0, 0.019, 0.0053], s: 0.004, r: [0, 0, Math.PI], parent: man, shadow: false });
  }
  // the iced star, leaning on the others
  {
    const st = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? 0.009 : 0.021, a = (i / 10) * Math.PI * 2 + Math.PI / 2;
      i ? st.lineTo(Math.cos(a) * r, Math.sin(a) * r) : st.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    st.closePath();
    const star = group(g, { p: [0.024, 0.016, -0.006], r: [-Math.PI / 2 + 0.25, 0, -0.3] });
    mesh(flat(st, 0.004), mat("#e9c27c", { roughness: 0.7 }), { parent: star });
    const top = mesh(flat(st, 0.0012), mat("#5fbf73", { roughness: 0.5 }), { p: [0, 0, 0.0045], s: [0.78, 0.78, 1], parent: star, shadow: false });
    top.castShadow = false;
  }
  // the round one, red and white sprinkles
  {
    const c = group(g, { p: [0.006, 0.012, 0.03], r: [0, 0.4, 0] });
    mesh(G.cyl(28), dough, { s: [0.019, 0.005, 0.019], parent: c });
    mesh(G.cyl(28), icing, { p: [0, 0.003, 0], s: [0.016, 0.0015, 0.016], parent: c, shadow: false });
    for (let i = 0; i < 12; i++) {
      const a = i * 2.4, r = 0.004 + (i % 4) * 0.003;
      mesh(G.box(), mat(i % 2 ? "#e5343a" : "#2fa35a"), { p: [Math.cos(a) * r, 0.0042, Math.sin(a) * r], s: [0.004, 0.0012, 0.0012], r: [0, a, 0], parent: c, shadow: false });
    }
  }
  // the glass of milk, beside the plate
  const gl = group(scene, { p: [num("milkX", 0.05), 0, num("milkZ", 0.15)] });
  const H = 0.1;
  const glass = new THREE.MeshPhysicalMaterial({ color: "#eef4ff", roughness: 0.05, transmission: 0, transparent: true, opacity: 0.28, clearcoat: 1, clearcoatRoughness: 0.05, depthWrite: false, side: THREE.DoubleSide });
  addRim(glass, 1.5);
  mesh(lathe([[0.001, 0], [0.026, 0], [0.03, H], [0.0285, H], [0.0245, 0.006], [0.001, 0.006]].map(([x, y]) => new THREE.Vector2(x, y)), 36), glass, { parent: gl, shadow: false });
  mesh(lathe([[0.001, 0.006], [0.0242, 0.006], [0.0274, H * 0.78], [0.001, H * 0.78]].map(([x, y]) => new THREE.Vector2(x, y)), 36), mat("#fbf8f2", { roughness: 0.4 }), { parent: gl });
}

// a small wrapped present, the game's own paper and bow
function present() {
  const g = group(scene, { p: [0.14, 0, 0.27], r: [0, 0.5, 0], s: 0.075 });
  const m = new THREE.MeshStandardMaterial({ map: paperTexture({ id: "desk", color: "#2f6fd6", seal: "star" }), roughness: 0.55 });
  mesh(G.rbox(0.05), m, { p: [0, 0.4, 0], s: [1, 0.8, 1], parent: g, receive: true });
  const rib = group(g, { p: [0, 0.4, 0] });
  const rm = mat("#e5343a", { roughness: 0.45 });
  mesh(G.box(), rm, { s: [1.03, 0.84, 0.14], parent: rib });
  mesh(G.box(), rm, { s: [0.14, 0.84, 1.03], parent: rib });
  bow("#e5343a", 0.9, g, [0, 0.86, 0]);
}

// a holly sprig: three glossy leaves and their berries
function holly() {
  const g = group(scene, { p: [-0.22, 0.004, 0.33], r: [0, 0.9, 0], s: 1.05 });
  const leaf = new THREE.Shape();
  leaf.moveTo(0, 0);
  const pts = [[0.012, 0.01], [0.009, 0.02], [0.016, 0.03], [0.01, 0.042], [0.014, 0.052], [0, 0.068], [-0.014, 0.052], [-0.01, 0.042], [-0.016, 0.03], [-0.009, 0.02], [-0.012, 0.01]];
  pts.forEach(([x, y]) => leaf.lineTo(x, y));
  leaf.lineTo(0, 0);
  const lg = new THREE.ExtrudeGeometry(leaf, { depth: 0.0015, bevelEnabled: false });
  // folded along the midrib and curled at the tip, as a real holly leaf
  const lp = lg.attributes.position;
  for (let i = 0; i < lp.count; i++) lp.setZ(i, lp.getZ(i) + Math.abs(lp.getX(i)) * 0.55 + (lp.getY(i) / 0.068) ** 2 * 0.008);
  lg.computeVertexNormals();
  const lm = mat("#23802f", { roughness: 0.35, side: THREE.DoubleSide });
  for (const a of [-0.9, 0.1, 1.1]) mesh(lg, lm, { r: [-Math.PI / 2 + 0.15, 0, a], parent: g });
  for (const [x, z] of [[0.004, 0.003], [-0.006, 0.006], [0.001, -0.007]]) mesh(G.sphere(12), mat("#d0202c", { roughness: 0.25 }), { p: [x, 0.008, z], s: 0.0075, parent: g });
}

// his pocket watch, open, its chain coiled beside it: always on time
function watch() {
  const g = group(scene, { p: [0.36, 0, 0.24], r: [0, -0.3, 0], s: 1.2 });
  mesh(G.cyl(32), gold(), { p: [0, 0.006, 0], s: [0.036, 0.012, 0.036], parent: g });
  mesh(G.circle(32), new THREE.MeshStandardMaterial({ map: clockFaceTexture(), roughness: 0.3 }), { p: [0, 0.0125, 0], s: 0.062, r: [-Math.PI / 2, 0, 0], parent: g, shadow: false });
  const hand = mat("#2a1a10");
  mesh(G.box(), hand, { p: [0, 0.0135, -0.008], s: [0.002, 0.001, 0.018], parent: g, shadow: false });
  mesh(G.box(), hand, { p: [0.007, 0.0135, 0.0], s: [0.014, 0.001, 0.0018], r: [0, -0.5, 0], parent: g, shadow: false });
  mesh(G.cyl(10), gold(), { p: [0, 0.006, -0.042], s: [0.005, 0.008, 0.005], r: [Math.PI / 2, 0, 0], parent: g });
  mesh(G.torus(0.25), gold(), { p: [0, 0.006, -0.05], s: 0.006, r: [0, Math.PI / 2, 0], parent: g });
  // the open lid, standing up behind
  const lid = group(g, { p: [0, 0.012, -0.036], r: [-1.25, 0, 0] });
  mesh(G.cyl(32), gold(), { p: [0, 0, -0.036], s: [0.036, 0.004, 0.036], parent: lid });
  // the chain, coiled
  const link = mat("#e0b04a", { metalness: 0.6, roughness: 0.3 });
  for (let i = 0; i < 30; i++) {
    const t = i / 30, a = t * Math.PI * 3.2, r = 0.02 + t * 0.03;
    mesh(G.torus(0.3, Math.PI * 2, 10), link, { p: [-0.06 + Math.cos(a) * r * 0.6, 0.002, -0.05 + Math.sin(a) * r], s: 0.0035, r: [Math.PI / 2, 0, a], parent: g, shadow: false });
  }
}

// ---- Reachy ---------------------------------------------------------------------------------
// Rotates `node` by `angle` about a world axis through a world point, keeping its parent.
function rotateAbout(node, point, axis, angle) {
  node.updateMatrixWorld(true);
  const m = new THREE.Matrix4().makeTranslation(point.x, point.y, point.z)
    .multiply(new THREE.Matrix4().makeRotationAxis(axis.clone().normalize(), angle))
    .multiply(new THREE.Matrix4().makeTranslation(-point.x, -point.y, -point.z))
    .multiply(node.matrixWorld);
  const local = new THREE.Matrix4().copy(node.parent.matrixWorld).invert().multiply(m);
  local.decompose(node.position, node.quaternion, node.scale);
  node.updateMatrixWorld(true);
}
// the box of a node's own meshes, without its children joints
function ownBox(node) {
  const box = new THREE.Box3();
  node.updateMatrixWorld(true);
  const walk = (o) => {
    for (const c of o.children) {
      if (c.userData && c.userData.joint) continue;
      if (c.isMesh) box.expandByObject(c);
      else walk(c);
    }
  };
  walk(node);
  return box;
}

const info = {};

// The world positions of a mesh's vertices.
function worldPoints(m) {
  m.updateMatrixWorld(true);
  const p = m.geometry.attributes.position, v = new THREE.Vector3(), out = [];
  for (let i = 0; i < p.count; i++) out.push(v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld).clone());
  return out;
}
// A node's own meshes (not those of its child joints).
function ownMeshes(node) {
  const out = [];
  const walk = (o) => {
    for (const c of o.children) {
      if (c.userData && c.userData.joint) continue;
      if (c.isMesh) out.push(c);
      walk(c);
    }
  };
  walk(node);
  return out;
}
const isWhite = (m) => m.userData.white;

// An ink outline, as the game's toon look: the back faces, pushed out along smooth normals.
const inkM = (color, width) => {
  const m = new THREE.MeshBasicMaterial({ color, side: THREE.BackSide });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>\n  transformed += normalize(normal) * ${width.toFixed(5)};`);
  };
  m.customProgramCacheKey = () => `ink${width}`;
  return m;
};
function outline(m, material) {
  const g = m.geometry.clone();
  for (const k of Object.keys(g.attributes)) if (k !== "position") g.deleteAttribute(k);
  const merged = mergeVertices(g, 1e-4);
  merged.computeVertexNormals();
  const o = new THREE.Mesh(merged, material);
  o.castShadow = false;
  o.raycast = () => {};
  m.add(o);
  return o;
}

// A red rib knit: columns of V stitches, a colour map and a bump map from the same drawing.
function knitTexture() {
  const draw = (bump) => (g, w, h) => {
    g.fillStyle = bump ? "#202020" : "#a51e29";
    g.fillRect(0, 0, w, h);
    const cw = w / 8, rh = h / 16;
    for (let c = 0; c < 8; c++) for (let r = 0; r < 16; r++) {
      const x = c * cw, y = r * rh;
      for (const side of [-1, 1]) {
        const k = 0.85 + 0.3 * Math.abs(Math.sin(c * 7.1 + r * 3.3 + side));
        g.fillStyle = bump ? "#e0e0e0" : `rgb(${Math.round(214 * k)},${Math.round(46 * k)},${Math.round(56 * k)})`;
        g.beginPath();
        g.ellipse(x + cw / 2 + side * cw * 0.22, y + rh * 0.55, cw * 0.24, rh * 0.62, side * 0.55, 0, Math.PI * 2);
        g.fill();
      }
    }
  };
  const opt = { repeat: [1, 1] };
  return { map: canvasTexture(256, 256, draw(false), opt), bump: canvasTexture(256, 256, draw(true), { ...opt, linear: true }) };
}

async function reachy() {
  const model = await loadReachy();
  if (!model) throw new Error("no Reachy model");
  const { group: r, joints: J } = model;
  const antennaNodes = new Set([J.left_antenna, J.right_antenna]);
  const inBody = (o) => { for (let p = o; p; p = p.parent) if (antennaNodes.has(p)) return "antenna"; return "body"; };
  const meshes = [];
  r.traverse((o) => o.isMesh && meshes.push(o));
  const ink = inkM("#2b1a12", num("ink", 0.0013));
  const antInk = inkM("#e8d2b4", num("antInk", 0.0011));
  for (const o of meshes) {
    o.castShadow = true;
    o.receiveShadow = true;
    const src = o.material;
    const c = src.color.clone();
    o.userData.src = "#" + c.getHexString() + (src.opacity < 1 ? "/" + src.opacity : "");
    const part = inBody(o);
    // matte, as the rest of the set (the game's soft toy look): the model's own colours with the
    // darks pushed down so the parts read: the white shells warm, the base and the glasses' frames
    // charcoal, the lenses dark, the antennas' mounts grey; no gloss, no strong highlight
    const hex = o.userData.src.slice(1, 7);
    const white = (o.userData.white = c.r > 0.99 && c.g > 0.99 && part === "body");
    const LOOK = {
      "7a7a7a": ["#1c1e23", 0.75, 0], // the glasses' frame, round both lenses, and the bridge
      "585858": ["#2b2e35", 0.75, 0], // the ring inside each frame
      "bbbbbb": ["#3a3f48", 0.6, 0], // the lens's own face, behind the glass
      "959595": ["#45484f", 0.85, 0], // the base and the dark inner parts
      "8c9195": ["#5a5f66", 0.85, 0],
      "b1b7bc": ["#8d939a", 0.85, 0],
    };
    let [col, rough, coat] = LOOK[hex] ?? [c, 0.85, 0];
    if (white) [col, rough, coat] = ["#e9e4da", 0.85, 0];
    if (part === "antenna" && (hex === "ffffff" || hex === "dce2e7")) [col, rough, coat] = [hex === "ffffff" ? "#7c8189" : "#9aa0a7", 0.75, 0];
    const m = new THREE.MeshPhysicalMaterial({
      color: col,
      roughness: rough,
      clearcoat: coat,
      clearcoatRoughness: 0.3,
      transparent: src.opacity < 1 || src.transparent,
      opacity: src.opacity,
      side: THREE.DoubleSide,
    });
    // the lenses' glass: soft, a faint sheen, no mirror highlight
    if (src.opacity < 1) Object.assign(m, { color: new THREE.Color("#b8c4d0"), opacity: 0.16, roughness: 0.45, clearcoat: 0, depthWrite: false });
    if (part === "antenna" && c.r < 0.05) m.color.set("#26262b");
    addRim(m, white ? 0.25 : 0.35); // the game's characters' soft rim
    // the faceted CAD mesh, shaded smoothly with its edges kept
    o.geometry = toCreasedNormals(o.geometry, Math.PI / 5);
    o.material = m;
    // the panel lines of the white shells: their sharp creases, drawn thin and dark
    if (white && o.geometry.attributes.position.count > 5000) {
      const e = new THREE.LineSegments(new THREE.EdgesGeometry(o.geometry, num("crease", 38)), new THREE.LineBasicMaterial({ color: "#5d5449", transparent: true, opacity: num("lines", 0.35) }));
      e.raycast = () => {};
      o.add(e);
    }
    if ((params.get("hl") ?? "").split(",").includes(o.userData.src.slice(1, 7))) { m.color.set("#ff00ff"); m.emissive?.set("#550055"); }
  }
  const root = group(scene, { p: REACHY_AT });
  root.add(r);
  root.updateMatrixWorld(true);
  if (params.has("inv")) {
    const jn = (o) => { for (let p = o; p; p = p.parent) if (p.userData && p.userData.joint) return p.userData.joint; return "-"; };
    info.inv = meshes.map((o) => { const b = new THREE.Box3().setFromObject(o); const c = o.userData.src; return [jn(o), o.name, c, o.geometry.attributes.position.count, b.min.toArray().map((x) => +x.toFixed(3)), b.max.toArray().map((x) => +x.toFixed(3))]; });
  }
  const head = J.passive_7_z;

  // his antennas: a rod along each of the model's own, a little thicker than the real one,
  // so it reads on a phone, dark with a warm edge
  const rodM = new THREE.MeshPhysicalMaterial({ color: "#1e1e24", roughness: 0.6 });
  addRim(rodM, 1.2);
  for (const a of [J.left_antenna, J.right_antenna]) {
    const rod = a.children.find((c) => c.isMesh && c.material.color.r < 0.2 && c.geometry.attributes.position.count > 100);
    if (!rod) continue;
    const p = rod.geometry.attributes.position, v = new THREE.Vector3();
    let lo = null, hi = null;
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(rod.matrix);
      if (!lo || v.y > lo.y) lo = v.clone(); // the root, near the head (the rod runs along -y)
      if (!hi || v.y < hi.y) hi = v.clone(); // the tip
    }
    const len = lo.distanceTo(hi), rr = num("antR", 0.0032);
    const geo = new THREE.CylinderGeometry(rr * 0.8, rr, len, 10);
    const stick = mesh(geo, rodM, { parent: a });
    stick.position.copy(lo).add(hi).multiplyScalar(0.5);
    stick.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), hi.clone().sub(lo).normalize());
    info.rodLen = len;
  }

  // the top of his head: the highest points of the white shell, round its middle
  const shell = ownMeshes(head).filter(isWhite);
  const pts = shell.flatMap(worldPoints);
  const topY = Math.max(...pts.map((p) => p.y));
  const crown = pts.filter((p) => p.y > topY - 0.006);
  const top = crown.reduce((a, p) => a.add(p), new THREE.Vector3()).divideScalar(crown.length);
  info.top = top.toArray();
  info.antennaBases = [J.left_antenna, J.right_antenna].map((a) => a.getWorldPosition(new THREE.Vector3()).toArray());
  if (params.has("probe")) {
    const inv = head.matrixWorld.clone().invert();
    const loc = pts.map((p) => p.clone().applyMatrix4(inv));
    const bb = new THREE.Box3().setFromPoints(loc);
    info.probe = { bbMin: bb.min.toArray(), bbMax: bb.max.toArray(), upInHead: new THREE.Vector3(0, 1, 0).transformDirection(inv).toArray(), topLocal: top.clone().applyMatrix4(inv).toArray(), antLocal: [J.left_antenna, J.right_antenna].map((a) => a.getWorldPosition(new THREE.Vector3()).applyMatrix4(inv).toArray()), n: loc.length };
  }

  // the scarf: round the top of his body, just wider than the shell at that height
  const body = J.yaw_body;
  const bodyPts = ownMeshes(body).filter(isWhite).flatMap(worldPoints);
  const bodyTop = Math.max(...bodyPts.map((p) => p.y));
  // the body's own axis: the middle of its shell (the joint's origin is elsewhere)
  const axis = new THREE.Box3().setFromPoints(bodyPts).getCenter(new THREE.Vector3());
  // just under the lowest edge of his head, where it overhangs the body
  const tube = num("scarfTube", 0.0075), TALL = 1.9;
  const bodyR = Math.max(...bodyPts.map((p) => Math.hypot(p.x - axis.x, p.z - axis.z)));
  const headLow = Math.min(...ownMeshes(head).flatMap(worldPoints).filter((p) => Math.hypot(p.x - axis.x, p.z - axis.z) < bodyR + 0.03).map((p) => p.y));
  const scarfY = Math.min(bodyTop, headLow) - tube * TALL - num("scarfDrop", 0.007);
  const ring = bodyPts.filter((p) => Math.abs(p.y - scarfY) < tube * 1.3);
  const ringX = Math.max(...ring.map((p) => Math.abs(p.x - axis.x))), ringZ = Math.max(...ring.map((p) => Math.abs(p.z - axis.z)));
  const ringR = Math.max(ringX, ringZ);
  info.scarf = { bodyTop, headLow, scarfY, ringX, ringZ };
  // a soft knitted scarf: a thin band that sags a little at the front, a knot on his chest and
  // two tails that hang along his body, all in a red rib knit with a cream stripe near the ends
  const R = ringR + tube * 0.75;
  const scarf = group(scene, { p: [axis.x, scarfY, axis.z] });
  const st = num("scarfTube", 0.0075); // the band's half thickness, much thinner than before
  // the body's radius at a height and an angle round it (scarf frame: y relative to scarfY,
  // the angle from +z towards +x), from its own shell, so the knit hugs it
  const radAt = (() => {
    const bins = new Map(), NSEC = 36;
    const sec = (a) => ((Math.round((a / (Math.PI * 2)) * NSEC) % NSEC) + NSEC) % NSEC;
    for (const p of bodyPts) {
      const dx = p.x - axis.x, dz = p.z - axis.z;
      const key = Math.round((p.y - scarfY) / 0.002) * 100 + sec(Math.atan2(dx, dz));
      bins.set(key, Math.max(bins.get(key) ?? 0, Math.hypot(dx, dz)));
    }
    return (y, a = null) => {
      const k = Math.round(y / 0.002);
      let r = 0;
      for (let d = -2; d <= 2; d++) {
        if (a == null) for (let q = 0; q < NSEC; q++) r = Math.max(r, bins.get((k + d) * 100 + q) ?? 0);
        else for (let e = -1; e <= 1; e++) r = Math.max(r, bins.get((k + d) * 100 + ((sec(a) + e + NSEC) % NSEC)) ?? 0);
      }
      return r || ringR;
    };
  })();
  // the top edge of his body round him (scarf frame), and a circular smoothing
  const topAt = (a) => {
    let t = -1;
    for (const p of bodyPts) {
      const dx = p.x - axis.x, dz = p.z - axis.z;
      let d = Math.atan2(dx, dz) - a;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      if (Math.abs(d) < 0.12 && Math.hypot(dx, dz) > ringR * 0.75) t = Math.max(t, p.y - scarfY);
    }
    return t;
  };
  const smooth = (v, passes, loop) => {
    let a = v.slice();
    for (let k = 0; k < passes; k++) a = a.map((x, i) => {
      const n = a.length, l = loop ? a[(i - 1 + n) % n] : a[Math.max(0, i - 1)], r = loop ? a[(i + 1) % n] : a[Math.min(n - 1, i + 1)];
      return (l + 2 * x + r) / 4;
    });
    return a;
  };
  const knit = knitTexture();
  const knitM = new THREE.MeshStandardMaterial({ color: "#ffffff", map: knit.map, bumpMap: knit.bump, bumpScale: 0.5, roughness: 0.95 });
  knitM.sheen = 0;
  addRim(knitM, 0.8);
  const front = -0.9 + num("knotAt", -0.12); // where the knot sits, round his body
  const SAG = num("sag", 0.014);
  const sagAt = (a) => -SAG * Math.max(0, Math.cos(a - front)) ** 2;
  // the band: a flattened tube that follows the body, a soft wave along it (the knit's give)
  {
    const NA = 96, NT = 12, pos = [], uv = [], idx = [];
    const angs = [...Array(NA)].map((_, i) => (i / NA) * Math.PI * 2);
    const Y0 = smooth(angs.map((a) => Math.min(sagAt(a), topAt(a) - st * 1.7) + Math.sin(a * 5) * 0.0008), 6, true);
    const R0 = smooth(angs.map((a, i) => radAt(Y0[i], a)), 6, true);
    info.scarf.band = [Math.min(...Y0), Math.max(...Y0)];
    for (let i = 0; i <= NA; i++) {
      const a = (i / NA) * Math.PI * 2, y0 = Y0[i % NA];
      const rr = R0[i % NA] + st * 0.8;
      const fat = 0.8 + 0.35 * Math.max(0, Math.cos(a - front)) ** 2; // bunched up at the knot
      for (let j = 0; j <= NT; j++) {
        const b = (j / NT) * Math.PI * 2;
        const rad = rr + (Math.cos(b) * 0.75 + 0.1) * st * fat, y = y0 + Math.sin(b) * st * 1.9 * fat;
        pos.push(Math.sin(a) * rad, y, Math.cos(a) * rad);
        uv.push((i / NA) * 30, (j / NT) * 1.5);
      }
    }
    for (let i = 0; i < NA; i++) for (let j = 0; j < NT; j++) {
      const q = i * (NT + 1) + j, r2 = q + NT + 1;
      idx.push(q, r2, q + 1, r2, r2 + 1, q + 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    const m = mesh(g, knitM, { parent: scarf });
    m.castShadow = true;
  }
  // the knot: a squashed, slightly twisted lump on the band
  const ky = Math.min(sagAt(front), topAt(front) - st * 1.7) - st * 0.4, kr = radAt(ky, front) + st * 1.4;
  {
    const g = new THREE.SphereGeometry(1, 20, 14);
    const kp = g.attributes.position;
    for (let i = 0; i < kp.count; i++) {
      const x = kp.getX(i), y = kp.getY(i), z = kp.getZ(i);
      kp.setXYZ(i, x * 0.0125 * (1 + 0.25 * y), y * 0.0105, z * 0.006 * (1 + 0.25 * Math.sin(x * 4 + y * 2)));
    }
    g.computeVertexNormals();
    const uvs = g.attributes.uv;
    for (let i = 0; i < uvs.count; i++) uvs.setXY(i, uvs.getX(i) * 4, uvs.getY(i) * 2);
    const k = mesh(g, knitM, { parent: scarf, p: [Math.sin(front) * kr, ky, Math.cos(front) * kr], r: [-0.15, front, 0.3] });
    k.castShadow = true;
  }
  // the tails: knitted strips wrapped on the body below the knot, a little apart, one longer,
  // their ends flared, a cream stripe and a fringe
  for (const [da, len, swing] of [[-0.13, num("tail1", 0.075), 0.08], [0.1, num("tail2", 0.06), -0.06]]) {
    const w = 0.021, th = 0.0035, NS = 30;
    const g = new THREE.BoxGeometry(w, 1, th, 4, NS, 1);
    const prof = smooth([...Array(NS + 1)].map((_, k) => { const ss = k / NS; return radAt(ky - 0.006 - ss * len, front + da + swing * ss * ss); }), 8, false);
    for (let k = 1; k <= NS; k++) prof[k] = Math.max(prof[k], prof[k - 1] - 0.0015 / NS * 10); // never tucked back in
    const rAt = (ss) => prof[Math.min(NS, Math.round(ss * NS))];
    const gp = g.attributes.position, guv = g.attributes.uv;
    for (let i = 0; i < gp.count; i++) {
      const x = gp.getX(i), s = 0.5 - gp.getY(i), z = gp.getZ(i); // s: 0 at the knot, 1 at the end
      const y = ky - 0.006 - s * len;
      const flare = 1 + 0.25 * s * s;
      const a0 = front + da + swing * s * s, a = a0 + (x * flare) / (rAt(s) + 0.004);
      const rad = rAt(s) + 0.0035 + th / 2 + z + 0.002 * Math.sin(s * 5 + da * 20) + (1 - s) ** 6 * 0.006;
      gp.setXYZ(i, Math.sin(a) * rad, y, Math.cos(a) * rad);
      guv.setXY(i, (x / w + 0.5) * 1.6, s * len * 60);
    }
    g.computeVertexNormals();
    const t = mesh(g, knitM, { parent: scarf });
    t.castShadow = true;
    // the cream stripe near the end, and a short fringe under it
    const ys = ky - 0.006 - len * 0.82, ae = front + da + swing * 0.67, re = rAt(0.82) + 0.0045;
    const stripe = new THREE.CylinderGeometry(re + th * 0.6, re + th * 0.6, len * 0.09, 24, 1, true, ae - (w * 0.55) / re, (w * 1.1) / re);
    mesh(stripe, mat("#f3ead8", { roughness: 0.95 }), { parent: scarf, p: [0, ys, 0], shadow: false });
    const yEnd = ky - 0.006 - len, aE = front + da + swing, rE = rAt(1) + 0.0045;
    for (let f = 0; f < 6; f++) {
      const af = aE + ((f / 5 - 0.5) * w * 1.15) / rE;
      const fr = mesh(new THREE.CylinderGeometry(0.0011, 0.0013, 0.007, 5), mat("#b8222d", { roughness: 1 }), { parent: scarf, shadow: false });
      fr.position.set(Math.sin(af) * rE, yEnd - 0.003, Math.cos(af) * rE);
      fr.rotation.set(0.15 * Math.sin(f * 2.3), 0, 0.2 * Math.cos(f * 1.7));
    }
  }
  info.scarf.knot = [front, ky, kr];
  body.attach(scarf);

  // the Santa hat, fitted to his head: its brim is a loop laid on the head shell itself (an
  // ellipse in plan, centred between the antennas' mounts, each point set on the shell's height
  // there), the cloth rises from it and never dips under the shell; it hangs on the head node,
  // so it moves with every turn and nod
  const hat = fittedHat(head, ownMeshes(head).filter((m) => m.geometry.attributes.position.count > 20), info.antennaBases, ink);
  hat.visible = !params.has("noHat");

  // the pose: the body turned towards the TV, the head back towards us, a small proud tilt,
  // the antennas up and a little apart
  root.rotation.y = POSE.body;
  root.updateMatrixWorld(true);
  setJoint(model, "yaw_body", POSE.yaw);
  setJoint(model, "left_antenna", POSE.antL);
  setJoint(model, "right_antenna", POSE.antR);
  root.updateMatrixWorld(true);
  const hc = ownBox(head).getCenter(new THREE.Vector3());
  const side = new THREE.Vector3(1, 0, 0).applyQuaternion(head.getWorldQuaternion(new THREE.Quaternion()));
  RIG = { model, root, head, hc: hc.clone(), rest: { p: head.position.clone(), q: head.quaternion.clone() } };
  pose({});
  info.side = side.toArray();
}
// A Santa hat made for one head: `shell` are the head's meshes (world space, at rest), `ants` the
// antennas' mounts. The brim's plan is an ellipse between the mounts; the brim follows the shell's
// height all round; every ring of the cone is kept above the shell, so nothing clips.
function fittedHat(head, shell, ants, ink) {
  // the shell's height at a point of the plan: a ray straight down onto it
  const ray = new THREE.Raycaster(), down = new THREE.Vector3(0, -1, 0);
  for (const m of shell) m.updateMatrixWorld(true);
  const hAt = (x, z) => {
    ray.set(new THREE.Vector3(x, 2, z), down);
    const hit = ray.intersectObjects(shell, false)[0];
    return hit ? hit.point.y : -Infinity;
  };
  const [aL, aR] = ants.map((a) => new THREE.Vector3(...a));
  const lat = aR.clone().sub(aL).setY(0); // across the head, from one mount to the other
  const half = lat.length() / 2;
  lat.normalize();
  const fwd = new THREE.Vector3(-lat.z, 0, lat.x); // the head's front, in plan
  if (fwd.z < 0) fwd.negate(); // towards the room
  const c0 = aL.clone().add(aR).multiplyScalar(0.5).addScaledVector(fwd, num("hatFwd", 0.03));
  const A = half * num("hatW", 0.62), B = num("hatD", 0.032); // half-width (across), half-depth
  const N = 56, rings = 22, H = num("hatH", 0.07);
  const brim = [];
  for (let i = 0; i < N; i++) {
    const th = (i / N) * Math.PI * 2;
    const q = c0.clone().addScaledVector(lat, Math.cos(th) * A).addScaledVector(fwd, Math.sin(th) * B);
    q.y = hAt(q.x, q.z);
    brim.push(q);
  }
  info.hatMiss = brim.filter((p) => !isFinite(p.y)).length;
  if (info.hatMiss) return new THREE.Group();
  const yb = brim.reduce((s, p) => s + p.y, 0) / N;
  const base = new THREE.Vector3(c0.x, yb, c0.z);
  // the middle line: up, leaning a little to his left and back, the tip flopping over
  const side = lat.clone().multiplyScalar(-1), back = fwd.clone().multiplyScalar(-1);
  const flop = side.clone().multiplyScalar(num("hatSide", 0.9)).addScaledVector(back, num("hatBack", -0.35)).normalize();
  const spine = new THREE.CubicBezierCurve3(
    base.clone(),
    base.clone().add(new THREE.Vector3(0, H * 0.6, 0)),
    base.clone().add(new THREE.Vector3(0, H * 1.05, 0)).addScaledVector(flop, H * 0.25),
    base.clone().add(new THREE.Vector3(0, H * 0.62, 0)).addScaledVector(flop, H * 0.78),
  );
  const rad = (t) => Math.pow(1 - t, 0.9) * (1 + 0.12 * Math.sin(Math.PI * t));
  const pos = [], idx = [];
  for (let r = 0; r <= rings; r++) {
    const t = r / rings, sp = spine.getPointAt(t), k = rad(t);
    for (let i = 0; i <= N; i++) {
      const b = brim[i % N];
      const v = sp.clone().add(new THREE.Vector3(b.x - base.x, (b.y - base.y) * k * k, b.z - base.z).multiplyScalar(k));
      if (t < 0.6) v.y = Math.max(v.y, hAt(v.x, v.z) + 0.0025 * Math.min(1, t * 12));
      pos.push(v.x, v.y, v.z);
    }
  }
  for (let r = 0; r < rings; r++)
    for (let i = 0; i < N; i++) {
      const a = r * (N + 1) + i, b2 = a + N + 1;
      idx.push(a, b2, a + 1, a + 1, b2, b2 + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const hat = new THREE.Group();
  scene.add(hat);
  const cloth = mat("#d22f38", { roughness: 0.8, rim: true });
  cloth.side = THREE.DoubleSide;
  const cone = mesh(g, cloth, { parent: hat });
  // the fur band: a soft tube laid along the brim, just outside it
  const loop = brim.map((p) => {
    const out = p.clone().sub(base).setY(0).normalize();
    return p.clone().addScaledVector(out, 0.0025).add(new THREE.Vector3(0, 0.004, 0));
  });
  const fur = mat("#fbf7f0", { roughness: 0.95, rim: true });
  const band = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(loop, true), 96, num("furR", 0.0058), 12, true), fur, { parent: hat });
  const pom = mesh(G.sphere(16), fur, { p: spine.getPointAt(1).toArray(), s: 0.0095, parent: hat });
  head.attach(hat);
  return hat;
}
// Reachy's pose for one frame: the body's yaw (the model's yaw_body, + towards the TV), the head
// turned (yaw, about the vertical), nodded (+ down) and tilted, the antennas (radians, + = up and
// apart, each from the rest pose's splay)
let RIG = null;
function pose({ yaw = POSE.yaw, head = 0, nod = POSE.nod, tilt = POSE.tilt, antL = 0, antR = 0, lift = 0 }) {
  if (!RIG) return;
  const { model, root, head: h, rest } = RIG;
  setJoint(model, "yaw_body", yaw);
  setJoint(model, "left_antenna", POSE.antL - antL);
  setJoint(model, "right_antenna", POSE.antR + antR);
  h.position.copy(rest.p);
  h.quaternion.copy(rest.q);
  root.updateMatrixWorld(true);
  // the head at the robot's standard rest height (the SDK's rest pose: the head frame 0.177 m over
  // the base, level; the model's zero pose has it at 0.1496 m), and `lift` more, straight up
  const upL = new THREE.Vector3(0, 1, 0).applyMatrix3(new THREE.Matrix3().setFromMatrix4(h.parent.matrixWorld).invert()).normalize();
  h.position.addScaledVector(upL, HEAD_UP + lift);
  root.updateMatrixWorld(true);
  const hc = ownBox(h).getCenter(new THREE.Vector3());
  const up = new THREE.Vector3(0, 1, 0), side = new THREE.Vector3(1, 0, 0).applyQuaternion(root.quaternion), fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(root.quaternion);
  rotateAbout(h, hc, up, head);
  rotateAbout(h, hc, side, nod);
  rotateAbout(h, hc, fwd, tilt);
}
const HEAD_UP = num("headUp", 0.177 - 0.1496);
const REACHY_AT = [num("rx", -0.3), 0, num("rz", 0.1)];
const POSE = { body: num("body", 1.1), yaw: num("yaw", -0.2), antL: num("antL", -0.2), antR: num("antR", 0.2), nod: num("nod", -0.05), tilt: num("tilt", 0.08) };


// ---- light and render -------------------------------------------------------------------------
const hemi = new THREE.HemisphereLight("#5a6a9a", "#3a2416", 0.35);
hemi.userData.keep = true;
scene.add(hemi);
const moon = new THREE.DirectionalLight("#9fb6ff", 0.5);
moon.position.set(-0.3, 1.6, -2.5);
moon.target.position.set(-0.3, 0.1, 0);
moon.userData.keep = true;
scene.add(moon, moon.target);
// a soft warm fill from the room, so his face is not only lit by the TV
const fill = new THREE.PointLight("#ffc89a", 0.35, 2.5, 2);
fill.position.set(-0.55, 0.4, 0.6);
scene.add(fill);

desk();
lamp();
fairyLights();
tree();
logbook();
snack();
present();
holly();
watch();

// the room's own lights (lamp, fairy lights, tree, fill, their glows), to dim them for the film's
// opening; the moon, the window and the TV are not in it
function roomLights() {
  const list = [];
  scene.traverse((o) => {
    for (let p = o; p; p = p.parent) if (p.userData?.keep) return;
    if (o.isLight && !o.isHemisphereLight && o !== moon) list.push([o, "intensity", o.intensity]);
    else if (o.isSprite) list.push([o.material, "opacity", o.material.opacity]);
    else if (o.isMesh && o.material?.emissiveIntensity > 0.5) list.push([o.material, "emissiveIntensity", o.material.emissiveIntensity]);
  });
  return list;
}
let ROOM = null, post = null;
const texCache = new Map();
// One frame of the film: { cam: [x, y, z, lx, ly, lz, fov], room (0..1, the room's lights), tv
// (an image URL for the screen, or null: switched off), tvGlow (0..1), reachy (pose()), snow (s) }
window.deskFrame = async (f) => {
  ROOM ??= roomLights();
  const k = f.room ?? 1;
  for (const [o, key, base] of ROOM) o[key] = base * (key === "opacity" ? Math.min(1, k * 1.2) : k);
  hemi.intensity = 0.35 * (0.45 + 0.55 * k);
  if (f.cam) {
    camera.position.set(f.cam[0], f.cam[1], f.cam[2]);
    camera.fov = f.cam[6] ?? camera.fov;
    camera.updateProjectionMatrix();
    camera.lookAt(f.cam[3], f.cam[4], f.cam[5]);
  }
  if (TV) {
    const m = TV.screen.material;
    if (f.tv) {
      let t = texCache.get(f.tv);
      if (!t) {
        t = await new THREE.TextureLoader().loadAsync(f.tv);
        t.colorSpace = THREE.SRGBColorSpace;
        t.repeat.set(TV.crop, 1);
        if (texCache.size > 4) for (const [u, old] of texCache) if (u !== f.tv) { old.dispose(); texCache.delete(u); if (texCache.size <= 3) break; }
        texCache.set(f.tv, t);
      }
      m.map = t;
    } else m.map = null;
    const g = f.tv ? (f.tvGlow ?? 1) : 0;
    m.color.setScalar(f.tv ? 1.3 * Math.max(0.05, g) : 0.02);
    m.needsUpdate = true;
    TV.light.intensity = TV.lightBase * g;
  }
  if (SNOW && f.snow != null) {
    const p = SNOW.geometry.attributes.position, b = SNOW.userData.base;
    for (let i = 0; i < p.count; i++) {
      const lo = wcy - 0.8, y0 = b[i * 3 + 1] - lo;
      p.setY(i, lo + ((((y0 - f.snow * 0.08) % 1.6) + 1.6) % 1.6));
      p.setX(i, b[i * 3] + Math.sin(f.snow * 0.7 + i) * 0.02);
    }
    p.needsUpdate = true;
  }
  if (f.reachy) pose(f.reachy);
  post ??= createPost(renderer, { strength: 0.55, threshold: 1.3, vignette: 0.38 });
  if (post) post.render(scene, camera);
  else renderer.render(scene, camera);
  return true;
};

window.deskReady = Promise.all([buildBackdrop(), tv(), reachy()]).then(() => {
  post = createPost(renderer, { strength: 0.55, threshold: 1.3, vignette: 0.38 });
  if (post) post.render(scene, camera);
  else renderer.render(scene, camera);
  window.DESK_INFO = info;
  return info;
});
