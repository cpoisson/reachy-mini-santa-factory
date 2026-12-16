// Take-off and delivery with Santa: the children pull the sleigh back on a giant slingshot
// (web/factory/sling.js) and let go; it shoots out through the big arch of the sleigh hall and flies
// over the village (web/factory/village.js). Three lanes in the sky: the picks change lane, fat
// snow clouds and stars come along the lanes, and cottages whose chimney passes under a lane wait
// for their present. A present that misses bounces off the roof and back into the sleigh.

import * as THREE from "three";
import { mat, mesh, group, G, clamp, addFace } from "./mats.js";
import { buildHouse, buildWrappedBox, glowSprite, smokeStep } from "./props.js";
import { buildHills, buildFlightSky, LOOP } from "./village.js";
import { buildVillageTile, villageFrame, buildCrowd, TILE_KINDS } from "./village-life.js";
import { snowTexture } from "./textures.js";
import { sealGeometry } from "./seals.js";
import { ease } from "./tasks.js";
import { arc, arcTo, drop } from "./kit.js";
import { SLEIGH_HOME } from "./sleigh.js";
import { buildSling, PULL_Z } from "./sling.js";

const CRUISE = new THREE.Vector3(0, 11, -61); // sleigh, in the sleigh stage frame
// the camera stays behind and above the sleigh, looking down on it: the sleigh a little above the
// middle of the screen, the lanes running ahead of it to the hills; a cottage meeting the sleigh,
// and the present falling into its chimney, stay above the pick buttons at the bottom
const CAM_OFF = new THREE.Vector3(0, 10, 20);
const LOOK_OFF = new THREE.Vector3(0, -6, -12);
const LANE_W = 5.8; // between two lanes
const MEET_Z = -10; // a chimney meets the sleigh ahead of it: the present, thrown, lands just under it
const SPEED = 13.5; // units per second of the scrolling ground: everything comes at this speed
const FAR = 110; // things further ahead wait, hidden
const HOUSE_K = 1.0; // low enough for the present to be seen falling into the chimney
const HOUSE_CH = 1.3 * HOUSE_K; // the chimney, along x from the middle of the cottage
// in the air the team flies higher and wider ahead of the sleigh, so the camera behind sees it
function teamPos(d, i, k, t) {
  const s = i ? 1 : -1;
  d.group.position.set(s * (1.7 + 1.6 * k), k * (3.2 + Math.sin(t * 2 + i) * 0.25), -6.4 - 1.4 * k);
}

export function buildFlight(env) {
  const { world, picks } = env;
  const S = env.shared.sleigh;
  const sl = S.sl;
  const g = S.stage.group; // same frame as the sleigh
  const stage = { group: g, cam: null, world: S.stage.world };
  stage.cam = { pos: S.stage.world(0, 6.8, 11.6), look: S.stage.world(0, 2.0, -3.4) };
  const laneOf = (pickId) => {
    const i = picks.findIndex((p) => p.id === pickId);
    return i < 0 ? null : i;
  };
  const laneX = (i) => (i - (picks.length - 1) / 2) * LANE_W;

  // the air: everything comes along local z, towards the sleigh at z = 0. The land under it scrolls
  // as one: the snow's texture, and three identical tiles that carry the road, the river, the
  // cottages, the church and the firs. While the sleigh flies, the outside scene's own ground and
  // forest, which stand still, are hidden: the flight brings its own, out to the sides and into the
  // fog, so nothing on the ground rides along with the sleigh.
  const air = group(g, { p: [CRUISE.x, 0, CRUISE.z] });
  const land = group(air);
  const SNOW = { w: 440, near: 52.2, far: -340, tile: 190 / 20 }; // near: the doorway of the sleigh hall
  const groundTex = snowTexture().clone();
  groundTex.needsUpdate = true;
  groundTex.repeat.set(SNOW.w / 11.25, (SNOW.near - SNOW.far) / SNOW.tile);
  mesh(G.plane(), new THREE.MeshStandardMaterial({ map: groundTex, color: "#eef4ff", roughness: 0.95 }), { s: [SNOW.w, SNOW.near - SNOW.far, 1], r: [-Math.PI / 2, 0, 0], p: [0, 0.08, (SNOW.near + SNOW.far) / 2], parent: land, shadow: false, receive: true });
  // a tile spans its z down to z - LOOP; it goes round to the far end once it is behind the camera.
  // Three kinds of tile in turn (web/factory/village-life.js), so the loop does not show.
  const TILE0 = 45, NTILE = 3;
  const tiles = [];
  for (let t = 0; t < NTILE; t++) {
    const tile = buildVillageTile(t % TILE_KINDS, t + 1);
    tile.group.position.z = TILE0 - t * LOOP;
    land.add(tile.group);
    tiles.push(tile);
  }
  const dummy = new THREE.Object3D();
  let clock = 0; // the time of the last frame, in seconds
  const bursts = []; // fireworks to come after a delivery: { at, house, v, colors }
  const hills = buildHills(air);
  const sky = buildFlightSky();
  world.scene.add(sky.group);
  // the outside scene's own ground and forest, which reach under the flight
  const box = new THREE.Box3();
  const airZ = S.stage.world(0, 0, CRUISE.z).z;
  const outsideLand = world.scene.children.filter((o) => o.isMesh && !box.setFromObject(o).isEmpty() && box.min.z < airZ && box.max.y < 20);
  let pace = 0; // 0..1 of SPEED: the ground starts scrolling once the sleigh is out of the hall

  // snow falling through the night air, around the sleigh and down to the village
  const FLAKES = 900, FB = { x: 46, y0: -1, y1: 26, z0: -110, z1: 24 };
  const flakePos = new Float32Array(FLAKES * 3);
  for (let i = 0; i < FLAKES; i++) flakePos.set([(Math.random() - 0.5) * 2 * FB.x, FB.y0 + Math.random() * (FB.y1 - FB.y0), FB.z0 + Math.random() * (FB.z1 - FB.z0)], i * 3);
  const flakeGeo = new THREE.BufferGeometry();
  flakeGeo.setAttribute("position", new THREE.BufferAttribute(flakePos, 3));
  const flakes = new THREE.Points(flakeGeo, new THREE.PointsMaterial({ color: "#f4f8ff", size: 0.22, transparent: true, opacity: 0.85, depthWrite: false }));
  flakes.frustumCulled = false;
  air.add(flakes);
  function snowStep(dt, t) {
    const a = flakeGeo.attributes.position.array;
    const fwd = SPEED * Math.max(pace, 0.15) * 0.6 * dt; // they come at the sleigh as it flies
    for (let i = 0; i < FLAKES; i++) {
      const o = i * 3;
      a[o] += Math.sin(t * 0.7 + i) * 0.4 * dt;
      a[o + 1] -= (1.2 + (i % 5) * 0.25) * dt;
      a[o + 2] += fwd;
      if (a[o + 1] < FB.y0) a[o + 1] += FB.y1 - FB.y0;
      if (a[o + 2] > FB.z1) a[o + 2] -= FB.z1 - FB.z0;
    }
    flakeGeo.attributes.position.needsUpdate = true;
  }

  // ---- the three lanes: rows of soft lights in the sky, the sleigh's lane glows warmer ------------
  const NDOT = 16, DOT_GAP = 6;
  const laneDots = picks.map((p, i) => {
    const m = new THREE.InstancedMesh(G.sphere(8), new THREE.MeshBasicMaterial({ color: p.color, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false }), NDOT);
    m.frustumCulled = false;
    air.add(m);
    return { m, x: laneX(i) };
  });
  let dotPhase = 0;
  function layoutDots() {
    laneDots.forEach((l, li) => {
      const on = li === laneIdx;
      l.m.material.opacity = on ? 0.85 : 0.32;
      for (let i = 0; i < NDOT; i++) {
        const z = -8 - ((i * DOT_GAP + (DOT_GAP - dotPhase)) % (NDOT * DOT_GAP));
        const far = clamp((-z - 8) / (NDOT * DOT_GAP));
        dummy.position.set(l.x, CRUISE.y - 1.3, z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar((on ? 0.34 : 0.22) * (1 - far * 0.4));
        dummy.updateMatrix();
        l.m.setMatrixAt(i, dummy.matrix);
      }
      l.m.instanceMatrix.needsUpdate = true;
    });
  }

  // ---- the pools: clouds, stars, cottages ------------------------------------------------------------
  const cloudMat = mat("#ffffff", { roughness: 0.9, rim: 0.9, emissive: "#b8c8ff", emissiveIntensity: 0.25 });
  function buildCloud() {
    const c = new THREE.Group();
    const body = group(c);
    for (const [x, y, z, r] of [[0, 0, 0, 1.5], [-1.4, -0.35, 0.1, 1.05], [1.45, -0.3, 0, 1.15], [-0.6, 0.75, -0.2, 1.0], [0.75, 0.7, -0.1, 0.95], [-2.4, -0.6, 0, 0.7], [2.5, -0.55, 0, 0.75]]) mesh(G.sphere(18), cloudMat, { p: [x, y, z], s: r, parent: body, shadow: false });
    const face = group(body, { p: [0, -0.05, 1.35] });
    addFace(face, 0.95, { eyeY: 0.18, smileY: -0.2, smile: 0.38, cheeks: true }).group.position.z = -0.85;
    c.userData.body = body;
    return c;
  }
  const starGeo = sealGeometry("star", 1.6, 0.35);
  starGeo.center();
  const starMat = mat("#ffd21e", { metalness: 0.4, roughness: 0.3, emissive: "#ffb000", emissiveIntensity: 1.1 });
  function buildStar(scale = 1) {
    const s = new THREE.Group();
    const m = mesh(starGeo, starMat, { s: scale, parent: s, shadow: false });
    const glow = glowSprite("#ffd56a", 3.4 * scale, 0);
    glow.material.opacity = 0.7;
    s.add(glow);
    s.userData.spin = m;
    return s;
  }
  function buildCottage(p) {
    const h = buildHouse(p);
    h.group.scale.setScalar(HOUSE_K);
    // a beam of light in its colour, from the chimney up to the sky: seen from far
    const beamTop = (CRUISE.y + 5) / HOUSE_K;
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.9, 1, 16, 1, true), new THREE.MeshBasicMaterial({ color: p.color, transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    beam.scale.y = beamTop - 8;
    beam.position.set(1.3, 8 + (beamTop - 8) / 2, 0);
    h.group.add(beam);
    // a ring of light at the height of the sleigh, around the beam
    const ring = mesh(G.torus(0.08, Math.PI * 2, 40), new THREE.MeshBasicMaterial({ color: p.color, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }), { p: [1.3, (CRUISE.y - 1.3) / HOUSE_K, 0], s: 1.6, r: [Math.PI / 2, 0, 0], parent: h.group, shadow: false });
    h.beam = beam;
    h.ring = ring;
    // its own windows (props.js shares one material between all cottages), lit on delivery
    const winM = h.windows[0].material.clone();
    h.windows.forEach((w) => (w.material = winM));
    // the family inside, who come out to wave once their present has landed
    const fam = [{ x: -0.9, z: 2.9, s: 1.2 }, { x: 0.3, z: 3.1, s: 0.85 }, { x: 1.2, z: 2.8, s: 1.15 }].map((p, i) => ({ ...p, coat: ["#3a78c8", "#e5343a", "#2f8f5b"][i], out: 0, ph: i * 1.3 }));
    const crowd = buildCrowd(fam);
    for (const m of crowd.meshes) h.group.add(m);
    h.family = { fam, crowd, at: -1 };
    for (const p of fam) {
      p.pose = (t, q) => {
        const k = h.family.at < 0 ? 0 : clamp((t - h.family.at - q.ph * 0.15) / 0.6);
        q.s = (q.base ??= q.s) * (k > 0 ? 1 : 0.0001);
        q.z = 1.6 + k * (q.zz ??= q.z) - k * 1.6; // out of the door, onto the snow
        q.yaw = 0;
        q.armR = [k * (2.6 + Math.sin(t * 9 + q.ph) * 0.4), 0];
        q.armL = [0.3 + (k > 0.9 && q.ph > 1 ? 2.2 + Math.sin(t * 8) * 0.3 : 0), 0];
        q.y = k >= 1 ? Math.abs(Math.sin(t * 5 + q.ph)) * 0.3 : 0;
      };
    }
    crowd.update(0);
    h.sky = h.group.getObjectByName("sky-seal") ?? new THREE.Object3D();
    h.pick = p;
    return h;
  }
  const pools = { cloud: [], star: [], house: new Map() };
  const take = (kind, laneI) => {
    if (kind === "house") {
      const p = picks[laneI];
      const list = pools.house.get(p.id) ?? [];
      pools.house.set(p.id, list);
      const h = list.pop() ?? buildCottage(p);
      h.windows[0].material.emissiveIntensity = 0;
      h.family.at = -1;
      return { obj: h.group, house: h };
    }
    const obj = pools[kind].pop() ?? (kind === "cloud" ? buildCloud() : buildStar());
    return { obj };
  };
  function release(o) {
    if (o.obj.parent) o.obj.parent.remove(o.obj);
    o.obj.scale.setScalar(1);
    o.obj.rotation.set(0, 0, 0);
    if (o.kind === "house") pools.house.get(o.house.pick.id)?.push(o.house);
    else pools[o.kind].push(o.obj);
  }
  // every live thing: { kind, lane, obj, house, at (ms, when it meets the sleigh), held, gone }
  const live = new Set();
  const now = () => performance.now();
  // where it is along z for its meeting time: at the speed of the ground
  const zAt = (o, ms) => (o.kind === "house" ? MEET_Z : 0) - SPEED * ((o.at - ms) / 1000);

  // ---- the string of stars behind the sleigh ---------------------------------------------------------
  const TRAIL_MAX = 12;
  const trail = []; // star groups
  const hist = []; // the sleigh's x, a little back in time
  const trailStar = () => {
    const s = buildStar(0.6);
    s.children[1].scale.setScalar(1.4);
    return s;
  };

  let airborne = false;
  let flying = false;
  const sling = buildSling(env);
  let laneIdx = 1, laneFrom = 1, laneT = 1, sleighX = 0;
  const drops = new Set();

  function home() {
    airborne = false;
    flying = false;
    env.shared.flying = false;
    sl.group.position.copy(SLEIGH_HOME);
    sl.group.rotation.set(0, 0, 0);
    sl.tilt.rotation.set(0, 0, 0);
    S.doors?.shut(); // the launch doors are shut again for the next take-off
    laneIdx = laneFrom = 1;
    laneT = 1;
    sleighX = 0;
  }

  function sleighWorld(v = new THREE.Vector3()) {
    return v.copy(sl.group.position).applyMatrix4(g.matrixWorld);
  }
  function setCruiseCamera() {
    const c = CRUISE.clone();
    world.camera.position.copy(S.stage.world(c.x + CAM_OFF.x, c.y + CAM_OFF.y, c.z + CAM_OFF.z));
    world.look.copy(S.stage.world(c.x + LOOK_OFF.x, c.y + LOOK_OFF.y, c.z + LOOK_OFF.z));
  }

  // the elastic lets go: the sleigh shoots out through the big stone arch of the sleigh hall from
  // where it was pulled, low over the snowy yard, then up over the village to the cruise; the
  // camera follows close behind through the arch, then rises
  async function takeoff(task) {
    if (airborne) return;
    S.setHarness(true);
    S.santa.group.visible = true;
    if (S.crane) S.crane.visible = false;
    const pulled = sling.stretch;
    const start = sl.group.position.clone();
    const braced = S.deer.map((d) => d.group.position.clone());
    flying = true;
    env.shared.flying = true;
    const cam = world.camera;
    const c0 = cam.position.clone(), l0 = world.look.clone();
    task.finally(() => {
      airborne = true;
      flying = true;
      env.shared.flying = true;
      sl.group.position.copy(CRUISE);
      sl.group.rotation.set(0, 0, 0);
      S.deer.forEach((d, i) => {
        d.group.rotation.set(0, Math.PI, 0);
        d.legs.forEach((l) => (l.rotation.x = 0));
        teamPos(d, i, 1, 0);
      });
      S.aimReins();
      setCruiseCamera();
      pace = 1;
    });
    pace = 0;
    S.doors?.openNow(); // open since the slingshot was set up; never waited for
    board();
    sling.snap(-20 - 30 * pulled);
    env.sfx("whoosh");
    env.sfx("bells");
    const path = new THREE.CatmullRomCurve3([
      start,
      new THREE.Vector3(0, 0.3, -5),
      new THREE.Vector3(0, 1.2, -11),
      new THREE.Vector3(0, 2.8, -19),
      new THREE.Vector3(0, 5.2, -29),
      new THREE.Vector3(0, 8.8, -41),
      CRUISE.clone(),
    ]);
    // low and close behind through the arch, then up and back to the cruise view
    const chaseNear = new THREE.Vector3(0, 2.4, 8.5), lookNear = new THREE.Vector3(0, 1.2, -10);
    const w = new THREE.Vector3(), off = new THREE.Vector3(), lo = new THREE.Vector3(), desired = new THREE.Vector3(), lookD = new THREE.Vector3();
    // the elastic gives all its speed at once: fast out of the hall, slowing down to the cruise. The
    // ground stands still while the sleigh rushes out; once it is out, the ground takes over as the
    // sleigh slows down: the land always passes at least at SPEED
    const RISE_MS = 4200;
    const launch = (k) => 1 - (1 - k) ** 2.2;
    const zOf = (r) => path.getPoint(launch(clamp(r))).z;
    await task.tween(RISE_MS, (k, raw) => {
      const v = ((zOf(raw - 0.005) - zOf(raw + 0.005)) / 0.01) * (1000 / RISE_MS);
      pace = raw < 0.35 ? 0 : clamp(1 - v / SPEED);
      sl.group.position.copy(path.getPoint(k));
      sl.group.rotation.set(Math.sin(clamp((raw - 0.25) / 0.75) * Math.PI) * 0.22, 0, 0);
      // the reins go slack as the sleigh catches the team up, then the team spreads out in the air
      const catchUp = ease.out(clamp(raw / 0.12));
      const spread = clamp((k - 0.3) / 0.5);
      S.deer.forEach((d, i) => {
        d.group.rotation.set(0.26 * pulled * (1 - catchUp), Math.PI, 0);
        d.legs.forEach((l, j) => (l.rotation.x = Math.sin(raw * 40 + j * 1.6 + i) * 0.5));
        teamPos(d, i, spread, 0);
        if (catchUp < 1) d.group.position.lerpVectors(braced[i].clone().setZ(braced[i].z - (sl.group.position.z - start.z)), d.group.position, catchUp);
      });
      S.aimReins();
      sleighWorld(w);
      const rise = ease.inOut(clamp((k - 0.45) / 0.55));
      off.copy(chaseNear).lerp(CAM_OFF, rise);
      lo.copy(lookNear).lerp(LOOK_OFF, rise);
      desired.copy(w).add(off);
      lookD.copy(w).add(lo);
      const b = ease.inOut(Math.min(1, raw / 0.18));
      cam.position.copy(c0).lerp(desired, b);
      world.look.copy(l0).lerp(lookD, b);
    }, launch);
    env.sfx("bells");
    airborne = true;
  }

  // Micro Duck hops aboard, on the back of the sleigh, facing us, his scarf in the wind
  const ABOARD = new THREE.Vector3(0.95, 1.6, 1.05);
  // once aboard he stays seated, from the hall to the sky: no gag and no walk takes him off
  const aboard = () => env.duck?.group.parent === sl.tilt && env.duck.group.visible;
  function seat(duck) {
    const d = duck.group;
    if (d.parent !== sl.tilt) sl.tilt.attach(d);
    d.position.copy(ABOARD);
    d.rotation.set(0, 0, 0);
    d.scale.setScalar(0.8);
    duck.play("ride");
  }
  function board() {
    const duck = env.duck;
    const d = duck?.group;
    if (!d || !d.visible || d.parent !== g) return;
    env.tasks.abort("duck:home"); // on his way to his spot, he hops aboard from where he is
    env.tasks.run("flight:board", async (t) => {
      t.finally(() => seat(duck));
      duck.play("jump");
      sl.tilt.attach(d);
      await arc(t, d, ABOARD, 2, 700, ease.inOut);
      d.scale.setScalar(0.8);
    });
  }

  // ---- the slingshot -------------------------------------------------------------------------
  // The sky, the hills, the snow and the village appear only at the take-off; nothing of their
  // first frame is left for the frame of the release (#183). The village's bounding spheres (a tile
  // is millions of vertices) are sized now, with the scene. When the slingshot is armed, the
  // shaders are compiled, then the parts are drawn once off screen, one per frame, which uploads
  // their geometry and textures. Both into a render target, as each frame draws the scene
  // (web/factory/post.js): a shader built for the screen is another shader.
  const warmParts = [[sky.group, hills, flakes, ...laneDots.map((l) => l.m)], ...tiles.map((t) => [land, t.group])];
  const warmShown = [...new Set(warmParts.flat())];
  for (const tile of tiles) {
    tile.group.traverse((m) => {
      if (m.frustumCulled && m.geometry && !m.isInstancedMesh && !m.geometry.boundingSphere) m.geometry.computeBoundingSphere();
    });
  }
  let warmed = false;
  let warmQueue = [];
  let warmTarget = null;
  function warmDraw(part) {
    const r = world.renderer;
    const was = warmShown.map((o) => o.visible);
    const culled = [];
    warmShown.forEach((o) => (o.visible = part.includes(o)));
    for (const o of part) {
      o.traverseVisible((m) => {
        if (!m.frustumCulled) return;
        m.frustumCulled = false; // drawn wherever the camera looks now
        culled.push(m);
      });
    }
    const prev = r.getRenderTarget();
    try {
      r.setRenderTarget(warmTarget);
      r.render(world.scene, world.camera);
    } catch {} finally {
      r.setRenderTarget(prev);
      culled.forEach((m) => (m.frustumCulled = true));
      warmShown.forEach((o, i) => (o.visible = was[i]));
    }
  }
  function prewarm() {
    const r = world.renderer;
    if (warmed || !r?.compileAsync || !r.setRenderTarget) return;
    warmed = true;
    warmTarget?.dispose();
    warmTarget = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
    const was = warmShown.map((o) => o.visible);
    warmShown.forEach((o) => (o.visible = true));
    const prev = r.getRenderTarget();
    let compiled = Promise.resolve();
    try {
      r.setRenderTarget(warmTarget);
      compiled = r.compileAsync(world.scene, world.camera); // walks the scene before it returns
    } catch {} finally {
      r.setRenderTarget(prev);
      warmShown.forEach((o, i) => (o.visible = was[i]));
    }
    Promise.resolve(compiled).catch(() => {}).then(() => (warmQueue = [...warmParts]));
  }
  // one part per frame, while the slingshot is up and nothing flies yet
  function warmStep() {
    if (!warmQueue.length) return;
    const stop = flying || airborne || env.current !== "flight";
    if (stop) {
      warmQueue = [];
      warmed = false; // cut short: the next slingshot warms the rest
    } else warmDraw(warmQueue.shift());
    if (!warmQueue.length) {
      warmTarget?.dispose();
      warmTarget = null;
    }
  }
  // `{ max, need }` lets the children pull (Micro Duck hops aboard first); null: no more pulls
  function flightSling(state) {
    if (airborne || flying) return;
    if (state) {
      prewarm();
      S.setHarness(true);
      S.santa.group.visible = true;
      S.doors?.slideOpen(); // the doors are open before the pull: the night shows through the arch
      board();
    }
    sling.set(state ?? null);
  }
  const flightHop = (task, power) => (airborne ? undefined : sling.hop(task, power));
  const flightStretch = (task, ratio) => (airborne ? undefined : sling.stretchTo(task, ratio));
  const pullSling = (task, power) => (airborne ? Promise.resolve(0) : sling.pull(task, power));

  // ---- the lanes -------------------------------------------------------------------------------
  async function flightLane(task, pickId) {
    const i = laneOf(String(pickId));
    if (i == null || i === laneIdx) return;
    laneFrom = laneIdx;
    const x0 = sleighX;
    laneIdx = i;
    const x1 = laneX(i);
    const dir = Math.sign(x1 - x0);
    env.sfx("whoosh");
    task.finally(() => {
      sleighX = x1;
      laneT = 1;
    });
    laneT = 0;
    await task.tween(250, (k, raw) => {
      sleighX = x0 + (x1 - x0) * k;
      laneT = raw;
      sl.tilt.rotation.z = -dir * Math.sin(raw * Math.PI) * 0.32;
    }, ease.inOut);
    sl.tilt.rotation.z = 0;
  }

  // something comes along a lane and meets the sleigh after etaMs
  async function flightSpawn(task, kind, pickId, etaMs) {
    const k = ["cloud", "star", "house"].includes(kind) ? kind : null;
    const lane = laneOf(String(pickId));
    const eta = Math.max(0, Number(etaMs) || 0);
    if (!k || lane == null) return task.wait(eta);
    const t = take(k, lane);
    const o = { kind: k, lane, obj: t.obj, house: t.house, at: now() + eta, held: false, gone: false, hit: false };
    o.obj.visible = false;
    air.add(o.obj);
    live.add(o);
    place(o, now());
    await task.wait(eta);
  }

  function place(o, ms) {
    if (o.held) return;
    const z = zAt(o, ms);
    const x = laneX(o.lane);
    const d = -z; // how far ahead
    o.obj.visible = d < FAR;
    const appear = clamp((FAR - d) / 14); // it grows in at the far end
    if (o.kind === "house") {
      // the cottages of the side lanes stand outside their lane, the left one mirrored
      const side = o.lane < (picks.length - 1) / 2 ? -1 : 1;
      o.obj.position.set(x + side * HOUSE_CH, 0, z);
      o.obj.scale.setScalar(HOUSE_K * Math.max(0.001, ease.out(appear)));
      o.obj.scale.x *= -side;
      // the beam and its ring fade as the chimney comes under the sleigh
      const near = clamp((MEET_Z - z) / 8);
      o.house.beam.material.opacity = 0.28 * near;
      o.house.ring.material.opacity = 0.9 * near;
      o.house.beam.visible = o.house.ring.visible = o.house.sky.visible = near > 0.01;
    } else {
      const y = CRUISE.y + (o.kind === "cloud" ? 0.9 : 1.0);
      o.obj.position.set(x, y, z);
      // passed things shrink away behind the sleigh
      const past = clamp(z / 10);
      o.obj.scale.setScalar(Math.max(0.001, ease.outBack(appear) * (1 - past)));
    }
  }

  // the one in that lane that meets the sleigh about now
  function meeting(kind, lane) {
    let best = null, bd = Infinity;
    const t = now();
    for (const o of live) {
      if (o.hit || o.held || o.lane !== lane || (kind && o.kind !== kind)) continue;
      const d = Math.abs(o.at - t);
      if (d < bd && d < 1500) {
        bd = d;
        best = o;
      }
    }
    return best;
  }

  const hat = () => S.santa.group.getObjectByName("santa-hat");
  async function flightHit(task, kind, pickId) {
    const lane = laneOf(String(pickId)) ?? laneIdx;
    const sw = sleighWorld();
    if (kind === "star") {
      const o = meeting("star", lane);
      const from = o ? o.obj.getWorldPosition(new THREE.Vector3()) : sw.clone().add(new THREE.Vector3(0, 1.2, -1));
      if (o) {
        o.hit = true;
        live.delete(o);
        release(o);
      }
      env.sfx("ding");
      // it flies into the string of stars behind the sleigh
      const s = trailStar();
      g.add(s);
      s.position.copy(g.worldToLocal(from.clone()));
      trail.unshift(s);
      if (trail.length > TRAIL_MAX) {
        const old = trail.pop();
        drop(old);
      }
      s.userData.join = 0;
      await task.wait(350);
      return;
    }
    if (kind === "cloud") {
      const o = meeting("cloud", lane);
      if (o) {
        o.hit = true;
        o.held = true;
      }
      env.sfx("puff");
      env.sfx("boing");
      const at = sw.clone().add(new THREE.Vector3(0, 1.6, -0.6));
      env.fx.puff(at, { count: 16, size: 0.7, rise: 1.0, spread: 3.2, life: 1.2, color: "#ffffff" });
      const h = hat();
      const h0 = h ? { z: h.rotation.z, x: h.position.x } : null;
      task.finally(() => {
        if (h) {
          h.rotation.z = h0.z;
          h.position.x = h0.x;
        }
        sl.tilt.position.set(0, 0, 0);
        if (o) {
          live.delete(o);
          release(o);
        }
      });
      if (env.duck?.group.parent === sl.tilt) env.duck.play("wiggle");
      // the cloud bursts into snow; the sleigh shakes it off; Santa's hat ends askew, then back
      const cs = o ? o.obj.scale.x : 1;
      await task.tween(1300, (k, raw) => {
        if (o) {
          o.obj.scale.setScalar(Math.max(0.001, cs * (1 + raw * 0.8) * (1 - ease.in(raw))));
          o.obj.position.z = zAt(o, now());
        }
        const shake = raw > 0.35 && raw < 0.8 ? Math.sin(raw * 90) * 0.12 * Math.sin(((raw - 0.35) / 0.45) * Math.PI) : 0;
        sl.tilt.position.x = shake;
        if (h) {
          const ask = raw < 0.15 ? ease.outBack(raw / 0.15) : raw < 0.7 ? 1 : 1 - ease.inOut((raw - 0.7) / 0.3);
          h.rotation.z = h0.z + ask * 0.7;
          h.position.x = h0.x + ask * 0.12;
        }
        if (raw > 0.4 && raw < 0.42) env.fx.puff(sleighWorld().add(new THREE.Vector3(0, 0.8, 0)), { count: 10, size: 0.35, rise: -0.6, spread: 3, life: 0.9, color: "#ffffff" });
      }, ease.linear);
      return;
    }
    // a miss: it just goes by
    const o = meeting(null, lane);
    if (o) o.hit = true;
    await task.wait(300);
  }

  // a present falls from the sleigh: into the chimney under it, or onto a roof
  function houseUnder(anyLane = false) {
    let best = null, bd = Infinity;
    for (const o of live) {
      if (o.kind !== "house" || (!anyLane && o.lane !== laneIdx) || o.held) continue;
      const z = o.obj.position.z;
      if (z < MEET_Z - 9 || z > MEET_Z + 9) continue;
      const d = Math.abs(z - MEET_Z);
      if (d < bd) {
        bd = d;
        best = o;
      }
    }
    return best;
  }
  const heart = (t) => new THREE.Vector2(16 * Math.sin(t) ** 3, 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
  async function flightDrop(task, ok) {
    const p = picks[laneIdx] ?? picks[0];
    const present = buildWrappedBox(p, 0.9);
    present.position.copy(sl.group.position).add(new THREE.Vector3(0, 1.0, 0.6));
    g.add(present);
    drops.add(present);
    const o = ok ? houseUnder() : houseUnder(true);
    task.finally(() => {
      drops.delete(present);
      drop(present);
    });
    env.sfx("whoosh");
    const tmp = new THREE.Vector3();
    const inv = new THREE.Matrix4();
    const toG = (v) => v.applyMatrix4(inv.copy(g.matrixWorld).invert());
    if (o && ok) {
      const house = o.house;
      const top = (v) => toG(house.chimney.localToWorld(v.set(0, 3.2, 0)));
      await arcTo(task, present, top, 1.0, 500, ease.in);
      await task.tween(180, (k) => {
        top(tmp);
        present.position.copy(tmp).setY(tmp.y - k * 1.6);
        present.scale.setScalar(Math.max(0.001, 1 - k * 0.7));
      });
      drops.delete(present);
      drop(present);
      env.sfx("ding");
      env.sfx("tada");
      house.windows[0].material.emissiveIntensity = 1.8;
      house.family.at = clock;
      const c = house.chimney.localToWorld(new THREE.Vector3(0, 3, 0));
      // fireworks over the village, in the colour of the house, gold and white
      // to the sides of the sleigh, so that it never hides them
      for (const [i, dx, dy] of [[0, -11, 9], [1, 11, 12], [2, -7, 16], [3, 8, 17]]) bursts.push({ at: clock + 0.1 + i * 0.32, house, v: new THREE.Vector3(dx, dy, -12 - i * 3), colors: [p.color, "#ffd21e", "#ffffff"] });
      // a heart of smoke rises over the cottage, beside the sleigh (right above it, the sleigh would hide it)
      const side = o.lane < (picks.length - 1) / 2 ? -1 : 1;
      const center = c.clone().add(new THREE.Vector3(side * 2.8, 1.4, 0));
      for (let i = 0; i < 22; i++) {
        const v = heart((i / 22) * Math.PI * 2).multiplyScalar(0.11);
        env.fx.puff(center.clone().add(new THREE.Vector3(v.x, v.y, 0)), { count: 1, size: 0.55, rise: 1.4, spread: 0.05, life: 2.2, color: "#ffe4ee" });
      }
      await task.wait(500);
      return;
    }
    // a miss, a funny moment: the present bounces off the roof (or off a puff of snow), turns a
    // somersault and flies back into the sleigh, where Micro Duck catches it
    const seat = (v) => v.copy(sl.group.position).add(new THREE.Vector3(0.3, 1.2, 0.8));
    if (o) {
      const house = o.house;
      const roof = (v) => toG(house.group.localToWorld(v.set(-1.0, 4.6, 0.6)));
      await arcTo(task, present, roof, 1.0, 480, ease.in);
      env.sfx("boing");
      env.fx.puff(house.group.localToWorld(new THREE.Vector3(-1.0, 4.6, 0.6)), { count: 8, size: 0.45, rise: 0.6, spread: 1.0, color: "#ffffff" });
      await task.tween(160, (k) => present.scale.set(1 + k * 0.3, 1 - k * 0.35, 1 + k * 0.3));
      present.scale.setScalar(1);
    } else {
      const fall = present.position.clone().add(new THREE.Vector3(0, -5, -2));
      await arc(task, present, fall, 0.4, 450, ease.in);
      env.sfx("boing");
      env.fx.puff(present.getWorldPosition(new THREE.Vector3()), { count: 8, size: 0.45, rise: 0.6, spread: 1.0, color: "#ffffff" });
    }
    const r0 = present.rotation.x;
    const from = present.position.clone();
    const to = new THREE.Vector3();
    await task.tween(800, (k) => {
      seat(to);
      present.position.lerpVectors(from, to, k);
      present.position.y += Math.sin(Math.PI * k) * 4.5;
      present.rotation.x = r0 + k * Math.PI * 2;
    }, ease.inOut);
    env.sfx("pop");
    if (aboard()) env.duck.play("wiggle");
    await task.tween(200, (k) => present.scale.setScalar(Math.max(0.001, 1 - k)));
    await task.wait(150);
    // back in the bay: the next house is ready for it
  }

  // ---- the duck rides along --------------------------------------------------------------------
  const duckSpot = { x: -5.7, z: 1.5, yaw: 0.6 }; // on the open floor, clear of the left post and of the pulled elastic
  async function ride(task, duck) {
    const d = duck.group;
    env.sfx("quack");
    task.finally(() => seat(duck));
    if (!aboard()) {
      duck.play("jump");
      sl.tilt.attach(d);
      await arc(task, d, ABOARD, 2, 800, ease.inOut);
    }
    seat(duck); // seated already, he stays there: the ride waves a wing, his scarf in the wind
    await task.wait(1200);
    return "stay";
  }

  // ---- story gag: Micro Duck quacks and his spark flies into the magic gauge ------------------
  async function spark(task, duck) {
    if (!duck.group.visible) return;
    duck.play("quack");
    env.sfx("quack");
    await task.wait(300);
    const from = duck.head.getWorldPosition(new THREE.Vector3());
    const p = from.clone().project(world.camera);
    const box = world.renderer.domElement.getBoundingClientRect();
    env.sfx("whoosh");
    const to = sling.screenPoint();
    env.hud.spark(((p.x + 1) / 2) * box.width, ((1 - p.y) / 2) * box.height, 900, to);
    await task.wait(900);
    if (to) sling.spark();
    env.sfx("ding");
    await task.wait(400);
  }

  function clearLive() {
    for (const o of live) release(o);
    live.clear();
    for (const s of trail) drop(s);
    trail.length = 0;
    for (const p of drops) drop(p);
    drops.clear();
    const h = hat();
    if (h) h.rotation.z = 0;
  }

  // the camera of the hall eases back and up as the elastic stretches, so the pulled sleigh stays
  // in the frame (not during a ride or another camera move)
  const camBase = { pos: stage.cam.pos.clone(), look: stage.cam.look.clone() };
  const camGoal = { pos: new THREE.Vector3(), look: new THREE.Vector3() };
  let camK = 0;
  const camBusy = () => [...env.tasks.live].some((t) => t.tag === "ride" || t.tag === "cam:back" || t.tag === "scene:flight:takeoff");
  function slingCamera(dt) {
    const want = sling.stretch;
    if (camBusy()) {
      camK = want;
      return;
    }
    if (Math.abs(want - camK) < 0.001 && camK === 0 && sling.tense < 0.001) return;
    camK += (want - camK) * Math.min(1, dt * 3);
    camGoal.pos.copy(camBase.pos).add(S.stage.world(0, 1.4 * camK, PULL_Z * 0.55 * camK).sub(S.stage.world(0, 0, 0)));
    camGoal.look.copy(camBase.look).add(S.stage.world(0, 0.2 * camK, PULL_Z * 0.6 * camK).sub(S.stage.world(0, 0, 0)));
    camGoal.pos.lerp(camGoal.look, 0.1 * sling.tense); // the tension: it pushes in a little
    world.camera.position.lerp(camGoal.pos, Math.min(1, dt * 4));
    world.look.lerp(camGoal.look, Math.min(1, dt * 4));
  }

  const tv = new THREE.Vector3();
  return {
    id: "flight",
    stage,
    host: S.santa,
    duckSpot,
    pickables: [],
    highlight() {},
    clear() {
      clearLive();
      if (!airborne && !flying) sling.reset();
      sl.tilt.position.set(0, 0, 0);
      sl.tilt.rotation.z = 0;
    },
    enter() {
      S.setHarness(true);
      S.santa.group.visible = true;
      if (S.crane) S.crane.visible = false;
      S.loadBay?.(); // played alone, a full load; after the sleigh's game, the presents packed
      if (!airborne) home(); // from the sky, the factory's cut brings it back (leave, then enter)
    },
    leave() {
      clearLive();
      sling.reset();
      home();
      S.santa.group.visible = false;
    },
    get airborne() {
      return airborne;
    },
    aboard,
    update(dt, t) {
      clock = t;
      S.doors?.update();
      for (let i = bursts.length - 1; i >= 0; i--) {
        const b = bursts[i];
        if (t < b.at) continue;
        bursts.splice(i, 1);
        if (!airborne) continue;
        env.sfx("firework");
      }
      sky.group.visible = hills.visible = flying;
      for (const l of laneDots) l.m.visible = airborne;
      if (flying) sky.update(t, world.camera);
      // the sleigh's own land while it flies, the outside scene's otherwise
      const over = flying && g.visible;
      land.visible = over;
      for (const o of outsideLand) o.visible = !over;
      flakes.visible = flying;
      if (flying) {
        snowStep(dt, t);
        const step = SPEED * pace * dt;
        groundTex.offset.y += step / SNOW.tile;
        const cam = world.camera;
        villageFrame(t, world.renderer.domElement.height / (2 * Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2)));
        for (const tl of tiles) {
          const tg = tl.group;
          tg.position.z += step;
          if (tg.position.z > TILE0 + LOOP) tg.position.z -= NTILE * LOOP;
          tg.visible = tg.position.z > -240 && tg.position.z - LOOP < 40; // further, all in the fog; nearer, all behind the camera
          if (tg.visible) tl.update(dt, t);
        }
      }
      if (airborne) {
        dotPhase = (dotPhase + SPEED * dt) % DOT_GAP;
        layoutDots();
        // what comes along the lanes
        const ms = now();
        for (const o of live) {
          if (!o.held) place(o, ms);
          if (o.kind === "star") {
            o.obj.userData.spin.rotation.y = t * 2.5;
            o.obj.position.y += Math.sin(t * 3 + o.lane) * 0.15;
          } else if (o.kind === "cloud") o.obj.userData.body.rotation.z = Math.sin(t * 1.4 + o.lane) * 0.06;
          else {
            smokeStep(o.house.smoke, dt);
            o.house.family.crowd.update(t);
          }
          if (!o.held && o.obj.position.z > 40) {
            live.delete(o);
            release(o);
          }
        }
        // the sleigh: its lane, a gentle bob
        sl.group.position.x = CRUISE.x + sleighX;
        sl.group.position.y = CRUISE.y + Math.sin(t * 1.6) * 0.3;
        sl.group.rotation.z = Math.sin(t * 0.9) * 0.04;
        S.deer.forEach((d, i) => {
          teamPos(d, i, 1, t);
          d.legs.forEach((l, j) => (l.rotation.x = Math.sin(t * 9 + j * 1.6 + i) * 0.5));
        });
        S.aimReins();
        // the string of stars follows the sleigh's path, a little late, waving
        hist.unshift(sl.group.position.x);
        if (hist.length > 90) hist.pop();
        trail.forEach((s, i) => {
          const lag = Math.min(hist.length - 1, (i + 1) * 5);
          // a shooting-star tail: from the back of the sleigh, up and out to the side, waving
          const side = (hist[lag] ?? 0) > 0.5 ? -1 : 1;
          tv.set((hist[lag] ?? sl.group.position.x) + side * (1.3 + i * 0.62), sl.group.position.y + 1.1 + i * 0.3 + Math.sin(t * 3 - i * 0.7) * 0.22, sl.group.position.z + 1.8 + i * 0.25);
          const j = (s.userData.join = Math.min(1, (s.userData.join ?? 1) + dt * 2.2));
          s.position.lerp(tv, j < 1 ? 0.18 : 0.4);
          s.userData.spin.rotation.y = t * 3 + i;
        });
      }
      sling.update(dt, t);
      warmStep();
      if (env.current === "flight" && !flying) slingCamera(dt);
    },
    methods: { takeoff, flightLane, flightSpawn, flightHit, flightDrop, flightHop, flightStretch, pullSling },
    sync: { flightSling },
    sling,
    gags: { ride, spark },
  };
}
