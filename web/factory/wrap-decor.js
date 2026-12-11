// The decor of the wrapping workshop: a Christmas tree with its presents, piles of presents, rolls
// of paper, ribbon spools, garlands, and two little elves busy at the back. Nothing here is played
// with: it stays behind and beside the three places.

import * as THREE from "three";
import { mat, mesh, group, G, roundedBox, contactShadow } from "./mats.js";
import { firGeometry, buildPresent, buildGarland, glowSprite } from "./props.js";
import { paperTexture } from "./textures.js";
import { sealGeometry } from "./seals.js";
import { createBoulon } from "./hosts.js";

const BAUBLES = ["#e5343a", "#ffc21e", "#5ab4e5", "#ff8fc8", "#f7f4ee"];

/** A fir with baubles, a golden star and warm lights. `s`: its scale (the fir is 7.5 tall). */
function tree(parent, p, s, seed = 1) {
  const g = group(parent, { p, s });
  contactShadow(g, 5.2, 5.2, 0.5);
  const fir = new THREE.Mesh(firGeometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }));
  fir.castShadow = true;
  g.add(fir);
  let r = seed * 7919;
  const rnd = () => ((r = (r * 16807) % 2147483647) / 2147483647);
  const lights = [];
  // the tiers of firGeometry: radius at the hem, height of the hem
  for (const [rad, y] of [[2.3, 1.9], [1.85, 3.3], [1.35, 4.6], [0.85, 5.8]]) {
    const n = Math.round(rad * 4);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rnd();
      const c = BAUBLES[(i + Math.round(y)) % BAUBLES.length];
      mesh(G.sphere(12), mat(c, { roughness: 0.25, metalness: 0.3 }), { p: [Math.cos(a) * rad * 0.9, y - 0.05, Math.sin(a) * rad * 0.9], s: 0.2, parent: g });
      if (i % 2) {
        const bulb = mesh(G.sphere(8), new THREE.MeshStandardMaterial({ color: "#fff1b8", emissive: "#ffc23a", emissiveIntensity: 1.5 }), { p: [Math.cos(a + 0.5) * rad * 0.72, y + 0.55, Math.sin(a + 0.5) * rad * 0.72], s: 0.09, parent: g, shadow: false });
        lights.push(bulb.material);
      }
    }
  }
  const star = mesh(sealGeometry("star", 1, 0.2), mat("#ffd21e", { metalness: 0.5, roughness: 0.3, emissive: "#c88a00", emissiveIntensity: 0.8 }), { p: [0, 7.7, -0.1], s: 0.9, parent: g, shadow: false });
  const halo = glowSprite("#ffd98a", 3.4, 0.5);
  halo.position.set(0, 7.7, 0.2);
  g.add(halo);
  return { group: g, star, halo, lights };
}

/** A pile of presents around `p`: [dx, dz, size, colour index, yaw, on top of the previous one]. */
function pile(parent, p, list) {
  const g = group(parent, { p });
  let y = 0;
  for (const [dx, dz, size, i, yaw, stacked] of list) {
    const b = buildPresent(size, i);
    const s = b.userData.size;
    if (!stacked) y = 0;
    b.position.set(dx, y + s / 2, dz);
    b.rotation.y = yaw ?? 0;
    y += s;
    g.add(b);
  }
  return g;
}

export function buildWrapDecor(env, g) {
  const { picks } = env;

  // ---- trees and their presents -------------------------------------------------------------------
  const big = tree(g, [8.9, 0, -5.4], 0.8, 1);
  const small = tree(g, [-10.2, 0, -5.9], 0.52, 2);
  pile(g, [8.9, 0, -5.4], [[-2.0, 1.3, 3, 0, 0.3], [-0.6, 2.0, 2, 1, -0.2], [0.9, 1.9, 3, 2, 0.5], [0.9, 1.9, 1, 4, 0.2, true], [2.1, 1.0, 2, 3, -0.4], [-2.6, 0.2, 1, 2, 0.1]]);
  pile(g, [-10.2, 0, -5.9], [[1.2, 1.0, 2, 3, 0.2], [0.2, 1.5, 1, 0, -0.3], [-1.0, 1.1, 2, 4, 0.4]]);
  // ---- piles of presents in the corners -------------------------------------------------------------
  pile(g, [-10.6, 0, -2.6], [[0, 0, 3, 1, 0.2], [0, 0, 2, 3, -0.3, true], [0, 0, 1, 0, 0.5, true], [1.2, 0.6, 2, 2, -0.1], [-0.2, 1.3, 1, 4, 0.6]]);
  pile(g, [10.4, 0, 3.2], [[0, 0, 3, 4, -0.3], [0, 0, 2, 0, 0.2, true], [-1.2, 0.7, 2, 1, 0.4], [0.2, 1.4, 1, 2, -0.5], [-1.2, 0.7, 1, 3, 0.1, true]]);
  pile(g, [-10.3, 0, 4.4], [[0, 0, 2, 2, 0.4], [0.9, 0.5, 1, 0, -0.2], [0, 0, 1, 3, 0.1, true]]);

  // ---- a crate of spare rolls -------------------------------------------------------------------------
  const crate = group(g, { p: [10.4, 0, -0.9], r: [0, -0.35, 0] });
  contactShadow(crate, 2.6, 2.2, 0.5);
  mesh(roundedBox(1.9, 1.1, 1.5, 0.08), mat("#9a6a40", { roughness: 0.85 }), { p: [0, 0.55, 0], parent: crate, receive: true });
  for (const y of [0.3, 0.8]) mesh(G.box(), mat("#7a5030", { roughness: 0.85 }), { p: [0, y, 0.76], s: [1.82, 0.08, 0.02], parent: crate, shadow: false });
  picks.concat(picks).forEach((p, i) => {
    const tex = paperTexture(p).clone();
    tex.needsUpdate = true;
    tex.repeat.set(2, 1.5);
    const x = -0.65 + (i % 3) * 0.65, z = i < 3 ? -0.3 : 0.35;
    mesh(G.cyl(16), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.5 }), { p: [x, 1.55 + (i % 2) * 0.2, z], s: [0.24, 2.3, 0.24], r: [(i < 3 ? -1 : 1) * 0.12, 0, (i % 3 - 1) * -0.14], parent: crate });
  });
  // ---- garlands with lights along the back ---------------------------------------------------------------
  buildGarland(g, [-11.4, 8.0, -7.4], [-2.0, 7.6, -7.3], 1.3, 14);
  buildGarland(g, [2.0, 7.6, -7.3], [11.4, 8.0, -7.4], 1.3, 14);

  // ---- the elves ------------------------------------------------------------------------------------------
  // One hangs baubles on the tree from a stool; the other carries presents to and fro at the back.
  const stool = group(g, { p: [6.2, 0, -4.3] });
  mesh(roundedBox(1.2, 0.16, 1.0, 0.05), mat("#8a5a36", { roughness: 0.7 }), { p: [0, 0.8, 0], parent: stool });
  for (const [x, z] of [[-0.45, -0.35], [0.45, -0.35], [-0.45, 0.35], [0.45, 0.35]]) mesh(G.cyl(8), mat("#6b4129", { roughness: 0.7 }), { p: [x, 0.4, z], s: [0.07, 0.8, 0.07], parent: stool });
  const hanger = createBoulon({ tunic: "#c8323a", hat: "#2f8f57", hair: "#6b3a22", stripe: "#2f8f57", plain: true });
  hanger.group.scale.setScalar(0.82);
  hanger.group.position.set(6.2, 0.88, -4.3);
  hanger.group.rotation.y = 0.75;
  g.add(hanger.group);
  hanger.hold(true);
  const bauble = mesh(G.sphere(12), mat("#ffc21e", { roughness: 0.25, metalness: 0.3 }), { p: [0, -0.1, 0.05], s: 0.17, parent: hanger.rig.arms[0].hand });

  const carrier = createBoulon({ tunic: "#3d6fc4", hat: "#d22f38", hair: "#e9c46a", stripe: "#3d6fc4", plain: true });
  carrier.group.scale.setScalar(0.82);
  g.add(carrier.group);
  carrier.hold(true);
  const load = group(carrier.rig.body, { p: [0, 1.0, 0.7] });
  [[2, 0], [1, 3], [1, 4]].reduce((y, [size, i]) => {
    const b = buildPresent(size, i);
    const s = b.userData.size * 0.8;
    b.scale.setScalar(0.8);
    b.position.set((i % 2 ? 0.06 : -0.04), y + s / 2, 0);
    load.add(b);
    return y + s;
  }, 0);
  const LANE = { x0: -11.2, x1: -6.2, z: -4.4 };

  return {
    update(dt, t) {
      for (const [i, tr] of [big, small].entries()) {
        tr.star.rotation.y = Math.sin(t * 0.8 + i) * 0.5;
        tr.halo.material.opacity = 0.4 + Math.sin(t * 2.2 + i) * 0.15;
        tr.lights.forEach((m, j) => (m.emissiveIntensity = 1.1 + Math.sin(t * 3 + j * 1.7) * 0.8));
      }
      // the hanger: up on his toes, the bauble held high, a look at it, down again
      const u = (t * 0.45) % 1;
      const up = Math.min(1, u * 4, (1 - u) * 4);
      const [right, left] = hanger.rig.arms;
      right.pivot.rotation.set(-0.5 * up, 0, right.side * (0.35 + up * 2.3));
      left.pivot.rotation.set(0, 0, left.side * (0.35 + up * 0.5));
      hanger.rig.hop.position.y = up * 0.12;
      hanger.rig.head.rotation.set(-up * 0.35, 0, 0);
      hanger.update(dt, t);
      bauble.rotation.z = Math.sin(t * 5) * 0.3;
      // the carrier: to and fro, waddling under his pile
      const period = 9;
      const v = (t % period) / period;
      const k = v < 0.5 ? v * 2 : 2 - v * 2;
      const e = k * k * (3 - 2 * k);
      carrier.group.position.set(LANE.x0 + (LANE.x1 - LANE.x0) * e, 0, LANE.z);
      const turn = Math.min(1, Math.min(Math.abs(v - 0.5), Math.min(v, 1 - v)) * 14);
      carrier.group.rotation.y = (v < 0.5 ? 1 : -1) * (Math.PI / 2) * turn + (1 - turn) * 0.0;
      const step = Math.sin(t * 9);
      carrier.rig.hop.position.y = Math.abs(step) * 0.07;
      carrier.rig.hop.rotation.z = step * 0.06;
      for (const a of carrier.rig.arms) a.pivot.rotation.set(-1.25, 0, a.side * 0.1);
      load.rotation.z = -step * 0.04;
      carrier.update(dt, t);
    },
  };
}
