// One camera path through the whole factory: outside in the snow, through the door, past the
// workshops, the sleigh bay, out through the lid to the sky, and back down to the front for the
// finale. The path is a loop (finale → outside), and a ride takes the shorter way round.

import * as THREE from "three";
import { ease } from "./tasks.js";

const V = (x, y, z) => new THREE.Vector3(x, y, z);

// A stage: a group placed at `center` and turned by `yaw` (degrees), so that its local +z faces
// the camera and its local +x is screen right. `cam` and `look` are in that local frame.
export function makeStage(parent, id, center, yaw, cam = [0, 5.4, 11.5], look = [0, 2.2, -1]) {
  const g = new THREE.Group();
  g.name = `stage:${id}`;
  g.position.set(...center);
  g.rotation.y = THREE.MathUtils.degToRad(yaw);
  parent.add(g);
  g.updateMatrixWorld(true);
  return {
    group: g,
    cam: { pos: g.localToWorld(V(...cam)), look: g.localToWorld(V(...look)) },
    world: (x, y, z) => g.localToWorld(V(x, y, z)),
  };
}

export function createRail(nodes) {
  // nodes: [{ id?, pos, look }], a loop
  const N = nodes.length;
  const indexOf = (id) => nodes.findIndex((n) => n.id === id);
  let at = 0;

  function route(from, to) {
    const fwd = (to - from + N) % N;
    const back = (from - to + N) % N;
    const out = [];
    if (fwd <= back) for (let i = 1; i <= fwd; i++) out.push((from + i) % N);
    else for (let i = 1; i <= back; i++) out.push((from - i + N) % N);
    return out;
  }

  // Rides the camera to node `id`. `extra` points (pos/look pairs) are inserted first; `minMs`: the
  // shortest ride.
  async function ride(task, world, id, extra = [], minMs = 2000) {
    const to = indexOf(id);
    if (to < 0) return;
    const cam = world.camera;
    const idx = route(at, to);
    const pts = [{ pos: cam.position.clone(), look: world.look.clone() }, ...extra, ...idx.map((i) => nodes[i])];
    const last = nodes[to];
    const dist = pts.reduce((s, p, i) => (i ? s + p.pos.distanceTo(pts[i - 1].pos) : 0), 0);
    if (dist < 0.5) {
      at = to;
      await task.tween(500, (k) => {
        cam.position.lerp(last.pos, k);
        world.look.lerp(last.look, k);
      });
      return;
    }
    const posC = new THREE.CatmullRomCurve3(pts.map((p) => p.pos), false, "centripetal");
    const lookC = new THREE.CatmullRomCurve3(pts.map((p) => p.look), false, "centripetal");
    const ms = Math.min(Math.max(4000, minMs), Math.max(minMs, dist * 70 + 900));
    const nodeAt = [null, ...extra.map(() => null), ...idx];
    const tmp = new THREE.Vector3();
    await task.tween(
      ms,
      (k) => {
        cam.position.copy(posC.getPoint(k));
        world.look.copy(lookC.getPoint(k, tmp));
        const seg = Math.floor(k * (pts.length - 1) + 1e-6);
        for (let i = 1; i <= seg && i < nodeAt.length; i++) if (nodeAt[i] != null) at = nodeAt[i];
      },
      ease.inOutCubic,
    );
    at = to;
  }

  return {
    nodes,
    indexOf,
    ride,
    get at() {
      return at;
    },
    set at(i) {
      at = i;
    },
    place(world, id) {
      const i = indexOf(id);
      if (i < 0) return;
      at = i;
      world.camera.position.copy(nodes[i].pos);
      world.look.copy(nodes[i].look);
    },
  };
}
