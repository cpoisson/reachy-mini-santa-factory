// Micro Duck's wheel: a big hamster wheel that turns three rolls of paper. When he runs, the wheel
// spins, the rolls unroll and three bands of paper stream along the penguins' bench.
// His gags all start in it: the wheel takes him over the top, the paper wraps him like a mummy,
// or the wheel leaves its stand and rolls away with him.
//
//   buildWheel(env, stage, { x, z, bench: { x0, x1, y, z } }) → { spot, run(on), update(dt, t),
//     clear(), gags: { wheel_loop, wheel_mummy, wheel_away } }

import * as THREE from "three";
import { mat, mesh, group, G, roundedBox, batch, contactShadow } from "./mats.js";
import { buildPresent } from "./props.js";
import { paperTexture } from "./textures.js";
import { ease } from "./tasks.js";
import { walk, drop, turnTo } from "./kit.js";

const R = 2.05; // where his feet are
const DEPTH = 1.7;
const RUN = 7.5; // rad/s when he runs
const V = (x, y, z) => new THREE.Vector3(x, y, z);

export function buildWheel(env, stage, { x: WX, z: WZ, bench }) {
  const g = stage.group;
  const { picks, duck } = env;
  const CY = R + 0.06;
  const wood = mat("#6b4129", { roughness: 0.7 }), dark = mat("#4a2c1a", { roughness: 0.8 });
  const red = mat("#d22f38", { roughness: 0.45 }), goldM = mat("#e3b45a", { metalness: 0.7, roughness: 0.3 });

  // ---- the stand: two legs behind the wheel, the axle, two little rollers under it ----------------
  const stand = group(g, { p: [WX, 0, WZ] });
  contactShadow(stand, 5.4, 3.4, 0.5);
  const B = batch();
  for (const s of [-1, 1]) {
    B.add(roundedBox(0.3, 2.9, 0.3, 0.07), wood, { p: [s * 1.05, 1.25, -DEPTH / 2 - 0.45], r: [0, 0, -s * 0.42] });
    B.add(roundedBox(0.9, 0.18, 0.7, 0.06), dark, { p: [s * 1.62, 0.09, -DEPTH / 2 - 0.45] });
    B.add(G.cyl(12), dark, { p: [s * 1.0, 0.1, 0], s: [0.12, DEPTH + 0.3, 0.12], r: [Math.PI / 2, 0, 0] });
  }
  B.add(G.cyl(14), dark, { p: [0, CY, -DEPTH / 2 - 1.5], s: [0.13, 2.6, 0.13], r: [Math.PI / 2, 0, 0] });
  B.add(roundedBox(0.3, 2.6, 0.3, 0.07), wood, { p: [0, 1.2, -DEPTH / 2 - 2.75] });
  B.add(roundedBox(1.2, 0.18, 0.7, 0.06), dark, { p: [0, 0.09, -DEPTH / 2 - 2.75] });
  B.flush(stand, { shadow: true });

  // ---- the wheel ---------------------------------------------------------------------------------
  const wheel = group(g, { p: [WX, CY, WZ] }); // rolls away in a gag
  const spin = group(wheel);
  const W = batch();
  for (const z of [-DEPTH / 2, DEPTH / 2]) W.add(G.torus(0.04, Math.PI * 2, 48), red, { p: [0, 0, z], s: R + 0.08 });
  for (let i = 0; i < 32; i++) {
    const a = (i / 32) * Math.PI * 2;
    W.add(G.box(), i % 2 ? wood : mat("#8a5a36", { roughness: 0.7 }), { p: [Math.cos(a) * (R + 0.03), Math.sin(a) * (R + 0.03), 0], s: [0.06, 0.3, DEPTH], r: [0, 0, a] });
  }
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    W.add(G.box(), i % 2 ? red : mat("#fffaf0", { roughness: 0.5 }), { p: [Math.cos(a) * R * 0.5, Math.sin(a) * R * 0.5, -DEPTH / 2], s: [R, 0.2, 0.08], r: [0, 0, a] });
  }
  W.add(G.cyl(20), goldM, { p: [0, 0, -DEPTH / 2], s: [0.34, 0.2, 0.34], r: [Math.PI / 2, 0, 0] });
  W.flush(spin, { shadow: true });
  // the paper that winds on the wheel in the mummy gag
  const wound = picks.map((p, i) => {
    const tex = paperTexture(p).clone();
    tex.needsUpdate = true;
    tex.repeat.set(10, 0.5);
    const m = mesh(new THREE.CylinderGeometry(R + 0.2, R + 0.2, DEPTH / 3.2, 40, 1, true), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.5, side: THREE.DoubleSide }), {
      p: [0, 0, (i - 1) * (DEPTH / 3)], r: [Math.PI / 2, 0, 0], parent: spin,
    });
    m.visible = false;
    return m;
  });

  // ---- the rolls behind it, and the three bands of paper to the bench -------------------------------
  const lanes = picks.map((p, i) => {
    const z = bench.z + (i - 1) * 0.42;
    const rollTex = paperTexture(p).clone();
    rollTex.needsUpdate = true;
    rollTex.repeat.set(3, 0.5);
    const roll = group(g, { p: [WX, CY, z] });
    mesh(G.cyl(28), new THREE.MeshStandardMaterial({ map: rollTex, roughness: 0.5 }), { s: [0.95, 0.36, 0.95], r: [Math.PI / 2, 0, 0], parent: roll });
    mesh(G.cyl(12), mat("#e9d2a8"), { s: [0.3, 0.4, 0.3], r: [Math.PI / 2, 0, 0], parent: roll });
    const tex = paperTexture(p).clone();
    tex.needsUpdate = true;
    const len = bench.x1 - bench.x0;
    tex.repeat.set(len / 1.1, 0.5);
    const m = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.5, side: THREE.DoubleSide });
    mesh(G.box(), m, { p: [(bench.x0 + bench.x1) / 2, bench.y + 0.02, z], s: [len, 0.03, 0.36], parent: g, receive: true });
    // from the top of the roll down to the bench
    const top = V(WX + 0.2, CY + 0.93, z), end = V(bench.x0, bench.y + 0.02, z);
    const slope = mesh(G.box(), m, { p: top.clone().lerp(end, 0.5).toArray(), s: [top.distanceTo(end), 0.03, 0.36], parent: g });
    slope.rotation.z = Math.atan2(end.y - top.y, end.x - top.x);
    return { roll, tex, rollTex };
  });

  // ---- running ----------------------------------------------------------------------------------------
  let omega = 0, target = 0, fast = 1, away = false;
  const spot = { x: WX, z: WZ + 0.15, yaw: 0.7 };
  const inWheel = () => duck.group.parent === g && Math.abs(duck.group.position.x - wheel.position.x) < 0.9 && Math.abs(duck.group.position.z - spot.z) < 0.9;

  /** He runs (`speed`: 1 the usual run) or stops; the wheel follows his legs. */
  function run(speed) {
    target = RUN * Math.max(0, Number(speed) || 0);
    fast = 1.5 + (Number(speed) || 0);
  }
  /** Into the wheel, facing the way he runs. */
  async function getIn(task) {
    const d = duck.group;
    if (!inWheel()) await walk(task, duck, spot.x, spot.z, null, 5);
    await turnTo(task, d, Math.PI / 2, 180);
    duck.play("walk");
  }
  async function getOut(task) {
    run(0);
    await task.wait(350);
    duck.play("idle");
    await turnTo(task, duck.group, spot.yaw, 220);
  }

  function update(dt) {
    omega += (target - omega) * Math.min(1, dt * 3.5);
    if (Math.abs(omega) < 0.02 && !target) omega = 0;
    spin.rotation.z -= omega * dt;
    if (away) return; // the rolls stay behind
    for (const l of lanes) {
      l.roll.rotation.z -= omega * dt * 1.6;
      l.tex.offset.x -= omega * dt * 0.5;
    }
    // his legs go as fast as the wheel
    if (omega > 1 && duck.mode === "walk" && inWheel()) duck.update(dt * (fast - 1) * (omega / RUN));
  }

  function clear() {
    omega = target = 0;
    away = false;
    wheel.position.set(WX, CY, WZ);
    for (const m of wound) m.visible = false;
    if (duck.group.rotation.order !== "XYZ") {
      const q = duck.group.quaternion.clone();
      duck.group.rotation.order = "XYZ";
      duck.group.rotation.setFromQuaternion(q);
    }
  }

  // ---- the gags ------------------------------------------------------------------------------------------
  // He runs too fast: the wheel takes him up the back and over the top, twice, then throws him out.
  async function wheel_loop(task) {
    const d = duck.group;
    task.finally(() => {
      // cut short, he gets up from where he is (factory.js): only the order of his angles is put back
      const q = d.quaternion.clone();
      d.rotation.order = "XYZ";
      d.rotation.setFromQuaternion(q);
      run(0);
    });
    await getIn(task);
    run(1.2);
    env.sfx("whoosh");
    await task.wait(700);
    run(2.1);
    await task.wait(600);
    // caught: he goes round with the wheel
    env.sfx("slide");
    env.sfx("quack");
    duck.play("hang");
    d.rotation.order = "ZYX"; // the yaw first, then the tumble about the axle
    const r = R - 0.02;
    const turns = Math.PI * 2 * 2 + Math.PI; // two turns, and up to the top
    await task.tween(1900, (k, raw) => {
      const a = -turns * k;
      d.position.set(WX + r * Math.sin(a), CY - r * Math.cos(a), spot.z);
      d.rotation.set(0, Math.PI / 2, a);
      if (raw > 0.45 && raw < 0.5) env.sfx("whoosh");
    }, ease.in);
    // thrown out from the top, head over heels, onto the floor in front of the bench
    run(0.4);
    env.sfx("whoosh");
    duck.play("fall");
    const from = d.position.clone(), to = V(WX + 4.4, 0, WZ + 0.2);
    await task.tween(800, (k, raw) => {
      d.position.lerpVectors(from, to, raw);
      d.position.y = from.y * (1 - raw) + Math.sin(raw * Math.PI) * 1.6;
      d.rotation.z = -turns - (Math.PI * 3) * k;
    }, ease.out);
    d.rotation.order = "XYZ";
    d.rotation.set(0, Math.PI / 2, 0);
    d.position.copy(to);
    env.sfx("boing");
    env.fx.puff(stage.world(to.x, 0.2, to.z), { count: 8, size: 0.4, rise: 0.8, life: 0.7 });
    run(0);
    await turnTo(task, d, 0.2, 200);
    await duck.play("wiggle"); // the room goes round
    env.sfx("quack");
    await duck.play("cheer");
    await walk(task, duck, spot.x, spot.z, spot.yaw);
  }

  // The paper goes the wrong way: it winds on the wheel, and on him. Out comes a paper mummy.
  async function wheel_mummy(task) {
    const d = duck.group;
    const bands = [];
    task.finally(() => {
      for (const b of bands) drop(b);
      for (const m of wound) m.visible = false;
      run(0);
    });
    await getIn(task);
    run(1.5);
    env.sfx("whoosh");
    await task.wait(500);
    // the paper winds on the wheel, band after band
    for (const [i, m] of wound.entries()) {
      m.visible = true;
      m.scale.set(1, 0.01, 1);
      env.sfx("paper");
      await task.tween(260, (k) => m.scale.set(1, Math.max(0.01, k), 1), ease.out);
      if (i === 1) env.sfx("quack");
    }
    // and on Micro Duck, from his feet to his head
    const tall = duck.height * d.scale.y;
    const n = 6;
    for (let i = 0; i < n; i++) {
      const p = picks[i % picks.length];
      const tex = paperTexture(p).clone();
      tex.needsUpdate = true;
      tex.repeat.set(3, 0.4);
      const y = 0.2 + (i / (n - 1)) * (tall - 0.55);
      const rr = (i === n - 1 ? 0.62 : 0.78) / d.scale.x;
      const band = mesh(new THREE.CylinderGeometry(rr, rr * 1.04, (tall / n) * 1.25 / d.scale.y, 20, 1, true), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55, side: THREE.DoubleSide }), {
        p: [0, y / d.scale.y, 0], r: [(i % 2 ? 1 : -1) * 0.09, i, (i % 2 ? -1 : 1) * 0.07], parent: d,
      });
      bands.push(band);
      band.scale.set(0.2, 1, 0.2);
      env.sfx("paper");
      await task.tween(170, (k) => band.scale.set(0.2 + 0.8 * k, 1, 0.2 + 0.8 * k), ease.outBack);
    }
    await getOut(task);
    env.sfx("bow");
    // the mummy steps out of the wheel, stiff, and shakes it all off
    await walk(task, duck, spot.x + 0.4, spot.z + 2.6, 0, 1.6);
    await duck.play("wiggle");
    env.sfx("pop");
    env.sfx("quack");
    env.fx.confetti(stage.world(d.position.x, tall * 0.6, d.position.z), { count: 150, colors: picks.map((p) => p.color).concat("#ffffff"), speed: 6 });
    for (const b of bands) drop(b);
    bands.length = 0;
    for (const m of wound) m.visible = false;
    env.fx.confetti(stage.world(WX, CY, WZ + 1), { count: 90, colors: picks.map((p) => p.color), speed: 5 });
    await duck.play("jump");
    await duck.play("cheer");
    await walk(task, duck, spot.x, spot.z, spot.yaw);
  }

  // The wheel leaves its stand and rolls away across the workshop, Micro Duck still running in it.
  // It comes back the other way, with a present on his head.
  async function wheel_away(task) {
    const d = duck.group;
    let hat = null;
    task.finally(() => {
      away = false;
      wheel.position.set(WX, CY, WZ);
      omega = target = 0;
      if (hat) drop(hat);
    });
    await getIn(task);
    run(1.6);
    env.sfx("whoosh");
    await task.wait(800);
    // a little hop off the stand, then it rolls
    env.sfx("boing");
    away = true;
    target = 0;
    const FAR = 21;
    const roll = async (from, to, ms, easing) => {
      let last = from;
      await task.tween(ms, (k, raw, dt) => {
        const x = from + (to - from) * k;
        spin.rotation.z -= (x - last) / (R + 0.1);
        last = x;
        wheel.position.x = x;
        wheel.position.y = CY + Math.abs(Math.sin(k * Math.PI * 5)) * 0.12;
        d.position.set(x, wheel.position.y - CY, spot.z);
        duck.update(dt * 1.5);
      }, easing);
    };
    omega = 0;
    await roll(WX, WX + FAR, 2300, ease.in);
    // out of sight: a crash in the presents
    env.sfx("clunk");
    await task.wait(250);
    env.sfx("pop");
    env.fx.confetti(stage.world(WX + 17.5, 2.5, WZ), { count: 120, speed: 8 });
    env.sfx("quack");
    await task.wait(650);
    // back the other way, slower, a present on his head
    hat = buildPresent(2, 1);
    hat.scale.setScalar(0.5);
    hat.rotation.set(0.15, 0.4, 0.12);
    hat.position.set(0, 0.5, 0);
    duck.head.add(hat);
    d.rotation.y = -Math.PI / 2;
    duck.play("walk");
    env.sfx("slide");
    await roll(WX + FAR, WX, 2600, ease.out);
    away = false;
    wheel.position.set(WX, CY, WZ);
    d.position.set(spot.x, 0, spot.z);
    env.sfx("clunk");
    duck.play("idle");
    await turnTo(task, d, spot.yaw, 250);
    await task.wait(350);
    // the present slides off
    env.sfx("pop");
    const top = duck.head.getWorldPosition(V(0, 0, 0));
    env.fx.sparkle(top, { count: 30, colors: ["#ffd21e", "#fff6c8"], speed: 2.5, life: 0.8 });
    drop(hat);
    hat = null;
    env.sfx("quack");
    await duck.play("cheer");
  }

  return { spot, center: V(WX, CY, WZ), run, getIn, getOut, update, clear, gags: { wheel_loop, wheel_mummy, wheel_away } };
}
