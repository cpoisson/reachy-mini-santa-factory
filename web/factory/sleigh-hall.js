// The decor of the sleigh hall: a big decorated tree, mountains of presents waiting to be loaded,
// sacks, lanterns, string lights round the doorway, small firs, and two elves who carry parcels
// about in the background. Nothing here plays: it stays on the sides, away from the load bay.
// And the launch doors: two big sliding barn doors that shut the doorway until the slingshot is set up.

import * as THREE from "three";
import { mat, mesh, group, G, lathe, contactShadow, roundedBox } from "./mats.js";
import { bow, firGeometry, glowSprite, buildGarland } from "./props.js";
import { sealGeometry } from "./seals.js";
import { createBoulon } from "./hosts.js";

const PAPERS = [["#c42a33", "#e3b45a"], ["#2c6248", "#e3b45a"], ["#e3b45a", "#c42a33"], ["#4a5f8a", "#f2e2c8"], ["#f2e2c8", "#c42a33"], ["#8a4a9a", "#e3b45a"], ["#2f9aa8", "#fffaf0"], ["#f06aa8", "#fffaf0"]];

// A wrapped box standing on (x, y, z): cheap, no shadow of its own.
function gift(parent, x, y, z, w, h, d, i = 0, yaw = 0, withBow = false) {
  const [c, r] = PAPERS[i % PAPERS.length];
  const b = group(parent, { p: [x, y + h / 2, z], r: [0, yaw, 0] });
  mesh(G.box(), mat(c, { roughness: 0.55 }), { s: [w, h, d], parent: b, shadow: false, receive: true });
  const rm = mat(r, { roughness: 0.45 });
  const t = Math.min(w, d) * 0.14;
  mesh(G.box(), rm, { s: [t, h + 0.02, d + 0.02], parent: b, shadow: false });
  mesh(G.box(), rm, { s: [w + 0.02, h + 0.02, t], parent: b, shadow: false });
  if (withBow) bow(r, Math.min(w, d) * 0.7, b, [0, h / 2 + 0.08, 0]);
  return b;
}

// A heap of presents: `n` boxes on the floor around (x, z), smaller ones on top of them.
function heap(parent, x, z, n, spread, seed) {
  let s = seed;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  contactShadow(parent, spread * 2.6, spread * 2.0, 0.4).position.set(x, 0.012, z);
  for (let i = 0; i < n; i++) {
    const w = 0.7 + r() * 0.9, h = 0.6 + r() * 0.8, d = 0.7 + r() * 0.7;
    const px = x + (r() - 0.5) * spread * 2, pz = z + (r() - 0.5) * spread * 1.2;
    gift(parent, px, 0, pz, w, h, d, i + seed, (r() - 0.5) * 0.8, i % 3 === 0);
    if (i % 2 === 0) {
      const w2 = w * (0.5 + r() * 0.3), h2 = 0.4 + r() * 0.4;
      gift(parent, px + (r() - 0.5) * 0.2, h, pz, w2, h2, w2, i + seed + 3, (r() - 0.5) * 1.2, true);
    }
  }
}

// An elf of the factory, as Boulon but in other colours, with no wrench: an extra.
export function createElf(tunic, hat) {
  const elf = createBoulon();
  const swap = { "2f8f57": tunic, d22f38: hat };
  elf.group.traverse((o) => {
    if (!o.isMesh || Array.isArray(o.material)) return;
    const to = swap[o.material.color?.getHexString?.()];
    if (to) o.material = mat(to, { rim: true, roughness: 0.6 });
  });
  const hand = elf.rig.arms[1].hand;
  for (const c of [...hand.children]) hand.remove(c);
  elf.group.name = "elf";
  return elf;
}

// The launch doors: two big red barn doors on an iron rail, on the outer face of the back wall. They
// shut the doorway while the sleigh is loaded; when the slingshot is set up they slide apart (fast
// at first) and park behind the wall on each side, so the night and the village show through the
// arch while the children pull, and nothing is left to open when they let go.
const DOOR_OPEN_MS = 420;
export function buildLaunchDoors(env, g, { WALL_Z, ARCH }) {
  const root = group(g, { name: "launch-doors" });
  const Z = WALL_Z - 1.45; // just outside the brick base of the back wall
  const DW = ARCH.hw + 0.5, DH = ARCH.rise + ARCH.hw + 0.7, T = 0.26;
  const shutX = DW / 2, openX = DW / 2 + DW + 0.4; // parked behind the wall, out of the doorway
  const wood = mat("#9e2530", { roughness: 0.7 });
  const trim = mat("#f3e6cc", { roughness: 0.6 });
  const iron = mat("#2b2522", { metalness: 0.5, roughness: 0.45 });
  const glassM = mat("#2c4a8e", { emissive: "#7f9ee8", emissiveIntensity: 0.55, roughness: 0.15 });
  const panels = [-1, 1].map((sx) => {
    const p = group(root, { p: [sx * shutX, 0, Z], name: "launch-door" });
    mesh(roundedBox(DW, DH, T, 0.05), wood, { p: [0, DH / 2, 0], parent: p, receive: true });
    // vertical planks, a cream frame and its Z brace, on the face seen from the hall
    const fz = T / 2 + 0.05;
    for (let i = 1; i < 6; i++) mesh(G.box(), iron, { p: [-DW / 2 + (i * DW) / 6, DH / 2, T / 2 + 0.005], s: [0.03, DH - 0.2, 0.01], parent: p, shadow: false });
    const bar = (w, h, x, y, rz = 0) => mesh(roundedBox(w, h, 0.1, 0.03), trim, { p: [x, y, fz], r: [0, 0, rz], parent: p, shadow: false });
    bar(DW, 0.42, 0, 0.35);
    bar(DW, 0.42, 0, DH - 0.25);
    bar(DW, 0.42, 0, 4.6);
    for (const x of [-DW / 2 + 0.21, DW / 2 - 0.21]) bar(0.42, DH, x, DH / 2);
    const diag = Math.hypot(DW - 0.4, 4.2);
    bar(diag, 0.36, 0, 2.48, sx * Math.atan2(4.2, DW - 0.4));
    // a round window high up: the night glows through it
    mesh(G.cyl(32), glassM, { p: [-sx * 0.6, 8.2, fz], s: [1.05, 0.06, 1.05], r: [Math.PI / 2, 0, 0], parent: p, shadow: false });
    mesh(G.torus(0.12, Math.PI * 2, 32), trim, { p: [-sx * 0.6, 8.2, fz + 0.04], s: 1.1, parent: p, shadow: false });
    // a big iron handle near the middle
    mesh(roundedBox(0.16, 1.6, 0.16, 0.05), iron, { p: [-sx * (DW / 2 - 0.7), 3.2, fz + 0.12], parent: p });
    // the rollers on the rail
    for (const x of [-DW / 3, DW / 3]) mesh(G.sphere(12), iron, { p: [x, DH + 0.25, 0], s: [0.32, 0.32, 0.2], parent: p, shadow: false });
    return p;
  });
  mesh(G.box(), iron, { p: [0, DH + 0.25, Z + 0.25], s: [4 * DW + 1.4, 0.3, 0.2], parent: root, shadow: false });

  let openK = 0, opening = false, from = 0, at = 0;
  const place = () => panels.forEach((p, i) => (p.position.x = (i ? 1 : -1) * (shutX + (openX - shutX) * openK)));
  return {
    group: root,
    get open() {
      return opening || openK > 0;
    },
    /** The slingshot is set up: they slide apart, well before the release. Never awaited. */
    slideOpen() {
      if (opening || openK >= 1) return;
      opening = true;
      from = openK;
      at = performance.now();
      env.sfx?.("slide");
    },
    /** Wide open, at once: the take-off never waits for a door still sliding. */
    openNow() {
      if (openK >= 1) return;
      opening = false;
      openK = 1;
      place();
    },
    /** Shut, at once (the scene starts over). */
    shut() {
      opening = false;
      openK = 0;
      place();
    },
    update() {
      if (!opening) return;
      const k = Math.min(1, (performance.now() - at) / DOOR_OPEN_MS);
      openK = from + (1 - from) * (1 - (1 - k) ** 3); // fast at first: the gap is wide in a blink
      place();
      if (k >= 1) {
        opening = false;
        env.sfx?.("clunk");
      }
    },
  };
}

export function buildHall(env, g, { WALL_Z, ARCH }) {
  const doors = buildLaunchDoors(env, g, { WALL_Z, ARCH });
  // ---- the big tree, back right: baubles, a string of lights, a star, presents at its foot -------------
  const TREE = new THREE.Vector3(9.0, 0, -5.4), TK = 1.12;
  const tree = group(g, { p: TREE.toArray(), s: TK, name: "tree" });
  mesh(firGeometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }), { parent: tree, receive: true });
  mesh(lathe([[0, 0], [0.75, 0], [0.9, 0.55], [0.82, 0.62], [0, 0.62]], 16), mat("#b8222b", { roughness: 0.5 }), { parent: tree });
  contactShadow(g, 6, 5, 0.45).position.set(TREE.x, 0.012, TREE.z);
  const layers = [[2.3, 2.6, 1.9], [1.85, 2.3, 3.3], [1.35, 2.0, 4.6], [0.85, 1.7, 5.8]];
  const onTree = (layer, k, a) => {
    const [r, h, y] = layers[layer];
    const rr = r * (1 - k) * 0.93 + 0.06;
    return [Math.sin(a) * rr, y + k * h * 0.8 + 0.12, Math.cos(a) * rr];
  };
  const cols = ["#e5343a", "#ffc21e", "#5ab4e5", "#f06aa8"];
  const baubles = new THREE.InstancedMesh(G.sphere(12), new THREE.MeshStandardMaterial({ roughness: 0.2, metalness: 0.35 }), 26);
  const lights = new THREE.InstancedMesh(G.sphere(8), new THREE.MeshBasicMaterial({ color: "#ffffff" }), 40);
  const d = new THREE.Object3D();
  for (let i = 0; i < 26; i++) {
    d.position.set(...onTree(i % 4, 0.12 + ((i * 7) % 5) * 0.13, -1.9 + ((i * 37) % 26) * 0.15));
    d.scale.setScalar(0.19 - (i % 4) * 0.02);
    d.updateMatrix();
    baubles.setMatrixAt(i, d.matrix);
    baubles.setColorAt(i, new THREE.Color(cols[i % cols.length]));
  }
  const lightAt = [];
  for (let i = 0; i < 40; i++) {
    const layer = Math.floor(i / 10);
    d.position.set(...onTree(layer, 0.05 + ((i % 10) / 10) * 0.7, -2.0 + (i % 10) * 0.42 + layer));
    d.scale.setScalar(0.085);
    d.updateMatrix();
    lights.setMatrixAt(i, d.matrix);
    lightAt.push(new THREE.Color(["#fff2a8", "#ff8a8a", "#a8ffcf", "#a8d4ff"][i % 4]));
    lights.setColorAt(i, lightAt[i]);
  }
  tree.add(baubles, lights);
  const starM = mat("#ffd21e", { emissive: "#ffb000", emissiveIntensity: 1.6, metalness: 0.4, roughness: 0.3 });
  const star = mesh(sealGeometry("star", 1, 0.2), starM, { p: [0, 7.75, 0], s: 0.95, parent: tree, shadow: false });
  const starGlow = glowSprite("#ffd98a", 3.4, 0.55);
  starGlow.position.set(0, 7.8, 0.2);
  tree.add(starGlow);
  for (const [x, z, w, h, i] of [[-1.9, 1.5, 1.1, 0.9, 0], [-0.6, 2.1, 0.9, 0.7, 1], [0.8, 2.2, 1.2, 0.8, 2], [2.0, 1.4, 0.9, 1.1, 3], [-2.6, 0.4, 0.8, 0.7, 5], [0.2, 2.9, 0.7, 0.5, 6]]) {
    gift(g, TREE.x + x, 0, TREE.z + z, w, h, w * 0.9, i, (i - 2) * 0.25, i % 2 === 0);
  }

  // ---- presents waiting to be loaded: a mountain back left, heaps on the right ---------------------------
  heap(g, -10.4, -5.9, 9, 1.9, 11);
  heap(g, -11.6, -2.9, 4, 1.0, 23);
  heap(g, 11.4, -1.2, 6, 1.3, 37);
  heap(g, 6.4, -6.9, 3, 0.7, 51);
  // sacks, full to the brim
  const burlap = mat("#b8915e", { roughness: 0.95 }), velvet = mat("#9e1f2c", { roughness: 0.85 });
  const sackGeo = lathe([[0.05, 0], [0.8, 0.12], [1.02, 0.7], [0.92, 1.35], [0.5, 1.8], [0.32, 1.95], [0.42, 2.2], [0.3, 2.3]], 18);
  for (const [x, z, sc, yaw, m, i] of [[-8.0, -3.9, 0.8, 0.4, burlap, 0], [-12.9, -4.6, 0.95, -0.3, velvet, 2], [8.4, -1.9, 0.75, 0.2, velvet, 4], [12.6, -3.6, 0.9, -0.4, burlap, 5], [-7.3, -7.5, 0.7, 0.1, velvet, 1]]) {
    const sk = group(g, { p: [x, 0, z], s: sc, r: [0, yaw, 0.05] });
    mesh(sackGeo, m, { parent: sk, receive: true });
    mesh(G.torus(0.3, Math.PI * 2, 14), mat("#e3b45a", { metalness: 0.5, roughness: 0.4 }), { p: [0, 1.92, 0], s: 0.36, r: [Math.PI / 2, 0, 0], parent: sk, shadow: false });
    gift(sk, 0.05, 2.15, 0, 0.42, 0.42, 0.42, i, 0.5);
    contactShadow(g, 2.2 * sc, 2.0 * sc, 0.4).position.set(x, 0.012, z);
  }

  // ---- small firs in red pots on each side of the doorway, each with a few lights ------------------------
  const firM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
  const potM = mat("#b8222b", { roughness: 0.5 });
  const smallLights = [];
  for (const [x, z, sc] of [[-(ARCH.hw + 1.9), WALL_Z + 1.0, 0.5], [ARCH.hw + 1.9, WALL_Z + 1.0, 0.5], [-13.6, -7.2, 0.62], [13.4, -6.6, 0.42], [-13.9, -0.6, 0.4]]) {
    const f = group(g, { p: [x, 0, z] });
    mesh(lathe([[0, 0], [0.5, 0], [0.62, 0.6], [0.55, 0.66], [0, 0.66]], 14), potM, { parent: f });
    mesh(firGeometry(), firM, { p: [0, 0.3, 0], s: sc, parent: f, shadow: false });
    bow("#ffd21e", 0.5, f, [0, 0.4, 0.62]);
    for (let i = 0; i < 6; i++) {
      const a = -1.2 + i * 0.5, k = (i % 3) / 3;
      const b = mesh(G.sphere(8), new THREE.MeshBasicMaterial({ color: cols[i % cols.length] }), { p: [Math.sin(a) * 2.0 * sc * (1 - k * 0.6), 0.3 + (2.2 + k * 3.2) * sc, Math.cos(a) * 2.0 * sc * (1 - k * 0.6)], s: 0.09, parent: f, shadow: false });
      smallLights.push(b);
    }
  }

  // ---- string lights round the doorway, wreaths with bows on the wall, more garlands ---------------------
  const NB = 30;
  const bulbs = new THREE.InstancedMesh(G.sphere(8), new THREE.MeshBasicMaterial({ color: "#ffffff" }), NB);
  const bulbCols = [];
  for (let i = 0; i < NB; i++) {
    const a = Math.PI * ((i + 0.5) / NB);
    const sag = Math.sin(((i % 5) / 4) * Math.PI) * 0.18;
    d.position.set(Math.cos(a) * (ARCH.hw - 0.35), ARCH.rise + Math.sin(a) * (ARCH.hw - 0.35) - sag, WALL_Z + 0.55);
    d.scale.setScalar(0.12);
    d.updateMatrix();
    bulbs.setMatrixAt(i, d.matrix);
    bulbCols.push(new THREE.Color(["#ffd98a", "#ff7a7a", "#8affc0", "#8ac8ff"][i % 4]));
    bulbs.setColorAt(i, bulbCols[i]);
  }
  g.add(bulbs);
  const holly = mat("#2a6a42", { roughness: 0.8 });
  for (const x of [-11.2, 11.2]) {
    mesh(G.torus(0.3, Math.PI * 2, 20), holly, { p: [x, 6.3, WALL_Z + 0.35], s: 0.95, parent: g, shadow: false });
    bow("#c42a33", 0.9, g, [x, 5.5, WALL_Z + 0.6]);
    for (let i = 0; i < 6; i++) mesh(G.sphere(8), mat("#d42a35", { roughness: 0.4 }), { p: [x + Math.cos(i * 1.05) * 0.95, 6.3 + Math.sin(i * 1.05) * 0.95, WALL_Z + 0.62], s: 0.1, parent: g, shadow: false });
  }
  buildGarland(g, [-15, 7.4, WALL_Z + 0.3], [-7.4, 7.9, WALL_Z + 0.3], 1.3, 10);
  buildGarland(g, [7.4, 7.9, WALL_Z + 0.3], [15, 7.4, WALL_Z + 0.3], 1.3, 10);

  // ---- lanterns hanging from the beams ------------------------------------------------------------------
  const glass = mat("#ffe7b0", { emissive: "#ffb24a", emissiveIntensity: 2.4, roughness: 0.3 });
  const iron = mat("#2b2522", { metalness: 0.5, roughness: 0.45 });
  const lanterns = [];
  for (const [x, y, z] of [[-9.4, 6.6, -3.2], [-4.4, 8.2, -5.6], [4.6, 8.2, -5.6], [6.9, 6.4, -2.4], [12.0, 6.9, -3.6], [-12.6, 7.0, -1.2]]) {
    const l = group(g, { p: [x, y, z] });
    mesh(G.cyl(4), iron, { p: [0, 3.2, 0], s: [0.02, 6, 0.02], parent: l, shadow: false });
    mesh(G.cone(4), iron, { p: [0, 0.34, 0], s: [0.3, 0.24, 0.3], r: [0, Math.PI / 4, 0], parent: l, shadow: false });
    mesh(G.box(), glass, { s: [0.3, 0.44, 0.3], parent: l, shadow: false });
    mesh(roundedBox(0.4, 0.07, 0.4, 0.02), iron, { p: [0, -0.25, 0], parent: l, shadow: false });
    const glow = glowSprite("#ffb050", 2.2, 0.5);
    l.add(glow);
    lanterns.push({ l, glow, x, z });
  }

  // ---- two elves carry parcels in the background, each on its side of the hall ----------------------------
  const extras = [
    { elf: createElf("#c8323c", "#2f8f57"), a: new THREE.Vector3(-12.6, 0, -3.5), b: new THREE.Vector3(-8.9, 0, -2.6), t: 0, look: 2 },
    { elf: createElf("#3a62c8", "#e0a020"), a: new THREE.Vector3(11.9, 0, -3.3), b: new THREE.Vector3(6.6, 0, -3.9), t: 0.45, look: 5 },
  ];
  for (const e of extras) {
    e.elf.group.scale.setScalar(0.78);
    e.elf.hold(true);
    for (const arm of e.elf.rig.arms) arm.pivot.rotation.set(0, 0, arm.side * 2.75);
    e.parcel = gift(e.elf.rig.body, 0, 2.62, 0.05, 0.9, 0.7, 0.8, e.look, 0, true);
    g.add(e.elf.group);
    e.elf.group.position.copy(e.a);
  }
  // one trip: walk to b carrying the parcel, put it down, walk back empty-handed, take another
  const LEG = 5.2, TURN = 0.9, LOOP = (LEG + TURN) * 2;
  function walkExtras(dt, t) {
    for (const e of extras) {
      const u = ((t / LOOP + e.t) % 1) * LOOP;
      const out = u < LEG + TURN;
      const v = out ? u : u - LEG - TURN;
      const k = Math.min(1, v / LEG);
      const from = out ? e.a : e.b, to = out ? e.b : e.a;
      const grp = e.elf.group, rig = e.elf.rig;
      grp.position.lerpVectors(from, to, k * k * (3 - 2 * k));
      const walking = v < LEG;
      rig.hop.position.y = walking ? Math.abs(Math.sin(t * 7 + e.t * 9)) * 0.16 : 0;
      rig.hop.rotation.z = walking ? Math.sin(t * 7 + e.t * 9) * 0.05 : 0;
      const yaw = Math.atan2(to.x - from.x, to.z - from.z);
      const turn = walking ? 0 : (v - LEG) / TURN;
      grp.rotation.y = yaw + turn * Math.PI;
      // the parcel is put down at b and another one is taken at a
      const carried = out ? 1 - Math.max(0, turn * 2 - 1) : Math.max(0, turn * 2 - 1);
      e.parcel.scale.setScalar(Math.max(0.001, out && walking ? 1 : carried));
      for (const arm of rig.arms) arm.pivot.rotation.z = arm.side * (out || turn > 0.5 ? 2.75 : 0.35 + Math.sin(t * 7 + arm.side) * 0.3);
      e.elf.update(dt, t);
    }
  }

  const c = new THREE.Color();
  return {
    extras,
    doors,
    update(dt, t) {
      walkExtras(dt, t);
      // the lights twinkle, the lanterns sway a little
      for (let i = 0; i < 40; i++) lights.setColorAt(i, c.copy(lightAt[i]).multiplyScalar(0.55 + 0.45 * Math.sin(t * 2.2 + i * 1.7) ** 2));
      lights.instanceColor.needsUpdate = true;
      for (let i = 0; i < NB; i++) bulbs.setColorAt(i, c.copy(bulbCols[i]).multiplyScalar(0.6 + 0.4 * Math.sin(t * 1.6 + i * 0.9) ** 2));
      bulbs.instanceColor.needsUpdate = true;
      star.rotation.y = Math.sin(t * 0.8) * 0.5;
      starM.emissiveIntensity = 1.4 + Math.sin(t * 3) * 0.4;
      starGlow.material.opacity = 0.45 + Math.sin(t * 3) * 0.12;
      for (const [i, l] of lanterns.entries()) {
        l.l.rotation.z = Math.sin(t * 0.9 + i) * 0.03;
        l.glow.material.opacity = 0.42 + Math.sin(t * 2.3 + i * 2) * 0.08;
      }
    },
  };
}
