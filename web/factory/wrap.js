// Wrapping with the penguins: spot the odd parcel. Micro Duck runs in his wheel (wrap-wheel.js),
// the paper streams along the bench, the penguins wrap at full speed and throw three parcels onto
// the three places. One parcel is wrapped wrong (wrap-odd.js): the right place tears its paper
// off and frees who was inside; another place held a perfect parcel, which the penguins applaud
// and send to the cart, while the odd one gives a bigger hint.

import * as THREE from "three";
import { makeStage } from "./rail.js";
import { mat, mesh, group, G, roundedBox, lathe, contactShadow, batch } from "./mats.js";
import { badge, buildShelves, buildBaubles, buildPresent, hangingSign } from "./props.js";
import { createPenguins } from "./hosts.js";
import { ease } from "./tasks.js";
import { arc, pulser, drop } from "./kit.js";
import { buildParcel, PARCEL, ODD_IDS } from "./wrap-odd.js";
import { buildWheel } from "./wrap-wheel.js";
import { buildWrapDecor } from "./wrap-decor.js";

const PLACE_Z = 2.0;
const PLACE_H = 0.5; // the top of a place
const BENCH = { x0: -5.0, x1: 5.7, y: 1.5, z: -2.9 };
const CART = { x: 8.3, z: -3.2 };
const V = (x, y, z) => new THREE.Vector3(x, y, z);

export function buildWrap(env) {
  const { world, picks, T } = env;
  const stage = makeStage(world.scene, "wrap", [-9, 0, -18], 90, [0, 7.6, 11.6], [0, 1.0, -1.5]);
  const g = stage.group;

  // ---- decor -----------------------------------------------------------------------------------
  buildShelves(g, [1, 2, 3, 4, 5, 6].map((i) => T(`shelf${i}`, "Modèle")), { p: [-4.8, 0, -8.2], w: 6.5, rows: 3, offset: 1 });
  buildShelves(g, [6, 5, 4, 3, 2, 1].map((i) => T(`shelf${i}`, "Modèle")), { p: [4.8, 0, -8.2], w: 6.5, rows: 3, offset: 4 });
  buildBaubles(g, [[-4, 9.5, -2, 2, 0.6], [0.5, 10.5, -4, 0, 0.65], [4.5, 9.2, -1.5, 1, 0.55], [-7, 10, 2, 0, 0.5], [7.5, 10.2, 1, 2, 0.5]], 14.3);
  hangingSign(g, T("decorWrap", "Emballage"), { p: [0, 6.55, -7.4], w: 3.0, h: 0.75, top: 14.3 });
  const decor = buildWrapDecor(env, g);

  // ---- the bench, the penguins on their crates behind it ----------------------------------------
  const wood = mat("#6b4129", { roughness: 0.7 });
  const bench = group(g, { p: [(BENCH.x0 + BENCH.x1) / 2, 0, BENCH.z] });
  const len = BENCH.x1 - BENCH.x0;
  contactShadow(bench, len + 1, 2.6, 0.5);
  const B = batch();
  B.add(roundedBox(len, 0.2, 1.7, 0.06), wood, { p: [0, BENCH.y - 0.1, 0] });
  B.add(G.box(), mat("#b02a33", { roughness: 0.7 }), { p: [0, BENCH.y - 0.75, 0.8], s: [len - 0.2, 1.1, 0.06] });
  B.add(G.box(), mat("#e3b45a", { metalness: 0.6, roughness: 0.35 }), { p: [0, BENCH.y - 1.26, 0.82], s: [len - 0.2, 0.1, 0.06] });
  for (const x of [-len / 2 + 0.3, 0, len / 2 - 0.3]) for (const z of [-0.65, 0.65]) B.add(roundedBox(0.24, BENCH.y - 0.2, 0.24, 0.05), wood, { p: [x, (BENCH.y - 0.2) / 2, z] });
  B.flush(bench, { shadow: true });

  const host = createPenguins(picks.map((p) => p.color));
  g.add(host.group);
  const places = new Map();
  const pickables = [];
  picks.forEach((p, i) => {
    const x = (i - (picks.length - 1) / 2) * 4.3;
    // the penguin stands on a crate behind the bench
    const crate = group(g, { p: [x, 0, BENCH.z - 1.6] });
    mesh(roundedBox(1.5, 1.45, 1.3, 0.08), mat("#9a6a40", { roughness: 0.85 }), { p: [0, 0.725, 0], parent: crate, receive: true });
    const peng = host.list[i];
    peng.group.position.set(x, 1.45, BENCH.z - 1.6);
    peng.group.scale.setScalar(1.25);
    host.group.add(peng.group);
    // the place: a round stand in the colour of the pick, its seal on the front
    const stand = group(g, { p: [x, 0, PLACE_Z], name: `place:${p.id}` });
    contactShadow(stand, 3.3, 3.1, 0.5);
    mesh(lathe([[0, 0], [1.24, 0], [1.3, 0.06], [1.3, PLACE_H - 0.1], [1.22, PLACE_H], [0, PLACE_H]], 40), mat("#fbf3e2", { roughness: 0.7 }), { parent: stand, receive: true });
    mesh(G.torus(0.05, Math.PI * 2, 40), mat(p.color, { roughness: 0.5 }), { p: [0, PLACE_H * 0.5, 0], s: [1.3, 1.3, 2.6], r: [Math.PI / 2, 0, 0], parent: stand });
    badge(p, 0.8, stand, [0, 0.27, 1.4], [-Math.PI / 2 + 0.75, 0, 0]);
    stand.userData.pick = p.id;
    places.set(p.id, { stand, x, pick: p, penguin: peng, pulse: pulser(stand, "#fff2a8", 4.2, 1.6), i });
    pickables.push(stand);
  });

  // ---- the wheel, its rolls, the paper along the bench --------------------------------------------
  const wheel = buildWheel(env, stage, { x: -7.5, z: -0.6, bench: BENCH });

  // ---- the cart where the perfect parcels go ---------------------------------------------------------
  const cart = group(g, { p: [CART.x, 0, CART.z], r: [0, -0.25, 0] });
  contactShadow(cart, 4, 3.2, 0.5);
  const C = batch();
  const redM = mat("#b02a33", { roughness: 0.6 }), goldM = mat("#e3b45a", { metalness: 0.6, roughness: 0.35 });
  C.add(roundedBox(2.9, 0.2, 2.1, 0.06), wood, { p: [0, 0.55, 0] });
  for (const z of [-1.0, 1.0]) C.add(roundedBox(2.9, 0.8, 0.14, 0.05), redM, { p: [0, 1.0, z] });
  for (const x of [-1.4, 1.4]) C.add(roundedBox(0.14, 0.8, 2.1, 0.05), redM, { p: [x, 1.0, 0] });
  C.add(G.box(), goldM, { p: [0, 1.4, 1.03], s: [2.9, 0.08, 0.1] });
  for (const x of [-0.95, 0.95]) for (const z of [-1.12, 1.12]) {
    C.add(G.cyl(18), mat("#2a2628", { roughness: 0.6 }), { p: [x, 0.42, z], s: [0.42, 0.16, 0.42], r: [Math.PI / 2, 0, 0] });
    C.add(G.cyl(10), goldM, { p: [x, 0.42, z + Math.sign(z) * 0.09], s: [0.14, 0.03, 0.14], r: [Math.PI / 2, 0, 0] });
  }
  C.flush(cart, { shadow: true });
  [[-0.8, -0.4, 2, 0], [0.5, -0.5, 2, 3]].forEach(([x, z, size, i]) => {
    const b = buildPresent(size, i);
    b.position.set(x, 0.65 + b.userData.size / 2, z);
    cart.add(b);
  });
  const CART_SLOTS = [[0.75, 0.3], [-0.55, 0.45], [0.1, -0.2], [0.8, -0.45], [-0.75, -0.3], [0, 0.35]];
  let carted = []; // parcels sent to the cart, oldest first

  // ---- the round ----------------------------------------------------------------------------------------
  let gen = 0; // grows at each clear(): what a cancelled animation leaves is dropped
  let round = null; // { entries: Map(pickId → { parcel, place, gone, landed }), odd: entry }
  let frenzy = false, frenzyT = 0;
  const extras = new Set(); // who came out of a parcel, still on stage: { group, rig?, tick? }
  const home = (e) => {
    // on its place, where a click on it is a click on the place
    e.place.stand.add(e.parcel.group);
    e.parcel.group.position.set(0, PLACE_H, 0);
    e.parcel.group.rotation.set(0, 0, 0);
    e.parcel.group.scale.setScalar(1);
    e.landed = true;
  };
  function dropRound() {
    if (!round) return;
    for (const e of round.entries.values()) if (!carted.includes(e.parcel.group)) drop(e.parcel.group);
    round = null;
  }
  const calm = () => {
    frenzy = false;
    for (const p of host.list) {
      p.hold(false);
      p.rig.hop.position.y = 0;
      p.rig.hop.rotation.z = 0;
    }
  };
  const applaud = (mood) => {
    env.tasks.abort("host");
    env.tasks.run("host", (t) => host.play(mood, t));
  };

  // A parcel goes to the cart, smaller, on top of the others.
  async function toCart(task, e) {
    const my = gen;
    const p = e.parcel.group;
    e.gone = true;
    g.attach(p);
    const n = carted.length;
    const [sx, sz] = CART_SLOTS[n % CART_SLOTS.length];
    const to = g.worldToLocal(cart.localToWorld(V(sx, 0.66 + Math.floor(n / CART_SLOTS.length) * 0.75 + (n % 3) * 0.02, sz)));
    carted.push(p);
    if (carted.length > CART_SLOTS.length * 2) drop(carted.shift());
    const s0 = p.scale.x;
    task.finally(() => {
      if (my !== gen) return drop(p);
      p.position.copy(to);
      p.scale.setScalar(0.44);
      p.rotation.set(0, ((n * 1.3) % 0.8) - 0.4, 0);
    });
    env.sfx("whoosh");
    await Promise.all([
      arc(task, p, to, 3.2, 750, ease.inOut, [0, Math.PI * 2, 0]),
      task.tween(750, (k) => p.scale.setScalar(s0 + (0.44 - s0) * k)),
    ]);
    env.sfx("clunk");
  }

  // Micro Duck runs, the paper unrolls, the penguins wrap: three parcels land on the three places,
  // the one of `place` hiding `oddId`.
  async function wrapRun(task, oddId, place) {
    const my = gen;
    dropRound();
    for (const x of extras) drop(x.group);
    extras.clear();
    const odd = ODD_IDS.includes(String(oddId)) ? String(oddId) : ODD_IDS[0];
    const at = places.has(String(place)) ? String(place) : picks[0].id;
    const entries = new Map();
    for (const pl of places.values()) {
      const parcel = buildParcel(pl.pick, pl.pick.id === at ? odd : null, env);
      parcel.group.position.set(pl.x, BENCH.y + 0.05, BENCH.z + 0.1);
      parcel.group.scale.setScalar(0.001);
      parcel.group.visible = false;
      g.add(parcel.group);
      entries.set(pl.pick.id, { parcel, place: pl, gone: false, landed: false });
    }
    const mine = (round = { entries, odd: entries.get(at) });
    task.finally(() => {
      if (frenzy) calm();
      wheel.run(0);
      if (my !== gen || round !== mine) return;
      for (const e of entries.values()) {
        e.parcel.group.visible = true;
        if (!e.landed && !e.gone) home(e);
      }
    });
    await wheel.getIn(task);
    wheel.run(1);
    env.sfx("whoosh");
    for (const p of host.list) p.hold(true);
    frenzy = true;
    await task.wait(1000);
    // a parcel grows under each penguin's flippers
    for (const e of entries.values()) {
      const p = e.parcel.group;
      p.visible = true;
      env.sfx("paper");
      env.fx.sparkle(stage.world(e.place.x, BENCH.y + 1.2, BENCH.z + 0.3), { count: 22, color: e.place.pick.color, speed: 3, life: 0.6 });
      await task.tween(300, (k) => p.scale.setScalar(Math.max(0.001, 0.5 * k)), ease.outBack);
    }
    await task.wait(350);
    calm();
    env.sfx("bow");
    // and is thrown onto its place
    await Promise.all([
      wheel.getOut(task),
      ...[...entries.values()].map(async (e, i) => {
        const p = e.parcel.group;
        await task.wait(i * 220);
        env.sfx("whoosh");
        await Promise.all([
          arc(task, p, V(e.place.x, PLACE_H, PLACE_Z), 3.0, 640, ease.inOut, [-Math.PI * 2, 0, 0]),
          task.tween(640, (k) => p.scale.setScalar(0.5 + 0.5 * k)),
        ]);
        home(e);
        env.sfx("clunk");
        await task.tween(260, (k, raw) => {
          const q = Math.sin(raw * Math.PI);
          p.scale.set(1 + q * 0.12, 1 - q * 0.16, 1 + q * 0.12);
        }, ease.linear);
      }),
    ]);
  }

  // The hint of the odd parcel, 0 to 3: it moves more, shows more of who is inside, then glows.
  function wrapHint(level) {
    const e = round?.odd;
    if (!e || e.gone) return;
    const was = e.parcel.hint;
    e.parcel.setHint(level);
    if (e.parcel.hint > was && env.current === "wrap") env.sfx("boing");
    if (e.parcel.hint >= 3) e.place.pulse.trigger("hint");
  }

  // That place held a perfect parcel: a golden star, the penguins applaud, off to the cart.
  async function wrapPerfect(task, pickId) {
    const e = round?.entries.get(String(pickId));
    if (!e || e.gone || e === round.odd) return task.wait(300);
    const p = e.parcel.group;
    e.gone = true;
    const star = e.parcel.star();
    env.sfx("ding");
    applaud("happy");
    env.fx.sparkle(stage.world(e.place.x, PLACE_H + PARCEL.h + 0.4, PLACE_Z + 0.6), { count: 40, colors: ["#ffd21e", "#fff6c8"], speed: 3.2, life: 1 });
    task.finally(() => star.scale.setScalar(0.42));
    await task.tween(300, (k) => star.scale.setScalar(Math.max(0.001, 0.42 * k)), ease.outBack);
    await task.tween(560, (k, raw) => {
      p.position.y = PLACE_H + Math.abs(Math.sin(raw * Math.PI * 2)) * 0.45;
      p.rotation.y = Math.sin(raw * Math.PI * 2) * 0.2;
    }, ease.linear);
    await toCart(task, e);
  }

  // The odd parcel is found: its paper bursts, who was inside is free, laughs, and runs off.
  async function wrapReveal(task) {
    const my = gen;
    const e = round?.odd;
    if (!e || e.gone) return task.wait(300);
    const mine = round;
    const p = e.parcel.group, pl = e.place;
    e.gone = true;
    pl.pulse.stop();
    env.sfx("drumroll");
    await task.tween(520, (k, raw) => {
      p.rotation.z = Math.sin(raw * 38) * 0.09;
      p.position.y = PLACE_H + Math.abs(Math.sin(raw * 16)) * 0.12;
    }, ease.linear);
    // the paper is off
    env.sfx("pop");
    env.sfx("tada");
    env.fx.confetti(stage.world(pl.x, PLACE_H + 1.2, PLACE_Z), { count: 170, colors: [pl.pick.color, "#ffffff", "#ffd21e"], speed: 7 });
    env.fx.sparkle(stage.world(pl.x, PLACE_H + 1.6, PLACE_Z), { count: 50, colors: ["#ffd21e", "#fff6c8"], speed: 4, life: 1 });
    e.parcel.open();
    drop(p);
    const who = e.parcel.stowaway();
    const w = who.group;
    const size = w.scale.x;
    w.position.set(pl.x, PLACE_H, PLACE_Z);
    w.scale.setScalar(0.001);
    g.add(w);
    extras.add(who);
    task.finally(() => {
      extras.delete(who);
      drop(w);
      if (my !== gen || round !== mine) return;
      dropRound();
    });
    applaud("giggle");
    if (who.rig) env.tasks.run("wrap:who", (t) => who.rig.play("hello", t));
    await task.tween(380, (k) => w.scale.setScalar(Math.max(0.001, size * k)), ease.outBack);
    // free: three hops of joy
    await task.tween(1500, (k, raw) => {
      const hop = Math.abs(Math.sin(raw * Math.PI * 3));
      w.position.y = PLACE_H + hop * 0.7;
      w.rotation.y = raw < 0.66 ? 0 : ((raw - 0.66) / 0.34) * Math.PI * 2;
      w.scale.set(size * (1 + (1 - hop) * 0.06), size * (1 - (1 - hop) * 0.08), size * (1 + (1 - hop) * 0.06));
    }, ease.linear);
    w.scale.setScalar(size);
    // the two other parcels were perfect: to the cart
    const rest = [...mine.entries.values()].filter((x) => !x.gone);
    rest.forEach((x, i) => env.tasks.run("wrap:tidy", async (t) => {
      await t.wait(i * 180);
      await toCart(t, x);
    }));
    // and off it goes, hopping along the front, out of the workshop
    env.sfx("slide");
    const far = 13.5;
    const from = w.position.clone();
    const dist = far - from.x;
    w.rotation.y = Math.PI / 2;
    await task.tween(350 + dist * 95, (k, raw) => {
      const lane = Math.min(1, raw * 4);
      w.position.set(from.x + dist * k, Math.abs(Math.sin(raw * dist * 1.9)) * 0.5 + PLACE_H * (1 - lane), PLACE_Z + lane * 2.9);
    }, ease.in);
  }

  return {
    id: "wrap",
    stage,
    host,
    duckSpot: wheel.spot,
    pickables,
    /** Where the three places are, in the stage's frame: `{ x, y (their top), z }`, left to right. */
    places: [...places.values()].map((p) => ({ x: p.x, y: PLACE_H, z: PLACE_Z })),
    highlight(id, kind) {
      places.get(id)?.pulse.trigger(kind);
    },
    clear() {
      gen++;
      dropRound();
      for (const p of carted) drop(p);
      carted = [];
      for (const x of extras) drop(x.group);
      extras.clear();
      calm();
      for (const p of places.values()) p.pulse.stop();
      wheel.clear();
    },
    update(dt, t) {
      wheel.update(dt, t);
      decor.update(dt, t);
      for (const p of places.values()) p.pulse.update(dt);
      if (round) for (const e of round.entries.values()) if (!e.gone) e.parcel.update(dt);
      for (const x of extras) {
        x.rig?.update(dt, t);
        x.tick?.(dt, t);
      }
      if (frenzy) {
        // the penguins wrap as fast as they can, sheets of paper fly
        frenzyT += dt;
        host.list.forEach((p, i) => {
          const s = Math.sin(t * 17 + i * 2);
          p.rig.arms.forEach((a) => (a.pivot.rotation.z = a.side * (0.9 + Math.abs(s) * 1.5)));
          p.rig.hop.position.y = Math.abs(Math.sin(t * 9 + i)) * 0.14;
          p.rig.hop.rotation.z = s * 0.06;
        });
        if (frenzyT > 0.14) {
          frenzyT = 0;
          const pl = [...places.values()][(Math.random() * places.size) | 0];
          env.fx.confetti(stage.world(pl.x, BENCH.y + 0.4, BENCH.z), { count: 5, colors: [pl.pick.color, "#ffffff"], speed: 4, life: 0.9, scale: 1.3 });
        }
      }
    },
    sync: { wrapHint },
    methods: { wrapRun, wrapPerfect, wrapReveal },
    gags: wheel.gags,
  };
}
