// The parcels of the wrapping game, and what can hide in one. A parcel is a box in the paper of
// its place, with a ribbon and a bow. The odd one has something of its stowaway sticking out, or
// moves by itself; its hint (0 to 3) makes that bigger and bigger, until nobody can miss it.
//
//   buildParcel(pick, oddId | null, env) → { group, sway, box, odd, setHint(n), update(dt, t),
//     open(), stowaway() }
//
// The ids are the engine's (web/engine/wrap.js, ODDITIES): penguin, reindeer, snowman (seen at
// once), teapot, teddy, spring (a second look), cat, elf, flippers (a good look).

import * as THREE from "three";
import { mat, mesh, group, G, addFace, lathe, contactShadow } from "./mats.js";
import { bow, buildSnowman, buildReindeer, glowSprite } from "./props.js";
import { paperTexture } from "./textures.js";
import { sealGeometry } from "./seals.js";
import { createPenguin, createBoulon } from "./hosts.js";
import { buildToy3, springTo } from "./toyparts.js";

export const PARCEL = { w: 1.9, h: 1.55, d: 1.6 };
export const ODD_IDS = ["penguin", "reindeer", "snowman", "teapot", "teddy", "spring", "cat", "elf", "flippers"];
const { w: W, h: H, d: D } = PARCEL;
const toon = (c, o = {}) => mat(c, { rim: 0.6, roughness: 0.6, ...o });
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const tube = (pts, r, m, parent, seg = 14) =>
  mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => V(...p))), seg, r, 7), m, { parent });
/** 0 → 1 and stays: a part that pops out when the hint asks for it. */
const grow = (obj, on, dt, size = 1) => {
  const k = THREE.MathUtils.clamp(obj.userData.k + (on ? dt : -dt) * 4, 0, 1);
  obj.userData.k = k;
  obj.visible = k > 0.01;
  const e = 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2; // outBack
  obj.scale.setScalar(Math.max(0.001, e * size));
};
const hidden = (obj) => {
  obj.userData.k = 0;
  obj.visible = false;
  return obj;
};

// The ribbon of each paper: a colour that stands out on it.
const RIBBON = { red: "#fff3c4", green: "#fff3c4", yellow: "#2f8f57" };

// ---- what sticks out ------------------------------------------------------------------------------
// Each: (parts, api) → update(dt, t, h, a): h the hint (0 to 3), a = how big the moves are.
// `parts` has the box's frame: x from -W/2 to W/2, y from 0 to H, z from -D/2 to D/2, front at +z.
const ODD = {
  // a little penguin: its beak through the front, its flippers through the sides, its feet under
  penguin(parts) {
    const navy = toon("#1e2945", { roughness: 0.45 }), orange = toon("#ff9a1e");
    const beak = group(parts, { p: [0.45, H * 0.62, D / 2] });
    mesh(G.cone(12), orange, { p: [0, 0, 0.3], s: [0.26, 0.7, 0.2], r: [Math.PI / 2, 0, 0], parent: beak });
    const flips = [-1, 1].map((s) => {
      const pivot = group(parts, { p: [s * W / 2, H * 0.68, 0] });
      mesh(G.sphere(14), navy, { p: [s * 0.1, -0.5, 0.1], s: [0.13, 0.62, 0.34], parent: pivot });
      return { pivot, s };
    });
    for (const s of [-1, 1]) mesh(G.sphere(12), orange, { p: [s * 0.36, 0.05, D / 2 + 0.2], s: [0.26, 0.07, 0.34], parent: parts });
    const dome = hidden(group(parts, { p: [0, H, 0] }));
    mesh(G.sphere(18), navy, { p: [0, 0.05, 0], s: [0.46, 0.4, 0.44], parent: dome });
    return (dt, t, h, a) => {
      for (const f of flips) f.pivot.rotation.z = f.s * (1.25 + Math.sin(t * 7 + f.s) * 0.35 * a);
      beak.rotation.x = Math.sin(t * 3.1) * 0.12 * a;
      grow(dome, h >= 2, dt);
      dome.position.y = H + Math.abs(Math.sin(t * 4)) * 0.08 * a;
    };
  },
  // a young reindeer: its antlers through the top, its red nose through the front
  reindeer(parts) {
    const horn = toon("#8a5a2b", { roughness: 0.7 });
    const antlers = [-1, 1].map((s) => {
      const a = group(parts, { p: [s * 0.58, H - 0.05, 0.05] });
      tube([[0, 0, 0], [s * 0.06, 0.45, 0], [s * 0.2, 0.85, -0.03], [s * 0.42, 1.1, -0.03]], 0.1, horn, a);
      tube([[s * 0.06, 0.45, 0], [s * -0.14, 0.7, 0.02], [s * -0.24, 0.95, 0.03]], 0.08, horn, a, 8);
      tube([[s * 0.2, 0.85, -0.03], [s * 0.2, 1.1, 0], [s * 0.14, 1.32, 0.02]], 0.08, horn, a, 8);
      return { a, s };
    });
    const noseM = new THREE.MeshStandardMaterial({ color: "#ff2a2a", emissive: "#ff1010", emissiveIntensity: 0.6, roughness: 0.3 });
    const nose = mesh(G.sphere(16), noseM, { p: [0, H * 0.55, D / 2 + 0.1], s: 0.24, parent: parts });
    const glow = glowSprite("#ff4a3a", 1.6, 0);
    glow.position.set(0, H * 0.55, D / 2 + 0.3);
    parts.add(glow);
    const ears = hidden(group(parts, { p: [0, H * 0.9, 0] }));
    for (const s of [-1, 1]) mesh(G.sphere(10), toon("#9a5f37"), { p: [s * (W / 2 + 0.12), 0, 0.1], s: [0.26, 0.1, 0.14], r: [0, 0, s * 0.4], parent: ears });
    return (dt, t, h, a) => {
      for (const x of antlers) x.a.rotation.z = Math.sin(t * 3.3 + x.s) * 0.1 * a;
      const p = 0.5 + 0.5 * Math.sin(t * (3 + h * 1.5));
      noseM.emissiveIntensity = 0.4 + p * (0.8 + h * 0.7);
      glow.material.opacity = p * (0.25 + h * 0.2);
      nose.scale.setScalar(0.24 * (1 + p * 0.08 * a));
      grow(ears, h >= 2, dt);
    };
  },
  // a snowman: his carrot through the front, his twig arms through the sides, his hat on top
  snowman(parts) {
    const carrot = group(parts, { p: [0, H * 0.66, D / 2] });
    mesh(G.cone(10), toon("#ff8a1e", { roughness: 0.5 }), { p: [0, 0, 0.3], s: [0.13, 0.7, 0.13], r: [Math.PI / 2, 0, 0], parent: carrot });
    const twig = toon("#5a3a22", { roughness: 0.9 });
    const arms = [-1, 1].map((s) => {
      const pivot = group(parts, { p: [s * W / 2, H * 0.55, 0] });
      tube([[0, 0, 0], [s * 0.4, 0.25, 0.05], [s * 0.75, 0.6, 0.08]], 0.055, twig, pivot, 8);
      tube([[s * 0.45, 0.3, 0.05], [s * 0.7, 0.28, 0.1]], 0.04, twig, pivot, 4);
      tube([[s * 0.6, 0.45, 0.07], [s * 0.55, 0.75, 0.1]], 0.04, twig, pivot, 4);
      return { pivot, s };
    });
    const hat = group(parts, { p: [0.55, H, -0.1], r: [0, 0, -0.14] });
    const black = toon("#2a2834", { roughness: 0.5 });
    mesh(G.cyl(20), black, { p: [0, 0.03, 0], s: [0.62, 0.06, 0.62], parent: hat });
    mesh(G.cyl(20), black, { p: [0, 0.34, 0], s: [0.4, 0.6, 0.4], parent: hat });
    mesh(G.cyl(20), toon("#e5343a"), { p: [0, 0.14, 0], s: [0.41, 0.14, 0.41], parent: hat });
    return (dt, t, h, a) => {
      for (const x of arms) x.pivot.rotation.z = x.s * Math.sin(t * 2.6 + x.s) * 0.22 * a;
      carrot.rotation.y = Math.sin(t * 2.2) * 0.2 * a;
      hat.position.y = H + Math.max(0, Math.sin(t * 3)) * 0.1 * a;
    };
  },
  // the teapot: its spout on one side, its handle on the other, and it steams
  teapot(parts, api) {
    const china = toon("#f6f1e6", { roughness: 0.3 }), blue = toon("#3d6fc4", { roughness: 0.4 });
    tube([[W / 2 - 0.05, H * 0.36, 0.2], [W / 2 + 0.38, H * 0.42, 0.2], [W / 2 + 0.52, H * 0.74, 0.2], [W / 2 + 0.8, H * 0.94, 0.2]], 0.16, china, parts);
    const tip = mesh(G.torus(0.3, Math.PI * 2, 14), blue, { p: [W / 2 + 0.8, H * 0.94, 0.2], s: 0.17, r: [Math.PI / 2, 0.6, 0], parent: parts });
    mesh(G.torus(0.2, Math.PI, 18), china, { p: [-W / 2, H * 0.55, 0.2], s: [0.5, 0.5, 0.6], r: [0, 0, Math.PI / 2], parent: parts });
    const knob = hidden(group(parts, { p: [0, H, 0] }));
    mesh(G.sphere(14), china, { p: [0, 0.06, 0], s: [0.5, 0.14, 0.5], parent: knob });
    mesh(G.sphere(12), blue, { p: [0, 0.24, 0], s: 0.13, parent: knob });
    let next = 0;
    const at = V(0, 0, 0);
    return (dt, t, h, a) => {
      grow(knob, h >= 2, dt);
      knob.rotation.z = Math.sin(t * 22) * 0.06 * (h >= 2 ? 1 : 0);
      if (t < next) return;
      next = t + 1.5 / a;
      api.puff(tip.getWorldPosition(at), { count: 1 + h, size: 0.16 + h * 0.05, rise: 1.0, spread: 0.15, life: 1.0 });
    };
  },
  // a teddy bear: its round ears through the top, later a paw that waves
  teddy(parts) {
    const brown = toon("#8a5a36"), pink = toon("#f1b9a0");
    const ears = [-1, 1].map((s) => {
      const e = group(parts, { p: [s * 0.64, H + 0.12, 0.15] });
      mesh(G.sphere(16), brown, { s: [0.34, 0.34, 0.18], parent: e });
      mesh(G.sphere(12), pink, { p: [0, 0, 0.12], s: [0.19, 0.19, 0.08], parent: e });
      return { e, s };
    });
    const paw = hidden(group(parts, { p: [W / 2, H * 0.6, 0.1] }));
    mesh(G.sphere(14), brown, { p: [0.22, 0.1, 0], s: [0.3, 0.17, 0.17], parent: paw });
    mesh(G.sphere(10), pink, { p: [0.42, 0.12, 0.1], s: [0.1, 0.1, 0.06], parent: paw });
    return (dt, t, h, a) => {
      for (const x of ears) {
        const tw = Math.max(0, Math.sin(t * 2.4 + x.s * 1.3)) ** 6; // a twitch now and then
        x.e.rotation.z = x.s * tw * 0.5 * a;
        x.e.position.y = H + 0.12 + tw * 0.06 * a;
      }
      grow(paw, h >= 2, dt);
      paw.rotation.z = 0.3 + Math.sin(t * 9) * 0.4;
    };
  },
  // a spring toy: the parcel sits on a coil that shows under it, and hops by itself
  spring(parts, api) {
    const coilM = toon("#3f6fb5", { metalness: 0.3, roughness: 0.4 });
    const pts = [];
    for (let i = 0; i <= 48; i++) pts.push([Math.cos(i * 0.52) * 0.62, (i / 48) * 1.0, Math.sin(i * 0.52) * 0.62]);
    const coil = group(api.under);
    tube(pts, 0.075, coilM, coil, 96);
    let t0 = 1.2, up = 0;
    return (dt, t, h, a) => {
      const period = [3.4, 2.6, 2.0, 1.5][h], dur = 0.55;
      if (t >= t0 + period) {
        t0 = t;
        api.sfx("boing");
      }
      const u = (t - t0) / dur;
      up = 0.36 + (u >= 0 && u < 1 ? Math.sin(u * Math.PI) * 0.4 * a : 0);
      api.sway.position.y = up;
      const sq = u >= 1 && u < 1.4 ? Math.sin(((u - 1) / 0.4) * Math.PI) * 0.1 : 0;
      api.sway.scale.set(1 + sq, 1 - sq, 1 + sq);
      coil.scale.y = Math.max(0.02, up);
    };
  },
  // the cat: only its black tail, with a white tip, swishing on one side
  cat(parts) {
    const black = toon("#2b2630", { roughness: 0.7 }), white = toon("#f7f4ee");
    const tail = group(parts, { p: [W / 2 - 0.02, 0.32, 0.25] });
    tube([[0, 0, 0], [0.35, 0.02, 0], [0.6, 0.22, 0], [0.66, 0.55, 0], [0.5, 0.8, 0]], 0.085, black, tail);
    mesh(G.sphere(12), white, { p: [0.5, 0.8, 0], s: [0.12, 0.14, 0.12], parent: tail });
    const ears = hidden(group(parts, { p: [0, H, 0.2] }));
    for (const s of [-1, 1]) {
      mesh(G.cone(4), black, { p: [s * 0.32, 0.17, 0], s: [0.22, 0.4, 0.12], parent: ears });
      mesh(G.cone(4), toon("#f2a0a8"), { p: [s * 0.32, 0.14, 0.05], s: [0.12, 0.26, 0.08], parent: ears });
    }
    return (dt, t, h, a) => {
      tail.rotation.z = Math.sin(t * (1.6 + h * 1.2)) * 0.22 * a;
      tail.rotation.y = Math.sin(t * (1.1 + h)) * 0.3 * a;
      grow(ears, h >= 2, dt);
      ears.rotation.z = Math.sin(t * 5) * 0.05;
    };
  },
  // an elf playing hide and seek: two eyes in a hole of the paper; later the tip of his hat
  elf(parts) {
    const hole = group(parts, { p: [0.1, H * 0.6, D / 2 + 0.012] });
    mesh(G.circle(24), mat("#1a1216", { roughness: 1 }), { s: [0.95, 0.5, 1], parent: hole, shadow: false });
    const paper = mat("#fffaf0", { roughness: 0.9 });
    for (let i = 0; i < 9; i++) {
      // the torn edge of the paper, curling out
      const a = (i / 9) * Math.PI * 2;
      mesh(G.cone(4), paper, { p: [Math.cos(a) * 0.48, Math.sin(a) * 0.25, 0.02], s: [0.09, 0.16, 0.03], r: [0, 0, a - Math.PI / 2], parent: hole, shadow: false });
    }
    const white = mat("#fffdf8", { roughness: 0.25 }), iris = mat("#2a1c18", { roughness: 0.2 });
    const eyes = [-1, 1].map((s) => {
      const e = group(hole, { p: [s * 0.2, 0, 0.02] });
      mesh(G.sphere(14), white, { s: [0.15, 0.18, 0.05], parent: e, shadow: false });
      const pupil = mesh(G.sphere(12), iris, { p: [0, 0, 0.04], s: [0.085, 0.1, 0.03], parent: e, shadow: false });
      return { e, pupil };
    });
    const tip = hidden(group(parts, { p: [0.25, H, 0], r: [0, 0, -0.3] }));
    mesh(G.cone(14), toon("#2f8f57"), { p: [0, 0.3, 0], s: [0.3, 0.7, 0.3], parent: tip });
    mesh(G.sphere(12), toon("#fff3c4"), { p: [0, 0.66, 0], s: 0.13, parent: tip });
    return (dt, t, h, a) => {
      const blink = Math.sin(t * (1.9 + h * 0.6)) > 0.94 ? 0.1 : 1;
      const look = Math.sin(t * (0.9 + h * 0.8)) * 0.05 * a;
      for (const x of eyes) {
        x.e.scale.y = blink;
        x.pupil.position.x = look;
      }
      grow(tip, h >= 2, dt);
      tip.rotation.z = -0.3 + Math.sin(t * 6) * 0.12;
    };
  },
  // a toy with flippers that wanted to leave on foot: two orange flippers under the front
  flippers(parts, api) {
    const leg = toon("#ff9a1e"), flip = toon("#f2601a");
    const feet = [-1, 1].map((s) => {
      const f = group(parts, { p: [s * 0.42, 0.03, D / 2 - 0.05] });
      mesh(G.sphere(12), flip, { p: [0, 0.03, 0.3], s: [0.3, 0.06, 0.42], parent: f });
      for (const x of [-0.17, 0, 0.17]) mesh(G.sphere(8), flip, { p: [x, 0.03, 0.66], s: [0.1, 0.055, 0.13], parent: f });
      const shin = hidden(mesh(G.cyl(10), leg, { p: [0, -0.2, 0.06], s: [0.07, 0.4, 0.07], parent: f }));
      return { f, s, shin };
    });
    return (dt, t, h, a) => {
      const walk = h >= 2;
      const lift = THREE.MathUtils.clamp((api.sway.position.y || 0) + (walk ? dt : -dt) * 2, 0, 0.4);
      api.sway.position.y = lift;
      api.sway.rotation.z += walk ? Math.sin(t * 7) * 0.05 : 0;
      for (const x of feet) {
        const tap = Math.max(0, Math.sin(t * (3.2 + h * 1.6) + (x.s > 0 ? Math.PI : 0)));
        x.f.rotation.x = -tap * 0.35 * a;
        x.f.position.y = 0.03 - lift; // the feet stay on the place
        x.shin.visible = lift > 0.05;
        x.shin.scale.y = Math.max(0.01, lift);
        x.shin.position.y = lift / 2;
      }
    };
  },
};

// ---- who comes out ----------------------------------------------------------------------------------
function teapot() {
  const g = new THREE.Group();
  const china = toon("#f6f1e6", { roughness: 0.3 }), blue = toon("#3d6fc4", { roughness: 0.4 });
  mesh(lathe([[0, 0], [0.5, 0], [0.56, 0.06], [0.78, 0.5], [0.72, 0.95], [0.5, 1.2], [0, 1.24]], 28), china, { parent: g });
  mesh(G.torus(0.08, Math.PI * 2, 28), blue, { p: [0, 0.62, 0], s: 0.77, r: [Math.PI / 2, 0, 0], parent: g });
  mesh(G.sphere(14), china, { p: [0, 1.24, 0], s: [0.46, 0.12, 0.46], parent: g });
  mesh(G.sphere(12), blue, { p: [0, 1.42, 0], s: 0.12, parent: g });
  tube([[0.68, 0.4, 0], [1.0, 0.5, 0], [1.08, 0.85, 0], [1.3, 1.02, 0]], 0.11, china, g);
  mesh(G.torus(0.2, Math.PI, 18), china, { p: [-0.72, 0.68, 0], s: [0.38, 0.38, 0.45], r: [0, 0, Math.PI / 2], parent: g });
  const head = group(g, { p: [0, 0.68, 0.2] });
  addFace(head, 0.6, { eyeY: 0.05, spread: 0.36, eyeSize: 0.2, smileY: -0.4, smile: 0.22, open: true });
  return g;
}
function cat() {
  const g = new THREE.Group();
  const black = toon("#2b2630", { roughness: 0.7 }), white = toon("#f7f4ee");
  mesh(G.sphere(18), black, { p: [0, 0.48, -0.05], s: [0.46, 0.5, 0.5], parent: g });
  mesh(G.sphere(14), white, { p: [0, 0.4, 0.3], s: [0.24, 0.3, 0.2], parent: g });
  const head = group(g, { p: [0, 1.12, 0.1] });
  mesh(G.sphere(20), black, { s: [0.5, 0.44, 0.44], parent: head });
  for (const s of [-1, 1]) {
    mesh(G.cone(4), black, { p: [s * 0.3, 0.42, 0], s: [0.2, 0.36, 0.12], parent: head });
    mesh(G.cone(4), toon("#f2a0a8"), { p: [s * 0.3, 0.39, 0.05], s: [0.11, 0.22, 0.08], parent: head });
    mesh(G.sphere(10), black, { p: [s * 0.2, -1.05, 0.3], s: [0.14, 0.09, 0.2], parent: head });
  }
  mesh(G.sphere(12), white, { p: [0, -0.14, 0.38], s: [0.2, 0.13, 0.1], parent: head });
  mesh(G.sphere(8), toon("#f2a0a8"), { p: [0, -0.08, 0.47], s: [0.055, 0.04, 0.04], parent: head });
  addFace(head, 0.44, { eyeY: 0.12, spread: 0.4, eyeSize: 0.2, smile: 0.0001, cheeks: false, iris: "#2c6b3a" }).smile.visible = false;
  const tail = group(g, { p: [0.3, 0.2, -0.3] });
  tube([[0, 0, 0], [0.35, 0.05, -0.1], [0.55, 0.4, -0.1], [0.5, 0.8, -0.05]], 0.08, black, tail);
  mesh(G.sphere(12), white, { p: [0.5, 0.8, -0.05], s: 0.11, parent: tail });
  g.userData.tail = tail;
  return g;
}
// id → { group, height, rig?: a host rig (play, update), tick?(dt, t) }
function buildStowaway(id) {
  const out = (g, height, more = {}) => {
    if (!g.children.some((c) => c.name === "contact")) contactShadow(g, 1.6, 1.4, 0.5);
    return { group: g, height, ...more };
  };
  switch (id) {
    case "penguin": {
      const rig = createPenguin("#5ab4e5");
      rig.group.scale.setScalar(0.95);
      return out(rig.group, 1.7, { rig });
    }
    case "reindeer": {
      const r = buildReindeer({ nose: toon("#ff2a2a", { emissive: "#ff1010", emissiveIntensity: 0.9 }), scarf: "#2f8f57" });
      r.group.scale.setScalar(0.78);
      return out(r.group, 2.3, { tick: (dt, t) => (r.head.rotation.z = Math.sin(t * 5) * 0.12) });
    }
    case "snowman": {
      const g = new THREE.Group();
      const s = buildSnowman(g, [0, 0, 0], "#e5343a");
      s.scale.setScalar(0.5);
      s.children.filter((c) => c.name === "contact").forEach((c) => (c.visible = false));
      return out(g, 2.3);
    }
    case "teapot": {
      const g = teapot();
      g.scale.setScalar(1.25);
      return out(g, 1.9);
    }
    case "cat": {
      const g = cat();
      g.scale.setScalar(1.3);
      return out(g, 2.0, { tick: (dt, t) => (g.userData.tail.rotation.z = Math.sin(t * 6) * 0.3) });
    }
    case "elf": {
      const rig = createBoulon({ tunic: "#3d6fc4", hat: "#2f8f57", hair: "#e9c46a", stripe: "#2f8f57", plain: true });
      rig.group.scale.setScalar(0.8);
      return out(rig.group, 2.4, { rig });
    }
    default: {
      const ids = {
        teddy: { head: "bear", body: "spots", feet: "wheels" },
        spring: { head: "rabbit", body: "spring", feet: "rocket" },
        flippers: { head: "dragon", body: "stripes", feet: "flippers" },
      }[id] ?? { head: "bear", body: "spots", feet: "wheels" };
      const g = buildToy3(ids);
      g.scale.setScalar(0.95);
      const rig = g.userData.rig;
      const tick = (dt, t) => {
        if (id === "spring") springTo(rig, 1 + Math.sin(t * 9) * 0.25);
        for (const w of rig.feet?.wheels ?? []) w.rotation.x += dt * 6;
        for (const f of rig.feet?.flippers ?? []) f.pad.rotation.x = -Math.max(0, Math.sin(t * 9 + f.s)) * 0.5;
        rig.sway.rotation.z = Math.sin(t * 7) * 0.08;
      };
      return out(g, 2.3, { tick });
    }
  }
}

// ---- the parcel --------------------------------------------------------------------------------------
/**
 * A parcel in the paper of `pick`; `oddId` (or null) is what hides in it. `env`: the scene's
 * `{ fx, sfx }`. The group's origin is the middle of its base.
 */
export function buildParcel(pick, oddId, env) {
  const root = new THREE.Group();
  root.name = `parcel:${pick.id}`;
  const under = group(root); // what stays on the place when the box hops
  const sway = group(root);
  const wrapped = group(sway); // the box and its ribbon: what the reveal tears off
  const tex = paperTexture(pick).clone();
  tex.needsUpdate = true;
  tex.repeat.set(1.5, 1.25);
  const box = mesh(G.box(), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.5 }), { p: [0, H / 2, 0], s: [W, H, D], parent: wrapped, receive: true });
  const ribbonC = RIBBON[pick.id] ?? "#fff3c4";
  const rib = mat(ribbonC, { roughness: 0.45 });
  mesh(G.box(), rib, { p: [0, H / 2, 0], s: [W + 0.04, H + 0.04, 0.2], parent: wrapped });
  mesh(G.box(), rib, { p: [0, H / 2, 0], s: [0.2, H + 0.04, D + 0.04], parent: wrapped });
  const knot = bow(ribbonC, 1.25, wrapped, [0, H + 0.14, 0]);
  const parts = group(sway);
  const glow = glowSprite("#fff2a8", 5, 0);
  glow.position.set(0, H * 0.6, -0.4);
  root.add(glow);

  let hint = 0, shake = 0, clock = 0;
  const api = {
    sway,
    under,
    sfx: (name) => env.sfx?.(name),
    puff: (pos, o) => env.fx?.puff(pos, o),
  };
  const odd = oddId && ODD[oddId] ? ODD[oddId](parts, api) : null;
  if (oddId === "snowman") knot.position.x = -0.35; // beside his hat

  const parcel = {
    group: root,
    sway,
    pick,
    odd: oddId && ODD[oddId] ? oddId : null,
    get hint() {
      return hint;
    },
    /** 0 to 3: how loud the odd parcel is. A change gives a little start. */
    setHint(n) {
      const v = Math.max(0, Math.min(3, Math.round(Number(n) || 0)));
      if (v > hint) shake = 0.9;
      hint = v;
    },
    update(dt) {
      clock += dt;
      if (!odd) return;
      const a = 1 + hint * 0.55;
      sway.rotation.z = 0;
      if (oddId !== "spring" && oddId !== "flippers") sway.position.y = 0;
      odd(dt, clock, hint, a);
      // the start when the hint grows, then a rocking that comes back
      shake = Math.max(0, shake - dt);
      const every = [0, 4.5, 3, 2][hint];
      const ph = every ? clock % every : 9;
      const rock = (ph < 0.7 ? Math.sin(ph * 26) * (1 - ph / 0.7) * 0.05 * hint : 0) + Math.sin(shake * 34) * shake * 0.12;
      sway.rotation.z += rock;
      glow.material.opacity = hint >= 3 ? 0.45 + Math.sin(clock * 6) * 0.25 : 0;
    },
    /** The paper is gone (the scene throws the confetti): only the place is left. */
    open() {
      wrapped.visible = false;
      parts.visible = false;
      under.visible = false;
      glow.material.opacity = 0;
      sway.position.y = 0;
      sway.rotation.z = 0;
      sway.scale.setScalar(1);
    },
    /** A golden star on the front: this parcel was perfect. */
    star() {
      return mesh(sealGeometry("star", 1, 0.08), mat("#ffd21e", { metalness: 0.5, roughness: 0.3, emissive: "#c88a00", emissiveIntensity: 0.6 }), { p: [W * 0.26, H * 0.72, D / 2 + 0.06], s: 0.001, parent: wrapped, shadow: false });
    },
    stowaway: () => buildStowaway(oddId),
  };
  return parcel;
}
