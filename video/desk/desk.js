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
import { mat, mesh, group, G, roundedBox, addRim, gold, lathe } from "../../web/factory/mats.js";
import { glowSprite, bow, firGeometry, buildBaubles } from "../../web/factory/props.js";
import { canvasTexture, planksTexture, clockFaceTexture, glowTexture, FONT_FUN, paperTexture } from "../../web/factory/textures.js";
import { christmasHat } from "../../web/factory/hats.js";
import { createPost } from "../../web/factory/post.js";

const W = 1920, H = 1080;
const params = new URLSearchParams(location.search);
const SHOTS = {
  // Reachy and the TV share the frame, the window and its lights behind them
  wide: { pos: [0.02, 0.33, 1.4], look: [0.02, 0.19, -0.2], fov: 32 },
  // Reachy, his hat and his logbook; the TV's edge glowing on the right
  close: { pos: [-0.1, 0.33, 0.84], look: [-0.3, 0.13, 0.08], fov: 33 },
};
const shot = params.has("cam")
  ? (([x, y, z, lx, ly, lz, fov]) => ({ pos: [x, y, z], look: [lx, ly, lz], fov: fov ?? 34 }))(params.get("cam").split(",").map(Number))
  : SHOTS[params.get("shot") ?? "wide"];
const TV_FRAME = params.get("tv") ?? "pack-aim";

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
const WIN = { x0: -0.76, x1: 0.2, y0: 0.1, y1: 0.86 }; // the window's opening in the back wall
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
  // the snow falling between the window and the house
  const n = 520, pos = new Float32Array(n * 3);
  let seed = 11;
  const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < n; i++) pos.set([wcx + (r() - 0.5) * 2.4, wcy + (r() - 0.5) * 1.6, WALL_Z - 0.15 - r() * 2.2], i * 3);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  scene.add(new THREE.Points(g, new THREE.PointsMaterial({ map: glowTexture(), size: 0.035, color: "#e8f0ff", transparent: true, opacity: 0.9, depthWrite: false })));
}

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
  const g = group(scene, { p: [-0.86, 0.075, -0.32], s: 0.047 });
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
  L.position.set(-0.7, 0.2, -0.2);
  scene.add(L);
}

// ---- the desk ---------------------------------------------------------------------------------
const DESK = { x0: -1.05, x1: 1.0, z0: -0.5, z1: 0.42 };
function desk() {
  const top = new THREE.MeshStandardMaterial({ map: wood("#9a6440", [3, 2], "h"), roughness: 0.55 });
  mesh(roundedBox(DESK.x1 - DESK.x0, 0.05, DESK.z1 - DESK.z0, 0.012), top, {
    p: [(DESK.x0 + DESK.x1) / 2, -0.025, (DESK.z0 + DESK.z1) / 2], parent: scene, receive: true,
  });
  const body = mat("#6e4428", { roughness: 0.7 });
  mesh(G.box(), body, { p: [(DESK.x0 + DESK.x1) / 2, -0.38, DESK.z0 + 0.06], s: [DESK.x1 - DESK.x0 - 0.06, 0.66, 0.04], parent: scene, receive: true });
  for (const x of [DESK.x0 + 0.05, DESK.x1 - 0.05]) mesh(G.box(), body, { p: [x, -0.4, (DESK.z0 + DESK.z1) / 2], s: [0.06, 0.72, DESK.z1 - DESK.z0 - 0.04], parent: scene, receive: true });
}

// the desk lamp: a heavy brass foot, a jointed arm, a green shade, a warm bulb
function lamp() {
  const g = group(scene, { p: [-0.68, 0, -0.44], r: [0, 2.1, 0] });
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
  spot.target.position.set(-0.36, 0.05, 0.16);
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

// the TV: a chunky wooden cabinet with rounded corners, a curved-looking screen, two knobs, short legs
let tvScreen;
async function tv() {
  const tex = await loadTex(`./frames/${TV_FRAME}.png`);
  const g = group(scene, { p: [0.5, 0, -0.22], r: [0, -0.32, 0], s: 0.9 });
  const Wt = 0.66, Ht = 0.44, Dt = 0.28;
  // plain varnished wood: the plank texture shows its tile seams on the rounded box's UVs
  const case_ = mat("#8a532f", { roughness: 0.42 });
  mesh(roundedBox(Wt, Ht, Dt, 0.05, 4), case_, { p: [0, 0.045 + Ht / 2, 0], parent: g, receive: true });
  for (const [x, z] of [[-0.26, 0.09], [0.26, 0.09], [-0.26, -0.09], [0.26, -0.09]])
    mesh(G.cyl(10, 0.7), mat("#3a2414"), { p: [x, 0.0225, z], s: [0.018, 0.045, 0.018], parent: g });
  // the screen's bezel, inset in the left part of the front; the knob panel on the right
  const sw = 0.46, sh = sw * 9 / 16, sx = -0.07, sy = 0.045 + Ht / 2 + 0.01;
  mesh(roundedBox(sw + 0.05, sh + 0.05, 0.02, 0.012, 3), mat("#2a1d16", { roughness: 0.4 }), { p: [sx, sy, Dt / 2], parent: g });
  tvScreen = mesh(G.plane(), new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(1.35, 1.35, 1.35) }), { p: [sx, sy, Dt / 2 + 0.0105], s: [sw, sh, 1], parent: g, shadow: false });
  // a little glass sheen over it
  mesh(G.plane(), new THREE.MeshStandardMaterial({ color: "#ffffff", transparent: true, opacity: 0.05, roughness: 0.05, metalness: 0.2 }), { p: [sx, sy, Dt / 2 + 0.012], s: [sw, sh, 1], parent: g, shadow: false });
  const panel = mat("#d9c39a", { roughness: 0.5 });
  mesh(roundedBox(0.09, sh + 0.04, 0.012, 0.005, 2), panel, { p: [0.255, sy, Dt / 2 + 0.002], parent: g });
  for (const y of [sy + 0.06, sy - 0.03]) {
    mesh(G.cyl(18), mat("#3a2414", { roughness: 0.35 }), { p: [0.255, y, Dt / 2 + 0.018], s: [0.024, 0.024, 0.024], r: [Math.PI / 2, 0, 0], parent: g });
    mesh(G.box(), gold(), { p: [0.255, y + 0.01, Dt / 2 + 0.031], s: [0.004, 0.018, 0.003], parent: g });
  }
  // speaker slots under the knobs
  for (let i = 0; i < 4; i++) mesh(G.box(), mat("#3a2414"), { p: [0.255, sy - 0.08 - i * 0.012, Dt / 2 + 0.009], s: [0.06, 0.004, 0.002], parent: g, shadow: false });
  // the screen's blue-ish glow on whatever is in front of it
  scene.updateMatrixWorld(true);
  const front = new THREE.Vector3(sx, sy, Dt / 2 + 0.25).applyMatrix4(g.matrixWorld);
  const L = new THREE.PointLight("#8fb2ff", 0.55, 2.2, 2);
  L.position.copy(front);
  scene.add(L);
}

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
      g.fillText("Incidents :", w / 2, 160);
      g.font = `bold 140px ${FONT_FUN}`;
      g.fillStyle = "#b0141e";
      g.fillText("Micro Duck", w / 2, 290);
      g.fillStyle = "#24164f";
      g.textAlign = "left";
      g.font = `bold 64px ${FONT_FUN}`;
      for (let i = 0; i < 9; i++) {
        const y = 400 + i * 92;
        g.fillText(`${i + 1}.`, 80, y);
        scribble(170, y, 560 + ((i * 137) % 220), i);
      }
    } else {
      g.textAlign = "left";
      g.font = `bold 64px ${FONT_FUN}`;
      for (let i = 0; i < 10; i++) {
        const y = 200 + i * 92;
        g.fillText(`${i + 10}.`, 70, y);
        scribble(190, y, 480 + ((i * 89) % 260), i + 3);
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
  const g = group(scene, { p: [-0.38, 0, 0.25], r: [0, 0.2, 0] });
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
function mug() {
  const g = group(scene, { p: [0.0, 0, 0.16], r: [0, -0.6, 0] });
  const body = lathe([[0.001, 0], [0.036, 0], [0.04, 0.01], [0.04, 0.09], [0.036, 0.09], [0.034, 0.012], [0.001, 0.012]].map(([x, y]) => new THREE.Vector2(x, y)), 32);
  mesh(body, mat("#c92f38", { roughness: 0.35 }), { parent: g, receive: true });
  mesh(G.cyl(32), mat("#fbf7f0", { roughness: 0.35 }), { p: [0, 0.05, 0], s: [0.0405, 0.018, 0.0405], parent: g });
  mesh(G.cyl(24), mat("#5a2e1a", { roughness: 0.25 }), { p: [0, 0.078, 0], s: [0.035, 0.002, 0.035], parent: g });
  mesh(G.torus(0.22, Math.PI, 16), mat("#c92f38", { roughness: 0.35 }), { p: [0.04, 0.05, 0], s: 0.022, r: [0, 0, -Math.PI / 2], parent: g });
  for (const [x, z, a] of [[-0.012, 0.006, 0.3], [0.011, -0.008, 1.1], [0.006, 0.014, 2]])
    mesh(G.rbox(0.25), mat("#fff8f0", { roughness: 0.9 }), { p: [x, 0.083, z], s: 0.014, r: [0.2, a, 0.1], parent: g });
  for (let i = 0; i < 3; i++) {
    const s = glowSprite("#fff6ea", 0.05 + i * 0.02, 0.06);
    s.material.blending = THREE.NormalBlending;
    s.position.set(0.0 + i * 0.006, 0.12 + i * 0.035, 0.16);
    scene.add(s);
  }
}

// a small wrapped present, the game's own paper and bow
function present() {
  const g = group(scene, { p: [0.16, 0, 0.29], r: [0, 0.5, 0], s: 0.075 });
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
  const g = group(scene, { p: [-0.13, 0.004, 0.31], r: [0, 0.9, 0], s: 1.05 });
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
  const g = group(scene, { p: [0.3, 0, 0.27], r: [0, -0.3, 0], s: 1.2 });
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
async function reachy() {
  const model = await loadReachy();
  if (!model) throw new Error("no Reachy model");
  const { group: r, joints: J } = model;
  r.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
      const m = o.material.clone();
      if (m.isMeshStandardMaterial) {
        m.roughness = Math.min(m.roughness ?? 0.6, 0.55);
        addRim(m, 0.35);
      }
      o.material = m;
    }
  });
  const root = group(scene, { p: [-0.3, 0, -0.02] });
  root.add(r);
  root.updateMatrixWorld(true);
  const head = J.passive_7_z;
  // his antennas, a little thicker than the real springs, so they read on a phone
  for (const n of ["left_antenna", "right_antenna"]) {
    const a = J[n];
    const lb = new THREE.Box3();
    a.traverse((o) => o.isMesh && (o.geometry.computeBoundingBox(), lb.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrix))));
    const size = lb.getSize(new THREE.Vector3()).toArray();
    const long = size.indexOf(Math.max(...size));
    const k = num("antK", 2.2);
    a.children.forEach((c) => c.isMesh && c.scale.set(...[0, 1, 2].map((i) => (i === long ? 1 : k))));
    info[n] = size;
  }
  const hb = ownBox(head), bb = new THREE.Box3().setFromObject(r);
  info.head = [hb.min.toArray(), hb.max.toArray()];
  info.all = [bb.min.toArray(), bb.max.toArray()];
  info.antennas = ["left_antenna", "right_antenna"].map((n) => new THREE.Box3().setFromObject(J[n]).getCenter(new THREE.Vector3()).toArray());

  // the scarf: round the top of the body, just under the head, its tail hanging at the front
  const body = J.yaw_body;
  const bodyBox = ownBox(body);
  info.body = [bodyBox.min.toArray(), bodyBox.max.toArray()];
  const scarfM = mat("#e5343a", { roughness: 0.75, rim: true });
  const c = hb.getCenter(new THREE.Vector3());
  const scarfY = SCARF_Y ?? 0.14;
  const sr = SCARF_R;
  const scarf = group(scene, { p: [c.x, scarfY, c.z] });
  mesh(G.torus(0.17, Math.PI * 2, 20), scarfM, { s: [sr, sr, sr * 1.45], r: [Math.PI / 2, 0, 0], parent: scarf });
  // the two tails hang on the side that will face the camera once he is turned
  const tails = group(scarf, { r: [0, -0.95, 0] });
  const tail = group(tails, { p: [sr * 0.3, -0.004, sr * 1.02], r: [0.12, 0, 0.18] });
  mesh(G.rbox(0.2), scarfM, { p: [0, -0.03, 0], s: [0.026, 0.06, 0.008], parent: tail });
  mesh(G.box(), mat("#fbf7f0"), { p: [0, -0.052, 0], s: [0.027, 0.009, 0.0085], parent: tail, shadow: false });
  const tail2 = group(tails, { p: [-sr * 0.15, -0.004, sr * 1.04], r: [0.1, 0, -0.1] });
  mesh(G.rbox(0.2), scarfM, { p: [0, -0.024, 0], s: [0.024, 0.048, 0.008], parent: tail2 });
  body.attach(scarf);

  // the Santa hat, tilted, between the antennas (on the head, so it follows it)
  const hat = christmasHat(scene, { r: HAT.r, h: HAT.h, bend: 0.7, material: (col, x = {}) => mat(col, { roughness: 0.8, rim: true, ...x }) });
  hat.group.position.set(c.x + HAT.dx, hb.max.y - HAT.sink, c.z + HAT.dz);
  hat.group.rotation.set(HAT.rx, HAT.ry, HAT.rz);
  head.attach(hat.group);
  hat.group.visible = !params.has("noHat");

  // the pose: the body turned towards the TV, the head back towards us, a small proud tilt,
  // the antennas up and a little apart
  root.rotation.y = POSE.body;
  root.updateMatrixWorld(true);
  setJoint(model, "yaw_body", POSE.yaw);
  setJoint(model, "left_antenna", POSE.antL);
  setJoint(model, "right_antenna", POSE.antR);
  root.updateMatrixWorld(true);
  const hc = ownBox(head).getCenter(new THREE.Vector3());
  const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(head.getWorldQuaternion(new THREE.Quaternion()));
  rotateAbout(head, hc, new THREE.Vector3(1, 0, 0).applyQuaternion(root.quaternion), POSE.nod);
  rotateAbout(head, hc, fwd.set(0, 0, 1).applyQuaternion(root.quaternion), POSE.tilt);
  info.headAfter = ownBox(head).getCenter(new THREE.Vector3()).toArray();
}
const num = (k, d) => (params.has(k) ? Number(params.get(k)) : d);
const SCARF_Y = params.has("scarfY") ? Number(params.get("scarfY")) : null;
const SCARF_R = num("scarfR", 0.069);
const HAT = { r: num("hatR", 0.031), h: num("hatH", 0.078), sink: num("hatSink", 0.046), dx: 0, dz: num("hatDz", -0.006), rx: num("hatRx", -0.28), ry: 0, rz: num("hatRz", 0.3) };
const POSE = { body: num("body", 1.1), yaw: num("yaw", -0.2), antL: num("antL", -0.3), antR: num("antR", 0.3), nod: num("nod", -0.06), tilt: num("tilt", 0.12) };

// ---- light and render -------------------------------------------------------------------------
scene.add(new THREE.HemisphereLight("#5a6a9a", "#3a2416", 0.35));
const moon = new THREE.DirectionalLight("#9fb6ff", 0.5);
moon.position.set(-0.3, 1.6, -2.5);
moon.target.position.set(-0.3, 0.1, 0);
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
mug();
present();
holly();
watch();

window.deskReady = Promise.all([buildBackdrop(), tv(), reachy()]).then(() => {
  const post = createPost(renderer, { strength: 0.55, threshold: 1.3, vignette: 0.38 });
  if (post) post.render(scene, camera);
  else renderer.render(scene, camera);
  window.DESK_INFO = info;
  return info;
});
