// Wrapping with the penguins: memory in rhythm. Three rolls of paper, a present on the table, a
// candy-cane metronome; the penguins bob on the beat and lift their rolls to show the sequence,
// strips of paper go on the present (a little star when in time), then a bow (or confetti, and a
// penguin wears it).

import * as THREE from "three";
import { makeStage } from "./rail.js";
import { mat, mesh, group, G, roundedBox, lathe, contactShadow } from "./mats.js";
import { badge, bow, buildShelves, buildBaubles, buildWrappedBox, hangingSign, candyCane, glowSprite } from "./props.js";
import { sealGeometry } from "./seals.js";
import { labelTexture, paperTexture } from "./textures.js";
import { createPenguins } from "./hosts.js";
import { ease } from "./tasks.js";
import { arc, walk, pulser, drop, scaleTo } from "./kit.js";

const BOX = { w: 2.4, h: 1.3, d: 1.7 };
const TABLE_Y = 1.15;
const ROLL_Y = 2.15;

export function buildWrap(env) {
  const { world, picks, T } = env;
  const stage = makeStage(world.scene, "wrap", [-9, 0, -18], 90, [0, 8.4, 12.8], [0, 0.9, -2.0]);
  const g = stage.group;

  // decor
  buildShelves(g, [1, 2, 3, 4, 5, 6].map((i) => T(`shelf${i}`, "Modèle")), { p: [-4.8, 0, -8.2], w: 6.5, rows: 3, offset: 1 });
  buildShelves(g, [6, 5, 4, 3, 2, 1].map((i) => T(`shelf${i}`, "Modèle")), { p: [4.8, 0, -8.2], w: 6.5, rows: 3, offset: 4 });
  buildBaubles(g, [[-4, 9.5, -2, 2, 0.6], [0.5, 10.5, -4, 0, 0.65], [4.5, 9.2, -1.5, 1, 0.55], [-7, 10, 2, 0, 0.5]], 14.3);
  hangingSign(g, T("decorWrap", "Emballage"), { p: [0, 6.55, -7.4], w: 3.0, h: 0.75, top: 14.3 });

  // the table and the turntable
  const table = group(g, { p: [0, 0, 2.8] });
  contactShadow(table, 4.6, 4.0, 0.5);
  const tWood = mat("#6b4129", { roughness: 0.7 });
  mesh(lathe([[0, 0], [2.3, 0], [2.4, 0.06], [2.4, 0.2], [2.3, 0.26], [0, 0.26]], 40), tWood, { p: [0, TABLE_Y - 0.26, 0], parent: table, receive: true });
  mesh(lathe([[0, 0], [0.9, 0], [0.9, 0.12], [0.3, 0.3], [0.22, 0.6], [0.26, TABLE_Y - 0.26], [0, TABLE_Y - 0.26]], 24), tWood, { parent: table });
  mesh(G.cyl(40), mat("#b02a33", { roughness: 0.6 }), { p: [0, TABLE_Y + 0.05, 0], s: [1.7, 0.1, 1.7], parent: table, receive: true });
  mesh(G.torus(0.05, Math.PI * 2, 40), mat("#e3b45a", { metalness: 0.7, roughness: 0.3 }), { p: [0, TABLE_Y + 0.1, 0], s: 1.7, r: [Math.PI / 2, 0, 0], parent: table, shadow: false });
  const present = group(table, { p: [0, TABLE_Y + 0.1 + BOX.h / 2, 0] });
  let card = null;
  function newBox() {
    if (card) drop(card);
    card = group(present);
    mesh(G.box(), mat("#d9a066", { roughness: 0.85 }), { s: [BOX.w, BOX.h, BOX.d], parent: card, receive: true });
    mesh(G.box(), mat("#c48a52", { roughness: 0.85 }), { p: [0, BOX.h / 2, 0], s: [BOX.w + 0.01, 0.02, 0.1], parent: card, shadow: false });
    strips = [];
    stars = 0;
    finished = false;
  }
  let strips = [], finished = false, stars = 0;

  // the rolls and the penguins
  const rolls = new Map();
  const pickables = [];
  const colors = picks.map((p) => p.color);
  const host = createPenguins(colors);
  g.add(host.group);
  picks.forEach((p, i) => {
    const x = (i - (picks.length - 1) / 2) * 3.8;
    const stand = group(g, { p: [x, 0, -2.6], name: `roll:${p.id}` });
    const sWood = mat("#6b4129", { roughness: 0.7 });
    for (const s of [-1, 1]) {
      mesh(roundedBox(0.2, 2.3, 0.5, 0.06), sWood, { p: [s * 1.3, 1.15, 0], parent: stand });
      mesh(roundedBox(0.5, 0.14, 0.9, 0.05), sWood, { p: [s * 1.3, 0.07, 0], parent: stand });
    }
    badge(p, 1.0, stand, [0, 0.66, 0.3]);
    const roll = group(stand, { p: [0, ROLL_Y, 0] });
    const tex = paperTexture(p).clone();
    tex.needsUpdate = true;
    tex.repeat.set(3, 1);
    mesh(G.cyl(24), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.5 }), { s: [0.62, 2.3, 0.62], r: [0, 0, Math.PI / 2], parent: roll });
    for (const s of [-1, 1]) mesh(G.cyl(16), mat("#e9d2a8"), { p: [s * 1.17, 0, 0], s: [0.25, 0.06, 0.25], r: [0, 0, Math.PI / 2], parent: roll });
    stand.userData.pick = p.id;
    const peng = host.list[i];
    // the penguin stands on a crate behind its roll and peeks over it
    const crate = group(g, { p: [x, 0, -3.7] });
    mesh(roundedBox(1.5, 1.45, 1.3, 0.08), mat("#9a6a40", { roughness: 0.85 }), { p: [0, 0.725, 0], parent: crate, receive: true });
    for (const y of [0.35, 1.1]) mesh(G.box(), mat("#7a5030", { roughness: 0.85 }), { p: [0, y, 0.66], s: [1.42, 0.08, 0.02], parent: crate, shadow: false });
    peng.group.position.set(x, 1.45, -3.7);
    peng.group.scale.setScalar(1.25);
    host.group.add(peng.group);
    const glow = glowSprite(p.color, 3.6, 0);
    glow.position.set(0, 0, -0.3);
    roll.add(glow);
    rolls.set(p.id, { stand, roll, glow, x, pulse: pulser(stand, "#fff2a8", 3, 1.4), penguin: peng, pick: p });
    pickables.push(stand);
  });
  newBox();

  // ---- the beat: a candy-cane metronome on the table, its lamp flashes on every beat --------------
  const metro = group(table, { p: [-1.95, TABLE_Y + 0.1, 0.8], r: [0, 0.35, 0] });
  const woodM = mat("#8a5a36", { roughness: 0.6 });
  mesh(lathe([[0, 0], [0.42, 0], [0.4, 0.1], [0.22, 0.9], [0.12, 1.0], [0, 1.0]], 4), woodM, { r: [0, Math.PI / 4, 0], parent: metro });
  const lampM = new THREE.MeshStandardMaterial({ color: "#fff1b8", emissive: "#ffc23a", emissiveIntensity: 0.3, roughness: 0.3 });
  mesh(G.sphere(16), lampM, { p: [0, 1.12, 0], s: 0.17, parent: metro, shadow: false });
  const lampGlow = glowSprite("#ffd36a", 2.2, 0);
  lampGlow.position.set(0, 1.12, 0.1);
  metro.add(lampGlow);
  const pend = group(metro, { p: [0, 0.22, 0.18] });
  const cane = candyCane(1.3);
  pend.add(cane);
  cane.position.set(-0.05, 0, 0);
  mesh(G.sphere(10), mat("#e5343a", { roughness: 0.4 }), { p: [0, 0.75, 0.02], s: 0.09, parent: pend, shadow: false });
  let beatMs = 0, beatT0 = 0, lastBeat = -1, flash = 0;
  function wrapBeat(ms) {
    const v = Number(ms);
    beatMs = Number.isFinite(v) && v >= 150 ? v : 0;
    beatT0 = performance.now();
    lastBeat = -1;
    if (!beatMs) {
      pend.rotation.z = 0;
      for (const r of rolls.values()) {
        r.penguin.rig.hop.position.y = 0;
        r.penguin.rig.hop.rotation.z = 0;
        r.penguin.rig.hop.scale.set(1, 1, 1);
      }
    }
  }
  const beatLen = () => beatMs || 640;

  let hats = new Set();
  const flying = new Set();

  async function freshBox(task) {
    if (!finished) return;
    const old = present.clone();
    old.position.copy(present.position);
    table.add(old);
    newBox();
    present.scale.setScalar(0.01);
    env.tasks.run("wrap:old", async (t) => {
      t.finally(() => drop(old));
      await arc(t, old, new THREE.Vector3(7, TABLE_Y + 1, -1), 1.5, 700, ease.in);
    });
    await scaleTo(task, present, 1, 350);
  }

  // a penguin lifts its roll high, on the beat, the roll glowing in its colour; one beat long
  async function wrapShow(task, pickId) {
    const r = rolls.get(pickId);
    if (!r) return task.wait(beatLen());
    if (finished) env.tasks.run("wrap:fresh", (t) => freshBox(t));
    const B = beatLen();
    task.finally(() => {
      r.roll.position.y = ROLL_Y;
      r.roll.rotation.x = 0;
      r.glow.material.opacity = 0;
      r.penguin.rig.arms.forEach((a) => (a.pivot.rotation.z = a.side * a.rest));
    });
    env.sfx("paper");
    r.pulse.trigger("ok");
    env.fx.sparkle(stage.world(r.x, ROLL_Y + 1.6, -2.2), { count: 26, color: r.pick.color, speed: 3, life: 0.7 });
    await task.tween(B, (k, raw) => {
      const up = raw < 0.25 ? ease.outBack(raw / 0.25) : raw < 0.65 ? 1 : 1 - ease.inOut((raw - 0.65) / 0.35);
      r.roll.position.y = ROLL_Y + up * 1.5;
      r.roll.rotation.x = raw * Math.PI * 2;
      r.glow.material.opacity = up * 0.85;
      r.penguin.rig.arms.forEach((a) => (a.pivot.rotation.z = a.side * (a.rest + up * 2.6)));
    }, ease.linear);
  }

  async function wrapAdd(task, pickId, onBeat) {
    const r = rolls.get(pickId);
    if (!r) return;
    if (finished) await freshBox(task);
    const n = strips.length;
    const sw = BOX.w / 8;
    const x = -BOX.w / 2 + sw / 2 + (n % 8) * sw;
    const strip = mesh(G.box(), new THREE.MeshStandardMaterial({ map: paperTexture(r.pick), roughness: 0.5 }), {
      p: [x, 0, 0],
      s: [sw * 1.02 + (n >= 8 ? 0.02 : 0), BOX.h + 0.04 + (n >= 8 ? 0.02 : 0), BOX.d + 0.04 + (n >= 8 ? 0.02 : 0)],
      parent: card,
    });
    strip.scale.y = 0.001;
    strip.userData.pick = r.pick;
    strips.push(strip);
    // a flying sheet from the roll to the present
    const sheet = mesh(G.box(), new THREE.MeshStandardMaterial({ map: paperTexture(r.pick), roughness: 0.5, side: THREE.DoubleSide }), { s: [0.8, 0.02, 0.6], parent: g });
    sheet.position.set(r.x, ROLL_Y, -2.2);
    flying.add(sheet);
    task.finally(() => {
      flying.delete(sheet);
      drop(sheet);
      strip.scale.y = BOX.h + 0.04;
    });
    env.sfx("paper");
    await arc(task, sheet, new THREE.Vector3(x, TABLE_Y + BOX.h + 0.4, 1.0), 1.2, 450, ease.inOut, [3, 0, 1]);
    flying.delete(sheet);
    drop(sheet);
    await task.tween(250, (k) => (strip.scale.y = Math.max(0.001, (BOX.h + 0.04) * k)), ease.outBack);
    if (onBeat) {
      // in time: a sparkle and a little golden star on the present
      env.sfx("ding");
      env.fx.sparkle(stage.world(x, TABLE_Y + BOX.h + 0.5, 2.8 + BOX.d / 2), { count: 34, colors: ["#ffd21e", "#fff6c8", r.pick.color], speed: 3.2, life: 0.9 });
      const n2 = stars++;
      const star = mesh(starGeo, mat("#ffd21e", { metalness: 0.5, roughness: 0.3, emissive: "#c88a00", emissiveIntensity: 0.5 }), {
        p: [-BOX.w / 2 + 0.3 + ((n2 * 0.53) % (BOX.w - 0.6)), -BOX.h / 2 + 0.3 + ((n2 * 0.37 + 0.2) % (BOX.h - 0.6)), BOX.d / 2 + 0.06],
        s: 0.001,
        parent: card,
        shadow: false,
      });
      task.finally(() => star.scale.setScalar(0.26));
      await task.tween(260, (k) => star.scale.setScalar(Math.max(0.001, k * 0.26)), ease.outBack);
    }
  }
  const starGeo = sealGeometry("star", 1, 0.08);

  async function wrapFinish(task, ok) {
    if (ok) {
      finished = true;
      const b = bow("#ffd21e", 1.4, card, [0, BOX.h / 2 + 0.2, 0]);
      b.scale.setScalar(0.01);
      const rib = mesh(G.box(), mat("#ffd21e", { roughness: 0.4 }), { s: [BOX.w + 0.08, BOX.h + 0.08, 0.22], parent: card });
      rib.scale.x = 0.01;
      task.finally(() => {
        b.scale.setScalar(1.4);
        rib.scale.x = 1;
      });
      env.sfx("bow");
      await task.tween(300, (k) => (rib.scale.x = Math.max(0.01, k)));
      await task.tween(450, (k) => b.scale.setScalar(Math.max(0.01, k * 1.4)), ease.outBack);
      env.fx.sparkle(stage.world(0, TABLE_Y + 2.4, 1.0), { count: 60, colors: ["#ffd21e", "#fff6c8"], speed: 4, life: 1.2 });
      env.sfx("ding");
      await task.wait(500);
      return;
    }
    // oops: the paper pops into confetti, and a penguin ends up wearing it
    const last = strips[strips.length - 1]?.userData.pick ?? picks[0];
    const cols = [...new Set(strips.map((s) => s.userData.pick.color))];
    for (const s of strips) drop(s);
    strips = [];
    env.sfx("pop");
    env.fx.confetti(stage.world(0, TABLE_Y + 1, 1.0), { count: 160, colors: cols.length ? cols : undefined, speed: 7 });
    const r = rolls.get(last.id) ?? [...rolls.values()][0];
    for (const h of hats) drop(h);
    hats.clear();
    const hat = buildWrappedBox(last, 0.75);
    hat.rotation.set(0.2, 0.3, 0.25);
    const head = r.penguin.rig.head;
    head.add(hat);
    hats.add(hat);
    hat.position.set(0, 1.6, 0);
    task.finally(() => hat.position.set(0, 0.55, 0));
    await task.tween(450, (k) => (hat.position.y = 1.6 - k * 1.05), ease.outBounce);
    env.sfx("boing");
    await task.wait(300);
  }

  // ---- the duck gets wrapped -------------------------------------------------------------------
  const duckSpot = { x: -5.6, z: 3.0, yaw: 0.5 };
  async function wrapped(task, duck) {
    const d = duck.group;
    await walk(task, duck, -2.6, 3.0, 0);
    const pick = picks[(Math.random() * picks.length) | 0];
    const wrapBox = buildWrappedBox(pick, 1);
    const H = duck.height * d.scale.y * 1.02 + 0.15; // tall enough to hide all of him
    wrapBox.scale.set(1.4, H, 1.3);
    wrapBox.position.set(d.position.x, H * 0.5, d.position.z);
    wrapBox.scale.y = 0.001;
    g.add(wrapBox);
    let opened = false;
    task.finally(() => {
      // cut short, the parcel bursts open with a puff: he is never left hidden, nor shown at once
      if (!opened) env.fx.puff(stage.world(wrapBox.position.x, 0.9, wrapBox.position.z), { count: 8, size: 0.4, rise: 0.8, spread: 1 });
      drop(wrapBox);
    });
    env.sfx("paper");
    await task.tween(350, (k) => {
      wrapBox.scale.y = Math.max(0.001, H * k);
      wrapBox.position.y = H * 0.5 * k;
    }, ease.outBack);
    d.visible = false;
    task.finally(() => (d.visible = true));
    env.sfx("bow");
    await task.tween(1400, (k, raw) => {
      wrapBox.rotation.z = Math.sin(raw * 40) * 0.12;
      wrapBox.position.x = -2.6 + Math.sin(raw * 25) * 0.08;
    }, ease.linear);
    env.sfx("quack");
    env.sfx("pop");
    env.fx.confetti(stage.world(-2.6, 1.4, 3.0), { count: 120, colors: [pick.color, "#ffffff", "#ffd21e"], speed: 6 });
    opened = true;
    drop(wrapBox);
    d.visible = true;
    await duck.play("jump");
    await duck.play("cheer");
    await walk(task, duck, duckSpot.x, duckSpot.z, duckSpot.yaw);
  }

  return {
    id: "wrap",
    stage,
    host,
    duckSpot,
    pickables,
    highlight(id, kind) {
      rolls.get(id)?.pulse.trigger(kind);
    },
    clear() {
      newBox();
      present.scale.setScalar(1);
      for (const h of hats) drop(h);
      hats.clear();
      for (const f of flying) drop(f);
      flying.clear();
      for (const r of rolls.values()) {
        r.pulse.stop();
        r.roll.position.y = ROLL_Y;
        r.roll.rotation.x = 0;
        r.glow.material.opacity = 0;
      }
      wrapBeat(null);
    },
    update(dt, t) {
      for (const r of rolls.values()) r.pulse.update(dt);
      present.rotation.y = Math.sin(t * 0.5) * 0.15;
      flash = Math.max(0, flash - dt * 4);
      if (beatMs) {
        const ph = (performance.now() - beatT0) / beatMs;
        const n = Math.floor(ph), f = ph - n;
        if (n !== lastBeat) {
          lastBeat = n;
          flash = 1;
          if (env.current === "wrap") env.sfx("tick");
        }
        // the cane swings from side to side, one side per beat, eased like a real metronome
        pend.rotation.z = Math.cos(Math.PI * (n + f)) * 0.42;
        const bob = Math.pow(1 - f, 3);
        [...rolls.values()].forEach((r, i) => {
          const hop = r.penguin.rig.hop;
          hop.position.y = Math.sin(f * Math.PI) * 0.12;
          hop.scale.set(1 + bob * 0.08, 1 - bob * 0.1, 1 + bob * 0.08);
          hop.rotation.z = (i % 2 ? 1 : -1) * Math.sin(Math.PI * (n + f)) * 0.06;
        });
      }
      lampM.emissiveIntensity = 0.3 + flash * 3;
      lampGlow.material.opacity = flash * 0.9;
    },
    sync: { wrapBeat },
    methods: { wrapShow, wrapAdd, wrapFinish },
    gags: { wrapped },
  };
}
