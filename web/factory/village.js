// The village under the flight: a winding lit road, a frozen river, a clock tower, distant hills,
// and a sky backdrop (a big low moon and a soft aurora) that only shows while the sleigh flies.
// Everything that scrolls repeats every LOOP units along z.

import * as THREE from "three";
import { mat, mesh, G, roundedBox, batch, lathe } from "./mats.js";
import { moonTexture, glowTexture, clockFaceTexture, canvasTexture } from "./textures.js";
import { chimneySmoke } from "./props.js";

export const LOOP = 190;

// A ribbon of width w along x = f(z), from z0 to z0 - LOOP, lying on the ground at height y.
function ribbon(f, w, y, segs = 120) {
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= segs; i++) {
    const z = -(i / segs) * LOOP;
    const x = f(z);
    const dx = f(z - 0.5) - f(z + 0.5);
    const len = Math.hypot(dx, 1);
    const nx = 1 / len, nz = dx / len; // normal to the curve in the ground plane
    pos.push(x - (nx * w) / 2, y, z - (nz * w) / 2, x + (nx * w) / 2, y, z + (nz * w) / 2);
    uv.push(0, i / 6, 1, i / 6);
    if (i < segs) {
      const a = i * 2;
      idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  if (g.attributes.normal.getY(0) < 0) {
    for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]];
    g.setIndex(idx);
    g.computeVertexNormals();
  }
  return g;
}

export const roadX = (z) => 18 + Math.sin((z / LOOP) * Math.PI * 4) * 3.5; // kept clear of the three lanes of the flight
export const riverX = (z) => -21 + Math.sin((z / LOOP) * Math.PI * 6 + 1) * 4;

// One tile of the scrolling land: road with lamp posts, river with snowy banks.
export function buildLandTile() {
  const g = new THREE.Group();
  const roadTex = canvasTexture(64, 128, (c, w, h) => {
    c.fillStyle = "#c9cbd6";
    c.fillRect(0, 0, w, h);
    c.fillStyle = "#b4b2bc";
    for (let i = 0; i < 40; i++) c.fillRect(Math.random() * w, Math.random() * h, 3, 2);
    c.fillStyle = "rgba(255,255,255,0.7)";
    c.fillRect(0, 0, 6, h);
    c.fillRect(w - 6, 0, 6, h);
  }, { repeat: [1, 1] });
  roadTex.wrapT = THREE.RepeatWrapping;
  mesh(ribbon(roadX, 3.2, 0.12), new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.9 }), { parent: g, shadow: false, receive: true });
  // the frozen river: pale blue ice, a bank of snow on each side
  mesh(ribbon(riverX, 5.5, 0.1), mat("#9fc4e8", { roughness: 0.25, metalness: 0.1, emissive: "#3a5a90", emissiveIntensity: 0.25 }), { parent: g, shadow: false, receive: true });
  for (const s of [-1, 1]) mesh(ribbon((z) => riverX(z) + s * 3.1, 1.0, 0.16), mat("#f4f8ff", { roughness: 0.9 }), { parent: g, shadow: false, receive: true });
  // lamp posts along the road, each with a warm glowing lantern
  const n = 22;
  const posts = new THREE.InstancedMesh(G.cyl(6), mat("#22302a", { metalness: 0.4, roughness: 0.5 }), n * 2);
  const lights = new THREE.InstancedMesh(G.sphere(8), mat("#ffe2a0", { emissive: "#ffb040", emissiveIntensity: 4 }), n * 2);
  const d = new THREE.Object3D();
  for (let i = 0; i < n; i++) {
    const z = -(i + 0.5) * (LOOP / n);
    for (const [j, s] of [[0, -1], [1, 1]]) {
      const x = roadX(z) + s * 2.2;
      d.position.set(x, 1.3, z + j * 4);
      d.scale.set(0.09, 2.6, 0.09);
      d.updateMatrix();
      posts.setMatrixAt(i * 2 + j, d.matrix);
      d.position.set(x, 2.75, z + j * 4);
      d.scale.setScalar(0.28);
      d.updateMatrix();
      lights.setMatrixAt(i * 2 + j, d.matrix);
    }
  }
  g.add(posts, lights);
  return g;
}

// A church with a clock tower, an open belfry where two bells swing (userData.bells), and a steeple:
// the landmark of the village.
export function buildTower() {
  const g = new THREE.Group();
  const wall = mat("#e9d9bc", { roughness: 0.85 });
  const stone = mat("#8d8a92", { roughness: 0.9 });
  const roof = mat("#3f5a4a", { roughness: 0.7 });
  const snowM = mat("#f4f8ff", { roughness: 0.9 });
  const B = batch();
  // the nave
  B.add(roundedBox(5, 4.2, 8, 0.12), wall, { p: [0, 2.1, 2.5] });
  B.add(roundedBox(5.4, 0.7, 8.4, 0.08), stone, { p: [0, 0.35, 2.5] });
  for (const s of [-1, 1]) {
    B.add(roundedBox(3.9, 0.22, 8.8, 0.06), roof, { p: [s * 1.45, 5.15, 2.5], r: [0, 0, -s * 0.72] });
    B.add(roundedBox(3.7, 0.3, 8.6, 0.14), snowM, { p: [s * 1.32, 5.38, 2.5], r: [0, 0, -s * 0.72] });
  }
  B.add(G.cyl(10), snowM, { p: [0, 6.55, 2.5], s: [0.28, 8.8, 0.28], r: [Math.PI / 2, 0, 0] });
  const nave = new THREE.Shape();
  nave.moveTo(-2.5, 0);
  nave.lineTo(0, 2.3);
  nave.lineTo(2.5, 0);
  nave.closePath();
  const gab = new THREE.ExtrudeGeometry(nave, { depth: 8, bevelEnabled: false });
  gab.translate(0, 0, -1.5);
  B.add(gab, wall, { p: [0, 4.2, 0] });
  // the tower, its open belfry (four pillars) and the steeple on top
  const UP = 2.6;
  B.add(roundedBox(3.2, 9.5, 3.2, 0.12), wall, { p: [0, 4.75, -2.2] });
  B.add(roundedBox(3.5, 0.35, 3.5, 0.08), stone, { p: [0, 9.6, -2.2] });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) B.add(roundedBox(0.55, UP, 0.55, 0.06), wall, { p: [sx * 1.32, 9.6 + UP / 2, -2.2 + sz * 1.32] });
  B.add(roundedBox(3.5, 0.35, 3.5, 0.08), stone, { p: [0, 9.6 + UP, -2.2] });
  B.add(G.cone(4), roof, { p: [0, 12.6 + UP, -2.2], s: [2.5, 5.8, 2.5], r: [0, Math.PI / 4, 0] });
  B.add(G.cone(4), snowM, { p: [0, 11.0 + UP, -2.2], s: [2.62, 2.6, 2.62], r: [0, Math.PI / 4, 0] });
  B.flush(g, { shadow: false, receive: false });
  const bronze = mat("#e3b45a", { metalness: 0.7, roughness: 0.3, emissive: "#6a4a10", emissiveIntensity: 0.4 });
  const bells = [-0.62, 0.62].map((x, i) => {
    const b = new THREE.Group();
    b.position.set(x, 9.6 + UP - 0.35, -2.2);
    const s = i ? 0.8 : 1;
    const cup = lathe([[0.001, 0], [0.5, -0.05], [0.55, -0.35], [0.62, -0.95], [0.78, -1.1], [0.001, -1.1]].map(([a, c]) => [a * s, c * s]), 18);
    mesh(cup, bronze, { parent: b, shadow: false });
    mesh(G.sphere(8), bronze, { p: [0, -1.12 * s, 0], s: 0.14 * s, parent: b, shadow: false });
    g.add(b);
    return b;
  });
  g.userData.bells = bells;
  const face = new THREE.Mesh(G.circle(32), new THREE.MeshStandardMaterial({ map: clockFaceTexture(), roughness: 0.5, emissive: "#ffe8b0", emissiveIntensity: 0.35, emissiveMap: clockFaceTexture() }));
  face.scale.setScalar(2.2);
  face.position.set(0, 7.9, -0.58);
  g.add(face);
  mesh(G.torus(0.08, Math.PI * 2, 32), mat("#e3b45a", { metalness: 0.7, roughness: 0.3 }), { p: [0, 7.9, -0.56], s: 1.12, parent: g, shadow: false });
  mesh(G.sphere(10), mat("#ffe08a", { emissive: "#ffc040", emissiveIntensity: 3 }), { p: [0, 15.7 + UP, -2.2], s: 0.32, parent: g, shadow: false });
  const glass = mat("#ffd890", { emissive: "#ffa840", emissiveIntensity: 1.8 });
  for (const z of [0.5, 2.5, 4.5]) for (const s of [-1, 1]) mesh(roundedBox(0.08, 1.6, 0.8, 0.03), glass, { p: [s * 2.52, 2.4, z], parent: g, shadow: false });
  mesh(roundedBox(1.2, 2.2, 0.08, 0.05), glass, { p: [0, 4.6, -0.6], parent: g, shadow: false });
  return g;
}

// The far hills: low, soft, white mounds near the horizon, blued by the fog.
export function buildHills(parent) {
  const m = new THREE.InstancedMesh(G.sphere(16), mat("#e8eefc", { roughness: 0.95 }), 16);
  const d = new THREE.Object3D();
  for (let i = 0; i < 16; i++) {
    const a = (i / 15 - 0.5) * 2.4;
    const r = 210 + (i % 3) * 25;
    d.position.set(Math.sin(a) * r, -6, -Math.cos(a) * r - 40);
    d.scale.set(45 + (i % 4) * 12, 18 + (i % 5) * 6, 30);
    d.updateMatrix();
    m.setMatrixAt(i, d.matrix);
  }
  parent.add(m);
  return m;
}

// The sky seen while flying: a big low moon with its halo, northern lights whose curtains ripple,
// and now and then a shooting star. It follows the camera (like the stars) so that it stays far
// away.
export function buildFlightSky() {
  const g = new THREE.Group();
  g.renderOrder = -5;
  const moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: moonTexture(), fog: false, depthWrite: false }));
  moon.position.set(70, 30, -190);
  moon.scale.setScalar(44);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: "#9fb6ff", fog: false, transparent: true, opacity: 0.45, depthWrite: false }));
  halo.position.copy(moon.position);
  halo.scale.setScalar(140);
  g.add(halo, moon);
  const auroraTex = canvasTexture(256, 128, (c, w, h) => {
    const v = c.createLinearGradient(0, h, 0, 0);
    v.addColorStop(0, "rgba(80,255,180,0)");
    v.addColorStop(0.15, "rgba(80,255,180,0.75)");
    v.addColorStop(0.5, "rgba(70,200,255,0.35)");
    v.addColorStop(1, "rgba(150,110,255,0)");
    c.fillStyle = v;
    c.fillRect(0, 0, w, h);
    // vertical rays
    c.globalCompositeOperation = "destination-in";
    const hz = c.createLinearGradient(0, 0, w, 0);
    for (let i = 0; i <= 16; i++) {
      const edge = Math.sin((i / 16) * Math.PI); // fades out at both ends
      hz.addColorStop(i / 16, `rgba(0,0,0,${(0.35 + 0.65 * Math.abs(Math.sin(i * 1.7))) * edge})`);
    }
    c.fillStyle = hz;
    c.fillRect(0, 0, w, h);
  }, { repeat: [1, 1] });
  auroraTex.wrapS = THREE.RepeatWrapping;
  const curtains = [];
  for (const [x, y, z, w, h, r] of [[-60, 24, -200, 260, 52, 0.25], [90, 32, -230, 220, 44, -0.3], [10, 40, -260, 300, 36, 0.05]]) {
    const geo = new THREE.PlaneGeometry(1, 1, 32, 1);
    const p = geo.attributes.position;
    const base = Float32Array.from(p.array);
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: auroraTex.clone(), transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide }));
    m.material.map.needsUpdate = true;
    m.position.set(x, y, z);
    m.scale.set(w, h, w * 0.25);
    m.rotation.y = r;
    m.userData.base = base;
    g.add(m);
    curtains.push(m);
  }
  // shooting stars: a bright head and a fading tail, one at a time, every few seconds
  const tailTex = canvasTexture(256, 16, (c, w, h) => {
    const v = c.createLinearGradient(0, 0, w, 0);
    v.addColorStop(0, "rgba(255,255,255,0)");
    v.addColorStop(0.8, "rgba(220,235,255,0.6)");
    v.addColorStop(1, "rgba(255,255,255,1)");
    c.fillStyle = v;
    c.beginPath();
    c.moveTo(0, h / 2);
    c.lineTo(w, 0);
    c.lineTo(w, h);
    c.fill();
  }, { repeat: [1, 1] });
  const shoot = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tailTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide }));
  shoot.scale.set(46, 1.4, 1);
  g.add(shoot);
  const star = { t0: -10, from: new THREE.Vector3(), dir: new THREE.Vector3() };
  g.visible = false;
  return {
    group: g,
    update(t, camera) {
      g.position.copy(camera.position);
      curtains.forEach((m, i) => {
        m.material.map.offset.x = t * 0.012 * (i % 2 ? -1 : 1);
        m.material.opacity = 0.45 + Math.sin(t * 0.7 + i * 2) * 0.15;
        // the curtain ripples, folds travelling along it
        const p = m.geometry.attributes.position, b = m.userData.base;
        for (let j = 0; j < p.count; j++) {
          const x = b[j * 3];
          p.setZ(j, Math.sin(x * 7 + t * 0.6 + i) * 0.09 + Math.sin(x * 15 - t * 0.9) * 0.03);
          p.setY(j, b[j * 3 + 1] + Math.sin(x * 5 + t * 0.4 + i * 1.7) * 0.06);
        }
        p.needsUpdate = true;
      });
      // a shooting star every five seconds or so, somewhere ahead and up
      const k = (t - star.t0) / 1.1;
      if (k > 4.5) {
        star.t0 = t;
        const side = Math.random() < 0.5 ? -1 : 1;
        star.from.set(side * (40 + Math.random() * 80), 55 + Math.random() * 30, -200 - Math.random() * 40);
        star.dir.set(-side * (0.8 + Math.random() * 0.3), -0.45, 0).normalize();
        shoot.rotation.z = Math.atan2(star.dir.y, star.dir.x);
      }
      shoot.visible = k < 1;
      if (k < 1) {
        shoot.position.copy(star.from).addScaledVector(star.dir, k * 90);
        shoot.material.opacity = Math.sin(Math.PI * Math.min(1, k)) * 0.95;
      }
    },
  };
}

export { chimneySmoke };
