// Micro Duck, the clumsy apprentice: a small yellow biped duck robot with a red scarf and,
// once he has earned it, a green elf hat. Built from primitives for now. The interface stays
// small so that a real model can replace it later:
//
//   createDuck() → { group, play(motion) → Promise, update(dt), head, hat, setHat(on) }
//
// play() animates the body only (the factory moves `group` around the scene). Motions:
// idle, walk, wave, slide, fall, hang, hide, ride, climb, wiggle, jump, cheer, quack; the gag names of the
// contract are accepted as aliases (waddle, slide_in, fall_in_bag, pull_lever, wrapped,
// hide_in_sack). Looping motions (idle, walk, slide, hang, hide, ride, climb) keep going until the
// next play() and resolve after one cycle; the others resolve when they end, back to idle.

import * as THREE from "three";
import { mat, mesh, group, G, white, addFace, blinker } from "./mats.js";

const ALIAS = {
  waddle: "walk",
  slide_in: "slide",
  fall_in_bag: "fall",
  pull_lever: "hang",
  wrapped: "wiggle",
  hide_in_sack: "hide",
};
const LOOPS = new Set(["idle", "walk", "slide", "hang", "hide", "ride", "climb"]);
const DURATION = { idle: 1000, walk: 700, slide: 600, hang: 600, hide: 600, ride: 1000, climb: 600, wave: 1500, fall: 900, wiggle: 1400, jump: 650, cheer: 1300, quack: 900 };

export function createDuck() {
  const root = new THREE.Group();
  root.name = "micro-duck";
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
  mesh(G.sphere(20), yellow, { s: 0.33, parent: head });
  const face = addFace(head, 0.33, { eyeY: 0.18, spread: 0.36, eyeSize: 0.16, smile: 0.0001, cheeks: true });
  face.smile.visible = false;
  const beak = group(head, { p: [0, -0.04, 0.3] });
  mesh(G.sphere(12), orange, { p: [0, 0.02, 0.06], s: [0.17, 0.05, 0.14], parent: beak });
  const jaw = mesh(G.sphere(12), orange, { p: [0, -0.04, 0.04], s: [0.14, 0.04, 0.11], parent: beak });
  // elf hat: a green cone with a bent tip, a red cuff and a little golden bell
  const HAT_REST = { p: new THREE.Vector3(0, 0.22, -0.02), r: new THREE.Euler(-0.25, 0, 0.12) };
  const hat = group(head, { p: HAT_REST.p.toArray(), r: [HAT_REST.r.x, HAT_REST.r.y, HAT_REST.r.z] });
  const elf = mat("#2fa35a", { roughness: 0.6 });
  mesh(G.cyl(16, 0.55), elf, { p: [0, 0.16, 0], s: [0.25, 0.3, 0.25], parent: hat });
  const tip = group(hat, { p: [0, 0.3, 0], r: [0, 0, -0.7] });
  mesh(G.cone(12), elf, { p: [0, 0.16, 0], s: [0.14, 0.34, 0.14], parent: tip });
  mesh(G.torus(0.4, Math.PI * 2, 16), mat("#e5343a"), { p: [0, 0.02, 0], s: [0.27, 0.27, 0.26], r: [Math.PI / 2, 0, 0], parent: hat });
  const pom = mesh(G.sphere(10), mat("#ffd21e", { metalness: 0.6, roughness: 0.3 }), { p: [0, 0.34, 0], s: 0.07, parent: tip });
  // scarf, red with a white stripe on its tail
  const scarf = mat("#e5343a", { roughness: 0.7 });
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
    tip.rotation.z = -0.7 + Math.sin(t * 3) * 0.08;
    pom.position.x = Math.sin(t * 3) * 0.015;
    tail.rotation.z = 0.3 + Math.sin(t * 2.5) * 0.1;
  }

  function update(dt) {
    e += dt;
    blink.update(dt);
    pose(mode, e);
    light.material.emissiveIntensity = 0.8 + Math.sin(e * 4) * 0.4;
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
  function setHat(on) {
    hat.visible = !!on;
    hat.position.copy(HAT_REST.p);
    hat.rotation.copy(HAT_REST.r);
    hat.scale.setScalar(1);
  }

  return { group: root, play, update, height: 1.75, head, hat, hatRest: HAT_REST, setHat };
}
