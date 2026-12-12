// Particles: puffs of steam or snow (one InstancedMesh). Positions are in world coordinates.

import * as THREE from "three";

export function createFx(world) {
  const { scene, onFrame } = world;
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();

  // ---- puffs ---------------------------------------------------------------------
  const NP = 160;
  const puffMesh = new THREE.InstancedMesh(
    new THREE.SphereGeometry(1, 10, 8),
    new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 1, transparent: true, opacity: 0.9 }),
    NP,
  );
  puffMesh.frustumCulled = false;
  puffMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  for (let i = 0; i < NP; i++) {
    puffMesh.setColorAt(i, col.set("#ffffff"));
    dummy.scale.setScalar(0);
    dummy.updateMatrix();
    puffMesh.setMatrixAt(i, dummy.matrix);
  }
  scene.add(puffMesh);
  const pf = Array.from({ length: NP }, () => ({ life: 0 }));
  let pfNext = 0;

  function puff(pos, o = {}) {
    const n = o.count ?? 8;
    for (let i = 0; i < n; i++) {
      const p = pf[pfNext];
      const idx = pfNext;
      pfNext = (pfNext + 1) % NP;
      const a = Math.random() * Math.PI * 2;
      const s = o.spread ?? 1;
      p.pos = new THREE.Vector3(pos.x, pos.y, pos.z);
      p.vel = new THREE.Vector3(Math.cos(a) * s * (0.5 + Math.random()), (o.rise ?? 1.5) * (0.6 + Math.random() * 0.8), Math.sin(a) * s * (0.5 + Math.random()));
      p.life = p.max = (o.life ?? 1.2) * (0.7 + Math.random() * 0.6);
      p.size = (o.size ?? 0.45) * (0.6 + Math.random() * 0.8);
      puffMesh.setColorAt(idx, col.set(o.color ?? "#ffffff"));
    }
    puffMesh.instanceColor.needsUpdate = true;
  }

  // ---- update ------------------------------------------------------------------------
  let anyPuff = false;
  onFrame((dt) => {
    let q = false;
    for (let i = 0; i < NP; i++) {
      const p = pf[i];
      if (p.life <= 0) continue;
      q = true;
      p.life -= dt;
      p.vel.multiplyScalar(Math.pow(0.3, dt));
      p.pos.addScaledVector(p.vel, dt);
      const k = 1 - Math.max(0, p.life / p.max);
      dummy.position.copy(p.pos);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(p.life > 0 ? p.size * (0.5 + k * 1.4) * Math.min(1, (p.life / p.max) * 3) : 0);
      dummy.updateMatrix();
      puffMesh.setMatrixAt(i, dummy.matrix);
    }
    if (q || anyPuff) puffMesh.instanceMatrix.needsUpdate = true;
    anyPuff = q;
  });

  function clear() {
    for (const p of pf) p.life = 0;
    dummy.scale.setScalar(0);
    dummy.updateMatrix();
    for (let i = 0; i < NP; i++) puffMesh.setMatrixAt(i, dummy.matrix);
    puffMesh.instanceMatrix.needsUpdate = true;
  }

  return { puff, clear };
}
