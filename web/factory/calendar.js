// A tear-off calendar on a wall: the number of days left until Christmas in big digits, a short
// label under it (`calendarDays`), a star on 24 December (`calendarTonight`), a fir tree on the
// 25th (`calendarChristmas`). The date is the computer's own (countdown.js). `tear()` makes
// yesterday's page peel off the pad and flutter down to the floor, showing today's.

import * as THREE from "three";
import { mat, mesh, group, G, roundedBox } from "./mats.js";
import { canvasTexture, fitText, FONT } from "./textures.js";
import { christmasCountdown, dayBefore } from "./countdown.js";

const PAGE_W = 512, PAGE_H = 640;

function star(g, cx, cy, r, inner = 0.45) {
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * inner : r;
    g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
  }
  g.closePath();
}

// One page of the pad, for a state of christmasCountdown(); `labels`: { days, tonight, christmas }.
function pageTexture(state, labels) {
  return canvasTexture(PAGE_W, PAGE_H, (g, w, h) => {
    const paper = g.createLinearGradient(0, 0, 0, h);
    paper.addColorStop(0, "#fffaf0");
    paper.addColorStop(1, "#f3e6cc");
    g.fillStyle = paper;
    g.fillRect(0, 0, w, h);
    // the perforated top edge the page tears along
    g.fillStyle = "#d9c7a4";
    for (let x = 14; x < w; x += 28) {
      g.beginPath();
      g.arc(x, 14, 5, 0, Math.PI * 2);
      g.fill();
    }
    // a thin red frame
    g.strokeStyle = "#c8323c";
    g.lineWidth = 8;
    g.beginPath();
    g.roundRect(24, 40, w - 48, h - 64, 22);
    g.stroke();
    const mid = h * 0.43;
    if (state.kind === "days") {
      const txt = String(state.days);
      fitText(g, txt, w - 90, txt.length > 2 ? 250 : 330, "bold", FONT);
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.lineJoin = "round";
      g.lineWidth = 18;
      g.strokeStyle = "#7e1a22";
      g.strokeText(txt, w / 2, mid + 8);
      g.fillStyle = "#e5343a";
      g.fillText(txt, w / 2, mid + 8);
    } else if (state.kind === "tonight") {
      // a night sky square with a big gold star and a moon
      g.fillStyle = "#1c2a5a";
      g.beginPath();
      g.roundRect(70, 80, w - 140, 330, 30);
      g.fill();
      g.fillStyle = "#fff4c2";
      for (const [x, y, r] of [[120, 130, 5], [390, 120, 4], [140, 360, 4], [400, 350, 6], [330, 160, 3]]) {
        g.beginPath();
        g.arc(x, y, r, 0, Math.PI * 2);
        g.fill();
      }
      g.beginPath();
      g.arc(150, 200, 40, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "#1c2a5a";
      g.beginPath();
      g.arc(168, 188, 36, 0, Math.PI * 2);
      g.fill();
      star(g, w / 2 + 30, mid + 10, 120);
      g.fillStyle = "#ffcf3a";
      g.fill();
      g.lineWidth = 8;
      g.strokeStyle = "#c9973f";
      g.stroke();
    } else {
      // a fir tree with baubles and a star
      const cx = w / 2, top = 80, base = 400;
      g.fillStyle = "#7a4a2a";
      g.fillRect(cx - 26, base - 10, 52, 46);
      g.fillStyle = "#2a8a4e";
      for (const [y0, y1, half] of [[top + 40, top + 150, 90], [top + 100, top + 230, 130], [top + 170, base, 170]]) {
        g.beginPath();
        g.moveTo(cx, y0);
        g.lineTo(cx + half, y1);
        g.lineTo(cx - half, y1);
        g.closePath();
        g.fill();
      }
      for (const [x, y, c] of [[cx - 40, 210, "#e5343a"], [cx + 50, 260, "#ffc21e"], [cx - 80, 330, "#2f5fb0"], [cx + 20, 340, "#e5343a"], [cx + 110, 370, "#ffc21e"], [cx - 10, 160, "#2f5fb0"]]) {
        g.fillStyle = c;
        g.beginPath();
        g.arc(x, y, 15, 0, Math.PI * 2);
        g.fill();
      }
      star(g, cx, top + 30, 50);
      g.fillStyle = "#ffcf3a";
      g.fill();
    }
    const label = state.kind === "days" ? labels.days : state.kind === "tonight" ? labels.tonight : labels.christmas;
    g.textAlign = "center";
    g.textBaseline = "middle";
    fitText(g, label, w - 80, 74, "bold", FONT);
    g.fillStyle = "#2b5a3a";
    g.fillText(label, w / 2, h - 118);
  });
}

// the header: red, a gold band, holly in the corners
function headerTexture() {
  return canvasTexture(512, 128, (g, w, h) => {
    g.fillStyle = "#b0242e";
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#e2ae44";
    g.fillRect(0, h - 22, w, 10);
    g.fillStyle = "rgba(255,255,255,0.75)";
    for (const [x, y, r] of [[90, 40, 5], [170, 70, 4], [256, 36, 6], [340, 72, 4], [420, 42, 5]]) {
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
    }
    for (const cx of [38, w - 38]) {
      g.fillStyle = "#1f7a43";
      for (const a of [-0.6, 0.6]) {
        g.beginPath();
        g.ellipse(cx + Math.sin(a) * 18, 52, 24, 11, a, 0, Math.PI * 2);
        g.fill();
      }
      g.fillStyle = "#ff4048";
      g.beginPath();
      g.arc(cx, 58, 9, 0, Math.PI * 2);
      g.fill();
    }
  });
}

// the labels from the `screen` texts (`T(key, fallback)`)
export function calendarLabels(T) {
  return {
    days: T("calendarDays", "jours avant Noël"),
    tonight: T("calendarTonight", "C'est ce soir !"),
    christmas: T("calendarChristmas", "Joyeux Noël"),
  };
}

// `labels`: { days, tonight, christmas }; `p`, `ry`: where it hangs, its face towards local +z after
// the turn; `floor`: the floor's height under it, in the parent's frame (where a torn page lands).
export function buildCalendar(parent, labels, p, ry, { w = 1.5, floor = 0, now = () => new Date() } = {}) {
  const h = w * (PAGE_H / PAGE_W);
  const g = group(parent, { p, r: [0, ry, 0], name: "advent-calendar" });
  const pageMat = (map) => new THREE.MeshStandardMaterial({ map, roughness: 0.85, emissive: "#ffffff", emissiveMap: map, emissiveIntensity: 0.12 });
  // the board behind, the header, two brass rings and a nail with its cord
  const board = mat("#7e1a22", { roughness: 0.6 });
  const brass = mat("#c9973f", { metalness: 0.75, roughness: 0.32 });
  const HH = 0.38;
  mesh(roundedBox(w + 0.16, h + HH + 0.12, 0.05, 0.03), board, { p: [0, HH / 2, 0.025], parent: g });
  const head = headerTexture();
  mesh(roundedBox(w + 0.22, HH, 0.12, 0.04), board, { p: [0, h / 2 + HH / 2, 0.08], parent: g });
  mesh(G.plane(), pageMat(head), { p: [0, h / 2 + HH / 2, 0.141], s: [w + 0.14, HH - 0.06, 1], parent: g, shadow: false });
  for (const x of [-w / 4, w / 4]) mesh(G.torus(0.025, Math.PI * 2, 16), brass, { p: [x, h / 2 + 0.02, 0.15], s: 0.09, r: [0, Math.PI / 2, 0], parent: g, shadow: false });
  const cordM = mat("#c9973f", { roughness: 0.6 });
  const nailY = h / 2 + HH + 0.42;
  mesh(G.sphere(10), brass, { p: [0, nailY, 0.04], s: 0.07, parent: g, shadow: false });
  for (const s of [-1, 1]) {
    const dx = (w / 2 - 0.12) * s, dy = nailY - (h / 2 + HH - 0.04), len = Math.hypot(dx, dy);
    mesh(G.cyl(6), cordM, { p: [dx / 2, nailY - dy / 2, 0.06], s: [0.018, len, 0.018], r: [0, 0, Math.atan2(dx, dy)], parent: g, shadow: false });
  }
  // the pad: a block of pages, today's on the front
  const PAD = 0.1;
  mesh(G.box(), mat("#f1e4c8", { roughness: 0.9 }), { p: [0, 0, 0.05 + PAD / 2], s: [w, h, PAD], parent: g });
  const front = mesh(G.plane(), pageMat(null), { p: [0, 0, 0.051 + PAD], s: [w, h, 1], parent: g, shadow: false });

  // the page that tears off: hinged at the top of the pad, then free
  const torn = group(g, { name: "calendar-torn" });
  const tornMat = pageMat(null);
  tornMat.side = THREE.DoubleSide;
  tornMat.transparent = true;
  const tornPage = mesh(G.plane(), tornMat, { p: [0, -h / 2, 0], s: [w, h, 1], parent: torn, shadow: false });
  torn.visible = false;

  let shownKey = "", tornKey = "";
  const keyOf = (s) => (s.kind === "days" ? `d${s.days}` : s.kind);
  const textures = new Map();
  const tex = (s) => {
    const k = keyOf(s);
    if (!textures.has(k)) textures.set(k, pageTexture(s, labels));
    return textures.get(k);
  };
  function refresh() {
    const s = christmasCountdown(now());
    if (keyOf(s) !== shownKey) {
      shownKey = keyOf(s);
      front.material.map = front.material.emissiveMap = tex(s);
      front.material.needsUpdate = true;
    }
  }
  refresh();

  // the fall, in the calendar's own frame: y down to the floor, a sway, a slow spin
  let fall = null;
  const floorY = () => {
    const v = new THREE.Vector3(0, floor, 0);
    parent.localToWorld(v);
    g.worldToLocal(v);
    return v.y + 0.03;
  };
  function tear() {
    refresh();
    const s = christmasCountdown(dayBefore(now()));
    if (keyOf(s) !== tornKey) {
      tornKey = keyOf(s);
      tornMat.map = tornMat.emissiveMap = tex(s);
      tornMat.needsUpdate = true;
    }
    torn.visible = true;
    torn.position.set(0, h / 2, 0.052 + PAD);
    torn.rotation.set(0, 0, 0);
    tornPage.position.set(0, -h / 2, 0);
    tornMat.opacity = 1;
    fall = { t: 0, ground: floorY(), side: Math.random() < 0.5 ? -1 : 1 };
  }
  function update(dt) {
    if (!fall) return;
    const f = fall;
    f.t += dt;
    const t = f.t;
    if (t < 0.5) {
      // it lifts from the bottom, held at the top
      const k = t / 0.5;
      torn.rotation.x = -1.1 * k * k;
      torn.position.z = 0.052 + PAD + 0.05 * k;
    } else {
      // it lets go and flutters down: the page turns around its middle now
      const u = t - 0.5;
      if (f.y0 == null) {
        // from now on the page turns around its own middle
        f.y0 = h / 2 - (h / 2) * Math.cos(1.1);
        f.z0 = torn.position.z + (h / 2) * Math.sin(1.1);
        tornPage.position.y = 0;
      }
      if (!f.landed) {
        torn.position.y = Math.max(f.ground, f.y0 - 0.5 * u - 0.6 * u * u);
        torn.position.z = f.z0 + 0.4 * u + 0.12 * Math.sin(u * 2.3);
        torn.position.x = f.side * (0.7 * Math.sin(u * 2.6) + 0.2 * u);
        f.landed = torn.position.y <= f.ground;
      }
      const landed = f.landed;
      if (landed) {
        torn.rotation.x += (-Math.PI / 2 - torn.rotation.x) * Math.min(1, dt * 6);
        torn.rotation.z *= 1 - Math.min(1, dt * 6);
        torn.rotation.y *= 1 - Math.min(1, dt * 6);
        f.rest = (f.rest ?? 0) + dt;
        tornMat.opacity = Math.max(0, 1 - Math.max(0, f.rest - 1.5) / 0.8);
        if (tornMat.opacity <= 0) {
          torn.visible = false;
          fall = null;
        }
      } else {
        torn.rotation.x = -1.1 + 0.6 * Math.sin(u * 3.1);
        torn.rotation.z = f.side * 0.5 * Math.sin(u * 2.6 + 0.6);
        torn.rotation.y = f.side * 0.35 * u;
      }
    }
  }
  // no page in the air (when the scene is left)
  function settle() {
    fall = null;
    torn.visible = false;
  }
  return { group: g, tear, update, refresh, settle };
}
