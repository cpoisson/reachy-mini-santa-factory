// Small helpers shared by the decor and the characters: cached materials, meshes, faces.

import * as THREE from "three";

const cache = new Map();

// A soft, toy-like material (cached by its options).
export function mat(color, opts = {}) {
  const key = JSON.stringify([color, opts]);
  if (!cache.has(key)) {
    const { emissive, emissiveIntensity, basic, ...rest } = opts;
    const m = basic
      ? new THREE.MeshBasicMaterial({ color, ...rest })
      : new THREE.MeshStandardMaterial({
          color,
          roughness: 0.62,
          metalness: 0,
          ...(emissive != null ? { emissive, emissiveIntensity: emissiveIntensity ?? 1 } : {}),
          ...rest,
        });
    cache.set(key, m);
  }
  return cache.get(key);
}

export const gold = () => mat("#f2b83a", { metalness: 0.55, roughness: 0.32 });
export const white = () => mat("#fbf7f0");
export const black = () => mat("#1f1a1c", { roughness: 0.35 });

const geos = new Map();
function geo(key, make) {
  if (!geos.has(key)) geos.set(key, make());
  return geos.get(key);
}

export const G = {
  sphere: (seg = 18) => geo(`s${seg}`, () => new THREE.SphereGeometry(1, seg, Math.round(seg * 0.75))),
  box: () => geo("box", () => new THREE.BoxGeometry(1, 1, 1)),
  rbox: (r = 0.12, s = 3) => geo(`rb${r}:${s}`, () => roundedBox(1, 1, 1, r, s)),
  cyl: (seg = 18, top = 1) => geo(`c${seg}:${top}`, () => new THREE.CylinderGeometry(top, 1, 1, seg)),
  cone: (seg = 18) => geo(`k${seg}`, () => new THREE.ConeGeometry(1, 1, seg)),
  torus: (tube = 0.25, arc = Math.PI * 2, seg = 24) =>
    geo(`t${tube}:${arc.toFixed(3)}:${seg}`, () => new THREE.TorusGeometry(1, tube, 10, seg, arc)),
  capsule: (len = 1) => geo(`cap${len}`, () => new THREE.CapsuleGeometry(1, len, 6, 14)),
  plane: () => geo("plane", () => new THREE.PlaneGeometry(1, 1)),
  circle: (seg = 32) => geo(`ci${seg}`, () => new THREE.CircleGeometry(0.5, seg)),
};

// A box with rounded edges (unit size, radius relative to 1).
export function roundedBox(w, h, d, r, s = 3) {
  // Inner rounded rectangle, then a bevel of `r` rounds every edge.
  const iw = w - 2 * r, ih = h - 2 * r, c = Math.min(iw, ih) * 0.25;
  const x = -iw / 2 + c, y = -ih / 2 + c, W = iw - 2 * c, H = ih - 2 * c;
  const shape = new THREE.Shape();
  shape.moveTo(x, y - c);
  shape.lineTo(x + W, y - c);
  shape.absarc(x + W, y, c, -Math.PI / 2, 0);
  shape.lineTo(x + W + c, y + H);
  shape.absarc(x + W, y + H, c, 0, Math.PI / 2);
  shape.lineTo(x, y + H + c);
  shape.absarc(x, y + H, c, Math.PI / 2, Math.PI);
  shape.lineTo(x - c, y);
  shape.absarc(x, y, c, Math.PI, Math.PI * 1.5);
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: d - 2 * r,
    bevelEnabled: true,
    bevelThickness: r,
    bevelSize: r,
    bevelSegments: s,
    curveSegments: s * 2,
  });
  g.translate(0, 0, -(d - 2 * r) / 2);
  g.computeVertexNormals();
  return g;
}

// mesh(geometry, material, { p: [x,y,z], s: number | [x,y,z], r: [x,y,z], shadow: bool })
export function mesh(geometry, material, o = {}) {
  const m = new THREE.Mesh(geometry, material);
  if (o.p) m.position.set(...o.p);
  if (o.s != null) Array.isArray(o.s) ? m.scale.set(...o.s) : m.scale.setScalar(o.s);
  if (o.r) m.rotation.set(...o.r);
  if (o.shadow !== false) m.castShadow = true;
  if (o.receive) m.receiveShadow = true;
  if (o.name) m.name = o.name;
  if (o.parent) o.parent.add(m);
  return m;
}

export function group(parent, o = {}) {
  const g = new THREE.Group();
  if (o.p) g.position.set(...o.p);
  if (o.r) g.rotation.set(...o.r);
  if (o.s != null) Array.isArray(o.s) ? g.scale.set(...o.s) : g.scale.setScalar(o.s);
  if (o.name) g.name = o.name;
  if (parent) parent.add(g);
  return g;
}

// A cartoon face on the +z side of a head of radius `r` centred on the group origin:
// two eyes (with highlights), a smile, pink cheeks. Returns { eyes: [L, R], smile } for blinking.
export function addFace(parent, r, o = {}) {
  const f = group(parent, { name: "face" });
  const spread = o.spread ?? 0.36;
  const eyeY = o.eyeY ?? 0.15;
  const eyeR = (o.eyeSize ?? 0.13) * r;
  const zOn = (x, y) => Math.sqrt(Math.max(0, 1 - x * x - y * y)) * r;
  const eyes = [-1, 1].map((side) => {
    const x = side * spread, y = eyeY;
    const e = group(f, { p: [x * r, y * r, zOn(x, y) * 0.96] });
    mesh(G.sphere(12), black(), { s: [eyeR, eyeR * 1.25, eyeR * 0.6], parent: e, shadow: false });
    mesh(G.sphere(8), mat("#ffffff", { basic: true }), {
      p: [eyeR * 0.35, eyeR * 0.45, eyeR * 0.45],
      s: eyeR * 0.34,
      parent: e,
      shadow: false,
    });
    return e;
  });
  const smileR = (o.smile ?? 0.3) * r;
  const sy = (o.smileY ?? -0.12) * r;
  const smile = mesh(G.torus(0.2, Math.PI * 0.9, 16), o.mouth ? mat(o.mouth) : black(), {
    p: [0, sy, zOn(0, sy / r) * 0.97],
    s: [smileR, smileR, smileR * 0.6],
    r: [0, 0, Math.PI + Math.PI * 0.05],
    parent: f,
    shadow: false,
  });
  if (o.cheeks !== false) {
    for (const side of [-1, 1]) {
      const x = side * (spread + 0.14), y = eyeY - 0.24;
      mesh(G.sphere(10), mat("#ff8fa3", { roughness: 0.9 }), {
        p: [x * r, y * r, zOn(x, y) * 0.93],
        s: [eyeR * 1.2, eyeR * 0.75, eyeR * 0.4],
        parent: f,
        shadow: false,
      });
    }
  }
  return { group: f, eyes, smile };
}

// Blink driver: call blink.update(dt) each frame.
export function blinker(eyes) {
  let next = 1 + Math.random() * 3, t = 0;
  return {
    update(dt) {
      t += dt;
      const k = t > next ? Math.min(1, (t - next) / 0.16) : 0;
      const s = k > 0 ? Math.max(0.1, Math.abs(1 - 2 * k)) : 1;
      for (const e of eyes) e.scale.y = s;
      if (k >= 1) {
        t = 0;
        next = 1.5 + Math.random() * 4;
      }
    },
  };
}

export const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const lerp = (a, b, k) => a + (b - a) * k;
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const rand = (a, b) => a + Math.random() * (b - a);
