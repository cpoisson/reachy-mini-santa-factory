// Particles: confetti (one InstancedMesh), sparkles and fireworks (one Points), puffs of steam
// or snow (one InstancedMesh). Positions are in world coordinates.

import * as THREE from "three";

// Sparkles are a few big soft glints, never a cloud of pixels: callers ask for a count, only this
// share is drawn, and every colour is warmed a little so nothing turns blue or violet on the snow.
const GLINT_SHARE = 0.4;
const GLINT_SIZE = 2.6;
const GLINT_WARM = "#ffe9a8";
const PALETTE = ["#e5343a", "#2fa35a", "#ffd21e", "#ffffff", "#5ab4e5", "#ff8fc8"];

export function createFx(world) {
  const { scene, onFrame } = world;
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();

  // ---- confetti ---------------------------------------------------------------
  const NC = 700;
  const confMesh = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(0.14, 0.24),
    new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false }),
    NC,
  );
  confMesh.frustumCulled = false;
  confMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  for (let i = 0; i < NC; i++) {
    confMesh.setColorAt(i, col.set("#ffffff"));
    dummy.scale.setScalar(0);
    dummy.updateMatrix();
    confMesh.setMatrixAt(i, dummy.matrix);
  }
  scene.add(confMesh);
  const conf = Array.from({ length: NC }, () => ({ life: 0 }));
  let confNext = 0;

  function confetti(pos, o = {}) {
    const n = o.count ?? 140;
    const colors = o.colors ?? PALETTE;
    const sp = o.speed ?? 6;
    for (let i = 0; i < n; i++) {
      const p = conf[confNext];
      const idx = confNext;
      confNext = (confNext + 1) % NC;
      const a = Math.random() * Math.PI * 2;
      const up = (o.up ?? 1) * (0.6 + Math.random() * 0.8);
      p.pos = new THREE.Vector3(pos.x + (Math.random() - 0.5) * (o.spread ?? 0.6), pos.y, pos.z + (Math.random() - 0.5) * (o.spread ?? 0.6));
      p.vel = new THREE.Vector3(Math.cos(a) * sp * Math.random() * 0.6, sp * up, Math.sin(a) * sp * Math.random() * 0.6);
      p.rot = new THREE.Euler(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      p.spin = new THREE.Vector3((Math.random() - 0.5) * 12, (Math.random() - 0.5) * 12, (Math.random() - 0.5) * 12);
      p.life = p.max = (o.life ?? 2.6) * (0.7 + Math.random() * 0.5);
      p.scale = o.scale ?? 1;
      confMesh.setColorAt(idx, col.set(colors[i % colors.length]));
    }
    confMesh.instanceColor.needsUpdate = true;
  }

  // ---- sparkles (additive points) ------------------------------------------------
  const NS = 2600;
  const sPos = new Float32Array(NS * 3);
  const sCol = new Float32Array(NS * 3);
  const sSize = new Float32Array(NS);
  const sAlpha = new Float32Array(NS);
  const sGeo = new THREE.BufferGeometry();
  sGeo.setAttribute("position", new THREE.BufferAttribute(sPos, 3).setUsage(THREE.DynamicDrawUsage));
  sGeo.setAttribute("color", new THREE.BufferAttribute(sCol, 3).setUsage(THREE.DynamicDrawUsage));
  sGeo.setAttribute("size", new THREE.BufferAttribute(sSize, 1).setUsage(THREE.DynamicDrawUsage));
  sGeo.setAttribute("alpha", new THREE.BufferAttribute(sAlpha, 1).setUsage(THREE.DynamicDrawUsage));
  const sMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uScale: { value: 500 } },
    vertexShader: /* glsl */ `
      attribute float size; attribute float alpha; attribute vec3 color;
      uniform float uScale; varying vec3 vColor; varying float vAlpha;
      void main() {
        vColor = color; vAlpha = alpha;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = alpha > 0.0 ? uScale * size / max(-mv.z, 0.1) : 0.0;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vColor; varying float vAlpha;
      void main() {
        vec2 c = gl_PointCoord - 0.5;
        float r = length(c) * 2.0;
        // a soft warm glint: a bright round heart, a faint halo and four long thin rays
        float core = exp(-r * r * 14.0);
        float halo = pow(max(0.0, 1.0 - r), 2.0) * 0.3;
        float rays = exp(-abs(c.x) * 70.0) * exp(-abs(c.y) * 6.0)
                   + exp(-abs(c.y) * 70.0) * exp(-abs(c.x) * 6.0);
        float a = (core + halo + rays * 0.55) * vAlpha;
        if (a < 0.01) discard;
        vec3 rgb = mix(vColor, vec3(1.0, 0.96, 0.82), core * 0.5);
        gl_FragColor = vec4(rgb, a);
      }`,
  });
  const sparks = new THREE.Points(sGeo, sMat);
  sparks.frustumCulled = false;
  sparks.renderOrder = 10;
  scene.add(sparks);
  const sp = Array.from({ length: NS }, () => ({ life: 0 }));
  let spNext = 0;

  function sparkle(pos, o = {}) {
    const raw = o.raw === true; // fireworks keep their own count and size
    const n = raw ? (o.count ?? 40) : Math.max(1, Math.round((o.count ?? 40) * GLINT_SHARE));
    const colors = o.colors ?? [o.color ?? "#fff3b0"];
    for (let i = 0; i < n; i++) {
      const p = sp[spNext];
      p.i = spNext;
      spNext = (spNext + 1) % NS;
      const dir = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize();
      const speed = (o.speed ?? 3) * (o.even ? 1 : 0.3 + Math.random() * 0.7);
      p.pos = new THREE.Vector3(pos.x, pos.y, pos.z).addScaledVector(dir, o.radius ? Math.random() * o.radius : 0);
      p.vel = dir.multiplyScalar(speed);
      if (o.up) p.vel.y += o.up;
      p.gravity = o.gravity ?? (raw ? 0 : -0.5); // glitter drifts down slowly
      p.drag = o.drag ?? 0.9;
      p.life = p.max = (o.life ?? 1.2) * (raw ? 1 : 1.3) * (0.6 + Math.random() * 0.6);
      p.size = (o.size ?? 0.35) * (raw ? 1 : GLINT_SIZE) * (0.6 + Math.random() * 0.7);
      p.color = new THREE.Color(colors[i % colors.length]);
      if (!raw) p.color.lerp(col.set(GLINT_WARM), 0.4);
      p.twinkle = Math.random() * 10;
      p.rate = 4 + Math.random() * 4; // each glint twinkles at its own pace
    }
  }

  function firework(pos, colors) {
    const c = colors ?? [PALETTE[(Math.random() * 3) | 0], "#fff6c8"];
    sparkle(pos, { raw: true, count: 160, colors: c, speed: 9, even: true, gravity: -3.2, drag: 0.55, life: 1.8, size: 0.55 });
    sparkle(pos, { raw: true, count: 40, colors: ["#ffffff"], speed: 3, gravity: -1, life: 0.6, size: 0.9 });
  }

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
  let anyConf = false, anySpark = false, anyPuff = false;
  onFrame((dt, t) => {
    sMat.uniforms.uScale.value = world.renderer.domElement.height * 0.5;
    let c = false;
    for (let i = 0; i < NC; i++) {
      const p = conf[i];
      if (p.life <= 0) continue;
      c = true;
      p.life -= dt;
      p.vel.y -= 9 * dt;
      p.vel.multiplyScalar(Math.pow(0.35, dt));
      if (p.vel.y < -1.6) p.vel.y = -1.6;
      p.pos.addScaledVector(p.vel, dt);
      p.pos.x += Math.sin(t * 3 + i) * dt * 0.6;
      p.rot.x += p.spin.x * dt;
      p.rot.y += p.spin.y * dt;
      p.rot.z += p.spin.z * dt;
      dummy.position.copy(p.pos);
      dummy.rotation.copy(p.rot);
      dummy.scale.setScalar(p.life > 0 ? Math.min(1, p.life / 0.4) * p.scale : 0);
      dummy.updateMatrix();
      confMesh.setMatrixAt(i, dummy.matrix);
    }
    if (c || anyConf) confMesh.instanceMatrix.needsUpdate = true;
    anyConf = c;

    let s = false;
    for (let i = 0; i < NS; i++) {
      const p = sp[i];
      if (p.life <= 0) {
        if (sAlpha[i] !== 0) {
          sAlpha[i] = 0;
          s = true;
        }
        continue;
      }
      s = true;
      p.life -= dt;
      p.vel.multiplyScalar(Math.pow(p.drag, dt * 4));
      p.vel.y += p.gravity * dt;
      p.pos.addScaledVector(p.vel, dt);
      sPos[i * 3] = p.pos.x;
      sPos[i * 3 + 1] = p.pos.y;
      sPos[i * 3 + 2] = p.pos.z;
      sCol[i * 3] = p.color.r;
      sCol[i * 3 + 1] = p.color.g;
      sCol[i * 3 + 2] = p.color.b;
      const k = Math.max(0, p.life / p.max);
      const tw = 0.5 + 0.5 * Math.sin(t * p.rate + p.twinkle); // 0..1, slow
      const born = Math.min(1, (1 - k) * 8);
      sSize[i] = p.size * (0.7 + 0.5 * tw);
      sAlpha[i] = Math.min(1, k * 2.2) * born * (0.35 + 0.65 * tw);
    }
    if (s || anySpark) {
      for (const a of ["position", "color", "size", "alpha"]) sGeo.attributes[a].needsUpdate = true;
    }
    anySpark = s;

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
    for (const p of conf) p.life = 0;
    for (const p of sp) p.life = 0;
    for (const p of pf) p.life = 0;
    for (let i = 0; i < NC; i++) {
      dummy.scale.setScalar(0);
      dummy.updateMatrix();
      confMesh.setMatrixAt(i, dummy.matrix);
    }
    for (let i = 0; i < NP; i++) puffMesh.setMatrixAt(i, dummy.matrix);
    confMesh.instanceMatrix.needsUpdate = true;
    puffMesh.instanceMatrix.needsUpdate = true;
  }

  return { confetti, sparkle, firework, puff, clear, PALETTE };
}
