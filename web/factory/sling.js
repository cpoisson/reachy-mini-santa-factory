// The slingshot of the take-off (flight): two giant candy-cane posts beside the back of the sleigh
// in the sleigh hall, and a striped garland elastic from post to post through a red velvet pouch
// hooked on the back of the sleigh. The children press anywhere on the scene and drag the sleigh
// back (mouse or touch), or hold Space; the elastic stretches, thins, glows and creaks, the
// reindeer brace, a gauge and a trail of lights on the floor show the power; letting go fires
// `{ type: "pull", power }` through the factory's inputs. The engine answers with `flightHop`,
// `flightStretch` or `takeoff` (web/factory/flight.js); until then the sleigh stays where it was
// let go.
//
// Everything here is in the frame of the sleigh hall's stage (env.shared.sleigh.stage.group). It
// depends on the hall only through env.shared.sleigh: the sleigh (`sl.group`, at SLEIGH_HOME, its
// front towards -z and the arch), its two reindeer (`deer[i].group`, `.legs`), `aimReins()`.

import * as THREE from "three";
import { mat, mesh, group, G, clamp, roundedBox } from "./mats.js";
import { candyCane } from "./props.js";
import { canvasTexture } from "./textures.js";
import { ease } from "./tasks.js";

export const PULL_Z = 4.4; // how far back the sleigh goes at full stretch
const POST = { x: 3.7, z: 1.9, h: 3.4 };
const HOST_ASIDE = new THREE.Vector3(5.7, 0, 2.7); // on the open floor right of the right post, in full view
const TIE_Y = POST.h * 0.74; // where the elastic is tied on each post
const POUCH = new THREE.Vector3(0, 1.3, 2.62); // the pouch, in the sleigh's frame (its back)
const POUCH_HW = 1.78; // half its width: where the elastic is tied on it
const DEER_Z = -6.4; // the reindeer in front of the sleigh, harnessed (sleigh.js)
const KEY_MS = 1300; // Space held this long stretches the elastic fully
const NBULB = 5; // lights on each half of the elastic
const NDOT = 16; // the trail of lights on the floor, towards the arch
const MIN_PULL = 0.04; // less is a click, not a pull
// how tense the elastic is at a stretch: nothing at first, then fast near full
const tension = (k) => clamp((k - 0.55) / 0.45) ** 2;

// A garland elastic: red, white and green stripes slanting round it. The texture repeats a fixed
// number of times along the band, so the stripes stretch with it.
function elasticTexture() {
  const t = canvasTexture(128, 128, (c, w, h) => {
    const cols = ["#d8232f", "#fff6ea", "#2a9d55", "#fff6ea"];
    const n = 8;
    for (let i = -n; i < n * 2; i++) {
      c.fillStyle = cols[((i % 4) + 4) % 4];
      c.beginPath();
      const x = (i * w) / n;
      c.moveTo(x, 0);
      c.lineTo(x + w / n, 0);
      c.lineTo(x + w / n + w * 0.5, h);
      c.lineTo(x + w * 0.5, h);
      c.fill();
    }
  }, { repeat: [1, 1] });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1, 3);
  return t;
}

export function buildSling(env) {
  const { world, sfx, fx, hud } = env;
  const S = env.shared.sleigh;
  const sl = S.sl;
  const g = S.stage.group;
  const home = sl.group.position.clone();
  const root = group(g, { name: "sling" });
  root.visible = false;

  // ---- the two posts: giant candy canes on a snowy wooden block, a bell and a bow on top --------
  const anchors = [];
  const bellM = mat("#ffd21e", { metalness: 0.6, roughness: 0.3 });
  for (const s of [-1, 1]) {
    const p = group(root, { p: [s * POST.x, 0, POST.z] });
    mesh(roundedBox(1.1, 0.5, 1.1, 0.1), mat("#6b4129", { roughness: 0.75 }), { p: [0, 0.25, 0], parent: p, receive: true });
    mesh(G.sphere(14), mat("#f4f8ff", { roughness: 0.9 }), { p: [0, 0.5, 0], s: [0.62, 0.18, 0.62], parent: p, shadow: false });
    const cane = candyCane(POST.h);
    cane.position.y = 0.45;
    cane.rotation.y = s < 0 ? 0 : Math.PI; // the hooks curl inwards, over the sleigh
    p.add(cane);
    // a fat gold ring where the elastic is tied
    mesh(G.torus(0.3, Math.PI * 2, 20), bellM, { p: [0, TIE_Y + 0.45, 0], s: 0.2, r: [Math.PI / 2, 0, 0], parent: p, shadow: false });
    mesh(G.sphere(12), bellM, { p: [-s * POST.h * 0.4, POST.h * 0.8 + 0.2, 0], s: 0.2, parent: p, shadow: false });
    anchors.push(new THREE.Vector3(s * POST.x, TIE_Y + 0.45, POST.z));
  }

  // ---- the elastic: one band on each side, from its post to the pouch ---------------------------
  const tex = elasticTexture();
  const bandM = new THREE.MeshStandardMaterial({ map: tex, emissive: "#ffffff", emissiveMap: tex, emissiveIntensity: 0.08, roughness: 0.5 });
  const bandGeo = new THREE.CylinderGeometry(1, 1, 1, 14, 1, true);
  const bands = anchors.map(() => mesh(bandGeo, bandM, { parent: root, shadow: false }));
  const BAND_R = 0.26;
  const bulbs = new THREE.InstancedMesh(G.sphere(8), new THREE.MeshBasicMaterial({ toneMapped: false }), NBULB * 2);
  bulbs.frustumCulled = false;
  const BULB_COLS = ["#ffd21e", "#ff5a6a", "#7dff9a", "#8fd0ff", "#ffffff"];
  const col = new THREE.Color();
  for (let i = 0; i < NBULB * 2; i++) bulbs.setColorAt(i, col.set(BULB_COLS[i % BULB_COLS.length]));
  root.add(bulbs);

  // ---- the pouch: a red velvet strap round the back of the sleigh, a gold buckle -------------------
  const pouch = group(root, { name: "sling-pouch" });
  {
    const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(-POUCH_HW, 0, -0.1), new THREE.Vector3(0, 0, 0.9), new THREE.Vector3(POUCH_HW, 0, -0.1));
    const strap = new THREE.TubeGeometry(curve, 24, 0.14, 8);
    strap.scale(1, 2.4, 0.7);
    mesh(strap, mat("#a01c2c", { roughness: 0.8, rim: 0.6 }), { parent: pouch, shadow: false });
    mesh(roundedBox(0.5, 0.42, 0.12, 0.04), mat("#f2c14e", { metalness: 0.6, roughness: 0.3 }), { p: [0, 0, 0.5], parent: pouch, shadow: false });
  }

  // ---- the hint (chevrons behind the sleigh, pointing back) and the trail of power on the floor ------
  const hintM = new THREE.MeshBasicMaterial({ color: "#ffe9a0", transparent: true, opacity: 0.8, depthWrite: false, toneMapped: false });
  const chevron = new THREE.Shape();
  chevron.moveTo(-0.9, 0);
  chevron.lineTo(0, 0.7);
  chevron.lineTo(0.9, 0);
  chevron.lineTo(0.9, 0.38);
  chevron.lineTo(0, 1.08);
  chevron.lineTo(-0.9, 0.38);
  chevron.closePath();
  const chevGeo = new THREE.ShapeGeometry(chevron);
  chevGeo.rotateX(-Math.PI / 2); // flat on the floor, its tip towards +z (back, towards us)
  const hint = group(root);
  const chevrons = [0, 1, 2].map((i) => mesh(chevGeo, hintM, { p: [0, 0.08, 3.6 + i * 1.1], parent: hint, shadow: false }));
  const dots = new THREE.InstancedMesh(G.sphere(10), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.9, depthWrite: false, toneMapped: false }), NDOT);
  dots.frustumCulled = false;
  root.add(dots);

  // ---- state ----------------------------------------------------------------------------------------
  const st = {
    armed: false, // the children may pull now
    max: 1, // how far the elastic stretches (the Story's stuck elastic: less than 1)
    need: 0.7, // the stretch that launches: the gauge is full there
    stretch: 0, // 0..1 now
    target: 0, // where the drag or the key wants it
    side: 0, // the sleigh follows the hand a little sideways
    drag: null, // { id, z0, x0 }
    key: false, // Space held
    held: false, // let go, waiting for the engine's answer
    strain: 0, // pulled past the limit: the sleigh shakes, it creaks
    tense: 0, // the tension near full: the sleigh quivers, the elastic hums, the camera pushes in
    magic: 0, // the Story: sparks received, the elastic glows gold
    notch: 0, // the last creak
    moved: false, // the sling has moved the sleigh and the reindeer (restore them)
    busy: false, // an animation of the sling runs (hop, stretch): no pull meanwhile
    hopping: false, // the hop moves the sleigh itself
    free: null, // after the release: the pouch springing back, { p, v }
    t: 0,
  };
  const full = () => (st.max < 1 ? 1 : st.need);

  // ---- pointer and keys -----------------------------------------------------------------------------
  const canvas = world.renderer.domElement;
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const hit = new THREE.Vector3();
  function ground(e) {
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, world.camera);
    plane.constant = -(g.getWorldPosition(hit).y + 1.3);
    if (!ray.ray.intersectPlane(plane, hit)) return null;
    return g.worldToLocal(hit);
  }
  const live = () => st.armed && !st.held && !st.busy && env.current === "flight" && !env.shared.flying;
  function onDown(e) {
    if (!live() || st.drag || st.key || (e.button != null && e.button !== 0)) return;
    const p = ground(e);
    if (!p) return;
    st.drag = { id: e.pointerId, z0: p.z - st.stretch * PULL_Z, x0: p.x };
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {}
    canvas.style.cursor = "grabbing";
    sfx("pop");
    e.preventDefault();
  }
  function onMove(e) {
    if (live() && !st.drag) canvas.style.cursor = "grab";
    if (!st.drag || e.pointerId !== st.drag.id) return;
    const p = ground(e);
    if (!p) return;
    const want = (p.z - st.drag.z0) / PULL_Z;
    st.target = Math.max(0, want);
    st.side = clamp((p.x - st.drag.x0) * 0.25, -0.7, 0.7);
  }
  function onUp(e) {
    if (!st.drag || e.pointerId !== st.drag.id) return;
    st.drag = null;
    canvas.style.cursor = live() ? "grab" : "";
    letGo();
  }
  function onKey(e) {
    if (e.code !== "Space" && e.key !== " ") return;
    if (e.type === "keydown") {
      if (e.repeat || st.key || st.drag || !live() || e.metaKey || e.ctrlKey || e.altKey) return;
      st.key = true;
      st.target = st.stretch;
      sfx("pop");
    } else if (st.key) {
      st.key = false;
      letGo();
    }
  }
  canvas.addEventListener("pointerdown", onDown);
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerup", onUp);
  canvas.addEventListener("pointercancel", onUp);
  window.addEventListener("keydown", onKey);
  window.addEventListener("keyup", onKey);
  window.addEventListener("blur", () => {
    if (st.key) {
      st.key = false;
      letGo();
    }
  });

  // let go: a real pull goes to the engine; a click only makes the elastic twang
  function letGo() {
    const power = Math.min(st.max, st.stretch);
    if (power < MIN_PULL) {
      st.target = 0;
      sfx("boing");
      return;
    }
    st.held = true;
    st.armed = false;
    st.target = st.stretch = power;
    canvas.style.cursor = "";
    env.emit?.({ type: "pull", power: Math.round(power * 1000) / 1000 });
  }

  // ---- what the sleigh, the reindeer and the elastic look like for a stretch ------------------------
  const a = new THREE.Vector3(), b = new THREE.Vector3(), mid = new THREE.Vector3(), dir = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const dm = new THREE.Object3D();
  function pose(dt, t) {
    const k = st.stretch;
    const shake = st.strain > 0 ? Math.sin(t * 70) * 0.06 * st.strain : 0;
    const tremble = k > 0.5 ? Math.sin(t * 55) * 0.012 * (k - 0.5) * 2 : 0;
    // near full, the whole sleigh quivers against the elastic
    const q = st.tense;
    const quiver = (Math.sin(t * 63) + Math.sin(t * 41) * 0.6) * 0.035 * q;
    sl.group.position.set(home.x + st.side * k + shake + quiver, home.y + Math.abs(tremble) * 2 + Math.abs(quiver) * 0.4, home.z + k * PULL_Z);
    sl.group.rotation.set(-0.05 * k - 0.03 * q, 0, shake * 0.3 + Math.sin(t * 47) * 0.02 * q);
    // the reindeer stay where they stand, lean back and dig their hooves in: the reins stretch
    S.deer.forEach((d, i) => {
      const s = i ? 1 : -1;
      d.group.position.set(s * 1.7 - st.side * k, 0, DEER_Z - k * PULL_Z);
      d.group.rotation.set(0.26 * k, Math.PI, 0);
      d.legs.forEach((l, j) => (l.rotation.x = -0.55 * k + (j % 2 ? 1 : -1) * tremble * 6));
    });
    S.aimReins();
    if (!st.free) pouch.position.copy(sl.group.position).add(POUCH);
    pouch.rotation.set(0, 0, 0);
  }
  function drawElastic(t) {
    const k = st.free ? clamp((pouch.position.z - home.z - POUCH.z) / PULL_Z) : st.stretch;
    const glow = clamp(k / full());
    anchors.forEach((anchor, i) => {
      const s = i ? 1 : -1;
      a.copy(anchor);
      b.set(pouch.position.x + s * POUCH_HW, pouch.position.y, pouch.position.z - 0.1);
      dir.subVectors(b, a);
      const len = dir.length();
      const band = bands[i];
      mid.addVectors(a, b).multiplyScalar(0.5);
      band.position.copy(mid);
      band.quaternion.setFromUnitVectors(up, dir.normalize());
      // it thins as it stretches, and hums when it is tense
      const thin = (2.4 / Math.max(2.4, len)) ** 0.8 * (1 + Math.sin(t * 90 + i * 2) * 0.1 * st.tense);
      band.scale.set(BAND_R * thin, len, BAND_R * thin);
      for (let j = 0; j < NBULB; j++) {
        const f = (j + 0.5) / NBULB;
        dm.position.lerpVectors(a, b, f);
        dm.position.y += 0.02;
        dm.scale.setScalar(0.085 + glow * 0.05 + (st.magic > 0 ? Math.sin(t * 9 + j) * 0.02 : 0));
        dm.updateMatrix();
        bulbs.setMatrixAt(i * NBULB + j, dm.matrix);
      }
    });
    bulbs.instanceMatrix.needsUpdate = true;
    bandM.emissiveIntensity = 0.04 + glow * 0.3 + st.magic * 0.1;
    bandM.emissive.set(st.magic > 0 ? "#ffd56a" : "#ffffff");
    // the arc of power: a dotted flight path from the nose of the sleigh out through the arch, longer
    // as the elastic stretches, gold and twinkling once it is enough
    const n = Math.round(glow * NDOT);
    const ready = glow >= 0.999;
    dots.material.color.set(ready ? "#ffd21e" : "#fff2c8");
    const nose = sl.group.position;
    for (let i = 0; i < NDOT; i++) {
      const on = i < n && root.visible && !env.shared.flying && !st.free;
      const f = (i + 1) / NDOT;
      arcPoint(f, nose, dm.position);
      dm.scale.setScalar(on ? (ready ? 0.26 + Math.sin(t * 8 - i * 0.6) * 0.07 : 0.2) : 0);
      dm.updateMatrix();
      dots.setMatrixAt(i, dm.matrix);
    }
    dots.instanceMatrix.needsUpdate = true;
  }

  // the flight path out of the hall: from the nose of the sleigh, low, then up through the arch
  const P1 = new THREE.Vector3(0, 2.0, -10), P2 = new THREE.Vector3(0, 4.6, -21);
  function arcPoint(f, nose, out) {
    const x0 = nose.x, y0 = nose.y + 1.5, z0 = nose.z - 4.0;
    const u = 1 - f;
    out.set(u * u * x0 + 2 * u * f * P1.x + f * f * P2.x, u * u * y0 + 2 * u * f * P1.y + f * f * P2.y, u * u * z0 + 2 * u * f * P1.z + f * f * P2.z);
    return out;
  }

  // the elastic after the release: the pouch springs back and quivers, the posts sway
  function spring(dt) {
    const f = st.free;
    if (!f) return;
    const rest = a.copy(home).add(POUCH);
    for (let i = 0; i < 3; i++) {
      const h = dt / 3;
      const ax = -140 * (f.p.x - rest.x) - 5 * f.v.x;
      const ay = -140 * (f.p.y - rest.y) - 5 * f.v.y;
      const az = -140 * (f.p.z - rest.z) - 5 * f.v.z;
      f.v.x += ax * h;
      f.v.y += ay * h;
      f.v.z += az * h;
      f.p.addScaledVector(f.v, h);
    }
    pouch.position.copy(f.p);
    if (f.v.lengthSq() < 0.0004 && f.p.distanceToSquared(rest) < 0.0004) {
      pouch.position.copy(rest);
      st.free = null;
    }
  }

  function restore() {
    if (!st.moved) return;
    st.moved = false;
    sl.group.position.copy(home);
    sl.group.rotation.set(0, 0, 0);
    S.deer.forEach((d, i) => {
      d.group.position.set(i ? 1.7 : -1.7, 0, DEER_Z);
      d.group.rotation.set(0, Math.PI, 0);
      d.legs.forEach((l) => (l.rotation.x = 0));
    });
    S.aimReins();
  }

  const screen = new THREE.Vector3();
  return {
    group: root,
    get stretch() {
      return st.stretch;
    },
    get held() {
      return st.held;
    },
    /** 0..1: how tense the elastic is now (the camera pushes in a little). */
    get tense() {
      return st.tense;
    },
    /** `{ max, need }`: shows the slingshot and lets the children pull; null: no more pulls. */
    set(state) {
      if (!state) {
        st.armed = false;
        st.drag = null;
        st.key = false;
        if (!st.held) st.target = 0;
        canvas.style.cursor = "";
        return;
      }
      st.max = clamp(Number(state.max ?? 1), 0.05, 1);
      st.need = clamp(Number(state.need ?? 0.7), 0.15, 1); // 0 (any pull flies) still shows a short gauge
      st.armed = true;
      st.held = false;
      st.target = 0;
      root.visible = true;
      hud.setGauge(st.stretch / full());
    },
    /** The autoplay and the demo pull as a child would; resolves with the power, let go. */
    async pull(task, power) {
      if (!st.armed || st.held || st.busy) return Math.min(st.max, st.stretch);
      st.drag = { id: -1, z0: 0, x0: 0 };
      const to = Math.max(0, Number(power) || 0);
      const s0 = st.stretch;
      try {
        await task.tween(900, (k) => (st.target = s0 + (to - s0) * k), ease.inOut);
        if (to > st.max) await task.wait(700); // they pull hard against the stuck elastic
        await task.wait(150);
      } finally {
        st.drag = null;
      }
      const p = Math.min(st.max, st.stretch, to);
      st.held = true;
      st.armed = false;
      st.target = st.stretch = p;
      return p;
    },
    /** The weak pull: a funny little hop forward, and the elastic brings it back. */
    async hop(task, power) {
      const p0 = clamp(Number(power) || st.stretch);
      st.busy = st.hopping = true;
      st.side = 0;
      st.held = false;
      st.armed = false;
      task.finally(() => {
        st.busy = st.hopping = false;
        st.stretch = st.target = 0;
        restore();
      });
      root.visible = true;
      st.moved = true;
      sfx("boing");
      const hat = S.santa.group.getObjectByName("santa-hat");
      const reach = 0.8 + p0 * 2.4; // how far in front of home it lands
      const z0 = home.z + p0 * PULL_Z, z1 = home.z - reach;
      if (env.duck?.group.parent === sl.tilt) env.duck.play("wiggle");
      await task.tween(650, (k, raw) => {
        st.stretch = st.target = Math.max(0, p0 * (1 - k * 2));
        sl.group.position.z = z0 + (z1 - z0) * k;
        sl.group.position.y = home.y + Math.sin(raw * Math.PI) * (0.5 + p0);
        sl.group.rotation.x = Math.sin(raw * Math.PI) * 0.18;
        pouch.position.copy(sl.group.position).add(POUCH);
        S.deer.forEach((d, i) => {
          // they stay where they stand, and hop too
          d.group.position.set(i ? 1.7 : -1.7, Math.sin(raw * Math.PI) * 0.4, DEER_Z - (sl.group.position.z - home.z));
          d.group.rotation.x = 0;
          d.legs.forEach((l, j) => (l.rotation.x = Math.sin(raw * 20 + j) * 0.5));
        });
        S.aimReins();
        if (hat) hat.rotation.z = Math.sin(raw * Math.PI) * 0.6;
      }, ease.out);
      sfx("puff");
      fx.puff(S.stage.world(0, 0.3, z1 + 2.2), { count: 12, size: 0.5, rise: 0.8, spread: 3.4, life: 1 });
      // the elastic pulls it back, with a little wobble
      await task.tween(900, (k, raw) => {
        sl.group.position.z = z1 + (home.z - z1) * k;
        sl.group.position.y = home.y + Math.abs(Math.sin(raw * Math.PI * 3)) * 0.12 * (1 - raw);
        sl.group.rotation.set(0, 0, Math.sin(raw * Math.PI * 4) * 0.05 * (1 - raw));
        pouch.position.copy(sl.group.position).add(POUCH);
        S.deer.forEach((d) => {
          d.group.position.z = DEER_Z - (sl.group.position.z - home.z);
          d.group.position.y = 0;
        });
        S.aimReins();
        if (hat) hat.rotation.z = 0.6 * (1 - raw);
      }, ease.outBack);
      if (hat) hat.rotation.z = 0;
    },
    /** The elastic stretches by itself to `ratio` and holds (the Story's stuck elastic, then full). */
    async stretchTo(task, ratio) {
      const to = clamp(Number(ratio) || 0);
      st.busy = true;
      st.armed = false;
      st.held = true;
      root.visible = true;
      st.max = Math.max(st.max, to);
      task.finally(() => {
        st.busy = false;
        st.stretch = st.target = to;
      });
      const s0 = st.stretch;
      if (to >= 1) {
        sfx("bells");
        st.magic = Math.max(st.magic, 1);
      }
      // the tension builds faster and faster to the end, where the release comes at once (no
      // slowing down at full stretch, no beat before the take-off)
      await task.tween(to >= 1 ? 1500 : 500, (k) => (st.stretch = st.target = s0 + (to - s0) * k), to >= 1 ? ease.in : ease.inOut);
    },
    /** The release: the pouch lets the sleigh go and springs back. */
    snap(velocityZ = -30) {
      st.armed = false;
      st.held = false;
      st.drag = null;
      st.key = false;
      st.free = { p: pouch.position.clone(), v: new THREE.Vector3(0, 0, velocityZ) };
      st.stretch = st.target = 0;
      st.magic = 0;
      st.tense = 0;
      st.moved = false;
      hud.setGauge(null);
      canvas.style.cursor = "";
      sfx("boing");
    },
    /** Where the pouch is on screen (the Story's sparks fly into it), or null when it is not there. */
    screenPoint() {
      if (!root.visible || env.shared.flying || env.current !== "flight") return null;
      const r = canvas.getBoundingClientRect();
      screen.copy(pouch.position).add(a.set(0, 0.4, 0));
      g.localToWorld(screen).project(world.camera);
      return { x: ((screen.x + 1) / 2) * r.width, y: ((1 - screen.y) / 2) * r.height };
    },
    /** A spark arrived: the elastic glows a little more gold. */
    spark() {
      st.magic++;
      env.sfx("ding");
    },
    /** Everything back: no pull, the sleigh and the reindeer as the hall had them. */
    reset() {
      st.armed = st.held = st.busy = st.hopping = st.key = false;
      st.drag = null;
      st.stretch = st.target = st.side = st.strain = st.magic = st.tense = 0;
      st.free = null;
      restore();
      root.visible = false;
      canvas.style.cursor = "";
    },
    hide() {
      root.visible = false;
    },
    update(dt, t) {
      st.t = t;
      if (env.current !== "flight") {
        if (root.visible) root.visible = false;
        return;
      }
      // Comète stands where the right post goes: she steps back while the slingshot is up
      if (root.visible && S.host) S.host.group.position.lerp(HOST_ASIDE, Math.min(1, dt * 3));
      spring(dt);
      if (env.shared.flying) {
        if (st.free && root.visible) drawElastic(t);
        return;
      }
      const pulling = Boolean(st.drag) || st.key;
      if (st.key) st.target = Math.min(1.15, st.target + dt / (KEY_MS / 1000));
      const before = st.stretch;
      if (!st.busy) {
        const want = pulling ? Math.min(st.max, st.target) : st.held ? st.stretch : 0;
        st.stretch += (want - st.stretch) * (1 - Math.exp(-dt * (pulling ? 16 : 10)));
        if (Math.abs(st.stretch - want) < 0.001) st.stretch = want;
        // past the limit, however hard they pull: it shakes and creaks
        const over = pulling && st.target > st.max + 0.03;
        st.strain += ((over ? 1 : 0) - st.strain) * Math.min(1, dt * 8);
        if (over && Math.random() < dt * 6) sfx("tick");
        if (!pulling && !st.held) st.side *= Math.exp(-dt * 6);
      }
      // a creak at each notch, the notches closer and closer near full: by hand and when it
      // stretches by itself
      const notch = Math.floor(st.stretch * 10 + tension(st.stretch) * 14);
      if (notch > st.notch && st.stretch > before) sfx("tick");
      st.notch = notch;
      // the tension: full while it is being stretched, a soft hum while it is only held
      const stretching = pulling || (st.busy && !st.hopping);
      const tenseTo = tension(st.stretch) * (stretching ? 1 : st.held ? 0.2 : 0);
      st.tense += (tenseTo - st.tense) * Math.min(1, dt * (tenseTo > st.tense ? 20 : 10));
      if (st.stretch > 0.001 || st.busy || pulling || st.held) st.moved = true;
      if (st.moved && !st.hopping) pose(dt, t);
      drawElastic(t);
      // the hint: the chevrons pulse while nobody pulls
      hint.visible = st.armed && !pulling && st.stretch < 0.05;
      if (hint.visible) chevrons.forEach((c, i) => (c.material.opacity = 0.35 + 0.5 * Math.max(0, Math.sin(t * 4 - i * 0.9))));
      if (st.armed || st.held || pulling) hud.setGauge(st.stretch / full());
    },
  };
}
