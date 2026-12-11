// Mail sorting with Madame Stamp: the shell game. Three identical mail sacks stand on three
// places marked with a seal (left heart, middle tree, right star). The golden letter drops into one
// sack, Madame Stamp shuffles them (pointing with her six arms, the sacks leapfrog each other),
// then a sack opens: the golden letter flies out, or something funny pops out.

import * as THREE from "three";
import { makeStage } from "./rail.js";
import { mat, mesh, group, G, lathe, roundedBox, contactShadow } from "./mats.js";
import { badge, buildShelves, buildSackPile, buildHubBoard, buildBaubles, hangingSign, glowSprite } from "./props.js";
import { envelopeTexture, canvasTexture, duckLetterTexture, stripesTexture, interiorWallTexture, planksTexture } from "./textures.js";
import { sealGeometry } from "./seals.js";
import { createTampon } from "./hosts.js";
import { holdInBeak, BEAK_LETTER } from "./duck.js";
import { ease } from "./tasks.js";
import { arc, walk, pulser, drop } from "./kit.js";

const BELT_Y = 3.3, BELT_Z = -3.7;
const WAIT_X = -5.5; // where the letter stops on the belt before it jumps into a sack
// the inner faces of the house's front and side walls, in this stage; the belt comes in through an
// arch in a pier of the front wall, and the found letters leave through the same arch in a short
// wall on the right, which closes the room on the side of the wrapping room
const FRONT_WALL = -7.18, SIDE_WALL = -8.97, WALL_H = 15, WAINSCOT = 3.2;
const HATCH_IN = FRONT_WALL + 0.75, HATCH_OUT = 6.4, OUT_DEPTH = 1.9, PIER_W = 3.4;
const PLACE_Z = 1.3, PLACE_DX = 3.9, PED_H = 0.34;
const SACK_TOP = 2.55; // the mouth of a sack, above its pedestal
const DAIS_H = 1.0;
const FRONT_Z = PLACE_Z + 3.6; // where Micro Duck walks: in front of the plaques, never through them

export function buildMail(env) {
  const { world, picks, T } = env;
  const stage = makeStage(world.scene, "mail", [-9, 0, 4], 90, [0, 7.4, 13.4], [0, 0.9, -1.4]);
  const g = stage.group;

  // ---- decor -------------------------------------------------------------------------------
  const shelfLabels = [1, 2, 3, 4, 5, 6].map((i) => T(`shelf${i}`, ["Modèle ourson", "Modèle fusée", "Modèle petit train", "Modèle canard géant", "Petits modèles", "Très grands modèles"][i - 1]));
  buildShelves(g, shelfLabels, { p: [-4.4, 0, -8.15], w: 7, rows: 3 });
  buildHubBoard(g, T("decorHub", "Hub"), T("decorHubBoard", "Livraisons de la nuit"), picks, [3.0, 5.2, -8.7]);
  buildSackPile(g, T("decorSacks", "Lettres"), [-9.4, 0, -5.4], 0.5);
  buildSackPile(g, T("decorSacks", "Lettres"), [HATCH_OUT - 1.3, 0, -7.4], -0.4);
  buildBaubles(g, [[-2.5, 9.2, -6, 0, 0.5], [1.0, 9.8, -7, 1, 0.55], [8, 9.4, -4, 2, 0.5]], 14.3);
  hangingSign(g, T("decorMail", "Courrier"), { p: [-4.4, 7.3, -7.95], w: 3.6, h: 0.85 });

  // the sorting belt runs right across the room, behind Madame Stamp: letters come in from the
  // left, the found ones leave on the right
  const beltTex = canvasTexture(64, 64, (c, w, h) => {
    c.fillStyle = "#3a3436";
    c.fillRect(0, 0, w, h);
    c.fillStyle = "#4a4446";
    c.fillRect(0, 0, w / 2, h);
  }, { repeat: [36, 1] });
  const BX0 = HATCH_IN - 0.7, BX1 = HATCH_OUT + OUT_DEPTH - 0.3, BL = BX1 - BX0, BC = (BX0 + BX1) / 2;
  mesh(G.box(), [mat("#2a2628"), mat("#2a2628"), new THREE.MeshStandardMaterial({ map: beltTex, roughness: 0.75 }), mat("#2a2628"), mat("#2a2628"), mat("#2a2628")], {
    p: [BC, BELT_Y - 0.12, BELT_Z], s: [BL, 0.24, 1.5], parent: g, receive: true,
  });
  const frameM = mat("#a3242c", { roughness: 0.5, metalness: 0.1 });
  const brassM = mat("#c9973f", { metalness: 0.75, roughness: 0.32 });
  for (const z of [-0.85, 0.85]) {
    mesh(roundedBox(BL + 0.4, 0.42, 0.22, 0.08), frameM, { p: [BC, BELT_Y - 0.16, BELT_Z + z], parent: g });
    mesh(G.cyl(8), brassM, { p: [BC, BELT_Y + 0.08, BELT_Z + z], s: [0.05, BL + 0.4, 0.05], r: [0, 0, Math.PI / 2], parent: g, shadow: false });
  }
  for (const x of [-5.4, -2, 2, HATCH_OUT - 0.9]) for (const z of [-0.7, 0.7]) mesh(G.cyl(8), mat("#2b2522", { metalness: 0.4, roughness: 0.5 }), { p: [x, (BELT_Y - 0.3) / 2, BELT_Z + z], s: [0.1, BELT_Y - 0.3, 0.1], parent: g });

  // ---- the hatches: the belt comes in through an arch in a pier of the front wall, and leaves
  // through the same arch in a short wall on the right, which closes the mail room on the side of
  // the wrapping room. Both go from the floor to the ceiling in the colours of the walls; behind
  // each arch, a dark tunnel and rubber flaps that swing when a letter goes through, and a lamp
  // over the arch that lights up: no letter ever appears out of nothing.
  const hatches = [];
  const tunnelM = new THREE.MeshStandardMaterial({ color: "#0d0a0b", roughness: 1, side: THREE.BackSide });
  const flapM = mat("#2c2a30", { roughness: 0.55, metalness: 0.1 });
  const archM = mat("#5e3a24", { roughness: 0.75 });
  const timberM = new THREE.MeshStandardMaterial({ map: planksTexture("#5a3826", [1, 1], "h", 3), roughness: 0.82 });
  const panelTex = planksTexture("#4f2f20", [1, 1], "v", 4);
  // the walls' own paint (a tile of it is 8.7 wide and the whole wall high) and their panelling
  const wallPaint = (w, y0, y1) => {
    const t = interiorWallTexture([1, 1]).clone();
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(w / 8.7, (y1 - y0) / WALL_H);
    t.offset.set(0, y0 / WALL_H);
    t.needsUpdate = true;
    return new THREE.MeshStandardMaterial({ map: t, roughness: 0.9 });
  };
  const panelling = (w) => {
    const t = panelTex.clone();
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(Math.max(1, Math.round(w)), 1);
    t.needsUpdate = true;
    return new THREE.MeshStandardMaterial({ map: t, roughness: 0.75 });
  };
  const plaqueTex = canvasTexture(128, 96, (c, w, h) => {
    c.fillStyle = "#fff3d6";
    c.beginPath();
    c.roundRect(4, 4, w - 8, h - 8, 14);
    c.fill();
    c.strokeStyle = "#c9973f";
    c.lineWidth = 6;
    c.stroke();
    c.strokeStyle = "#c42a33";
    c.lineWidth = 7;
    c.lineJoin = "round";
    c.strokeRect(30, 26, 68, 46);
    c.beginPath();
    c.moveTo(30, 28);
    c.lineTo(64, 54);
    c.lineTo(98, 28);
    c.stroke();
  });
  const OPEN_W = 2.1, OPEN_Y0 = BELT_Y - 0.02, OPEN_Y1 = BELT_Y + 1.3, ARCH_R = OPEN_W / 2;
  const W = OPEN_W + 0.7; // the arch's frame
  // `x`: the face of the pier on the belt; `dir`: +1 faces +x (the front wall, on the left), -1
  // faces -x (the short wall on the right); `depth`: how far the pier goes back from its face;
  // `z0`, `z1`: how far it goes on each side of the belt, in the hatch's own frame
  function buildHatch(x, dir, depth, z0 = -PIER_W / 2, z1 = PIER_W / 2) {
    const h = group(g, { p: [x, 0, BELT_Z], r: [0, dir > 0 ? 0 : Math.PI, 0], name: "mail-hatch" });
    const top = OPEN_Y1 + ARCH_R + 0.35, bottom = OPEN_Y0 - 0.55;
    // the pier: panelling up to the rail, paint above, a hole for the arch
    const hy0 = OPEN_Y0 - 0.3, hy1 = OPEN_Y1 + ARCH_R + 0.02, hz = OPEN_W / 2 + 0.01;
    const block = (y0, y1, za, zb) => {
      const parts = y0 < WAINSCOT ? [[y0, Math.min(y1, WAINSCOT), true], ...(y1 > WAINSCOT ? [[WAINSCOT, y1, false]] : [])] : [[y0, y1, false]];
      for (const [a, b, low] of parts) {
        const w = Math.max(zb - za, depth);
        mesh(G.box(), low ? panelling(w) : wallPaint(w, a, b), { p: [-depth / 2, (a + b) / 2, (za + zb) / 2], s: [depth, b - a, zb - za], parent: h, receive: true });
      }
    };
    block(0, hy0, z0, z1);
    block(hy1, WALL_H, z0, z1);
    block(hy0, hy1, z0, -hz);
    block(hy0, hy1, hz, z1);
    // its rail at the top of the panelling (round the arch's frame) and its beam under the ceiling,
    // as on the walls
    const rail = (xa, xb, za, zb) => mesh(G.box(), timberM, { p: [(xa + xb) / 2, WAINSCOT + 0.11, (za + zb) / 2], s: [xb - xa, 0.22, zb - za], parent: h, shadow: false });
    rail(-depth - 0.06, -0.3, z0 - 0.06, z1 + 0.06);
    rail(-0.3, 0.06, z0 - 0.06, -W / 2);
    rail(-0.3, 0.06, W / 2, z1 + 0.06);
    mesh(G.box(), timberM, { p: [-depth / 2, WALL_H - 0.35, (z0 + z1) / 2], s: [depth + 0.2, 0.7, z1 - z0 + 0.2], parent: h, shadow: false });
    // the dark tunnel seen through the arch
    mesh(G.box(), tunnelM, { p: [-depth / 2, (hy0 + hy1) / 2, 0], s: [depth - 0.04, hy1 - hy0, OPEN_W + 0.02], parent: h, shadow: false });
    // the front: a frame with an arched hole, a brass trim round the arch
    const shape = new THREE.Shape();
    shape.moveTo(-W / 2, bottom);
    shape.lineTo(W / 2, bottom);
    shape.lineTo(W / 2, top + 0.25);
    shape.lineTo(-W / 2, top + 0.25);
    shape.closePath();
    const hole = new THREE.Path();
    hole.moveTo(-OPEN_W / 2, OPEN_Y0 - 0.3);
    hole.lineTo(OPEN_W / 2, OPEN_Y0 - 0.3);
    hole.lineTo(OPEN_W / 2, OPEN_Y1);
    hole.absarc(0, OPEN_Y1, ARCH_R, 0, Math.PI, false);
    hole.lineTo(-OPEN_W / 2, OPEN_Y0 - 0.3);
    shape.holes.push(hole);
    const frameGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.12, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 2, curveSegments: 24 });
    mesh(frameGeo, archM, { r: [0, Math.PI / 2, 0], p: [-0.02, 0, 0], parent: h });
    mesh(G.torus(0.07, Math.PI, 28), brassM, { p: [0.14, OPEN_Y1, 0], s: ARCH_R + 0.06, r: [0, Math.PI / 2, 0], parent: h, shadow: false });
    for (const z of [-1, 1]) mesh(G.box(), brassM, { p: [0.14, (OPEN_Y0 + OPEN_Y1) / 2, z * (OPEN_W / 2 + 0.06)], s: [0.08, OPEN_Y1 - OPEN_Y0, 0.08], parent: h, shadow: false });
    // the rubber flaps, hanging from a rail at the top of the straight part
    mesh(G.cyl(8), brassM, { p: [0.06, OPEN_Y1, 0], s: [0.05, OPEN_W, 0.05], r: [Math.PI / 2, 0, 0], parent: h, shadow: false });
    const flaps = [];
    const N = 5, fw = OPEN_W / N, len = OPEN_Y1 - OPEN_Y0 - 0.04;
    for (let i = 0; i < N; i++) {
      const z = -OPEN_W / 2 + fw * (i + 0.5);
      const pivot = group(h, { p: [0.04, OPEN_Y1, z] });
      mesh(G.box(), flapM, { p: [0, -len / 2, 0], s: [0.035, len, fw - 0.025], parent: pivot });
      flaps.push({ pivot, z, a: 0, v: 0 });
    }
    // the lamp over the arch, and a plaque with an envelope
    const bulbM = mat("#ffe2a0", { emissive: "#ffb648", emissiveIntensity: 0.4, roughness: 0.3 });
    mesh(G.sphere(14), bulbM, { p: [0.2, top + 0.55, 0], s: [0.26, 0.2, 0.26], parent: h, shadow: false });
    mesh(G.cyl(12), brassM, { p: [0.2, top + 0.38, 0], s: [0.3, 0.1, 0.3], parent: h, shadow: false });
    const glow = glowSprite("#ffc46e", 2.2, 0.1);
    glow.position.set(0.25, top + 0.55, 0);
    h.add(glow);
    mesh(G.plane(), new THREE.MeshStandardMaterial({ map: plaqueTex, roughness: 0.6 }), { p: [0.16, top - 0.05, 0], s: [0.85, 0.64, 1], r: [0, Math.PI / 2, 0], parent: h, shadow: false });
    hatches.push({ group: h, flaps, bulbM, glow, light: 0 });
  }
  buildHatch(HATCH_IN, 1, HATCH_IN - FRONT_WALL + 0.02);
  buildHatch(HATCH_OUT, -1, OUT_DEPTH, -PIER_W / 2, BELT_Z - SIDE_WALL); // from the belt to the side wall
  const hv = new THREE.Vector3();
  // the flaps follow the letters going through, on a spring; the lamp lights while one is near
  function driveHatches(dt) {
    for (const hh of hatches) {
      let near = 0;
      hh.group.updateWorldMatrix(true, false);
      const inside = [];
      for (const L of letters) {
        hv.copy(L.position);
        g.localToWorld(hv);
        hh.group.worldToLocal(hv);
        const prev = L.userData.hatchX?.get(hh) ?? hv.x;
        (L.userData.hatchX ??= new Map()).set(hh, hv.x);
        if (Math.abs(hv.y - (OPEN_Y0 + 0.6)) > 1.4 || Math.abs(hv.z) > OPEN_W) continue;
        near = Math.max(near, 1 - Math.min(1, Math.abs(hv.x) / 2.4));
        inside.push({ x: hv.x, z: hv.z, dir: Math.sign(hv.x - prev) || 1 });
      }
      for (const f of hh.flaps) {
        let want = 0;
        for (const l of inside) {
          if (Math.abs(l.z - f.z) > 0.85) continue;
          const k = 1 - Math.min(1, Math.abs(l.x) / 0.95); // the letter is 1.5 long: it pushes them on its whole way through
          want = l.dir * 1.15 * Math.sqrt(k);
        }
        f.v += ((want - f.a) * 70 - f.v * 7) * dt;
        f.a += f.v * dt;
        f.a = Math.max(-1.3, Math.min(1.3, f.a));
        f.pivot.rotation.z = f.a;
      }
      hh.light += (near - hh.light) * Math.min(1, dt * 6);
      hh.bulbM.emissiveIntensity = 0.4 + hh.light * 3.2;
      hh.glow.material.opacity = 0.1 + hh.light * 0.7;
    }
  }

  // ---- the three places ---------------------------------------------------------------------
  // a round painted pedestal in the colour of the pick, a golden rim, and a slanted plaque with
  // the seal in front: the place keeps its mark whatever sack stands on it
  const places = new Map(); // pickId → { x, pick, group, pulse }
  const pickables = [];
  const WEDGE = { d: 1.25, h: 0.82, w: 1.7 };
  const wedgeGeo = (() => {
    const s = new THREE.Shape();
    s.moveTo(0, 0);
    s.lineTo(WEDGE.d, 0);
    s.lineTo(0, WEDGE.h);
    s.closePath();
    const geo = new THREE.ExtrudeGeometry(s, { depth: WEDGE.w, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 2 });
    geo.translate(0, 0, -WEDGE.w / 2);
    geo.rotateY(-Math.PI / 2); // the slope now rises from +z (the camera) to 0
    return geo;
  })();
  const slope = Math.atan2(WEDGE.h, WEDGE.d);
  picks.forEach((p, i) => {
    const x = (i - (picks.length - 1) / 2) * PLACE_DX;
    const ped = group(g, { p: [x, 0, PLACE_Z], name: `place:${p.id}` });
    contactShadow(ped, 4.0, 3.6, 0.45);
    mesh(lathe([[0, 0], [1.62, 0], [1.68, 0.06], [1.62, PED_H - 0.04], [1.5, PED_H], [0, PED_H]], 40), mat(p.color, { roughness: 0.5 }), { parent: ped, receive: true });
    mesh(G.torus(0.05, Math.PI * 2, 48), mat("#e3b45a", { metalness: 0.7, roughness: 0.3 }), { p: [0, PED_H - 0.02, 0], s: 1.55, r: [Math.PI / 2, 0, 0], parent: ped, shadow: false });
    // the plaque, in front of the pedestal, its slope facing the camera
    const plq = group(ped, { p: [0, 0, 1.45] });
    mesh(wedgeGeo, mat("#f6ecd8", { roughness: 0.6 }), { parent: plq, receive: true });
    const face = group(plq, { p: [0, WEDGE.h / 2, WEDGE.d / 2], r: [-(Math.PI / 2 - slope), 0, 0] });
    badge(p, 1.16, face, [0, 0, 0.045]);
    ped.userData.pick = p.id;
    places.set(p.id, { x, pick: p, group: ped, pulse: pulser(plq, "#fff2a8", 3.4, 0.5) });
    pickables.push(ped);
  });
  const placeIds = picks.map((p) => p.id);

  // ---- the three sacks, all the same -----------------------------------------------------------
  // cream canvas, a golden drawstring, an airmail patch; the ruffled mouth is a separate piece so
  // that it can open
  const bodyGeo = lathe([[0.05, 0.0], [0.95, 0.12], [1.32, 0.7], [1.38, 1.35], [1.18, 1.95], [0.78, 2.32], [0.66, 2.48]], 32);
  const mouthGeo = lathe([[0.62, -0.1], [0.66, 0.02], [0.86, 0.24], [1.0, 0.38]], 32);
  for (const geo of [bodyGeo, mouthGeo]) {
    const pos = geo.attributes.position;
    const top = geo === mouthGeo;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const a = Math.atan2(z, x);
      const k = 1 + (top ? Math.sin(a * 9) * 0.06 : Math.sin(a * 7 + y * 2.2) * 0.025 * Math.min(1, y));
      pos.setXYZ(i, x * k, y + (top ? Math.sin(a * 5) * 0.05 * Math.max(0, y) : 0), z * k);
    }
    geo.computeVertexNormals();
  }
  const cloth = mat("#efe0c2", { roughness: 0.92, rim: 0.7, side: THREE.DoubleSide });
  const rope = mat("#d6a43e", { metalness: 0.4, roughness: 0.45 });
  // an airmail envelope on the front of each sack: red and blue airmail border, the flap, a little
  // stamp; it is moulded onto the cloth (each corner of a fine grid pushed onto the sack's surface)
  const patchTex = canvasTexture(256, 180, (c, w, h) => {
    c.fillStyle = "#fffaf0";
    c.fillRect(0, 0, w, h);
    // the airmail border: slanted red and blue bars, then the paper again in the middle
    c.save();
    c.beginPath();
    c.rect(0, 0, w, h);
    c.rect(16, 16, w - 32, h - 32);
    c.clip("evenodd");
    for (let i = -h, k = 0; i < w + h; i += 22, k++) {
      c.fillStyle = k % 2 ? "#3f6fd0" : "#e5343a";
      c.beginPath();
      c.moveTo(i, 0);
      c.lineTo(i + 12, 0);
      c.lineTo(i + 12 - h, h);
      c.lineTo(i - h, h);
      c.closePath();
      c.fill();
    }
    c.restore();
    // the flap
    c.strokeStyle = "#cdb48c";
    c.lineWidth = 5;
    c.lineJoin = "round";
    c.beginPath();
    c.moveTo(22, 24);
    c.lineTo(w / 2, h * 0.6);
    c.lineTo(w - 22, 24);
    c.stroke();
    // the stamp, top right, with a little heart
    c.fillStyle = "#f2c14e";
    c.fillRect(w - 70, 28, 40, 46);
    c.fillStyle = "#e5343a";
    c.beginPath();
    c.arc(w - 55, 46, 7, Math.PI, 0);
    c.arc(w - 41, 46, 7, Math.PI, 0);
    c.lineTo(w - 50, 64);
    c.closePath();
    c.fill();
  });
  const patchM = new THREE.MeshStandardMaterial({ map: patchTex, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2 });
  const patchGeo = (() => {
    const PW = 1.05, PH = 0.74, PY = 1.2, LIFT = 0.025;
    const geo = new THREE.PlaneGeometry(PW, PH, 12, 8);
    const hit = new THREE.Mesh(bodyGeo, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
    const ray = new THREE.Raycaster();
    const o = new THREE.Vector3(), dir = new THREE.Vector3();
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const y = PY + pos.getY(i), a = pos.getX(i) / 1.38; // the width wrapped round the sack
      dir.set(Math.sin(a), 0, Math.cos(a));
      ray.set(o.set(0, y, 0), dir);
      const r = ray.intersectObject(hit)[0]?.distance ?? 1.4;
      pos.setXYZ(i, dir.x * (r + LIFT), y, dir.z * (r + LIFT));
    }
    geo.computeVertexNormals();
    return geo;
  })();
  const sacks = [];
  picks.forEach((p) => {
    const bag = group(g, { name: "sack" });
    const inner = group(bag);
    const squash = group(inner); // gulps and wiggles
    mesh(bodyGeo, cloth, { parent: squash, receive: true });
    const mouth = group(squash, { p: [0, 2.46, 0] });
    mesh(mouthGeo, cloth, { parent: mouth });
    mesh(G.cyl(24), mat("#24160e", { roughness: 1 }), { p: [0, 0.06, 0], s: [0.62, 0.02, 0.62], parent: mouth, shadow: false });
    mesh(G.torus(0.2, Math.PI * 2, 28), rope, { p: [0, 2.42, 0], s: [0.74, 0.74, 0.9], r: [Math.PI / 2, 0, 0], parent: squash });
    for (const s of [-1, 1]) {
      const tail = group(squash, { p: [s * 0.22, 2.34, 0.66], r: [0.25, 0, s * 0.35] });
      mesh(G.cyl(6), rope, { p: [0, -0.22, 0], s: [0.045, 0.44, 0.045], parent: tail, shadow: false });
      mesh(G.sphere(8), rope, { p: [0, -0.46, 0], s: 0.09, parent: tail, shadow: false });
    }
    mesh(patchGeo, patchM, { parent: squash, shadow: false });
    const glow = glowSprite("#ffd36a", 4.2, 0);
    glow.position.set(0, 2.9, 0);
    squash.add(glow);
    bag.userData.pick = p.id;
    const sack = { bag, inner, squash, mouth, glow, place: p.id, pulse: pulser(inner, "#fff2a8", 4, 1.4) };
    sacks.push(sack);
    pickables.push(bag);
  });
  const sackAt = (id) => sacks.find((s) => s.place === id) ?? null;
  const placeX = (id) => places.get(id)?.x ?? 0;
  function home(sack) {
    sack.bag.position.set(placeX(sack.place), PED_H, PLACE_Z);
    sack.bag.rotation.set(0, 0, 0);
    sack.bag.userData.pick = sack.place;
  }
  function resetSacks() {
    sacks.forEach((s, i) => {
      s.place = placeIds[i];
      home(s);
      s.squash.scale.set(1, 1, 1);
      s.squash.rotation.set(0, 0, 0);
      s.mouth.scale.set(1, 1, 1);
      s.glow.material.opacity = 0;
      s.pulse.stop();
    });
  }
  resetSacks();

  // ---- Madame Stamp, on a little dais behind the middle sack -----------------------------------
  const dais = group(g, { p: [0, 0, -1.9] });
  contactShadow(dais, 3.2, 2.6, 0.5);
  mesh(lathe([[0, 0], [1.15, 0], [1.2, 0.1], [1.05, 0.2], [1.0, DAIS_H - 0.12], [1.12, DAIS_H - 0.06], [1.12, DAIS_H], [0, DAIS_H]], 32), mat("#6b4129", { roughness: 0.7 }), { parent: dais, receive: true });
  mesh(G.torus(0.06, Math.PI * 2, 32), mat("#e3b45a", { metalness: 0.7, roughness: 0.3 }), { p: [0, DAIS_H, 0], s: 1.1, r: [Math.PI / 2, 0, 0], parent: dais, shadow: false });
  const host = createTampon();
  host.group.position.set(0, DAIS_H, -1.9);
  host.group.scale.setScalar(1.25);
  g.add(host.group);
  const body = host.rig.body;
  // her six arms: while two sacks swap, one arm of each side points at the sack it sends across
  // (a little stretch at most, never across the room)
  const ARM_LEN = 0.6, ARM_STRETCH = 1.15;
  const arms = host.rig.arms.map((a) => ({ a, target: null, last: null, e: 0 }));
  const vA = new THREE.Vector3(), vB = new THREE.Vector3(), DOWN = new THREE.Vector3(0, -1, 0), XAXIS = new THREE.Vector3(1, 0, 0);
  let holding = false;
  function driveArms(dt) {
    const active = arms.some((r) => r.target || r.e > 0);
    if (!active) {
      if (holding) {
        holding = false;
        for (const r of arms) r.a.pivot.scale.set(1, 1, 1);
        host.hold(false);
      }
      return;
    }
    if (!holding) {
      holding = true;
      host.hold(true);
    }
    g.updateMatrixWorld(true);
    for (const r of arms) {
      const goal = r.target ? 1 : 0;
      r.e += (goal - r.e) * Math.min(1, dt * (goal ? 24 : 10));
      if (!r.target && r.e < 0.01) r.e = 0;
      const { pivot, side, rest } = r.a;
      // from the hand at rest to the neck of the sack, in the body's frame
      vA.set(Math.sin(side * rest) * ARM_LEN, -Math.cos(side * rest) * ARM_LEN, 0).applyAxisAngle(XAXIS, r.a.restX ?? 0).add(pivot.position);
      const s = r.target ?? r.last;
      if (s && r.e > 0) {
        s.squash.localToWorld(vB.set(0, 2.25, 0.5));
        body.worldToLocal(vB);
        r.last = s;
        vB.lerp(vA, 1 - r.e);
      } else {
        vB.copy(vA);
        r.last = null;
      }
      vB.sub(pivot.position);
      const k = THREE.MathUtils.clamp(vB.length() / ARM_LEN, 1, ARM_STRETCH);
      pivot.quaternion.setFromUnitVectors(DOWN, vB.normalize());
      pivot.scale.set(1, k, 1);
    }
  }
  function releaseArms() {
    for (const r of arms) r.target = null;
  }

  // ---- the golden letter ------------------------------------------------------------------------
  const letters = new Set();
  // a letter (1.5 long) starts in the tunnel of the front pier and ends in the tunnel of the short
  // wall: hidden at both ends, and never outside the house
  const LETTER_FROM = HATCH_IN - 0.8, LETTER_TO = HATCH_OUT + 0.95;
  // its glow and its trail only in the room, never through a wall
  const inRoom = (L) => THREE.MathUtils.smoothstep(L.position.x, HATCH_IN - 0.6, HATCH_IN + 0.6) * (1 - THREE.MathUtils.smoothstep(L.position.x, HATCH_OUT - 0.6, HATCH_OUT + 0.6));
  const goldPaper = new THREE.MeshStandardMaterial({ map: envelopeTexture(), color: "#ffe08a", emissive: "#ffb21e", emissiveIntensity: 0.45, metalness: 0.35, roughness: 0.35 });
  const goldEdge = mat("#f2c14e", { metalness: 0.6, roughness: 0.3, emissive: "#a86a00", emissiveIntensity: 0.3 });
  const heartGeo = sealGeometry("heart", 1, 0.08);
  function makeLetter() {
    const L = group(g, { name: "golden-letter" });
    mesh(G.box(), [goldEdge, goldEdge, goldEdge, goldEdge, goldPaper, goldPaper], { s: [1.5, 1.0, 0.06], parent: L });
    mesh(heartGeo, mat("#c42a33", { roughness: 0.4 }), { p: [0, -0.06, 0.04], s: 0.3, parent: L, shadow: false });
    const glow = glowSprite("#ffd36a", 3.4, 0.75);
    L.add(glow);
    L.userData.glow = glow;
    letters.add(L);
    return L;
  }
  function removeLetter(L) {
    letters.delete(L);
    trailing.delete(L);
    drop(L);
  }
  let letterSack = null; // the sack the letter is in
  const trailing = new Set(); // letters leaving a trail of sparkles
  let trailAcc = 0;

  function gulp(task, sack, ms = 420) {
    return task.tween(ms, (k, raw) => {
      const a = Math.sin(raw * Math.PI * 2.5) * (1 - raw);
      sack.squash.scale.set(1 + a * 0.16, 1 - a * 0.2, 1 + a * 0.16);
    }, ease.linear);
  }

  async function mailLetter(task, pickId) {
    const sack = sackAt(String(pickId)) ?? sackAt(placeIds[1]) ?? sacks[0];
    if (!sack) return;
    for (const L of [...letters]) removeLetter(L);
    letterSack = null;
    const L = makeLetter();
    L.position.set(LETTER_FROM, BELT_Y + 0.62, BELT_Z);
    L.rotation.set(-0.3, 0, 0);
    trailing.add(L);
    task.finally(() => {
      removeLetter(L);
      letterSack = sack;
      sack.squash.scale.set(1, 1, 1);
    });
    env.sfx("whoosh");
    await task.tween(1300, (k) => {
      L.position.x = LETTER_FROM + (WAIT_X - LETTER_FROM) * k;
      L.position.y = BELT_Y + 0.62 + Math.abs(Math.sin(k * 12)) * 0.06;
      beltTex.offset.x -= 0.012;
    }, ease.inOut);
    env.sfx("ding");
    env.fx.sparkle(stage.world(WAIT_X, BELT_Y + 1, BELT_Z), { count: 30, colors: ["#ffd21e", "#fff6c8"], speed: 2.5, life: 0.9 });
    await task.wait(220);
    // up, over, and into the sack
    const x = placeX(sack.place);
    env.sfx("whoosh");
    await arc(task, L, new THREE.Vector3(x, PED_H + SACK_TOP + 1.6, PLACE_Z), 3.2, 820, ease.inOut, [Math.PI * 2, 0, 0.3]);
    await task.tween(200, (k) => {
      L.position.y = PED_H + SACK_TOP + 1.6 - k * 1.9;
      L.scale.setScalar(1 - k * 0.6);
    }, ease.in);
    removeLetter(L);
    letterSack = sack;
    env.sfx("pop");
    env.fx.sparkle(stage.world(x, PED_H + SACK_TOP + 0.4, PLACE_Z), { count: 40, colors: ["#ffd21e", "#fff6c8"], speed: 3, up: 1.5, life: 1 });
    await gulp(task, sack);
    sack.squash.scale.set(1, 1, 1);
  }

  // ---- the shuffle ---------------------------------------------------------------------------------
  function swapPlaces(a, b) {
    const sa = sackAt(a), sb = sackAt(b);
    if (!sa || !sb || sa === sb) return;
    sa.place = b;
    sb.place = a;
    sa.bag.userData.pick = b;
    sb.bag.userData.pick = a;
  }
  let armTurn = 0;
  async function mailShuffle(task, swaps, stepMs) {
    const list = (Array.isArray(swaps) ? swaps : []).filter((s) => Array.isArray(s) && s.length >= 2);
    const step = Math.max(160, Number(stepMs) || 700);
    for (const s of sacks) {
      home(s);
      s.squash.scale.set(1, 1, 1);
    }
    let i = 0;
    // if anything cuts the shuffle short, every sack goes straight to where the swaps take it
    task.finally(() => {
      for (; i < list.length; i++) swapPlaces(String(list[i][0]), String(list[i][1]));
      for (const s of sacks) {
        home(s);
        s.squash.scale.set(1, 1, 1);
      }
      releaseArms();
      host.rig.head.rotation.set(0, 0, 0);
      host.rig.hop.position.y = 0;
    });
    while (i < list.length) {
      const [a, b] = list[i].map(String);
      i++;
      const sa = sackAt(a), sb = sackAt(b);
      if (!sa || !sb || sa === sb) {
        await task.wait(step);
        continue;
      }
      const fromA = placeX(a), fromB = placeX(b);
      swapPlaces(a, b);
      // one arm of each side takes each sack (the left-most sack with a left arm)
      const [left, right] = fromA < fromB ? [sa, sb] : [sb, sa];
      releaseArms();
      const turn = armTurn++ % 3;
      arms[turn].target = left;
      arms[3 + ((turn + 1) % 3)].target = right;
      env.sfx(step < 420 ? "pop" : "whoosh");
      const dur = step * 0.84;
      const far = Math.abs(fromA - fromB) > PLACE_DX * 1.5;
      await task.tween(dur, (k, raw) => {
        const lift = Math.sin(Math.PI * k);
        // sa goes from a to b in front and low, sb leaps from b to a over it, high and only a little
        // back, so that it never touches Madame Stamp behind
        sa.bag.position.set(fromA + (fromB - fromA) * k, PED_H + lift * (far ? 0.9 : 0.6), PLACE_Z + lift * 1.8);
        sb.bag.position.set(fromB + (fromA - fromB) * k, PED_H + lift * (far ? 2.5 : 2.2), PLACE_Z - lift * 0.6);
        sa.bag.rotation.z = -Math.sign(fromB - fromA) * lift * 0.22;
        sb.bag.rotation.z = -Math.sign(fromA - fromB) * lift * 0.22;
        host.rig.head.rotation.y = Math.sin(raw * Math.PI * 2) * 0.25;
        host.rig.hop.position.y = Math.sin(raw * Math.PI) * 0.12;
      }, ease.inOut);
      home(sa);
      home(sb);
      if (step >= 420) env.sfx("clunk");
      await task.tween(step - dur, (k, raw) => {
        const a2 = Math.sin(raw * Math.PI) * 0.1;
        for (const s of [sa, sb]) s.squash.scale.set(1 + a2, 1 - a2, 1 + a2);
      }, ease.linear);
      sa.squash.scale.set(1, 1, 1);
      sb.squash.scale.set(1, 1, 1);
    }
    releaseArms();
    host.rig.hop.position.y = 0;
    host.rig.head.rotation.set(0, 0, 0);
    await task.wait(260);
  }

  // ---- opening a sack ------------------------------------------------------------------------------
  const SURPRISES = ["sock", "spring", "snowball", "duck"];
  let surprise = 0;
  const items = new Set();
  function buildSurprise(kind) {
    const it = group(g, { name: `surprise:${kind}` });
    if (kind === "sock") {
      const tex = stripesTexture("#e5343a", "#fffaf0", 6).clone();
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(1, 3);
      tex.needsUpdate = true;
      const m = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 });
      mesh(G.capsule(1.6), m, { p: [0, 0.35, 0], s: 0.26, parent: it });
      mesh(G.capsule(0.9), m, { p: [0.28, -0.32, 0], s: 0.26, r: [0, 0, Math.PI / 2], parent: it });
      mesh(G.cyl(16), mat("#fffaf0", { roughness: 0.9 }), { p: [0, 0.92, 0], s: [0.3, 0.2, 0.3], parent: it });
    } else if (kind === "spring") {
      const pts = [];
      for (let i = 0; i <= 80; i++) {
        const a = (i / 80) * Math.PI * 2 * 6;
        pts.push(new THREE.Vector3(Math.cos(a) * 0.38, -0.6 + (i / 80) * 1.2, Math.sin(a) * 0.38));
      }
      mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 160, 0.06, 8), mat("#c9d2dc", { metalness: 0.8, roughness: 0.25 }), { parent: it });
      const head = group(it, { p: [0, 0.85, 0] });
      mesh(G.sphere(16), mat("#ffd21e", { roughness: 0.4 }), { s: 0.36, parent: head });
      for (const s of [-1, 1]) mesh(G.sphere(8), mat("#1f1a1c"), { p: [s * 0.12, 0.08, 0.3], s: 0.05, parent: head, shadow: false });
      mesh(G.torus(0.25, Math.PI, 12), mat("#c42a33"), { p: [0, -0.08, 0.31], s: 0.12, r: [0, 0, Math.PI], parent: head, shadow: false });
      it.userData.spring = true;
    } else if (kind === "snowball") {
      mesh(G.sphere(18), mat("#f6f9ff", { roughness: 0.85 }), { s: 0.55, parent: it });
      for (const [x, y, z] of [[0.3, 0.3, 0.3], [-0.25, 0.35, 0.25], [0.1, -0.3, 0.42]]) mesh(G.sphere(8), mat("#e4ecfb", { roughness: 0.9 }), { p: [x, y, z], s: 0.16, parent: it, shadow: false });
      for (const s of [-1, 1]) mesh(G.sphere(6), mat("#1f1a1c"), { p: [s * 0.16, 0.1, 0.5], s: 0.05, parent: it, shadow: false });
      mesh(G.cone(10), mat("#ff8a1e"), { p: [0, -0.02, 0.62], s: [0.06, 0.22, 0.06], r: [Math.PI / 2, 0, 0], parent: it, shadow: false });
    } else {
      const y = mat("#ffd21e", { roughness: 0.35 });
      mesh(G.sphere(18), y, { s: [0.5, 0.38, 0.42], parent: it });
      const head = group(it, { p: [0.05, 0.48, 0.12] });
      mesh(G.sphere(16), y, { s: 0.3, parent: head });
      mesh(G.sphere(10), mat("#ff8a1e"), { p: [0, -0.04, 0.28], s: [0.16, 0.06, 0.14], parent: head });
      for (const s of [-1, 1]) mesh(G.sphere(8), mat("#1f1a1c"), { p: [s * 0.12, 0.08, 0.24], s: 0.045, parent: head, shadow: false });
      mesh(G.sphere(10), y, { p: [-0.42, 0.22, -0.1], s: [0.14, 0.1, 0.12], r: [0, 0, 0.6], parent: it });
    }
    items.add(it);
    return it;
  }

  async function mailOpen(task, pickId, found) {
    const sack = sackAt(String(pickId));
    if (!sack) return;
    const x = placeX(sack.place);
    const top = new THREE.Vector3(x, PED_H + SACK_TOP, PLACE_Z);
    task.finally(() => {
      sack.mouth.scale.set(1, 1, 1);
      sack.squash.scale.set(1, 1, 1);
      sack.squash.rotation.set(0, 0, 0);
    });
    // a little shiver, the mouth opens wide
    env.sfx("paper");
    await task.tween(300, (k, raw) => (sack.squash.rotation.z = Math.sin(raw * Math.PI * 6) * 0.06 * (1 - raw)), ease.linear);
    await task.tween(200, (k) => {
      sack.mouth.scale.set(1 + k * 0.7, 1 + k * 0.3, 1 + k * 0.7);
      sack.squash.scale.set(1 + k * 0.08, 1 - k * 0.12, 1 + k * 0.08);
    }, ease.outBack);
    if (found) {
      letterSack = null;
      const L = makeLetter();
      L.position.copy(top);
      L.scale.setScalar(0.3);
      trailing.add(L);
      task.finally(() => removeLetter(L));
      env.sfx("pop");
      env.sfx("tada");
      await task.tween(520, (k, raw) => {
        L.position.y = top.y + k * 3.2;
        L.scale.setScalar(0.3 + k * 1.1);
        L.rotation.set(0, raw * Math.PI * 4, 0);
        const b = Math.sin(raw * Math.PI);
        sack.squash.scale.set(1 - b * 0.1, 1 + b * 0.16, 1 - b * 0.1);
      }, ease.out);
      env.fx.sparkle(stage.world(x, top.y + 3.2, PLACE_Z), { count: 90, colors: ["#ffd21e", "#fff6c8", "#ff8fc8"], speed: 5, life: 1.3 });
      env.fx.confetti(stage.world(x, top.y + 2.6, PLACE_Z), { count: 60, speed: 5, colors: ["#ffd21e", "#fff6c8", "#e5343a"] });
      await task.tween(560, (k, raw) => {
        L.rotation.y = Math.sin(raw * Math.PI * 3) * 0.3 * (1 - raw);
        L.position.y = top.y + 3.2 + Math.sin(raw * Math.PI) * 0.25;
      }, ease.linear);
      // to the belt, and away on the right
      env.sfx("whoosh");
      sack.mouth.scale.set(1, 1, 1);
      sack.squash.scale.set(1, 1, 1);
      await arc(task, L, new THREE.Vector3(4.2, BELT_Y + 0.62, BELT_Z), 1.8, 700, ease.inOut);
      L.rotation.set(-0.3, 0, 0);
      L.scale.setScalar(1);
      env.sfx("stamp");
      env.tasks.run("mail:stamp", (t) => host.stamp(t, 1));
      await task.tween(800, (k) => {
        L.position.x = 4.2 + k * (LETTER_TO - 4.2);
        beltTex.offset.x -= 0.012;
      }, ease.in);
      return;
    }
    // something funny pops out instead
    const kind = SURPRISES[surprise++ % SURPRISES.length];
    const it = buildSurprise(kind);
    it.position.copy(top);
    it.scale.setScalar(0.2);
    const land = new THREE.Vector3(x + (x <= 0 ? 1.3 : -1.3), 0.45, PLACE_Z + 2.3);
    task.finally(() => {
      items.delete(it);
      drop(it);
    });
    env.sfx("boing");
    await task.tween(450, (k, raw) => {
      it.position.y = top.y + k * 2.6;
      const s = 0.2 + k * 1.0;
      it.scale.set(s, it.userData.spring ? s * (1 + Math.sin(raw * Math.PI * 4) * 0.35) : s, s);
      it.rotation.set(raw * 2, raw * 5, raw * 1.5);
      const b = Math.sin(raw * Math.PI);
      sack.squash.scale.set(1 - b * 0.1, 1 + b * 0.18, 1 - b * 0.1);
    }, ease.out);
    env.fx.puff(stage.world(x, top.y + 0.3, PLACE_Z), { count: 6, size: 0.35, rise: 1.2, life: 0.8 });
    // the mouth closes while the surprise falls in front, bounces and shows itself
    env.tasks.run("mail:close", (t) => t.tween(260, (k) => sack.mouth.scale.set(1.7 - k * 0.7, 1.3 - k * 0.3, 1.7 - k * 0.7), ease.out));
    await arc(task, it, land, 0.9, 520, ease.in, [0, 2.5, 0]);
    it.rotation.set(0, 0.3, 0);
    env.sfx(kind === "snowball" ? "puff" : "boing");
    if (kind === "snowball") env.fx.puff(stage.world(land.x, 0.4, land.z), { count: 8, size: 0.35, rise: 0.8, spread: 1.2 });
    await task.tween(700, (k, raw) => {
      const b = Math.abs(Math.sin(raw * Math.PI * 3)) * (1 - raw);
      it.position.y = 0.45 + b * 0.8;
      it.scale.set(1, 1 + (it.userData.spring ? b * 0.6 : -0.1 * (1 - b) * (1 - raw)), 1);
      it.rotation.z = Math.sin(raw * Math.PI * 4) * 0.25 * (1 - raw);
    }, ease.linear);
    await task.wait(500);
    env.sfx("pop");
    await task.tween(260, (k) => it.scale.setScalar(Math.max(0.001, 1 - k)), ease.in);
  }

  async function mailReveal(task, pickId) {
    const sack = sackAt(String(pickId));
    if (!sack) return;
    task.finally(() => {
      sack.squash.rotation.set(0, 0, 0);
      sack.glow.material.opacity = 0;
    });
    env.sfx("ding");
    let acc = 0;
    await task.tween(1300, (k, raw, dt) => {
      const up = Math.sin(raw * Math.PI);
      sack.squash.rotation.z = Math.sin(raw * Math.PI * 9) * 0.09 * up;
      sack.glow.material.opacity = up * (0.7 + Math.sin(raw * 30) * 0.15);
      acc += dt;
      if (acc > 0.12) {
        acc = 0;
        env.fx.sparkle(stage.world(placeX(sack.place), PED_H + SACK_TOP + 0.3, PLACE_Z), { count: 6, colors: ["#ffd21e", "#fff6c8"], speed: 1.5, up: 2.2, life: 0.9 });
      }
    }, ease.linear);
  }

  // ---- the duck falls into the bag ---------------------------------------------------------------
  const duckSpot = { x: -5.7, z: FRONT_Z, yaw: 0.6 }; // left of the heart plaque, clear of the wall
  const midSack = () => sackAt(placeIds[Math.floor(placeIds.length / 2)]) ?? sacks[0];
  async function fallInBag(task, duck) {
    const mid = midSack();
    const mx = placeX(mid.place);
    const d = duck.group; // cut short, he gets up from where he is (factory.js)
    await walk(task, duck, mx - 0.6, FRONT_Z, Math.PI);
    duck.play("jump");
    env.sfx("quack");
    await arc(task, d, new THREE.Vector3(mx, PED_H + 3.2, PLACE_Z), 1.6, 500, ease.out);
    duck.play("fall");
    await task.tween(300, (k) => {
      d.rotation.x = k * Math.PI;
      d.position.y = PED_H + 3.2 + k * 0.4;
    });
    await task.tween(250, (k) => (d.position.y = PED_H + 3.6 - k * 1.2), ease.in);
    env.sfx("pop");
    mid.pulse.trigger("bad");
    duck.play("hang");
    await task.wait(1400);
    mid.pulse.trigger("ok");
    env.sfx("boing");
    duck.play("jump");
    await task.tween(250, (k) => {
      d.position.y = PED_H + 2.4 + k * 1.4;
      d.rotation.x = Math.PI * (1 - k);
    });
    d.rotation.x = 0;
    await arc(task, d, new THREE.Vector3(mx - 0.6, 0, FRONT_Z), 0.6, 500, ease.in);
    duck.play("fall");
    await task.wait(500);
    await walk(task, duck, duckSpot.x, duckSpot.z, duckSpot.yaw);
  }

  // ---- story gag: Micro Duck trips head first into a bag, and climbs out with a mystery letter
  // in his beak ------------------------------------------------------------------------------------
  let stuck = null;
  function stickLetter(duck) {
    if (stuck) return;
    const paper = mat("#fff3d6", { roughness: 0.8 });
    const front = new THREE.MeshStandardMaterial({ map: duckLetterTexture(), roughness: 0.75 });
    stuck = mesh(G.box(), [paper, paper, paper, paper, front, paper], { s: [BEAK_LETTER.w, BEAK_LETTER.h, BEAK_LETTER.d], name: "duck-letter" });
    holdInBeak(duck, stuck);
  }
  function unstickLetter() {
    if (!stuck) return;
    stuck.removeFromParent();
    stuck.material[4].map?.dispose();
    stuck.material[4].dispose();
    stuck = null;
  }
  async function letterGag(task, duck) {
    const mid = midSack();
    const mx = placeX(mid.place);
    const d = duck.group;
    task.finally(() => mid.squash.rotation.set(0, 0, 0));
    // from where he stands, in front of the plaques, a hop up and head first into the middle bag
    await walk(task, duck, mx - 0.6, FRONT_Z, Math.PI);
    duck.play("jump");
    env.sfx("quack");
    await arc(task, d, new THREE.Vector3(mx, PED_H + 3.2, PLACE_Z), 1.6, 500, ease.out);
    duck.play("fall");
    await task.tween(300, (k) => {
      d.rotation.x = k * Math.PI;
      d.position.y = PED_H + 3.2 + k * 0.4;
    });
    await task.tween(320, (k) => (d.position.y = PED_H + 3.6 - k * 1.4), ease.in); // all of him in
    env.sfx("pop");
    await gulp(task, mid);
    // a beat at the bottom of the bag, where he finds a letter
    const low = PED_H + Math.min(0.45, 2.5 - duck.height); // all of him inside the bag, upright
    d.position.set(mx, low, PLACE_Z);
    d.rotation.set(0, 0, 0);
    stickLetter(duck);
    duck.play("climb");
    await task.wait(400);
    env.sfx("paper");
    await task.tween(700, (k) => (mid.squash.rotation.z = Math.sin(k * Math.PI * 5) * 0.08 * (1 - k)));
    env.sfx("boing");
    mid.pulse.trigger("hint");
    await task.tween(900, (k) => {
      d.position.y = low + (PED_H + 2.55 - low) * k;
      mid.squash.rotation.z = Math.sin(k * Math.PI * 6) * 0.05;
    }, ease.outBack);
    env.fx.sparkle(stage.world(mx, 4.6, PLACE_Z + 0.2), { count: 24, colors: ["#fff6c8", "#ffd21e", "#e5343a"], speed: 2.5, life: 1 });
    duck.play("quack");
    env.sfx("quack");
    await task.wait(900);
    duck.play("jump");
    await arc(task, d, new THREE.Vector3(mx - 0.6, 0, FRONT_Z), 1.2, 600, ease.inOut);
    env.sfx("pop");
    duck.play("wave");
    await task.wait(900);
    await walk(task, duck, duckSpot.x, duckSpot.z, duckSpot.yaw);
  }

  return {
    id: "mail",
    stage,
    host,
    duckSpot,
    pickables,
    highlight(id, kind) {
      sackAt(id)?.pulse.trigger(kind);
      places.get(id)?.pulse.trigger(kind === "hint" ? "ok" : kind);
    },
    clear() {
      for (const L of [...letters]) removeLetter(L);
      for (const it of items) drop(it);
      items.clear();
      letterSack = null;
      for (const r of arms) {
        r.target = null;
        r.last = null;
        r.e = 0;
      }
      driveArms(0);
      resetSacks();
      for (const p of places.values()) p.pulse.stop();
      unstickLetter();
    },
    update(dt, t) {
      for (const s of sacks) s.pulse.update(dt);
      for (const p of places.values()) p.pulse.update(dt);
      driveArms(dt);
      for (const L of letters) L.userData.glow.material.opacity = (0.6 + Math.sin(t * 6) * 0.15) * inRoom(L);
      driveHatches(dt);
      trailAcc += dt;
      if (trailing.size && trailAcc > 0.05) {
        trailAcc = 0;
        for (const L of trailing) if (inRoom(L) > 0.5) env.fx.sparkle(L.getWorldPosition(vA), { count: 2, colors: ["#ffd21e", "#fff6c8"], speed: 0.6, life: 0.8, size: 0.3 });
      }
    },
    // where the letter is now (for the demo)
    get letterPlace() {
      return letterSack?.place ?? null;
    },
    methods: { mailLetter, mailShuffle, mailOpen, mailReveal },
    gags: { fall_in_bag: fallInBag, letter: letterGag },
  };
}
