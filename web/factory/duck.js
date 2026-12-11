// Micro Duck, the clumsy apprentice: a small yellow biped duck robot with a red scarf and,
// once he has earned it, a green elf hat. Built from primitives for now. The interface stays
// small so that a real model can replace it later:
//
//   createDuck() → { group, play(motion) → Promise, update(dt), head, hat, setHat(on) }
//
// The real Micro Duck (web/assets/microduck.glb, through models.js) is loaded at once and swapped
// in when ready; his gags are played with his joints. The primitive duck stays as the fallback
// when the model cannot be loaded. `head` is an anchor at the centre of the head, in the same
// units for both ducks: the hat and anything stuck on his head (the letter) live there.
//
// play() animates the body only (the factory moves `group` around the scene). Motions:
// idle, walk, wave, slide, fall, hang, hide, ride, climb, wiggle, jump, cheer, quack, and on the ice
// skate, spin, windmill, teeter, belly, bow (setSkates(on) puts his ice skates on); the gag names of the
// contract are accepted as aliases (waddle, slide_in, fall_in_bag, pull_lever, wrapped,
// hide_in_sack). Looping motions (idle, walk, slide, hang, hide, ride, climb) keep going until the
// next play() and resolve after one cycle; the others resolve when they end, back to idle.

import * as THREE from "three";
import { mat, mesh, group, G, white, addFace, blinker, addRim, contactShadow, roundedBox } from "./mats.js";
import { loadDuck, setJoint } from "./models.js";

const REAL_SCALE = 10.2; // the real duck is 0.264 m tall: about 2.7 units, to read well on a big screen

const ALIAS = {
  waddle: "walk",
  slide_in: "slide",
  fall_in_bag: "fall",
  pull_lever: "hang",
  wrapped: "wiggle",
  hide_in_sack: "hide",
};
const LOOPS = new Set(["idle", "walk", "slide", "hang", "hide", "ride", "climb", "skate", "spin", "windmill", "teeter", "belly"]);
const DURATION = { idle: 1000, walk: 700, slide: 600, hang: 600, hide: 600, ride: 1000, climb: 600, wave: 1500, fall: 900, wiggle: 1400, jump: 650, cheer: 1300, quack: 900, skate: 1100, spin: 500, windmill: 900, teeter: 400, belly: 400, bow: 1300 };
// the primitive duck has no skating motions: the nearest of its own
const PRIMITIVE = { skate: "slide", spin: "wiggle", windmill: "hang", teeter: "hang", belly: "fall", bow: "wave" };

export function createDuck() {
  const root = new THREE.Group();
  root.name = "micro-duck";
  const shadow = contactShadow(root, 1.5, 1.3, 0.6);
  const hop = group(root);
  const body = group(hop, { p: [0, 0.62, 0] });
  const yellow = mat("#ffd21e", { roughness: 0.45 });
  const orange = mat("#ff9a1e", { roughness: 0.5 });
  const grey = mat("#8d97a6", { metalness: 0.35, roughness: 0.35 });

  mesh(G.sphere(20), yellow, { p: [0, 0.32, 0], s: [0.42, 0.42, 0.38], parent: body });
  // belly panel with a light: a robot after all
  mesh(G.rbox(0.2), grey, { p: [0, 0.26, 0.33], s: [0.3, 0.24, 0.06], parent: body });
  const light = mesh(G.sphere(8), mat("#ff4a4a", { emissive: "#ff2020", emissiveIntensity: 1.2 }), { p: [0, 0.28, 0.37], s: 0.045, parent: body, shadow: false });
  const head = group(body, { p: [0, 0.86, 0.02] });
  const crown = group(head, { name: "duck-crown" });
  mesh(G.sphere(20), yellow, { s: 0.33, parent: head });
  const face = addFace(head, 0.33, { eyeY: 0.18, spread: 0.36, eyeSize: 0.16, smile: 0.0001, cheeks: true });
  face.smile.visible = false;
  const beak = group(head, { p: [0, -0.04, 0.3] });
  mesh(G.sphere(12), orange, { p: [0, 0.02, 0.06], s: [0.17, 0.05, 0.14], parent: beak });
  const jaw = mesh(G.sphere(12), orange, { p: [0, -0.04, 0.04], s: [0.14, 0.04, 0.11], parent: beak });
  // elf hat: a green cone with a bent tip, a red cuff and a little golden bell
  const HAT_REST = { p: new THREE.Vector3(0, 0.22, -0.02), r: new THREE.Euler(-0.25, 0, 0.12) };
  const hat = group(crown, { p: HAT_REST.p.toArray(), r: [HAT_REST.r.x, HAT_REST.r.y, HAT_REST.r.z] });
  const elf = mat("#2fa35a", { roughness: 0.6 });
  mesh(G.cyl(16, 0.55), elf, { p: [0, 0.16, 0], s: [0.25, 0.3, 0.25], parent: hat });
  const tip = group(hat, { p: [0, 0.3, 0], r: [0, 0, -0.7] });
  mesh(G.cone(12), elf, { p: [0, 0.16, 0], s: [0.14, 0.34, 0.14], parent: tip });
  mesh(G.torus(0.4, Math.PI * 2, 16), mat("#e5343a"), { p: [0, 0.02, 0], s: [0.27, 0.27, 0.26], r: [Math.PI / 2, 0, 0], parent: hat });
  const pom = mesh(G.sphere(10), mat("#ffd21e", { metalness: 0.6, roughness: 0.3 }), { p: [0, 0.34, 0], s: 0.07, parent: tip });
  // scarf, red with a white stripe on its tail
  const scarf = mat("#e5343a", { roughness: 0.75, rim: true });
  mesh(G.torus(0.35, Math.PI * 2, 16), scarf, { p: [0, 0.68, 0], s: [0.27, 0.27, 0.3], r: [Math.PI / 2, 0, 0], parent: body });
  const tail = mesh(G.rbox(0.2), scarf, { p: [0.14, 0.5, 0.24], s: [0.1, 0.3, 0.05], r: [0.2, 0, 0.3], parent: body });
  mesh(G.box(), white(), { p: [0, -0.3, 0.1], s: [1.02, 0.18, 1.1], parent: tail, shadow: false });
  // wings
  const wings = [-1, 1].map((side) => {
    const pivot = group(body, { p: [side * 0.38, 0.45, 0] });
    mesh(G.sphere(12), mat("#f5c400", { roughness: 0.45 }), { p: [side * 0.06, -0.15, 0], s: [0.08, 0.22, 0.17], parent: pivot });
    return { pivot, side };
  });
  // legs (robot legs, orange feet)
  const legs = [-1, 1].map((side) => {
    const pivot = group(hop, { p: [side * 0.16, 0.68, 0] });
    mesh(G.cyl(8), grey, { p: [0, -0.3, 0], s: [0.045, 0.6, 0.045], parent: pivot });
    mesh(G.sphere(8), grey, { p: [0, -0.3, 0], s: 0.07, parent: pivot });
    mesh(G.sphere(10), orange, { p: [0, -0.62, 0.08], s: [0.12, 0.04, 0.18], parent: pivot });
    return pivot;
  });
  root.traverse((o) => {
    if (o.isMesh && o !== light) o.castShadow = true;
  });

  const blink = blinker(face.eyes);
  let mode = "idle", e = 0, resolveCurrent = null, timer = 0;

  function pose(m, t) {
    // defaults
    hop.position.y = 0;
    hop.rotation.set(0, 0, 0);
    body.rotation.set(0, 0, 0);
    body.position.y = 0.62;
    head.rotation.set(0, 0, 0);
    jaw.position.y = -0.04;
    wings[0].pivot.rotation.set(0, 0, 0);
    wings[1].pivot.rotation.set(0, 0, 0);
    legs[0].rotation.set(0, 0, 0);
    legs[1].rotation.set(0, 0, 0);
    hop.scale.setScalar(1);
    const w = (i, z, x = 0) => {
      wings[i].pivot.rotation.z = wings[i].side * z;
      wings[i].pivot.rotation.x = x;
    };
    switch (m) {
      case "idle": {
        const b = Math.sin(t * 2.4);
        body.position.y = 0.62 + b * 0.012;
        head.rotation.z = Math.sin(t * 0.8) * 0.08;
        w(0, 0.12 + b * 0.04);
        w(1, 0.12 + b * 0.04);
        break;
      }
      case "walk": {
        const s = Math.sin(t * 11);
        legs[0].rotation.x = s * 0.55;
        legs[1].rotation.x = -s * 0.55;
        hop.rotation.z = s * 0.14;
        hop.position.y = Math.abs(Math.cos(t * 11)) * 0.05;
        w(0, 0.5 + s * 0.2);
        w(1, 0.5 - s * 0.2);
        head.rotation.z = -s * 0.08;
        break;
      }
      case "slide": {
        body.rotation.x = 0.25;
        body.position.y = 0.5;
        legs[0].rotation.x = -0.4;
        legs[1].rotation.x = 0.3;
        hop.position.y = -0.08;
        w(0, 1.3 + Math.sin(t * 9) * 0.3);
        w(1, 1.3 - Math.sin(t * 9) * 0.3);
        hop.rotation.z = Math.sin(t * 5) * 0.12;
        jaw.position.y = -0.08;
        break;
      }
      case "fall": {
        const k = Math.min(1, t / 0.45);
        hop.rotation.x = k * 1.5;
        hop.position.y = Math.sin(Math.min(1, t / 0.45) * Math.PI) * 0.3;
        legs[0].rotation.x = -0.6 + Math.sin(t * 25) * 0.6 * k;
        legs[1].rotation.x = -0.6 - Math.sin(t * 25) * 0.6 * k;
        w(0, 1.6);
        w(1, 1.6);
        jaw.position.y = -0.09;
        break;
      }
      case "hang": {
        w(0, 2.9);
        w(1, 2.9);
        legs[0].rotation.x = Math.sin(t * 12) * 0.6;
        legs[1].rotation.x = -Math.sin(t * 12) * 0.6;
        hop.rotation.z = Math.sin(t * 4) * 0.1;
        jaw.position.y = -0.08;
        break;
      }
      case "hide": {
        body.position.y = 0.4;
        w(0, 0.1);
        w(1, 0.1);
        head.rotation.y = Math.sin(t * 2) * 0.5;
        break;
      }
      case "ride": {
        legs[0].rotation.x = -1.3;
        legs[1].rotation.x = -1.3;
        hop.position.y = -0.3;
        w(0, 0.3);
        w(1, 2.4 + Math.sin(t * 9) * 0.35);
        head.rotation.z = Math.sin(t * 1.5) * 0.1;
        break;
      }
      case "wave": {
        const up = Math.min(1, t * 4, (1.5 - t) * 4);
        w(1, 0.12 + up * (2.3 + Math.sin(t * 16) * 0.35));
        w(0, 0.12);
        head.rotation.z = up * 0.15;
        jaw.position.y = -0.04 - up * 0.04;
        break;
      }
      case "wiggle": {
        const env = Math.sin(Math.min(1, t / 1.4) * Math.PI);
        hop.rotation.z = Math.sin(t * 30) * 0.2 * env;
        hop.scale.set(1 + Math.sin(t * 22) * 0.05 * env, 1 - Math.sin(t * 22) * 0.05 * env, 1);
        w(0, 1 + Math.sin(t * 20) * 0.5);
        w(1, 1 - Math.sin(t * 20) * 0.5);
        break;
      }
      case "jump": {
        const k = Math.min(1, t / 0.65);
        hop.position.y = Math.sin(k * Math.PI) * 0.6;
        hop.scale.set(1, 1 + Math.sin(k * Math.PI) * 0.08, 1);
        w(0, 1.2 * Math.sin(k * Math.PI));
        w(1, 1.2 * Math.sin(k * Math.PI));
        legs[0].rotation.x = legs[1].rotation.x = -0.4 * Math.sin(k * Math.PI);
        break;
      }
      case "climb": {
        const s = Math.sin(t * 10);
        w(0, 2.6 + s * 0.35);
        w(1, 2.6 - s * 0.35);
        legs[0].rotation.x = -0.5 + s * 0.6;
        legs[1].rotation.x = -0.5 - s * 0.6;
        hop.rotation.z = s * 0.08;
        jaw.position.y = -0.07;
        break;
      }
      case "quack": {
        const env = Math.sin(Math.min(1, t / 0.9) * Math.PI);
        head.rotation.x = -0.45 * env;
        jaw.position.y = -0.04 - 0.07 * env * (0.6 + 0.4 * Math.abs(Math.sin(t * 18)));
        hop.position.y = env * 0.12;
        w(0, 0.3 + env * (1.2 + Math.sin(t * 22) * 0.3));
        w(1, 0.3 + env * (1.2 - Math.sin(t * 22) * 0.3));
        break;
      }
      case "cheer": {
        hop.position.y = Math.abs(Math.sin(t * 7)) * 0.35;
        w(0, 2.6 + Math.sin(t * 18) * 0.25);
        w(1, 2.6 - Math.sin(t * 18) * 0.25);
        jaw.position.y = -0.09;
        break;
      }
    }
    tail.rotation.z = 0.3 + Math.sin(t * 2.5) * 0.1;
  }

  function update(dt) {
    e += dt;
    clock += dt;
    // the shadow stays on the ground under him, smaller when he is up in the air
    shadow.visible = Math.abs(root.rotation.x) < 0.5;
    const up = real ? real.lift() : 0;
    shadow.scale.set(1.5 - up * 0.6, 1.3 - up * 0.5, 1);
    if (real) real.pose(mode, e, clock);
    else {
      blink.update(dt);
      pose(PRIMITIVE[mode] ?? mode, e);
      light.material.emissiveIntensity = 0.8 + Math.sin(e * 4) * 0.4;
    }
    tip.rotation.z = -0.7 + Math.sin(clock * 3) * 0.08;
    pom.position.x = Math.sin(clock * 3) * 0.015;
  }

  function play(name) {
    const m = ALIAS[name] ?? (DURATION[name] ? name : "walk");
    if (resolveCurrent) resolveCurrent();
    clearTimeout(timer);
    mode = m;
    e = 0;
    return new Promise((resolve) => {
      resolveCurrent = resolve;
      timer = setTimeout(() => {
        if (resolveCurrent !== resolve) return;
        resolveCurrent = null;
        if (!LOOPS.has(m)) {
          mode = "idle";
          e = 0;
        }
        resolve();
      }, DURATION[m]);
    });
  }

  pose("idle", 0);
  let clock = 0, real = null;
  loadDuck()
    .then((model) => {
      if (!model) return;
      real = realDuck(model, crown, scarf);
      real.setSkates(skatesOn);
      root.add(real.group);
      hop.visible = false;
      real.pose(mode, e, clock);
    })
    .catch((err) => console.warn("[factory] Micro Duck model:", err)); // the primitive duck stays

  let skatesOn = false;
  function setSkates(on) {
    skatesOn = !!on;
    real?.setSkates(skatesOn);
  }

  function setHat(on) {
    hat.visible = !!on;
    hat.position.copy(HAT_REST.p);
    hat.rotation.copy(HAT_REST.r);
    hat.scale.setScalar(1);
  }

  return {
    group: root, play, update, hat, hatRest: HAT_REST, setHat, setSkates,
    get mode() {
      return mode;
    },
    head: crown,
    get height() {
      return real ? real.height : 1.75;
    },
    get model() {
      return real?.model ?? null;
    },
  };
}

// ---- the real Micro Duck -------------------------------------------------------------------------
// Joint signs, measured on the model: hip_pitch, knee and ankle turn about ±x (left and right
// mirrored), so the legs are driven in "about +x" angles: hx > 0 swings the thigh back, kx > 0 the
// shin back, and the ankle keeps the foot flat. Head: head_pitch > 0 nods down, neck_pitch > 0
// leans back, head_yaw > 0 turns to his left (+x), head_roll > 0 tilts his head to his left.
function realDuck(model, crown, scarfMat) {
  const S = REAL_SCALE;
  const J = model.joints;
  const root = new THREE.Group();
  root.name = "micro-duck-real";
  const hop = new THREE.Group();
  root.add(hop);
  const body = new THREE.Group();
  hop.add(body);
  // warmer colours than the plain printed parts: greys become cream and warm charcoal, with a rim
  // light, so that he reads as the star against the decor
  const warm = new Map();
  const hsl = {};
  model.group.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = true;
    const m0 = o.material;
    if (!warm.has(m0)) {
      const m = m0.clone();
      m.color.getHSL(hsl);
      if (hsl.s < 0.18) {
        const l = hsl.l;
        m.color.set(l > 0.6 ? "#f4e6cf" : l > 0.4 ? "#c9b69c" : l > 0.22 ? "#6e5f55" : "#3a302c");
      } else m.color.offsetHSL(0, 0.08, 0.02);
      m.roughness = 0.5;
      addRim(m, 0.9);
      warm.set(m0, m);
    }
    o.material = warm.get(m0);
  });

  // anchors in model space (metres), measured before the model is scaled
  model.group.updateMatrixWorld(true);
  const q = new THREE.Quaternion();
  const anchor = (node, at, scale) => {
    const g = new THREE.Group();
    g.position.copy(node.worldToLocal(at.clone()));
    g.quaternion.copy(node.getWorldQuaternion(q).invert());
    g.scale.setScalar(scale);
    node.add(g);
    return g;
  };
  const ownBox = (node) => {
    const b = new THREE.Box3();
    for (const c of node.children) if (c.isMesh) b.expandByObject(c);
    return b;
  };
  const headBox = new THREE.Box3().setFromObject(J.head_roll);
  const headCentre = headBox.getCenter(new THREE.Vector3());
  // the crown (hat, letter) in the primitive duck's units, a bit larger for the box head
  const crownAt = anchor(J.head_roll, headCentre, 1.0 / S);
  crownAt.add(crown);
  crown.position.set(0, 0, 0);
  // a red scarf round the bottom of the neck, its tail flying behind
  const neck = ownBox(J.neck_pitch);
  const nc = neck.getCenter(new THREE.Vector3());
  const scarf = anchor(J.neck_pitch, new THREE.Vector3(nc.x, neck.min.y + 0.012, nc.z), 1);
  const nr = Math.max(neck.max.x - neck.min.x, neck.max.z - neck.min.z) / 2 + 0.008;
  mesh(G.torus(0.42, Math.PI * 2, 16), scarfMat, { s: [nr, nr, nr * 1.2], r: [Math.PI / 2, 0, 0], parent: scarf });
  const tail = group(scarf, { p: [nr * 0.5, -0.004, -nr * 0.9], r: [0.5, 0, 0.35] });
  mesh(G.rbox(0.2), scarfMat, { p: [0, -0.02, 0], s: [0.016, 0.045, 0.006], parent: tail });
  mesh(G.box(), white(), { p: [0, -0.034, 0], s: [0.0165, 0.007, 0.0065], parent: tail, shadow: false });

  // ice skates: a white boot round each foot, a sole, a shiny blade with a curled toe (metres)
  const bootM = new THREE.MeshPhysicalMaterial({ color: "#fbfaf6", roughness: 0.28, clearcoat: 0.8, clearcoatRoughness: 0.2 });
  addRim(bootM, 0.6);
  const bladeM = mat("#f2f6ff", { metalness: 1, roughness: 0.1, emissive: "#8fa8d0", emissiveIntensity: 0.35 });
  const cuffM = mat("#d8343a", { roughness: 0.55 });
  const laceM = mat("#e5343a", { roughness: 0.6 });
  const soleM = mat("#3a302c", { roughness: 0.6 });
  const BLADE = 0.022;
  const skates = ["left_ankle", "right_ankle"].map((name) => {
    const b = ownBox(J[name]);
    const c = b.getCenter(new THREE.Vector3());
    const w = b.max.x - b.min.x, h = b.max.y - b.min.y, d = b.max.z - b.min.z;
    const g = anchor(J[name], new THREE.Vector3(c.x, b.min.y, c.z), 1);
    const bh = h * 0.95 + 0.008;
    mesh(roundedBox(w * 1.16, bh, d * 1.1, Math.min(w, d) * 0.22), bootM, { p: [0, bh / 2 - 0.002, 0], parent: g });
    mesh(roundedBox(w * 1.2, 0.012, d * 0.62, 0.005), cuffM, { p: [0, bh + 0.001, -d * 0.16], parent: g });
    for (let i = 0; i < 3; i++) mesh(G.box(), laceM, { p: [0, bh * (0.45 + i * 0.2), d * 0.56 - i * 0.01], s: [w * 0.75, 0.0035, 0.004], r: [-0.5, 0, 0], parent: g, shadow: false });
    mesh(G.box(), soleM, { p: [0, -0.003, 0], s: [w * 1.12, 0.004, d * 1.08], parent: g });
    mesh(G.box(), bladeM, { p: [0, -BLADE + 0.004, -d * 0.04], s: [0.005, 0.008, d * 1.3], parent: g });
    for (const z of [-0.34, 0.3]) mesh(G.box(), bladeM, { p: [0, -BLADE / 2 - 0.001, z * d], s: [0.007, BLADE - 0.008, 0.012], parent: g });
    mesh(G.torus(0.14, Math.PI * 0.8, 12), bladeM, { p: [0, -BLADE + 0.014, d * 0.6], s: 0.012, r: [0, Math.PI / 2, -Math.PI * 0.45], parent: g });
    g.visible = false;
    return g;
  });

  body.add(model.group);
  body.scale.setScalar(S);
  function setSkates(on) {
    for (const g of skates) g.visible = on;
    model.group.position.y = on ? BLADE : 0;
  }
  const height = model.height * S;

  const sj = (name, v) => setJoint(model, name, v);
  function leg(side, hx, kx, roll = 0, foot = 0, yaw = 0) {
    const p = side > 0 ? "left_" : "right_";
    sj(p + "hip_pitch", side * hx);
    sj(p + "knee", -side * kx);
    sj(p + "ankle", side * (foot - hx - kx));
    sj(p + "hip_roll", side * roll);
    sj(p + "hip_yaw", side * yaw);
  }
  function look(nod = 0, yaw = 0, roll = 0, neck = 0) {
    sj("neck_pitch", neck);
    sj("head_pitch", nod);
    sj("head_yaw", yaw);
    sj("head_roll", roll);
  }

  function pose(m, t, clock) {
    hop.position.set(0, 0, 0);
    hop.rotation.set(0, 0, 0);
    hop.scale.setScalar(1);
    // the scarf tail sways at rest, and flies in the wind on the sleigh
    if (m === "ride") tail.rotation.set(1.3 + Math.sin(clock * 17) * 0.28, Math.sin(clock * 9) * 0.2, 0.35 + Math.sin(clock * 12) * 0.25);
    else tail.rotation.set(0.5 + Math.sin(clock * 5) * 0.15, 0, 0.35 + Math.sin(clock * 3.3) * 0.1);
    switch (m) {
      case "idle": {
        const b = Math.sin(t * 2.4);
        leg(1, 0, 0.05 + b * 0.03);
        leg(-1, 0, 0.05 + b * 0.03);
        hop.position.y = -b * 0.01;
        // looks around now and then, with a curious tilt
        const peek = Math.sin(t * 0.7) > 0.6 ? Math.sin(t * 1.4) : 0;
        look(Math.sin(t * 1.1) * 0.08, Math.sin(t * 0.5) * 0.35 + peek * 0.3, Math.sin(t * 0.8) * 0.18);
        break;
      }
      case "walk": {
        const ph = t * 11, s = Math.sin(ph), c = Math.cos(ph);
        leg(1, -0.38 * s, 0.6 * Math.max(0, c), 0.08);
        leg(-1, 0.38 * s, 0.6 * Math.max(0, -c), 0.08);
        hop.rotation.z = s * 0.16; // the waddle
        hop.position.y = Math.abs(c) * 0.07;
        look(-0.1, -s * 0.12, -s * 0.22);
        break;
      }
      case "slide": {
        leg(1, 0.35, 0.55, 0.25);
        leg(-1, 0.35, 0.55, 0.25);
        hop.position.y = -0.18;
        hop.rotation.x = -0.18;
        hop.rotation.z = Math.sin(t * 5) * 0.14;
        look(-0.25, Math.sin(t * 3) * 0.2, Math.sin(t * 6) * 0.2, 0.1);
        break;
      }
      case "fall": {
        const k = Math.min(1, t / 0.45);
        hop.rotation.x = k * 1.5;
        hop.position.y = Math.sin(k * Math.PI) * 0.3;
        leg(1, -0.5 + Math.sin(t * 25) * 0.6 * k, 0.4, 0.3);
        leg(-1, -0.5 - Math.sin(t * 25) * 0.6 * k, 0.4, 0.3);
        look(-0.6 * k, 0, Math.sin(t * 20) * 0.2, 0.4 * k);
        break;
      }
      case "hang": {
        leg(1, Math.sin(t * 12) * 0.6, 0.5 + Math.sin(t * 12) * 0.3, 0.15);
        leg(-1, -Math.sin(t * 12) * 0.6, 0.5 - Math.sin(t * 12) * 0.3, 0.15);
        hop.rotation.z = Math.sin(t * 4) * 0.12;
        look(-0.3, Math.sin(t * 3) * 0.3, Math.sin(t * 4) * 0.2, 0.1);
        break;
      }
      case "hide": {
        leg(1, 0.5, 0.9, 0.2);
        leg(-1, 0.5, 0.9, 0.2);
        hop.position.y = -0.35;
        look(0.15, Math.sin(t * 2) * 0.7, 0);
        break;
      }
      case "ride": {
        leg(1, -1.2, 1.25, 0.1);
        leg(-1, -1.2, 1.25, 0.1);
        hop.position.y = -0.45;
        look(-0.15 + Math.sin(t * 3) * 0.08, Math.sin(t * 1.3) * 0.3, Math.sin(t * 1.5) * 0.15);
        break;
      }
      case "climb": {
        const s = Math.sin(t * 10);
        leg(1, -0.5 + s * 0.5, 0.8 + s * 0.4, 0.15);
        leg(-1, -0.5 - s * 0.5, 0.8 - s * 0.4, 0.15);
        hop.rotation.z = s * 0.1;
        look(-0.28, s * 0.1, s * 0.12, 0.05);
        break;
      }
      case "wave": {
        // no wings on the real one: he waves a foot, head tilted, very proud
        const up = Math.min(1, t * 4, (1.5 - t) * 4);
        leg(1, -0.7 * up, 0.25 * up, 0.25 * up, Math.sin(t * 16) * 0.5 * up);
        leg(-1, 0, 0.05, -0.05 * up);
        hop.rotation.z = -0.14 * up;
        look(-0.15 * up, 0.2 * up, -0.35 * up + Math.sin(t * 8) * 0.08 * up);
        break;
      }
      case "wiggle": {
        const env = Math.sin(Math.min(1, t / 1.4) * Math.PI);
        hop.rotation.z = Math.sin(t * 30) * 0.2 * env;
        hop.scale.set(1 + Math.sin(t * 22) * 0.05 * env, 1 - Math.sin(t * 22) * 0.05 * env, 1);
        leg(1, Math.sin(t * 20) * 0.3 * env, 0.3, 0.2 * env);
        leg(-1, -Math.sin(t * 20) * 0.3 * env, 0.3, 0.2 * env);
        look(0, Math.sin(t * 14) * 0.5 * env, Math.sin(t * 9) * 0.3 * env);
        break;
      }
      case "jump": {
        const k = Math.min(1, t / 0.65), a = Math.sin(k * Math.PI);
        const crouch = k < 0.2 ? Math.sin((k / 0.2) * Math.PI) : 0;
        hop.position.y = a * 0.6 - crouch * 0.15;
        leg(1, 0.4 * a + 0.3 * crouch, 0.3 * a + 0.6 * crouch, 0.2 * a);
        leg(-1, 0.4 * a + 0.3 * crouch, 0.3 * a + 0.6 * crouch, 0.2 * a);
        look(-0.2 * a, 0, 0, 0.05 * a);
        break;
      }
      case "cheer": {
        const b = Math.abs(Math.sin(t * 7));
        hop.position.y = b * 0.4;
        leg(1, 0.2 * b, 0.4 * (1 - b), 0.35 * b);
        leg(-1, 0.2 * b, 0.4 * (1 - b), 0.35 * b);
        hop.rotation.z = Math.sin(t * 7) * 0.08;
        look(-0.22, Math.sin(t * 3.5) * 0.3, Math.sin(t * 7) * 0.3, 0.05);
        break;
      }
      // ---- on the ice -------------------------------------------------------------------------
      case "skate": {
        // long strides: one foot pushes out to the side, the other glides; leaning in, chin up
        const ph = t * 5.7, s = Math.sin(ph);
        const pushL = Math.max(0, s), pushR = Math.max(0, -s);
        leg(1, 0.25 * pushL, 0.2 + 0.25 * pushR, 0.32 * pushL);
        leg(-1, 0.25 * pushR, 0.2 + 0.25 * pushL, 0.32 * pushR);
        hop.position.y = -0.06;
        hop.rotation.x = 0.1;
        hop.rotation.z = -s * 0.13;
        look(-0.22, s * 0.2, s * 0.14, -0.05);
        break;
      }
      case "spin": {
        // the pirouette: a crouch, then up on one blade, the other leg out behind, chin high
        const up = Math.min(1, t / 0.3);
        const crouch = t < 0.3 ? Math.sin((t / 0.3) * Math.PI) : 0;
        leg(1, -0.05 * up + 0.3 * crouch, 0.05 + 0.6 * crouch, 0.05);
        leg(-1, 0.95 * up, 0.25 * up + 0.6 * crouch, 0.35 * up);
        hop.position.y = -0.2 * crouch + 0.04 * up;
        hop.rotation.x = 0.28 * up;
        hop.rotation.z = Math.sin(t * 9) * 0.05 * up;
        look(-0.35 * up, 0, 0.15 * up, -0.1 * up);
        break;
      }
      case "windmill": {
        // off balance: the legs pedal in the air, the body rocks, the head shakes
        const a = t * 15, rock = Math.sin(t * 7);
        leg(1, 0.75 * Math.sin(a), 0.5 + 0.4 * Math.cos(a), 0.4);
        leg(-1, -0.75 * Math.sin(a), 0.5 - 0.4 * Math.cos(a), 0.4);
        hop.position.y = 0.08 + Math.abs(Math.sin(a)) * 0.08;
        hop.rotation.x = rock * 0.35;
        hop.rotation.z = Math.sin(t * 9.5) * 0.28;
        look(-0.2 + rock * 0.2, Math.sin(t * 17) * 0.55, Math.sin(t * 13) * 0.35, rock * 0.2);
        break;
      }
      case "teeter": {
        // the held beat before the fall: leaning far back on one blade, frozen, a tiny tremble
        const k = Math.min(1, t / 0.12), tr = Math.sin(t * 60) * 0.015;
        leg(1, -0.9 * k, 0.35 * k, 0.2);
        leg(-1, 0.1, 0.15, 0.1);
        hop.rotation.x = -0.42 * k + tr;
        hop.rotation.z = 0.12 * k;
        look(-0.1, 0.55 * k, 0.25 * k + tr, -0.1);
        break;
      }
      case "belly": {
        // flat on his belly: the fall forward, a squash on the ice, then the slide, feet up
        const k = Math.min(1, t / 0.22), sq = t > 0.22 && t < 0.5 ? Math.sin(((t - 0.22) / 0.28) * Math.PI) : 0;
        hop.rotation.x = 1.5 * k * k;
        hop.position.y = 0.3 * k + Math.sin(k * Math.PI) * 0.35;
        hop.scale.set(1 + sq * 0.14, 1 - sq * 0.2, 1 + sq * 0.08);
        leg(1, 0.7 * k + Math.sin(t * 6) * 0.12 * k, 0.7 * k, 0.25);
        leg(-1, 0.7 * k - Math.sin(t * 6) * 0.12 * k, 0.7 * k, 0.25);
        look(-0.25 * k, Math.sin(t * 3) * 0.15, Math.sin(t * 4) * 0.1, 0.75 * k);
        break;
      }
      case "bow": {
        // a deep bow, one blade behind, very proud of himself
        const up = Math.min(1, t * 3.5, (1.3 - t) * 3.5);
        hop.rotation.x = 0.5 * up;
        leg(1, -0.2 * up, 0.35 * up, 0.05);
        leg(-1, 0.75 * up, 0.3 * up, 0.15 * up);
        look(0.55 * up, 0, -0.12 * up, 0.1 * up);
        break;
      }
      case "quack": {
        const env = Math.sin(Math.min(1, t / 0.9) * Math.PI);
        const shake = Math.sin(t * 40) * env;
        hop.position.y = env * 0.14;
        hop.scale.set(1 - env * 0.04, 1 + env * 0.06, 1 - env * 0.04);
        leg(1, 0, 0.15 * (1 - env), 0.1 * env);
        leg(-1, 0, 0.15 * (1 - env), 0.1 * env);
        look(-0.38 * env, shake * 0.08, shake * 0.14, 0.12 * env);
        break;
      }
    }
  }

  return { group: root, pose, height, model, setSkates, lift: () => Math.max(0, Math.min(1, hop.position.y / 0.6)) };
}

