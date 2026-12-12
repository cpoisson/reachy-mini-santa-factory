// The presents of the sleigh puzzle: one wrapped parcel per shape of the engine (web/engine/sleigh.js),
// each with its own paper and ribbon, some of them silly (a wrapped bicycle, a wrapped giraffe, a
// big wrapped boot). A parcel fills its cells of the load bay: its origin is the middle of the
// bottom of its bounding box, its front is +z.

import * as THREE from "three";
import { mat, mesh, group, G, roundedBox } from "./mats.js";
import { canvasTexture } from "./textures.js";
import { bow, badge } from "./props.js";

export const CELL = 0.95; // one cell of the bay
export const DEPTH = 0.86; // how deep a parcel is
const GAP = 0.05; // between two parcels

/** Cells in each column of a shape, from its base (the same table as the engine's). */
export const HEIGHTS = { cube: [1], tall: [2], wide: [1, 1], big: [2, 2], ell: [2, 1], jay: [1, 2] };
export const heightsOf = (shape) => HEIGHTS[shape] ?? HEIGHTS.cube;

// ---- papers ---------------------------------------------------------------------------------------
const papers = new Map();
function paper(kind, base, ink) {
  const key = `${kind}:${base}:${ink}`;
  if (!papers.has(key)) {
    papers.set(key, canvasTexture(256, 256, (g, w, h) => {
      g.fillStyle = base;
      g.fillRect(0, 0, w, h);
      g.fillStyle = g.strokeStyle = ink;
      if (kind === "dots") {
        for (const [x, y] of [[0.25, 0.25], [0.75, 0.25], [0.5, 0.5], [0.25, 0.75], [0.75, 0.75], [0, 0.5], [1, 0.5], [0.5, 0], [0.5, 1]]) {
          g.beginPath();
          g.arc(x * w, y * h, 20, 0, Math.PI * 2);
          g.fill();
        }
      } else if (kind === "stripes") {
        g.lineWidth = 30;
        for (let i = -4; i < 8; i++) {
          g.beginPath();
          g.moveTo(i * 64, 0);
          g.lineTo(i * 64 + h, h);
          g.stroke();
        }
      } else if (kind === "stars") {
        for (const [x, y, r] of [[0.25, 0.25, 30], [0.75, 0.75, 30], [0.75, 0.22, 14], [0.22, 0.75, 14], [0.5, 0.5, 10]]) {
          g.beginPath();
          for (let i = 0; i < 10; i++) {
            const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.45 : r;
            g.lineTo(x * w + Math.cos(a) * rr, y * h + Math.sin(a) * rr);
          }
          g.fill();
        }
      } else if (kind === "zigzag") {
        g.lineWidth = 18;
        g.lineJoin = "round";
        for (let y = 32; y < h; y += 64) {
          g.beginPath();
          for (let i = 0; i <= 8; i++) g.lineTo(i * 32, y + (i % 2 ? -18 : 18));
          g.stroke();
        }
      } else if (kind === "checks") {
        for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) if ((i + j) % 2) g.fillRect(i * 64, j * 64, 64, 64);
      } else if (kind === "blotches") {
        // a giraffe's coat
        let seed = 7;
        const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
        for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
          g.beginPath();
          g.roundRect(i * 64 + 8 + r() * 6, j * 64 + 8 + r() * 6, 40 + r() * 10, 40 + r() * 10, 14);
          g.fill();
        }
      } else if (kind === "snow") {
        g.lineWidth = 9;
        g.lineCap = "round";
        for (const [x, y, s] of [[0.25, 0.28, 34], [0.75, 0.72, 34], [0.75, 0.2, 16], [0.22, 0.78, 16]]) {
          for (let i = 0; i < 3; i++) {
            const a = (i * Math.PI) / 3;
            g.beginPath();
            g.moveTo(x * w - Math.cos(a) * s, y * h - Math.sin(a) * s);
            g.lineTo(x * w + Math.cos(a) * s, y * h + Math.sin(a) * s);
            g.stroke();
          }
        }
      }
    }, { repeat: [1, 1] }));
  }
  return papers.get(key);
}
// one material per paper and size of the face it covers (the pattern keeps its scale)
const faces = new Map();
function wrap(kind, base, ink, w, h) {
  const key = `${kind}:${base}:${ink}:${w}:${h}`;
  if (!faces.has(key)) {
    const t = paper(kind, base, ink).clone();
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(w, h);
    t.needsUpdate = true;
    faces.set(key, new THREE.MeshStandardMaterial({ map: t, roughness: 0.55 }));
  }
  return faces.get(key);
}

// A wrapped box of w by h cells, standing on y = y0 (in cells), its left side at column x0.
function box(parent, look, x0, y0, w, h, W, o = {}) {
  const [kind, base, ink] = look;
  const sw = w * CELL - GAP - (o.inset ?? 0), sh = h * CELL - (o.joined ? 0 : GAP);
  const side = mat(base, { roughness: 0.6 });
  const front = wrap(kind, base, ink, w, h);
  const cx = (x0 + w / 2 - W / 2) * CELL, cy = y0 * CELL + sh / 2;
  mesh(G.box(), [side, side, side, side, front, front], { p: [cx, cy, 0], s: [sw, sh, o.depth ?? DEPTH], parent, receive: true });
  return { cx, cy, sw, sh };
}
// A ribbon round a box (a band down its front and over its top, one across), and a bow on the front.
function ribbon(parent, b, color, o = {}) {
  const m = mat(color, { roughness: 0.45 });
  const t = o.t ?? 0.13, d = (o.depth ?? DEPTH) + 0.04;
  if (o.down !== false) mesh(G.box(), m, { p: [b.cx + (o.dx ?? 0), b.cy, 0], s: [t, b.sh + 0.03, d], parent, shadow: false });
  if (o.across !== false) mesh(G.box(), m, { p: [b.cx, b.cy + (o.dy ?? 0), 0], s: [b.sw + 0.03, t, d], parent, shadow: false });
  if (o.bow !== false) bow(color, o.bow ?? 0.55, parent, [b.cx + (o.dx ?? 0), b.cy + (o.dy ?? 0) - 0.04, d / 2 + 0.05]);
}

const CUBES = [
  [["dots", "#d8323c", "#fff3c4"], "#ffd21e"],
  [["snow", "#2f9aa8", "#eafcff"], "#e5343a"],
  [["stripes", "#f06aa8", "#ffd9ec"], "#fffaf0"],
];

const BUILD = {
  cube(g, n) {
    const [look, rib] = CUBES[n % CUBES.length];
    ribbon(g, box(g, look, 0, 0, 1, 1, 1), rib);
  },
  tall(g, n) {
    if (n % 2 === 0) return giraffe(g);
    ribbon(g, box(g, ["stripes", "#2f8f57", "#8fd6a4"], 0, 0, 1, 2, 1), "#e5343a", { dy: 0.3 });
  },
  wide(g, n) {
    if (n % 2 === 1) return bicycle(g);
    const b = box(g, ["stars", "#3a62c8", "#ffe27a"], 0, 0, 2, 1, 2);
    ribbon(g, b, "#fffaf0", { dx: -0.48, bow: false, across: false });
    ribbon(g, b, "#fffaf0", { dx: 0.48, across: false, bow: 0.5 });
  },
  big(g) {
    ribbon(g, box(g, ["stars", "#7a4cc2", "#ffd21e"], 0, 0, 2, 2, 2), "#ffd21e", { t: 0.2, bow: 0.95 });
  },
  ell: (g) => boot(g, 0, ["zigzag", "#e06a1c", "#ffe0a8"], "#2fa35a"),
  jay: (g) => boot(g, 1, ["checks", "#18a08c", "#7fe0d0"], "#e5343a"),
};

// A big boot, wrapped: the leg in one column, the foot under it and under the next one.
function boot(g, legCol, look, rib) {
  const white = mat("#fbf7f0", { roughness: 0.9 });
  const foot = box(g, look, 0, 0, 2, 1, 2, { joined: true });
  const leg = box(g, look, legCol, 1, 1, 1, 2);
  const s = legCol ? -1 : 1; // the toe points away from the leg
  mesh(G.box(), mat("#4a2e20", { roughness: 0.8 }), { p: [foot.cx, 0.05, 0], s: [foot.sw + 0.03, 0.1, DEPTH + 0.04], parent: g, shadow: false });
  mesh(roundedBox(leg.sw + 0.1, 0.26, DEPTH + 0.1, 0.08), white, { p: [leg.cx, leg.cy + leg.sh / 2 - 0.13, 0], parent: g });
  mesh(G.box(), mat(rib, { roughness: 0.45 }), { p: [leg.cx, CELL + 0.1, 0], s: [leg.sw + 0.04, 0.13, DEPTH + 0.04], parent: g, shadow: false });
  bow(rib, 0.6, g, [leg.cx + s * 0.1, CELL + 0.08, DEPTH / 2 + 0.07]);
  // the toe cap, a gift tag on a string
  mesh(G.sphere(14), mat(rib, { roughness: 0.5 }), { p: [foot.cx + s * (foot.sw / 2 - 0.2), 0.3, DEPTH / 2 - 0.02], s: [0.2, 0.2, 0.06], parent: g, shadow: false });
}

// A giraffe, wrapped as it is: two cells tall. Its body fills the lower cell, the neck and the head
// the upper one.
function giraffe(g) {
  const look = ["blotches", "#f5c842", "#b5651d"];
  const coat = mat("#f5c842", { roughness: 0.6 });
  const dark = mat("#8a4a16", { roughness: 0.6 });
  const body = box(g, look, 0, 0.2, 1, 0.78, 1, { inset: 0.06 });
  for (const x of [-0.26, 0.26]) mesh(G.box(), coat, { p: [x, 0.12, 0.1], s: [0.2, 0.24, 0.3], parent: g });
  for (const x of [-0.26, 0.26]) mesh(G.box(), dark, { p: [x, 0.03, 0.1], s: [0.22, 0.06, 0.32], parent: g, shadow: false });
  const neck = wrap("blotches", "#f5c842", "#b5651d", 0.4, 0.8);
  mesh(G.box(), [coat, coat, coat, coat, neck, neck], { p: [0.14, 1.28, 0], s: [0.34, 0.74, 0.4], parent: g });
  // the head, turned to the left, two little horns and two ears: all under the paper
  const head = group(g, { p: [0.02, 1.62, 0.02] });
  mesh(roundedBox(0.62, 0.3, 0.42, 0.1), coat, { parent: head });
  mesh(roundedBox(0.26, 0.2, 0.36, 0.08), mat("#f8dc86", { roughness: 0.6 }), { p: [-0.3, -0.04, 0], parent: head });
  for (const z of [-0.1, 0.1]) {
    mesh(G.cyl(8), coat, { p: [0.14, 0.2, z], s: [0.035, 0.14, 0.035], parent: head, shadow: false });
    mesh(G.sphere(8), dark, { p: [0.14, 0.27, z], s: 0.05, parent: head, shadow: false });
  }
  mesh(G.sphere(8), coat, { p: [0.26, 0.1, 0.22], s: [0.07, 0.1, 0.04], parent: head, shadow: false });
  mesh(G.sphere(8), mat("#2a1a10"), { p: [-0.1, 0.05, 0.215], s: 0.045, parent: head, shadow: false });
  // a ribbon round the neck and round the body
  const red = mat("#e5343a", { roughness: 0.45 });
  mesh(G.box(), red, { p: [0.14, 1.06, 0], s: [0.38, 0.1, 0.44], parent: g, shadow: false });
  bow("#e5343a", 0.5, g, [0.14, 1.04, 0.27]);
  mesh(G.box(), red, { p: [body.cx, body.cy, 0], s: [0.12, body.sh + 0.03, DEPTH + 0.04], parent: g, shadow: false });
}

// A bicycle, wrapped as it is: two cells wide, a wheel in each.
function bicycle(g) {
  const look = ["dots", "#d9b98a", "#e5343a"]; // kraft paper with red dots
  const kraft = mat("#d9b98a", { roughness: 0.75 });
  const R = (CELL - GAP) / 2 - 0.02;
  for (const s of [-1, 1]) {
    const face = wrap(look[0], look[1], look[2], 1, 1);
    const wheel = mesh(new THREE.CylinderGeometry(R, R, 0.3, 28), [kraft, face, face], { p: [s * CELL / 2, R + 0.02, 0], r: [Math.PI / 2, 0, 0], parent: g, receive: true });
    wheel.name = "wheel";
    mesh(G.cyl(10), mat("#b98b4a", { roughness: 0.6 }), { p: [s * CELL / 2, R + 0.02, 0.16], s: [0.07, 0.04, 0.07], r: [Math.PI / 2, 0, 0], parent: g, shadow: false });
  }
  // the frame, the saddle and the handlebar, each in its own bit of paper
  mesh(G.box(), kraft, { p: [0, 0.5, 0], s: [0.85, 0.13, 0.16], r: [0, 0, 0.12], parent: g });
  mesh(G.box(), kraft, { p: [-0.2, 0.62, 0], s: [0.13, 0.4, 0.16], r: [0, 0, 0.25], parent: g });
  mesh(roundedBox(0.34, 0.12, 0.24, 0.05), kraft, { p: [-0.27, 0.83, 0], parent: g });
  mesh(G.box(), kraft, { p: [0.3, 0.68, 0], s: [0.12, 0.36, 0.16], r: [0, 0, -0.3], parent: g });
  mesh(roundedBox(0.14, 0.12, 0.7, 0.05), kraft, { p: [0.36, 0.84, 0], parent: g });
  // string, and a bow on the frame
  const red = mat("#e5343a", { roughness: 0.45 });
  for (const s of [-1, 1]) mesh(G.box(), red, { p: [s * CELL / 2, R + 0.02, 0], s: [0.07, R * 2 + 0.02, 0.33], parent: g, shadow: false });
  bow("#e5343a", 0.55, g, [0.02, 0.56, 0.16]);
}

/**
 * The parcel of `shape`; `n` chooses its paper among the looks of that shape (0, 1, 2…).
 * `userData`: `{ shape, w, h, heights }` in cells.
 */
export function buildParcel(shape, n = 0) {
  const id = BUILD[shape] ? shape : "cube";
  const g = new THREE.Group();
  g.name = `parcel:${id}`;
  BUILD[id](g, Math.max(0, n | 0));
  const heights = heightsOf(id);
  g.userData = { shape: id, w: heights.length, h: Math.max(...heights), heights };
  return g;
}

/** Three tiny presents, to fill one cell. */
export function buildTinyPresents(n = 0) {
  const g = new THREE.Group();
  const looks = [["#e5343a", "#ffd21e"], ["#2fa35a", "#fffaf0"], ["#5ab4e5", "#e5343a"], ["#9b6be0", "#ffd21e"]];
  [[-0.2, 0.19, 0.1, 0.36], [0.22, 0.17, 0.05, 0.32], [0.02, 0.5, 0.06, 0.28]].forEach(([x, y, z, s], i) => {
    const [c, r] = looks[(n + i) % looks.length];
    const b = group(g, { p: [x, y, z], r: [0, (i - 1) * 0.3, 0] });
    mesh(G.box(), mat(c, { roughness: 0.55 }), { s, parent: b });
    mesh(G.box(), mat(r, { roughness: 0.45 }), { s: [s * 0.16, s + 0.02, s + 0.02], parent: b, shadow: false });
    mesh(G.box(), mat(r, { roughness: 0.45 }), { s: [s + 0.02, s * 0.16, s + 0.02], parent: b, shadow: false });
  });
  return g;
}

/**
 * Where a parcel would land, for one pick: the outline of its cells, lightly filled with the
 * pick's colour, and the pick's seal. Same origin as the parcel. `set(level)`: 0 hidden, 1 offered,
 * 2 chosen.
 */
export function buildGhost(shape, pick, sealAt = 0) {
  const heights = heightsOf(shape);
  const W = heights.length;
  const g = new THREE.Group();
  g.name = "ghost";
  const fill = new THREE.MeshBasicMaterial({ color: pick.color, transparent: true, opacity: 0.25, depthWrite: false });
  const line = new THREE.LineBasicMaterial({ color: pick.color, transparent: true, opacity: 0.95 });
  const pad = 0.1;
  heights.forEach((h, dx) => {
    const sw = CELL - pad, sh = h * CELL - pad;
    const m = mesh(G.box(), fill, { p: [(dx + 0.5 - W / 2) * CELL, (h * CELL) / 2, 0], s: [sw, sh, DEPTH - pad], parent: g, shadow: false });
    m.renderOrder = 6;
    const e = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(sw, sh, DEPTH - pad)), line);
    e.position.copy(m.position);
    e.renderOrder = 7;
    g.add(e);
  });
  const col = Math.min(W - 1, Math.max(0, sealAt));
  const seal = badge(pick, 0.6, g, [(col + 0.5 - W / 2) * CELL, CELL / 2, DEPTH / 2 + 0.02]);
  seal.material = seal.material.clone();
  seal.material.depthWrite = false;
  seal.renderOrder = 8;
  g.userData.pick = pick.id;
  let level = 1, shown = 0;
  return {
    group: g,
    set(l) {
      level = l;
    },
    // eases to its level; a chosen ghost breathes
    update(dt, t) {
      shown += (level - shown) * Math.min(1, dt * 12);
      const k = Math.min(1, shown), hot = Math.max(0, shown - 1);
      g.visible = shown > 0.02;
      fill.opacity = k * (0.2 + hot * (0.3 + Math.sin(t * 6) * 0.08));
      line.opacity = k * (0.75 + hot * 0.25);
      seal.material.opacity = k;
      seal.scale.setScalar(0.6 * (1 + hot * (0.12 + Math.sin(t * 6) * 0.05)));
    },
    dispose() {
      g.parent?.remove(g);
      fill.dispose();
      line.dispose();
      seal.material.dispose();
    },
  };
}
