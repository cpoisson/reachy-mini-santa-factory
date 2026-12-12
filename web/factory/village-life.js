// The living village under the flight (#56): one tile of land, LOOP units long, that the flight
// scrolls with the snow and recycles. Three kinds of tile follow one another so that the loop does
// not show: the market and the town square (a giant tree, a carousel), the skating rink and the
// church (swinging bells), the countryside (a windmill, deer in a clearing, a little train).
// Everywhere: cottages whose windows flicker and whose chimneys smoke, lamp posts, garlands,
// snowmen, children who wave at the sleigh or throw snowballs, a bridge over the frozen river.
//
// Everything still is merged per material (a few dozen draw calls a tile); what moves is a handful
// of objects and instanced meshes (people, lights, windows, smoke) updated only while the tile can
// be seen. No light, no shadow. The middle of the land, under the three lanes (|x| < 10), stays
// clear: the cottages that wait for a present come there.

import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { mat, G, roundedBox, batch } from "./mats.js";
import { canvasTexture, stripesTexture, glowTexture } from "./textures.js";
import { buildDecoHouse, firGeometry } from "./props.js";
import { houseSeed } from "./houses.js";
import { buildLandTile, buildTower, LOOP, roadX, riverX } from "./village.js";
import { sealGeometry } from "./seals.js";

export const TILE_KINDS = 3;
const CLEAR = 10; // half-width of the lanes' corridor, kept free of decor
const WIN_MAT = () => mat("#ffd890", { emissive: "#ffa840", emissiveIntensity: 1.6 }); // the cottages' windows (props.js)
const BULB_COLORS = ["#ff4a4a", "#ffd21e", "#4ad86a", "#5aa8ff", "#fff1c8", "#ff8ad0"];
const COATS = ["#e5343a", "#2f8f5b", "#f2b83a", "#3a78c8", "#9a4ac0", "#f07aa0", "#f08a2a", "#2bb5b0"];
const HATS = ["#e5343a", "#ffffff", "#2f8f5b", "#f2b83a", "#3a78c8"];

// ---- shared pieces ---------------------------------------------------------------------------

// geometry with one flat colour per part, merged: for the instanced deer and the train's cars
function painted(parts) {
  const list = parts.map(([geo, color, p = [0, 0, 0], s = [1, 1, 1], r = [0, 0, 0]]) => {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const k of Object.keys(g.attributes)) if (!["position", "normal"].includes(k)) g.deleteAttribute(k);
    const o = new THREE.Object3D();
    o.position.set(...p);
    o.scale.set(...(Array.isArray(s) ? s : [s, s, s]));
    o.rotation.set(...r);
    o.updateMatrix();
    g.applyMatrix4(o.matrix);
    const c = new THREE.Color(color);
    const n = g.attributes.position.count;
    const cols = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) cols.set([c.r, c.g, c.b], i * 3);
    g.setAttribute("color", new THREE.BufferAttribute(cols, 3));
    return g;
  });
  return mergeGeometries(list);
}
const paintMat = () => mat("#ffffff", { vertexColors: true, roughness: 0.7 });

let firGeo = null;
const firMat = () => mat("#ffffff", { vertexColors: true, roughness: 0.85 });

// chimney smoke, all the puffs of a tile in one Points, moved by the GPU
const smokeMat = new THREE.ShaderMaterial({
  uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uTime: { value: 0 }, uPx: { value: 1000 } }]),
  vertexShader: `
    attribute float aPhase;
    uniform float uTime, uPx;
    varying float vA;
    #include <fog_pars_vertex>
    void main() {
      float k = fract(uTime * 0.2 + aPhase);
      vec3 p = position + vec3(k * 0.7, k * 4.6, k * 1.5);
      vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
      gl_PointSize = (1.3 + k * 3.6) * uPx / -mvPosition.z;
      vA = 0.68 * (1.0 - k) * min(1.0, k * 6.0);
      gl_Position = projectionMatrix * mvPosition;
      #include <fog_vertex>
    }`,
  fragmentShader: `
    uniform sampler2D uMap;
    varying float vA;
    #include <fog_pars_fragment>
    void main() {
      float a = texture2D(uMap, gl_PointCoord).a * vA;
      gl_FragColor = vec4(0.86, 0.89, 0.96, a);
      #include <fog_fragment>
    }`,
  transparent: true,
  depthWrite: false,
  fog: true,
});
smokeMat.uniforms.uMap = { value: glowTexture() };
/** Once a frame, for every tile: the time, and the pixels per unit at distance 1. */
export function villageFrame(t, px) {
  smokeMat.uniforms.uTime.value = t;
  smokeMat.uniforms.uPx.value = px;
}

function buildSmoke(points) {
  const PER = 5;
  const pos = new Float32Array(points.length * PER * 3);
  const ph = new Float32Array(points.length * PER);
  points.forEach((v, i) => {
    for (let j = 0; j < PER; j++) {
      pos.set([v.x, v.y, v.z], (i * PER + j) * 3);
      ph[i * PER + j] = j / PER + (i % 7) * 0.031;
    }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("aPhase", new THREE.BufferAttribute(ph, 1));
  const pts = new THREE.Points(geo, smokeMat);
  pts.frustumCulled = false;
  pts.renderOrder = 2;
  return pts;
}

// lights that twinkle (garlands, the tree, lanterns, the rink): one InstancedMesh, colours by frame
function buildBulbs(list) {
  const m = new THREE.InstancedMesh(G.sphere(6), mat("#ffffff", { basic: true }), Math.max(1, list.length));
  const d = new THREE.Object3D();
  const base = [];
  list.forEach((b, i) => {
    d.position.copy(b.p);
    d.scale.setScalar(b.r ?? 0.2);
    d.updateMatrix();
    m.setMatrixAt(i, d.matrix);
    const c = new THREE.Color(b.color);
    base.push(c.r, c.g, c.b, b.phase ?? Math.random() * 6.28, b.speed ?? 2 + Math.random() * 2.5, b.warm ? 1 : 0);
    m.setColorAt(i, c);
  });
  m.count = list.length;
  const arr = m.instanceColor?.array;
  return {
    mesh: m,
    update(t) {
      if (!arr) return;
      for (let i = 0; i < list.length; i++) {
        const o = i * 6;
        // warm lanterns breathe, the others twinkle
        const k = base[o + 5] ? 1.7 + Math.sin(t * 2.1 + base[o + 3]) * 0.25 : 0.9 + Math.max(0, Math.sin(t * base[o + 4] + base[o + 3])) * 1.9;
        arr[i * 3] = base[o] * k;
        arr[i * 3 + 1] = base[o + 1] * k;
        arr[i * 3 + 2] = base[o + 2] * k;
      }
      m.instanceColor.needsUpdate = true;
    },
  };
}

// the cottages' windows: firelight that flickers, now and then one goes dark or lights up
function buildWindows(mats) {
  const m = new THREE.InstancedMesh(G.box(), mat("#ffffff", { basic: true }), Math.max(1, mats.length));
  mats.forEach((x, i) => m.setMatrixAt(i, x));
  m.count = mats.length;
  for (let i = 0; i < mats.length; i++) m.setColorAt(i, new THREE.Color(1, 1, 1));
  const ph = mats.map(() => Math.random() * 100);
  const arr = m.instanceColor?.array;
  return {
    mesh: m,
    update(t) {
      if (!arr) return;
      for (let i = 0; i < mats.length; i++) {
        const p = ph[i];
        let k = 0.82 + Math.sin(t * 2.3 + p) * 0.1 + Math.sin(t * 7.3 + p * 3) * 0.06;
        if (Math.sin(t * 0.17 + p * 5) > 0.93) k *= 0.18; // someone switched off, for a while
        arr[i * 3] = 1.75 * k;
        arr[i * 3 + 1] = 1.22 * k;
        arr[i * 3 + 2] = 0.55 * k;
      }
      m.instanceColor.needsUpdate = true;
    },
  };
}

// little people: a coat, a head, a bobble hat, two arms; one InstancedMesh per part. Each person
// has a pose function called every frame: p.pose(t, p) sets y, yaw, lean and the arms.
const bodyGeo = (() => {
  const g = new THREE.CylinderGeometry(0.24, 0.4, 0.95, 10);
  g.translate(0, 0.62, 0);
  const legs = new THREE.CylinderGeometry(0.26, 0.26, 0.2, 10);
  legs.translate(0, 0.1, 0);
  return mergeGeometries([g.toNonIndexed(), legs.toNonIndexed()]);
})();
const hatGeo = (() => {
  const c = new THREE.ConeGeometry(0.26, 0.42, 10);
  c.translate(0, 0.2, 0);
  const b = new THREE.SphereGeometry(0.09, 8, 6);
  b.translate(0, 0.44, 0);
  return mergeGeometries([c.toNonIndexed(), b.toNonIndexed()]);
})();
const armGeo = (() => {
  const g = new THREE.CylinderGeometry(0.075, 0.07, 0.55, 6);
  g.translate(0, -0.27, 0);
  return g;
})();
export function buildCrowd(people) {
  const n = Math.max(1, people.length);
  const coat = mat("#ffffff", { roughness: 0.8 });
  const body = new THREE.InstancedMesh(bodyGeo, coat, n);
  const arms = new THREE.InstancedMesh(armGeo, coat, n * 2);
  const head = new THREE.InstancedMesh(G.sphere(10), mat("#f2c6a2", { roughness: 0.7 }), n);
  const hat = new THREE.InstancedMesh(hatGeo, mat("#ffffff", { roughness: 0.75 }), n);
  const c = new THREE.Color();
  people.forEach((p, i) => {
    c.set(p.coat ?? COATS[i % COATS.length]);
    body.setColorAt(i, c);
    arms.setColorAt(i * 2, c);
    arms.setColorAt(i * 2 + 1, c);
    hat.setColorAt(i, c.set(p.hat ?? HATS[(i * 3) % HATS.length]));
    Object.assign(p, { y: p.y ?? 0, yaw: p.yaw ?? 0, lean: 0, armL: [0.25, 0], armR: [0.25, 0], s: p.s ?? 1 });
  });
  for (const m of [body, arms, head, hat]) {
    m.count = m === arms ? people.length * 2 : people.length;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  }
  const M = new THREE.Matrix4(), A = new THREE.Matrix4(), T = new THREE.Matrix4(), R = new THREE.Matrix4();
  const Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S = new THREE.Vector3();
  const headH = new THREE.Matrix4().compose(new THREE.Vector3(0, 1.37, 0), new THREE.Quaternion(), new THREE.Vector3(0.3, 0.3, 0.3));
  const hatH = new THREE.Matrix4().makeTranslation(0, 1.55, 0);
  function update(t) {
    people.forEach((p, i) => {
      p.pose?.(t, p);
      Q.setFromEuler(E.set(p.lean, p.yaw, 0, "YXZ"));
      M.compose(V.set(p.x, p.y, p.z), Q, S.setScalar(p.s));
      body.setMatrixAt(i, M);
      head.setMatrixAt(i, A.multiplyMatrices(M, headH));
      hat.setMatrixAt(i, A.multiplyMatrices(M, hatH));
      for (const [j, s, [rz, rx]] of [[0, -1, p.armL], [1, 1, p.armR]]) {
        T.makeTranslation(s * 0.3, 1.08, 0);
        R.makeRotationFromEuler(E.set(rx, 0, s * rz, "XYZ"));
        arms.setMatrixAt(i * 2 + j, A.multiplyMatrices(M, T).multiply(R));
      }
    });
    for (const m of [body, arms, head, hat]) m.instanceMatrix.needsUpdate = true;
  }
  update(0);
  return { meshes: [body, arms, head, hat], update };
}
// poses
const wave = (speed = 9, ph = 0) => (t, p) => {
  p.armR = [2.7 + Math.sin(t * speed + ph) * 0.38, 0];
  p.armL = [0.3, 0];
  p.y = Math.max(0, Math.sin(t * 5 + ph)) * 0.08;
};
const waveBoth = (ph = 0) => (t, p) => {
  const a = Math.sin(t * 8 + ph) * 0.35;
  p.armR = [2.6 + a, 0];
  p.armL = [2.6 - a, 0];
  p.y = Math.abs(Math.sin(t * 4 + ph)) * 0.35; // jumping for joy
};
const idle = (ph = 0) => (t, p) => {
  p.armR = [0.3 + Math.sin(t * 1.3 + ph) * 0.1, 0];
  p.armL = [0.3, 0];
  p.lean = Math.sin(t * 0.9 + ph) * 0.05;
};
const faceTo = (p, x, z) => (p.yaw = Math.atan2(x - p.x, z - p.z));
// someone who walks to and fro along a path: from (x0, z0) to (x1, z1) and back, arms swinging
const stroll = (x0, z0, x1, z1, speed, ph = 0) => {
  const len = Math.hypot(x1 - x0, z1 - z0);
  return (t, p) => {
    const u = ((t * speed) / len + ph) % 2;
    const k = u < 1 ? u : 2 - u;
    p.x = x0 + (x1 - x0) * k;
    p.z = z0 + (z1 - z0) * k;
    p.yaw = Math.atan2((x1 - x0) * (u < 1 ? 1 : -1), (z1 - z0) * (u < 1 ? 1 : -1));
    const step = Math.sin(t * speed * 5 + ph * 7);
    p.armL = [0.2, step * 0.6];
    p.armR = [0.2, -step * 0.6];
    p.y = Math.abs(step) * 0.06;
    p.lean = 0.05;
  };
};

// ---- decor pieces (merged into the tile's batch B) -----------------------------------------------

// a cottage of houses.js, baked: its parts into one painted geometry (one draw call for all the
// cottages of the tile, whatever their colours), its windows and its chimney top returned. Its
// variant comes from where it stands: the same cottage there on every run.
function bakeHouse(ctx, x, z, ry, w, lit = false) {
  const h = buildDecoHouse({ w, seed: houseSeed(Math.round(x * 10), Math.round(z * 10)) });
  h.position.set(x, 0, z);
  h.rotation.y = ry;
  h.updateMatrixWorld(true);
  const sm = h.userData.smoke[0];
  ctx.smoke.push(new THREE.Vector3(sm.x, sm.top, sm.z).applyMatrix4(h.matrixWorld));
  const win = WIN_MAT();
  h.traverse((m) => {
    if (m.isSprite) m.material.dispose();
    if (!m.isMesh) return;
    if (m.material === win) ctx.windows.push(m.matrixWorld.clone());
    else ctx.houses.push(paintedPart(m.geometry, m.material.color, m.matrixWorld));
  });
  ctx.taken.push({ x, z, r: w * 0.75 + 1 });
  // a string of lights along the front edge of the roof, in one colour or in all of them
  if (lit) {
    const one = lit === true ? null : lit;
    const edge = h.userData.edge;
    const seg = edge.slice(1).map((p, i) => p.distanceTo(edge[i]));
    const total = seg.reduce((a, b) => a + b, 0);
    const n = Math.max(8, Math.round(total / 0.55));
    for (let i = 0; i <= n; i++) {
      let k = (i / n) * total, j = 0;
      while (j < seg.length - 1 && k > seg[j]) k -= seg[j++];
      const p = edge[j].clone().lerp(edge[j + 1], Math.min(1, k / seg[j]));
      ctx.bulbs.push({ p: p.applyMatrix4(h.matrixWorld), color: one ?? BULB_COLORS[i % BULB_COLORS.length], r: 0.15 });
    }
  }
}
// a part of a cottage, its colour in its vertices, moved to where it stands
function paintedPart(geo, color, matrix) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  for (const k of Object.keys(g.attributes)) if (!["position", "normal"].includes(k)) g.deleteAttribute(k);
  g.clearGroups();
  g.applyMatrix4(matrix);
  const n = g.attributes.position.count;
  const cols = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) cols.set([color.r, color.g, color.b], i * 3);
  g.setAttribute("color", new THREE.BufferAttribute(cols, 3));
  return g;
}

function snowman(ctx, x, z, ry, scarf) {
  const { B } = ctx;
  const snow = mat("#f4f7ff", { roughness: 0.85 });
  const o = new THREE.Object3D();
  o.position.set(x, 0, z);
  o.rotation.y = ry;
  o.updateMatrix();
  const base = o.matrix;
  B.add(G.sphere(14), snow, { p: [0, 0.75, 0], s: [0.95, 0.85, 0.95] }, base);
  B.add(G.sphere(14), snow, { p: [0, 1.85, 0], s: 0.66 }, base);
  B.add(G.sphere(14), snow, { p: [0, 2.7, 0], s: 0.48 }, base);
  B.add(G.cone(8), mat("#ff8a1e", { roughness: 0.5 }), { p: [0, 2.7, 0.62], s: [0.08, 0.42, 0.08], r: [Math.PI / 2, 0, 0] }, base);
  B.add(G.cyl(12), mat("#2a2834", { roughness: 0.5 }), { p: [0, 3.25, 0], s: [0.34, 0.5, 0.34] }, base);
  B.add(G.cyl(12), mat("#2a2834", { roughness: 0.5 }), { p: [0, 3.02, 0], s: [0.55, 0.05, 0.55] }, base);
  B.add(G.torus(0.34, Math.PI * 2, 16), mat(scarf, { roughness: 0.85 }), { p: [0, 2.3, 0], s: [0.52, 0.52, 0.6], r: [Math.PI / 2, 0, 0] }, base);
  for (const s of [-1, 1]) B.add(G.sphere(6), mat("#1d1a22", { roughness: 0.4 }), { p: [s * 0.16, 2.85, 0.42], s: 0.07 }, base);
  for (const s of [-1, 1]) B.add(G.cyl(5), mat("#5a3a22", { roughness: 0.9 }), { p: [s * 0.95, 2.05, 0], s: [0.05, 1.1, 0.05], r: [0, 0, s * -0.9] }, base);
  ctx.taken.push({ x, z, r: 1.6 });
}

function catenary(a, b, sag, n) {
  const out = [];
  for (let i = 0; i <= n; i++) {
    const k = i / n;
    out.push(new THREE.Vector3().lerpVectors(a, b, k).add(new THREE.Vector3(0, -Math.sin(Math.PI * k) * sag, 0)));
  }
  return out;
}

// a garland of lights across the road, between two posts
function roadGarland(ctx, z) {
  const { B, bulbs } = ctx;
  const x = roadX(z);
  const post = mat("#2a2c34", { metalness: 0.3, roughness: 0.5 });
  const a = new THREE.Vector3(x - 2.9, 5.2, z), b = new THREE.Vector3(x + 2.9, 5.2, z);
  for (const p of [a, b]) B.add(G.cyl(6), post, { p: [p.x, 2.6, p.z], s: [0.1, 5.2, 0.1] });
  const pts = catenary(a, b, 1.1, 14);
  B.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 20, 0.1, 5), mat("#2a7a48", { roughness: 0.8 }));
  pts.slice(1, -1).forEach((p, i) => bulbs.push({ p: p.clone().add(new THREE.Vector3(0, -0.18, 0)), color: BULB_COLORS[i % BULB_COLORS.length], r: 0.17 }));
}

// a market stall: a counter, a striped canopy, presents, two lanterns; it faces the road (-x)
function stall(ctx, x, z, k) {
  const { B, bulbs } = ctx;
  const o = new THREE.Object3D();
  o.position.set(x, 0, z);
  o.rotation.y = -Math.PI / 2;
  o.updateMatrix();
  const base = o.matrix;
  const wood = mat("#8a5a3a", { roughness: 0.85 });
  const stripe = k % 2 ? canopyMat("#2f8f5b") : canopyMat("#e5343a");
  B.add(roundedBox(3.4, 1.1, 1.4, 0.06), wood, { p: [0, 0.55, 0.3] }, base);
  B.add(roundedBox(3.6, 0.12, 1.6, 0.04), mat("#f4f8ff", { roughness: 0.9 }), { p: [0, 1.15, 0.3] }, base);
  for (const sx of [-1.6, 1.6]) for (const sz of [-0.5, 1.0]) B.add(G.cyl(6), wood, { p: [sx, 1.4, sz], s: [0.08, 2.8, 0.08] }, base);
  B.add(roundedBox(3.9, 0.14, 2.4, 0.04), stripe, { p: [0, 2.95, 0.55], r: [0.32, 0, 0] }, base);
  // the scalloped edge of the canopy
  for (let i = 0; i < 7; i++) B.add(G.sphere(8), stripe, { p: [-1.65 + i * 0.55, 2.62, 1.72], s: [0.3, 0.22, 0.12] }, base);
  B.add(roundedBox(3.9, 0.3, 0.5, 0.06), mat("#f4f8ff", { roughness: 0.9 }), { p: [0, 3.25, 0.1], r: [0.32, 0, 0] }, base);
  for (let i = 0; i < 4; i++) {
    const c = ["#e5343a", "#f2b83a", "#3a78c8", "#2f8f5b", "#f07aa0"][(i + k) % 5];
    B.add(roundedBox(0.5, 0.45, 0.45, 0.05), mat(c, { roughness: 0.6 }), { p: [-1.1 + i * 0.72, 1.45, 0.35] }, base);
  }
  for (const sx of [-1.6, 1.6]) bulbs.push({ p: new THREE.Vector3(sx, 2.35, 1.0).applyMatrix4(base), color: "#ffc860", r: 0.26, warm: true });
  ctx.taken.push({ x, z, r: 2.6 });
}
const canopyCache = new Map();
function canopyMat(color) {
  if (!canopyCache.has(color)) {
    const tex = stripesTexture(color, "#fffaf0", 8).clone();
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 1);
    tex.needsUpdate = true;
    canopyCache.set(color, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6 }));
  }
  return canopyCache.get(color);
}

// an arched stone bridge across the frozen river, along x, at z
function bridge(ctx, z) {
  const { B, bulbs } = ctx;
  const x0 = riverX(z);
  const stone = mat("#b9b2a8", { roughness: 0.9 });
  const snowM = mat("#f4f8ff", { roughness: 0.9 });
  const N = 10, L = 11;
  for (let i = 0; i < N; i++) {
    const u0 = i / N, u1 = (i + 1) / N;
    const y0 = 0.4 + Math.sin(Math.PI * u0) * 1.5, y1 = 0.4 + Math.sin(Math.PI * u1) * 1.5;
    const xa = x0 - L / 2 + u0 * L, xb = x0 - L / 2 + u1 * L;
    const len = Math.hypot(xb - xa, y1 - y0) + 0.08;
    const r = Math.atan2(y1 - y0, xb - xa);
    const mx = (xa + xb) / 2, my = (y0 + y1) / 2;
    B.add(G.box(), stone, { p: [mx, my, z], s: [len, 0.4, 2.6], r: [0, 0, r] });
    B.add(G.box(), snowM, { p: [mx, my + 0.24, z], s: [len, 0.1, 2.3], r: [0, 0, r] });
    for (const s of [-1, 1]) B.add(G.box(), stone, { p: [mx, my + 0.55, z + s * 1.2], s: [len, 0.7, 0.22], r: [0, 0, r] });
  }
  for (const s of [-1, 1]) for (const e of [-1, 1]) {
    const p = new THREE.Vector3(x0 + e * (L / 2 - 0.2), 1.6, z + s * 1.2);
    B.add(G.cyl(6), stone, { p: [p.x, 0.8, p.z], s: [0.22, 1.6, 0.22] });
    bulbs.push({ p: p.setY(1.75), color: "#ffc860", r: 0.26, warm: true });
  }
  ctx.taken.push({ x: x0, z, r: 6.5 });
}

// the giant tree of the square: a big fir, a spiral of lights, a star, presents at its foot
function bigTree(ctx, x, z) {
  const { B, bulbs, group } = ctx;
  const K = 2.3;
  const tree = new THREE.Mesh(firGeo, firMat());
  tree.position.set(x, 0, z);
  tree.scale.setScalar(K);
  group.add(tree);
  for (let i = 0; i < 64; i++) {
    const f = i / 64;
    const a = f * Math.PI * 2 * 4.5;
    const y = (1.4 + f * 5.6) * K;
    const r = (2.35 - f * 2.0) * K;
    bulbs.push({ p: new THREE.Vector3(x + Math.cos(a) * r, y, z + Math.sin(a) * r), color: BULB_COLORS[i % 5], r: 0.3 });
  }
  const star = sealGeometry("star", 1.2, 0.3).clone();
  star.center();
  B.add(star, mat("#ffd21e", { metalness: 0.4, roughness: 0.3, emissive: "#ffb000", emissiveIntensity: 1.6 }), { p: [x, 7.9 * K, z], s: 1.4 });
  bulbs.push({ p: new THREE.Vector3(x, 7.9 * K, z + 0.3), color: "#fff2b0", r: 0.5, warm: true });
  for (let i = 0; i < 7; i++) {
    const a = i * 0.9 + 0.3;
    const c = ["#e5343a", "#3a78c8", "#f2b83a", "#2f8f5b"][i % 4];
    B.add(roundedBox(0.9, 0.7, 0.9, 0.06), mat(c, { roughness: 0.6 }), { p: [x + Math.cos(a) * 3.6, 0.35, z + Math.sin(a) * 3.6], r: [0, a, 0] });
  }
  ctx.taken.push({ x, z, r: 6 });
}

// a carousel: a striped roof, gold poles, horses; its top turns
function carousel(ctx, x, z) {
  const { B, bulbs, group } = ctx;
  const gold = mat("#f2b83a", { metalness: 0.55, roughness: 0.32 });
  B.add(G.cyl(24), mat("#e5343a", { roughness: 0.6 }), { p: [x, 0.25, z], s: [4.4, 0.5, 4.4] });
  B.add(G.cyl(24), mat("#fffaf0", { roughness: 0.6 }), { p: [x, 0.52, z], s: [4.2, 0.08, 4.2] });
  const spin = new THREE.Group();
  spin.position.set(x, 0, z);
  group.add(spin);
  const R = batch();
  R.add(G.cyl(10), gold, { p: [0, 2.6, 0], s: [0.35, 4.4, 0.35] });
  const roof = new THREE.Mesh(new THREE.ConeGeometry(4.9, 2.2, 24, 1), canopyMat("#e5343a"));
  roof.position.y = 5.7;
  spin.add(roof);
  R.add(G.cyl(24), mat("#fffaf0", { roughness: 0.6 }), { p: [0, 4.55, 0], s: [4.9, 0.25, 4.9] });
  R.add(G.sphere(10), gold, { p: [0, 7.0, 0], s: 0.35 });
  const horseC = ["#fffaf0", "#f2b83a", "#a8d8ff", "#ffb8d0", "#fffaf0", "#c8f0c0"];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const px = Math.cos(a) * 3.1, pz = Math.sin(a) * 3.1;
    R.add(G.cyl(6), gold, { p: [px, 2.5, pz], s: [0.07, 4.1, 0.07] });
    const hm = mat(horseC[i], { roughness: 0.5 });
    const y = 1.6 + (i % 2) * 0.5;
    // the horse faces along the turn
    const o = new THREE.Object3D();
    o.position.set(px, y, pz);
    o.rotation.y = -a;
    o.updateMatrix();
    R.add(G.capsule(1), hm, { s: [0.35, 0.45, 0.35], r: [Math.PI / 2, 0, 0] }, o.matrix);
    R.add(roundedBox(0.36, 0.7, 0.36, 0.1), hm, { p: [0, 0.35, -0.75], r: [-0.5, 0, 0] }, o.matrix);
    R.add(roundedBox(0.3, 0.3, 0.6, 0.08), hm, { p: [0, 0.65, -1.05] }, o.matrix);
    R.add(G.box(), mat("#e5343a", { roughness: 0.6 }), { p: [0, 0.36, 0], s: [0.5, 0.1, 0.6] }, o.matrix);
    for (const lx of [-0.18, 0.18]) for (const lz of [-0.4, 0.4]) R.add(G.cyl(5), hm, { p: [lx, -0.55, lz], s: [0.07, 0.7, 0.07], r: [lz > 0 ? 0.4 : -0.4, 0, 0] }, o.matrix);
  }
  R.flush(spin, { shadow: false, receive: false });
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    bulbs.push({ p: new THREE.Vector3(x + Math.cos(a) * 4.95, 4.45, z + Math.sin(a) * 4.95), color: i % 2 ? "#fff1c8" : "#ffd21e", r: 0.2 });
  }
  ctx.taken.push({ x, z, r: 5.5 });
  ctx.moving.push((dt, t) => (spin.rotation.y = t * 0.55));
}

// the skating rink, on the frozen river: brighter ice, a fence with lights
function rink(ctx, z, rx, rz) {
  const { B, bulbs } = ctx;
  const x = riverX(z);
  B.add(G.circle(48), mat("#d8ecff", { roughness: 0.15, metalness: 0.1, emissive: "#6a90c8", emissiveIntensity: 0.3 }), { p: [x, 0.19, z], s: [rx * 2, rz * 2, 1], r: [-Math.PI / 2, 0, 0] });
  const wood = mat("#7a5236", { roughness: 0.85 });
  const N = 22;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    const px = x + Math.cos(a) * (rx + 0.4), pz = z + Math.sin(a) * (rz + 0.4);
    B.add(G.cyl(6), wood, { p: [px, 0.6, pz], s: [0.1, 1.2, 0.1] });
    bulbs.push({ p: new THREE.Vector3(px, 1.3, pz), color: BULB_COLORS[i % BULB_COLORS.length], r: 0.18 });
  }
  ctx.taken.push({ x, z, r: Math.max(rx, rz) + 1 });
  return { x, z };
}

// the church of the village, its bells swinging in the open belfry
function church(ctx, x, z, ry) {
  const t = buildTower();
  t.position.set(x, 0, z);
  t.rotation.y = ry;
  ctx.group.add(t);
  const bells = t.userData.bells ?? [];
  ctx.taken.push({ x, z: z + 1, r: 8 });
  ctx.moving.push((dt, time) => bells.forEach((b, i) => (b.rotation.z = Math.sin(time * 2.4 + i * 1.3) * 0.55)));
}

// a windmill whose sails turn, facing the lanes
function windmill(ctx, x, z) {
  const { B, group } = ctx;
  const o = new THREE.Object3D();
  o.position.set(x, 0, z);
  o.rotation.y = 0.55;
  o.updateMatrix();
  const base = o.matrix;
  const oct = [0, Math.PI / 8, 0]; // a flat side towards +z
  B.add(new THREE.CylinderGeometry(1.7, 2.5, 7.5, 8), mat("#efe4cf", { roughness: 0.85 }), { p: [0, 3.75, 0], r: oct }, base);
  B.add(new THREE.ConeGeometry(2.3, 2.6, 8), mat("#9a2a2a", { roughness: 0.7 }), { p: [0, 8.8, 0], r: oct }, base);
  B.add(new THREE.ConeGeometry(2.0, 1.4, 8), mat("#f4f8ff", { roughness: 0.9 }), { p: [0, 9.5, 0], r: oct }, base);
  B.add(roundedBox(1.0, 1.8, 0.2, 0.06), mat("#5a3826"), { p: [0, 0.9, 2.25] }, base);
  for (const [y, wz] of [[3.4, 2.0], [5.6, 1.8]]) ctx.windows.push(new THREE.Matrix4().compose(new THREE.Vector3(0, y, wz).applyMatrix4(base), new THREE.Quaternion().setFromRotationMatrix(base), new THREE.Vector3(0.6, 0.8, 0.05)));
  const hub = new THREE.Group();
  hub.position.set(0, 7.4, 2.35).applyMatrix4(base);
  hub.rotation.y = o.rotation.y;
  group.add(hub);
  const sails = new THREE.Group();
  hub.add(sails);
  const S = batch();
  const sailTex = canvasTexture(32, 128, (c, w, h) => {
    c.fillStyle = "#f6ecd8";
    c.fillRect(0, 0, w, h);
    c.strokeStyle = "#8a5a3a";
    c.lineWidth = 3;
    for (let i = 0; i <= 8; i++) c.strokeRect(0, (i * h) / 8, w, 0.5);
    c.strokeRect(1, 1, w - 2, h - 2);
  });
  const sailM = new THREE.MeshStandardMaterial({ map: sailTex, roughness: 0.8, side: THREE.DoubleSide });
  S.add(G.sphere(10), mat("#5a3826"), { s: 0.45 });
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const o2 = new THREE.Object3D();
    o2.rotation.z = a;
    o2.updateMatrix();
    S.add(G.box(), mat("#5a3826"), { p: [0, 3.0, 0.1], s: [0.18, 6.0, 0.14] }, o2.matrix);
    S.add(G.plane(), sailM, { p: [0.65, 3.4, 0.05], s: [1.15, 4.8, 1] }, o2.matrix);
  }
  S.flush(sails, { shadow: false, receive: false });
  ctx.taken.push({ x, z, r: 5 });
  ctx.moving.push((dt, t) => (sails.rotation.z = -t * 0.8));
}

// deer in a clearing: some graze, one looks up at the sleigh
let deerGeo = null;
function deerGeometry() {
  if (deerGeo) return deerGeo;
  const brown = "#9a6a42", light = "#f2e6d2", dark = "#5a3a24", antler = "#d8c09a";
  const parts = [
    [G.capsule(1), brown, [0, 1.25, 0], [0.38, 0.55, 0.38], [Math.PI / 2, 0, 0]],
    [G.sphere(8), light, [0, 1.25, 0.95], [0.18, 0.18, 0.1]],
    [G.cyl(6), brown, [0, 1.75, -0.75], [0.16, 0.8, 0.16], [-0.5, 0, 0]],
    [roundedBox(0.3, 0.3, 0.55, 0.1), brown, [0, 2.15, -1.1]],
    [G.sphere(6), "#2a1a14", [0, 2.15, -1.4], [0.07, 0.07, 0.07]],
  ];
  for (const lx of [-0.2, 0.2]) for (const lz of [-0.55, 0.55]) parts.push([G.cyl(5), dark, [lx, 0.5, lz], [0.07, 1.0, 0.07]]);
  for (const s of [-1, 1]) {
    parts.push([G.cyl(4), antler, [s * 0.2, 2.55, -1.0], [0.04, 0.6, 0.04], [0, 0, s * -0.4]]);
    parts.push([G.cyl(4), antler, [s * 0.36, 2.8, -0.95], [0.035, 0.35, 0.035], [0.5, 0, s * -0.9]]);
    parts.push([G.sphere(6), brown, [s * 0.2, 2.3, -0.98], [0.06, 0.12, 0.04]]);
  }
  deerGeo = painted(parts);
  return deerGeo;
}
function deerClearing(ctx, x, z) {
  const n = 6;
  const m = new THREE.InstancedMesh(deerGeometry(), paintMat(), n);
  ctx.group.add(m);
  const herd = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + 0.4;
    herd.push({ x: x + Math.cos(a) * 3.6, z: z + Math.sin(a) * 2.8, yaw: a + Math.PI / 2 + (i % 2) * 0.8, ph: i * 1.9, s: i === 0 ? 1.25 : 0.85 + (i % 3) * 0.1 });
  }
  const d = new THREE.Object3D();
  ctx.taken.push({ x, z, r: 6 });
  ctx.moving.push((dt, t) => {
    herd.forEach((h, i) => {
      const graze = Math.max(0, Math.sin(t * 0.6 + h.ph)); // heads down, then up again
      d.position.set(h.x, 0, h.z);
      d.rotation.set(i === 0 ? 0 : graze * 0.32, h.yaw + Math.sin(t * 0.3 + h.ph) * 0.2, 0);
      d.scale.setScalar(h.s);
      d.updateMatrix();
      m.setMatrixAt(i, d.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
  });
}

// a little train round an oval track, with presents in its wagons
function train(ctx, cx, cz, ax, az) {
  const { B, group, bulbs } = ctx;
  const N = 64;
  for (const r of [-0.45, 0.45]) {
    const pts = [];
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2;
      pts.push(new THREE.Vector3(cx + Math.cos(a) * (ax + r), 0.22, cz + Math.sin(a) * (az + r)));
    }
    B.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 96, 0.07, 4, true), mat("#4a4a56", { metalness: 0.5, roughness: 0.4 }));
  }
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * Math.PI * 2;
    B.add(G.box(), mat("#6a4a32", { roughness: 0.9 }), { p: [cx + Math.cos(a) * ax, 0.14, cz + Math.sin(a) * az], s: [1.3, 0.08, 0.3], r: [0, Math.atan2(-ax * Math.sin(a), az * Math.cos(a)), 0] });
  }
  // a little station on the inner side
  B.add(roundedBox(2.4, 0.4, 5, 0.06), mat("#b9b2a8", { roughness: 0.9 }), { p: [cx - ax + 2.2, 0.2, cz] });
  B.add(roundedBox(2.8, 0.2, 5.4, 0.06), mat("#9a2a2a", { roughness: 0.7 }), { p: [cx - ax + 2.4, 2.9, cz], r: [0, 0, 0.15] });
  for (const dz of [-2, 2]) B.add(G.cyl(6), mat("#5a3826"), { p: [cx - ax + 2.9, 1.5, cz + dz], s: [0.1, 2.7, 0.1] });
  bulbs.push({ p: new THREE.Vector3(cx - ax + 2.9, 2.6, cz), color: "#ffc860", r: 0.28, warm: true });
  const engine = painted([
    [roundedBox(1.3, 0.5, 2.6, 0.08), "#2a2834", [0, 0.55, 0]],
    [G.cyl(12), "#e5343a", [0, 1.15, -0.35], [0.5, 1.7, 0.5], [Math.PI / 2, 0, 0]],
    [roundedBox(1.3, 1.4, 1.0, 0.1), "#e5343a", [0, 1.35, 0.8]],
    [roundedBox(1.5, 0.15, 1.2, 0.05), "#2a2834", [0, 2.1, 0.8]],
    [G.cyl(8), "#2a2834", [0, 1.85, -0.85], [0.18, 0.6, 0.18]],
    [G.sphere(8), "#ffe08a", [0, 1.15, -1.25], [0.22, 0.22, 0.1]],
    [G.cone(8), "#f2b83a", [0, 0.45, -1.4], [0.5, 0.4, 0.3], [-Math.PI / 2, 0, 0]],
  ]);
  const cars = [new THREE.Mesh(engine, paintMat())];
  for (const [c, p] of [["#2f8f5b", "#f2b83a"], ["#3a78c8", "#e5343a"], ["#f2b83a", "#2f8f5b"]]) {
    cars.push(new THREE.Mesh(painted([
      [roundedBox(1.25, 0.8, 1.9, 0.08), c, [0, 0.75, 0]],
      [roundedBox(0.6, 0.55, 0.6, 0.05), p, [0, 1.4, -0.35]],
      [roundedBox(0.5, 0.45, 0.5, 0.05), "#fffaf0", [0.05, 1.35, 0.45]],
    ]), paintMat()));
  }
  for (const m of cars) group.add(m);
  ctx.taken.push({ x: cx, z: cz, r: Math.max(ax, az) + 1.5 });
  const L = Math.PI * (ax + az); // about the length of the oval
  ctx.moving.push((dt, t) => {
    const a0 = (t * 4.2) / (L / (Math.PI * 2));
    cars.forEach((m, i) => {
      const a = a0 - (i * 2.25) / ((ax + az) / 2);
      m.position.set(cx + Math.cos(a) * ax, 0.2, cz + Math.sin(a) * az);
      // its nose (-z) along the way it goes
      m.rotation.y = Math.atan2(ax * Math.sin(a), -az * Math.cos(a));
    });
  });
}

// little animals that run about: dogs (one follows each walker who has one) and rabbits that hop.
// One InstancedMesh per kind; `pose(t, a)` sets x, z, y, yaw of each animal every frame.
let dogGeo = null, rabbitGeo = null;
function dogGeometry() {
  dogGeo ??= painted([
    [G.capsule(1), "#8a5a3a", [0, 0.5, 0], [0.22, 0.32, 0.22], [Math.PI / 2, 0, 0]],
    [G.sphere(10), "#8a5a3a", [0, 0.78, -0.48], [0.22, 0.2, 0.24]],
    [G.sphere(8), "#2a1a14", [0, 0.76, -0.7], [0.06, 0.06, 0.06]],
    [G.sphere(8), "#5a3826", [-0.15, 0.82, -0.42], [0.06, 0.16, 0.1], [0, 0, 0.5]],
    [G.sphere(8), "#5a3826", [0.15, 0.82, -0.42], [0.06, 0.16, 0.1], [0, 0, -0.5]],
    [G.cyl(5), "#8a5a3a", [0, 0.72, 0.5], [0.05, 0.4, 0.05], [0.8, 0, 0]],
    [G.torus(0.35, Math.PI * 2, 10), "#e5343a", [0, 0.68, -0.32], [0.2, 0.2, 0.2], [Math.PI / 2.4, 0, 0]],
    ...[[-0.12, -0.25], [0.12, -0.25], [-0.12, 0.25], [0.12, 0.25]].map(([x, z]) => [G.cyl(5), "#6a4a32", [x, 0.2, z], [0.06, 0.4, 0.06]]),
  ]);
  return dogGeo;
}
function rabbitGeometry() {
  rabbitGeo ??= painted([
    [G.sphere(10), "#f4f4f8", [0, 0.26, 0], [0.22, 0.2, 0.28]],
    [G.sphere(10), "#f4f4f8", [0, 0.42, -0.22], [0.14, 0.13, 0.14]],
    [G.sphere(6), "#ffffff", [0, 0.3, 0.27], [0.08, 0.08, 0.08]],
    [G.sphere(6), "#ffc8d8", [-0.05, 0.66, -0.2], [0.035, 0.16, 0.05]],
    [G.sphere(6), "#ffc8d8", [0.05, 0.66, -0.2], [0.035, 0.16, 0.05]],
    [G.sphere(6), "#1d1a22", [0, 0.44, -0.35], [0.03, 0.03, 0.03]],
  ]);
  return rabbitGeo;
}
function critters(ctx, geo, list) {
  if (!list.length) return;
  const m = new THREE.InstancedMesh(geo, paintMat(), list.length);
  m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  m.frustumCulled = false;
  ctx.group.add(m);
  const d = new THREE.Object3D();
  for (const a of list) Object.assign(a, { y: 0, yaw: 0, s: a.s ?? 1 });
  ctx.moving.push((dt, t) => {
    list.forEach((a, i) => {
      a.pose(t, a);
      d.position.set(a.x, a.y, a.z);
      d.rotation.set(a.tilt ?? 0, a.yaw, 0);
      d.scale.setScalar(a.s);
      d.updateMatrix();
      m.setMatrixAt(i, d.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
  });
}

// a horse pulls a little sleigh up and down the road, its bells and its lantern glowing
function horseSleigh(ctx, z0, z1, ph) {
  const { group } = ctx;
  const horse = new THREE.Mesh(painted([
    [G.capsule(1), "#6a4a32", [0, 1.35, 0], [0.42, 0.75, 0.42], [Math.PI / 2, 0, 0]],
    [G.cyl(8), "#6a4a32", [0, 1.95, -0.85], [0.2, 0.9, 0.24], [-0.6, 0, 0]],
    [roundedBox(0.32, 0.36, 0.7, 0.1), "#6a4a32", [0, 2.3, -1.25], [1, 1, 1], [0.35, 0, 0]],
    [G.box(), "#2a1a14", [0, 2.2, -0.75], [0.08, 0.5, 0.5], [-0.6, 0, 0]],
    [G.torus(0.3, Math.PI * 2, 12), "#e5343a", [0, 1.75, -0.65], [0.42, 0.42, 0.42], [Math.PI / 2.6, 0, 0]],
    ...[[-0.22, -0.55], [0.22, -0.55], [-0.22, 0.55], [0.22, 0.55]].map(([x, z]) => [G.cyl(6), "#3a2418", [x, 0.55, z], [0.09, 1.1, 0.09]]),
  ]), paintMat());
  const sleigh = new THREE.Mesh(painted([
    [roundedBox(1.5, 0.7, 2.2, 0.15), "#e5343a", [0, 0.75, 0]],
    [roundedBox(1.5, 0.9, 0.3, 0.1), "#e5343a", [0, 1.2, 1.0]],
    [roundedBox(1.2, 0.3, 0.8, 0.08), "#2f8f5b", [0, 1.15, 0.2]],
    [G.box(), "#f2b83a", [-0.7, 0.2, 0], [0.08, 0.08, 2.6]],
    [G.box(), "#f2b83a", [0.7, 0.2, 0], [0.08, 0.08, 2.6]],
    [roundedBox(0.5, 0.45, 0.5, 0.05), "#3a78c8", [0.3, 1.45, 0.5]],
    [roundedBox(0.4, 0.35, 0.4, 0.05), "#f2b83a", [-0.3, 1.4, 0.6]],
    [G.cyl(6), "#2a2834", [0.75, 1.3, -0.9], [0.04, 1.0, 0.04]],
    [G.sphere(8), "#ffe08a", [0.75, 1.85, -0.9], [0.16, 0.2, 0.16]],
  ]), paintMat());
  group.add(horse, sleigh);
  const people = [{ x: 0, z: 0, s: 1.1, coat: "#2f8f5b", pose: null }];
  const span = z0 - z1;
  ctx.moving.push((dt, t) => {
    const u = ((t * 3.2) / span + ph) % 2; // to the far end, and back
    const k = u < 1 ? u : 2 - u;
    const dir = u < 1 ? -1 : 1; // -1: towards -z
    const z = z0 - span * k;
    const side = dir < 0 ? -0.9 : 0.9; // on its side of the road
    const x = roadX(z) + side;
    const yaw = dir < 0 ? 0 : Math.PI; // the nose (-z) the way it goes
    const trot = Math.abs(Math.sin(t * 9)) * 0.08;
    horse.position.set(x, trot, z + dir * 1.8);
    horse.rotation.y = yaw;
    sleigh.position.set(x, 0, z - dir * 0.6);
    sleigh.rotation.y = yaw;
    people[0].x = x;
    people[0].z = z - dir * 0.35;
    people[0].yaw = dir < 0 ? Math.PI : 0;
    people[0].y = 0.75;
  });
  return people;
}

// ---- the tile ---------------------------------------------------------------------------------

export function buildVillageTile(kind, seed = 1) {
  firGeo ??= firGeometry();
  let s = 1000 + seed * 7919;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const group = buildLandTile();
  const ctx = { group, B: batch(), bulbs: [], windows: [], smoke: [], taken: [], moving: [], houses: [] };
  const people = [];
  const free = (x, z, r = 2) =>
    Math.abs(x) > CLEAR + r * 0.5 && Math.abs(x - roadX(z)) > 2.4 + r && Math.abs(x - riverX(z)) > 3.8 + r && ctx.taken.every((o) => Math.hypot(o.x - x, o.z - z) > o.r + r);
  const inside = (z) => z < -6 && z > -LOOP + 6;
  const kid = (x, z, pose, o = {}) => people.push({ x, z, s: 0.8 + rnd() * 0.15, pose, ...o });
  const grown = (x, z, pose, o = {}) => people.push({ x, z, s: 1.15 + rnd() * 0.1, pose, ...o });

  // the features of this kind of tile
  if (kind === 0) {
    // the Christmas market along the road, garlands across it
    for (let i = 0; i < 6; i++) {
      const z = -16 - i * 8.6;
      stall(ctx, roadX(z) + 4.8, z, i);
      grown(roadX(z) + 2.6, z + 1, idle(i), { yaw: Math.PI / 2 });
      if (i % 2) kid(roadX(z) + 2.4, z - 1.2, wave(9, i), { yaw: -1.2 });
    }
    for (const z of [-12, -38, -64]) roadGarland(ctx, z);
    // the town square: a paved round, the giant tree with children dancing round it, the carousel
    const sx = 33, sz = -112;
    ctx.B.add(G.circle(40), mat("#d8d2cc", { roughness: 0.95 }), { p: [sx, 0.13, sz], s: [24, 40, 1], r: [-Math.PI / 2, 0, 0] });
    bigTree(ctx, sx - 1, sz + 9);
    for (let i = 0; i < 9; i++) {
      const a0 = (i / 9) * Math.PI * 2;
      kid(0, 0, (t, p) => {
        const a = a0 + t * 0.35;
        p.x = sx - 1 + Math.cos(a) * 5.2;
        p.z = sz + 9 + Math.sin(a) * 5.2;
        p.yaw = -a; // along the ring
        p.armL = p.armR = [1.45, 0];
        p.y = Math.abs(Math.sin(t * 5 + i)) * 0.12;
      });
    }
    carousel(ctx, sx + 1, sz - 9);
    for (let i = 0; i < 3; i++) grown(sx - 6 + i * 1.3, sz - 15, idle(i * 2), { yaw: 0.6 });
    ctx.taken.push({ x: sx, z: sz, r: 13 });
    bridge(ctx, -150);
    snowman(ctx, -13, -40, 0.4, "#e5343a");
    snowman(ctx, -12.5, -96, -0.3, "#2f8f5b");
  } else if (kind === 1) {
    // the rink on the river, skaters going round
    const r = rink(ctx, -58, 6.2, 12);
    for (let i = 0; i < 9; i++) {
      const k = 0.35 + (i % 4) * 0.17, sp = 0.5 + (i % 3) * 0.12, a0 = i * 1.7;
      people.push({ x: r.x, z: r.z, s: i % 3 ? 0.85 : 1.15, pose: (t, p) => {
        const a = a0 + t * sp;
        p.x = r.x + Math.cos(a) * 6.2 * k;
        p.z = r.z + Math.sin(a) * 12 * k;
        p.yaw = Math.atan2(-Math.sin(a) * 6.2, Math.cos(a) * 12);
        p.lean = 0.18;
        p.armL = p.armR = [1.1 + Math.sin(t * 3 + i) * 0.2, 0];
        p.y = 0.12;
      } });
    }
    church(ctx, 30, -108, -0.4);
    for (let i = 0; i < 4; i++) grown(23 + i * 1.4, -96 + (i % 2), idle(i), { yaw: 0.5 + i * 0.3 });
    roadGarland(ctx, -30);
    roadGarland(ctx, -140);
    bridge(ctx, -128);
    snowman(ctx, 12.4, -70, -0.5, "#3a78c8");
    snowman(ctx, -12.6, -150, 0.3, "#e5343a");
  } else {
    windmill(ctx, -36, -48);
    deerClearing(ctx, -40, -128);
    train(ctx, 37, -92, 7.5, 17);
    for (let i = 0; i < 3; i++) kid(37 - 7.5 + 2.4, -92 - 1.6 + i * 1.3, wave(8, i * 1.4), { yaw: -0.9 });
    bridge(ctx, -170);
    roadGarland(ctx, -24);
    snowman(ctx, -12.8, -82, 0.2, "#2f8f5b");
    snowman(ctx, 12.2, -160, -0.4, "#f2b83a");
  }
  // children by the lanes who wave at the sleigh, and two snowball fights, on every tile
  const waveSpots = [[-11.5, -22 - kind * 9], [11.6, -48 + kind * 7], [-11.2, -118 + kind * 5], [11.4, -166 + kind * 3]];
  for (const [x, z] of waveSpots) {
    if (!free(x, z, 0.6)) continue;
    const jump = rnd() < 0.5;
    kid(x, z, jump ? waveBoth(rnd() * 6) : wave(8 + rnd() * 3, rnd() * 6), { yaw: x > 0 ? -0.7 : 0.7 });
    ctx.taken.push({ x, z, r: 1.2 });
  }
  const balls = [];
  for (const [x, z] of [[-12.6, -70 - kind * 11], [12.6, -126 + kind * 13], [-12.4, -150 + kind * 9]]) {
    if (!free(x, z, 0.8) || !free(x, z - 5, 0.8)) continue;
    const a = people.length;
    kid(x, z, null);
    kid(x + (x > 0 ? 0.6 : -0.6), z - 5, null);
    const A = people[a], Bp = people[a + 1];
    faceTo(A, Bp.x, Bp.z);
    faceTo(Bp, A.x, A.z);
    balls.push({ A, B: Bp, ph: rnd() });
    ctx.taken.push({ x, z: z - 2.5, r: 3.4 });
  }
  // the cottages: along the road on both sides, across the river, in rows that are never the same
  const rows = [
    { at: (z) => roadX(z) - 4.6, ry: Math.PI / 2, step: 9 },
    { at: (z) => roadX(z) + 4.9, ry: -Math.PI / 2, step: kind === 0 ? 12 : 9 },
    { at: (z) => riverX(z) - 7.2, ry: 0.2, step: 11 },
    { at: (z) => riverX(z) + 6.6, ry: -Math.PI / 2 + 0.1, step: 12 },
    // a second street behind each side, so the village goes on beyond the road and the river
    { at: (z) => roadX(z) + 12.5, ry: -Math.PI / 2, step: 11 },
    { at: (z) => riverX(z) - 14.5, ry: Math.PI / 2, step: 11 },
    { at: (z) => roadX(z) + 20, ry: -Math.PI / 2 + 0.3, step: 16 },
    { at: (z) => riverX(z) - 22, ry: Math.PI / 2 - 0.3, step: 16 },
  ];
  const lights = [true, true, "#ffd21e", "#fff1c8", "#ff4a4a", false];
  for (const row of rows) {
    for (let z = -6 - rnd() * 6; z > -LOOP + 6; z -= row.step * (0.7 + rnd() * 0.6)) {
      const x = row.at(z);
      const w = 3.0 + rnd() * 1.3;
      if (Math.abs(x) < CLEAR + w * 0.6 || !inside(z) || !ctx.taken.every((o) => Math.hypot(o.x - x, o.z - z) > o.r + w * 0.75)) continue;
      bakeHouse(ctx, x, z, row.ry + (rnd() - 0.5) * 0.25, w, lights[Math.floor(rnd() * lights.length)]);
    }
  }
  // a few farms further out, so the sides are not bare
  for (let i = 0; i < 6; i++) {
    const x = (i % 2 ? 1 : -1) * (44 + rnd() * 26), z = -10 - rnd() * (LOOP - 20);
    if (ctx.taken.every((o) => Math.hypot(o.x - x, o.z - z) > o.r + 4)) bakeHouse(ctx, x, z, rnd() * 6.28, 3.4 + rnd());
  }
  // snowball fights: the balls fly by frame
  let ballMesh = null;
  if (balls.length) {
    ballMesh = new THREE.InstancedMesh(G.sphere(8), mat("#ffffff", { roughness: 0.6 }), balls.length);
    ballMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    group.add(ballMesh);
  }
  for (const b of balls) {
    for (const [who, off] of [[b.A, 0], [b.B, 0.5]]) {
      who.pose = (t) => {
        const k = (t * 0.45 + b.ph + 1 - off) % 1; // 0..0.5: winding up and throwing; then catching
        if (k < 0.18) who.armR = [0.3, 0.3 + (k / 0.18) * 2.4]; // back, up
        else if (k < 0.26) who.armR = [0.3, 2.7 - ((k - 0.18) / 0.08) * 4.0]; // throw!
        else who.armR = [0.3, Math.max(-1.3 + (k - 0.26) * 6, 0.1)];
        who.armL = [0.4 + (k > 0.5 && k < 0.8 ? 1.0 : 0), 0];
        who.y = k > 0.74 && k < 0.82 ? 0.25 : 0; // a hop, hit by the snowball
      };
    }
  }
  const d = new THREE.Object3D();
  const updateBalls = (t) => {
    balls.forEach((b, i) => {
      const k = (t * 0.45 + b.ph + 1) % 1;
      // A throws on 0.26..0.76, B on 0.76..1.26: one ball, always in the air from one to the other
      const flight = (k - 0.26 + 1) % 1;
      const [from, to] = flight < 0.5 ? [b.A, b.B] : [b.B, b.A];
      const f = (flight % 0.5) / 0.5;
      d.position.set(from.x + (to.x - from.x) * f, 1.5 + Math.sin(Math.PI * f) * 1.6, from.z + (to.z - from.z) * f);
      d.scale.setScalar(0.18);
      d.updateMatrix();
      ballMesh.setMatrixAt(i, d.matrix);
    });
    if (ballMesh) ballMesh.instanceMatrix.needsUpdate = true;
  };
  // villagers out for a walk: along the road and the river banks, some with their dog
  const dogs = [];
  const walk = (x0, z0, x1, z1, speed, ph, withDog) => {
    const who = { x: x0, z: z0, s: 1.05 + rnd() * 0.15, pose: stroll(x0, z0, x1, z1, speed, ph) };
    people.push(who);
    if (withDog) {
      const side = rnd() < 0.5 ? -0.8 : 0.8;
      dogs.push({ s: 0.9, pose: (t, a) => {
        a.x = who.x + side + Math.sin(t * 3 + ph) * 0.3;
        a.z = who.z - 0.6;
        a.yaw = who.yaw + Math.PI; // the nose (-z) forward
        a.y = Math.abs(Math.sin(t * 11 + ph)) * 0.18;
      } });
    }
  };
  for (let i = 0; i < 7; i++) {
    const z0 = -8 - rnd() * 40 - i * 20, z1 = Math.max(-LOOP + 6, z0 - 25 - rnd() * 20);
    const road = i % 2 === 0;
    const f = road ? roadX : riverX;
    const off = road ? (i % 4 ? -2.4 : 2.4) : (i % 3 ? 3.6 : -3.6);
    walk(f(z0) + off, z0, f(z1) + off, z1, 1.1 + rnd() * 0.5, rnd() * 2, rnd() < 0.6);
  }
  // children who cross the fields with their sleds, from one side of the village to the other
  const sleds = [];
  for (let i = 0; i < 5; i++) {
    const z = -14 - i * 34 - rnd() * 12;
    const from = i % 2 ? 15 : -15;
    const who = { x: from, z, s: 0.85, pose: stroll(from, z, -from, z + (rnd() - 0.5) * 6, 1.3 + rnd() * 0.3, rnd() * 2) };
    people.push(who);
    sleds.push(who);
    if (rnd() < 0.7) dogs.push({ s: 0.75, pose: (t, a) => {
      a.x = who.x + Math.sin(t * 2.4 + i) * 1.4;
      a.z = who.z + 1.2 + Math.cos(t * 2.4 + i) * 0.8;
      a.yaw = who.yaw + Math.PI + Math.cos(t * 2.4 + i) * 0.6;
      a.y = Math.abs(Math.sin(t * 12 + i)) * 0.22;
    } });
  }
  const sledMesh = new THREE.InstancedMesh(painted([
    [roundedBox(0.7, 0.12, 1.3, 0.04), "#c8402a", [0, 0.3, 0]],
    [G.box(), "#f2b83a", [-0.3, 0.12, 0], [0.06, 0.06, 1.5]],
    [G.box(), "#f2b83a", [0.3, 0.12, 0], [0.06, 0.06, 1.5]],
    [roundedBox(0.45, 0.4, 0.45, 0.05), "#3a78c8", [0, 0.58, 0.2]],
  ]), paintMat(), Math.max(1, sleds.length));
  sledMesh.frustumCulled = false;
  ctx.group.add(sledMesh);
  ctx.moving.push(() => {
    sleds.forEach((who, i) => {
      // pulled behind the child, on a rope
      d.position.set(who.x - Math.sin(who.yaw) * 1.3, 0, who.z - Math.cos(who.yaw) * 1.3);
      d.rotation.set(0, who.yaw, 0);
      d.scale.setScalar(1);
      d.updateMatrix();
      sledMesh.setMatrixAt(i, d.matrix);
    });
    sledMesh.instanceMatrix.needsUpdate = true;
  });
  critters(ctx, dogGeometry(), dogs);
  // rabbits that hop about in the snow, here and there
  const rabbits = [];
  for (let tries = 0; rabbits.length < 16 && tries < 600; tries++) {
    const x = (rnd() - 0.5) * 70, z = -8 - rnd() * (LOOP - 16);
    // small and on the move: they may hop under the lanes too
    const open = Math.abs(x) < CLEAR - 1 ? ctx.taken.every((o) => Math.hypot(o.x - x, o.z - z) > o.r + 1.5) : free(x, z, 1.5);
    if (!open) continue;
    const r = 1.2 + rnd() * 1.6, sp = 0.5 + rnd() * 0.5, ph = rnd() * 6.28;
    rabbits.push({ s: 0.9 + rnd() * 0.3, pose: (t, a) => {
      const u = t * sp + ph;
      const hop = Math.max(0, Math.sin(t * 7 + ph));
      a.x = x + Math.cos(u) * r;
      a.z = z + Math.sin(u) * r;
      a.yaw = -u; // along its round
      a.y = hop * 0.35;
      a.tilt = -hop * 0.25;
    } });
  }
  critters(ctx, rabbitGeometry(), rabbits);
  // the horse-drawn sleigh on the road
  people.push(...horseSleigh(ctx, -10, -LOOP + 10, kind * 0.6));

  // firs, wherever there is room, and thick further out
  const firPos = [];
  for (let tries = 0; firPos.length < 65 && tries < 2500; tries++) {
    const x = (rnd() - 0.5) * 100, z = -rnd() * LOOP;
    if (free(x, z, 1.6)) firPos.push([x, z]);
  }
  for (let i = 0; i < 70; i++) {
    const x = (i % 2 ? 1 : -1) * (50 + rnd() * 80), z = -rnd() * LOOP;
    if (ctx.taken.every((o) => Math.hypot(o.x - x, o.z - z) > o.r + 2)) firPos.push([x, z]);
  }
  const firs = new THREE.InstancedMesh(firGeo, firMat(), firPos.length);
  const tint = new THREE.Color();
  firPos.forEach(([x, z], i) => {
    d.position.set(x, 0, z);
    d.rotation.set(0, i * 1.3, 0);
    d.scale.setScalar(0.7 + (i % 7) * 0.12);
    d.updateMatrix();
    firs.setMatrixAt(i, d.matrix);
    firs.setColorAt(i, tint.setHSL(0, 0, 0.82 + (i % 5) * 0.05));
  });
  group.add(firs);

  ctx.B.flush(group, { shadow: false, receive: false });
  if (ctx.houses.length) {
    const houses = new THREE.Mesh(mergeGeometries(ctx.houses, false), mat("#ffffff", { vertexColors: true, roughness: 0.8 }));
    ctx.houses.forEach((g) => g.dispose());
    group.add(houses);
  }
  const wins = buildWindows(ctx.windows);
  const bulbs = buildBulbs(ctx.bulbs);
  const crowd = buildCrowd(people);
  group.add(wins.mesh, bulbs.mesh, buildSmoke(ctx.smoke), ...crowd.meshes);
  return {
    group,
    kind,
    /** While the tile can be seen: what moves in it. */
    update(dt, t) {
      wins.update(t);
      bulbs.update(t);
      crowd.update(t);
      updateBalls(t);
      for (const f of ctx.moving) f(dt, t);
    },
  };
}
