// Shared helpers for the scenes: moving things along arcs, walking the duck, highlighting.

import * as THREE from "three";
import { ease } from "./tasks.js";
import { glowSprite } from "./props.js";

const tmp = new THREE.Vector3();

// Moves `obj` (in its parent's frame) to `to` along a parabola `h` high.
export function arc(task, obj, to, h = 1, ms = 600, easing = ease.inOut, spin = null) {
  const from = obj.position.clone();
  const target = to.clone ? to.clone() : new THREE.Vector3(...to);
  const r0 = obj.rotation.clone();
  return task.tween(
    ms,
    (k, raw) => {
      obj.position.lerpVectors(from, target, k);
      obj.position.y += Math.sin(Math.PI * k) * h;
      if (spin) {
        obj.rotation.x = r0.x + spin[0] * raw;
        obj.rotation.y = r0.y + spin[1] * raw;
        obj.rotation.z = r0.z + spin[2] * raw;
      }
    },
    easing,
  );
}

// Same, towards a moving target (a function returning a Vector3 in the parent's frame).
export function arcTo(task, obj, target, h = 1, ms = 600, easing = ease.inOut) {
  const from = obj.position.clone();
  return task.tween(
    ms,
    (k) => {
      obj.position.lerpVectors(from, target(tmp), k);
      obj.position.y += Math.sin(Math.PI * k) * h;
    },
    easing,
  );
}

export function scaleTo(task, obj, s, ms = 300, easing = ease.outBack) {
  const from = obj.scale.clone();
  const to = typeof s === "number" ? new THREE.Vector3(s, s, s) : s;
  return task.tween(ms, (k) => obj.scale.lerpVectors(from, to, k), easing);
}

export function turnTo(task, obj, yaw, ms = 250) {
  const from = obj.rotation.y;
  let d = yaw - from;
  d = Math.atan2(Math.sin(d), Math.cos(d));
  return task.tween(ms, (k) => (obj.rotation.y = from + d * k));
}

// Walks the duck to (x, z) of its parent's frame, facing the way, then faces `faceYaw` if given.
export async function walk(task, duck, x, z, faceYaw = null, speed = 2.6) {
  const g = duck.group;
  const from = g.position.clone();
  const to = new THREE.Vector3(x, 0, z);
  const dist = from.distanceTo(to);
  if (dist > 0.05) {
    duck.play("walk");
    await turnTo(task, g, Math.atan2(to.x - from.x, to.z - from.z), 200);
    await task.tween((dist / speed) * 1000, (k) => g.position.lerpVectors(from, to, k), ease.linear);
  }
  if (faceYaw != null) await turnTo(task, g, faceYaw, 250);
  duck.play("idle");
}

// Highlight driver for a pickable object: hint (pulse and glow), ok (bounce), bad (wobble).
export function pulser(obj, color = "#fff6b0", glowSize = 3, glowY = 1) {
  const base = obj.scale.clone();
  const baseRot = obj.rotation.z;
  const glow = glowSprite(color, glowSize, 0);
  glow.position.set(0, glowY, 0.2);
  obj.add(glow);
  let kind = null, t = 0;
  return {
    trigger(k) {
      kind = k;
      t = 0;
    },
    stop() {
      kind = null;
      obj.scale.copy(base);
      obj.rotation.z = baseRot;
      glow.material.opacity = 0;
    },
    update(dt) {
      if (!kind) return;
      t += dt;
      const dur = kind === "hint" ? 3.2 : 0.6;
      if (t >= dur) return this.stop();
      if (kind === "hint") {
        const s = 1 + Math.abs(Math.sin(t * 5)) * 0.1;
        obj.scale.set(base.x * s, base.y * s, base.z * s);
        glow.material.opacity = 0.55 + Math.sin(t * 10) * 0.3;
      } else if (kind === "ok") {
        const s = 1 + Math.sin((t / dur) * Math.PI) * 0.18;
        obj.scale.set(base.x * s, base.y * (2 - s * 0.95), base.z * s);
        glow.material.opacity = Math.sin((t / dur) * Math.PI) * 0.8;
      } else {
        obj.rotation.z = baseRot + Math.sin(t * 40) * 0.12 * (1 - t / dur);
      }
    },
  };
}

// Removes an object from its parent and frees nothing shared (geometries/materials are cached).
export function drop(obj) {
  obj?.parent?.remove(obj);
}
